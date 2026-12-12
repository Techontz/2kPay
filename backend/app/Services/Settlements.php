<?php

namespace App\Services;

use App\Domain\Payments\PaymentStatus as S;
use App\Exceptions\ApiException;
use App\Models\InstitutionalClient;
use App\Models\PaymentIntent;
use App\Models\PaymentOrigin;
use App\Models\Settlement;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Merchant settlement orchestration for institutional clients.
 *
 * 2kPay groups what each merchant is owed and records it. The actual movement of money is done by
 * a licensed settlement partner: in live mode a settlement stays `pending` until that partner
 * confirms it. Only the sandbox can mark a settlement completed, through the operator command.
 */
class Settlements
{
    public function __construct(private readonly Ledger $ledger, private readonly Events $events) {}

    /** Batch every paid, unsettled payment per merchant into a pending settlement. */
    public function build(InstitutionalClient $client, string $env): Collection
    {
        return DB::transaction(function () use ($client, $env) {
            $origins = PaymentOrigin::query()->lockForUpdate()
                ->join('payment_intents as p', 'p.id', '=', 'payment_origins.payment_intent_id')
                ->where('payment_origins.institutional_client_id', $client->id)
                ->whereNull('payment_origins.settlement_id')->whereNotNull('payment_origins.institutional_merchant_id')
                ->where('p.environment', $env)
                ->whereIn('p.status', [S::Succeeded->value, S::PartiallyRefunded->value])
                ->select('payment_origins.*')->get();

            return $origins->groupBy('institutional_merchant_id')->map(function (Collection $group, string $merchantId) use ($client, $env) {
                $intents = PaymentIntent::whereIn('id', $group->pluck('payment_intent_id'))->get();
                $gross = (int) $intents->sum(fn ($i) => $i->amount - $i->amount_refunded);
                $fees = (int) $intents->sum('fee_amount');
                if ($gross - $fees <= 0) {
                    return null;
                }
                $s = Settlement::create([
                    'project_id' => $client->project_id,
                    'environment' => $env,
                    'institutional_merchant_id' => $merchantId,
                    'currency' => $client->default_currency,
                    'gross_amount' => $gross,
                    'fee_amount' => $fees,
                    'net_amount' => $gross - $fees,
                    'payment_count' => $intents->count(),
                    'status' => 'pending',
                ]);
                PaymentOrigin::whereIn('payment_intent_id', $group->pluck('payment_intent_id'))->update(['settlement_id' => $s->id]);
                $this->events->record($client->project_id, $env, 'settlement.created', $s->id, self::present($s));

                return $s;
            })->filter()->values();
        });
    }

    /** Record the partner's confirmation. Sandbox only until a settlement partner is integrated. */
    public function complete(Settlement $s, string $partnerReference): Settlement
    {
        if ($s->environment !== 'test') {
            throw ApiException::forbidden('settlement_partner_required',
                'Live settlements are completed only by the licensed settlement partner\'s confirmation.');
        }

        return DB::transaction(function () use ($s, $partnerReference) {
            $s = Settlement::lockForUpdate()->findOrFail($s->id);
            if ($s->status !== 'pending') {
                throw ApiException::state('settlement_not_pending', "Settlement is {$s->status}.");
            }
            // Pay out what the merchant is owed: merchant payable down, provider clearing down (per provider).
            $perProvider = PaymentIntent::whereIn('id', PaymentOrigin::where('settlement_id', $s->id)->pluck('payment_intent_id'))->get()
                ->groupBy('provider_key')->map(fn ($g) => (int) $g->sum(fn ($i) => $i->amount - $i->amount_refunded - $i->fee_amount));
            $lines = [['account' => $this->ledger->account('merchant_payable', $s->project_id, $s->environment, $s->currency), 'direction' => 'debit', 'amount' => $s->net_amount]];
            foreach ($perProvider as $provider => $amount) {
                $lines[] = ['account' => $this->ledger->account('provider_clearing', $provider, $s->environment, $s->currency), 'direction' => 'credit', 'amount' => $amount];
            }
            $this->ledger->post("settlement:{$s->id}", "Settlement {$s->id}", $lines, 'settlement', $s->id);

            $s->forceFill(['status' => 'completed', 'partner_reference' => $partnerReference, 'completed_at' => now()])->save();
            $this->events->record($s->project_id, $s->environment, 'settlement.completed', $s->id, self::present($s));

            return $s;
        });
    }

    /** The partner rejected the payout: release the payments so they are included in the next batch. */
    public function fail(Settlement $s, string $reason): Settlement
    {
        return DB::transaction(function () use ($s, $reason) {
            $s = Settlement::lockForUpdate()->findOrFail($s->id);
            if ($s->status !== 'pending') {
                throw ApiException::state('settlement_not_pending', "Settlement is {$s->status}.");
            }
            PaymentOrigin::where('settlement_id', $s->id)->update(['settlement_id' => null]);
            $s->forceFill(['status' => 'failed', 'failure_reason' => $reason])->save();
            $this->events->record($s->project_id, $s->environment, 'settlement.failed', $s->id, self::present($s));

            return $s;
        });
    }

    public static function present(Settlement $s): array
    {
        return array_filter([
            'id' => $s->id,
            'object' => 'settlement',
            'merchant' => $s->institutional_merchant_id
                ? \App\Models\InstitutionalMerchant::whereKey($s->institutional_merchant_id)->value('merchant_reference') : null,
            'currency' => $s->currency,
            'gross_amount' => $s->gross_amount,
            'fee_amount' => $s->fee_amount,
            'net_amount' => $s->net_amount,
            'payment_count' => $s->payment_count,
            'status' => $s->status,
            'partner_reference' => $s->partner_reference,
            'failure_reason' => $s->failure_reason,
            'livemode' => $s->environment === 'live',
            'completed_at' => $s->completed_at?->getTimestamp(),
            'created' => $s->created_at?->getTimestamp(),
        ], fn ($v) => $v !== null);
    }
}
