<?php

namespace App\Http\Controllers\V1;

use App\Domain\Payments\PaymentStatus as S;
use App\Exceptions\ApiException;
use App\Models\CashReport;
use App\Models\InstitutionalClient;
use App\Models\InstitutionalMerchant;
use App\Models\LedgerTransaction;
use App\Models\PaymentInstrument;
use App\Models\PaymentIntent;
use App\Models\Provider;
use App\Models\Settlement;
use App\Services\Events;
use App\Services\Institutions;
use App\Services\PaymentInstruments;
use App\Services\Payments;
use App\Services\Settlements;
use App\Support\TanzaniaPhone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Endpoints added for institutional clients (TAIFA integration contract v1). Everything is scoped to the
 * API key's project and environment, so one client can never read another client's or merchant's data.
 */
class InstitutionalController extends ApiController
{
    public function __construct(
        private readonly Institutions $institutions,
        private readonly PaymentInstruments $instruments,
        private readonly Events $events,
    ) {}

    private function client(Request $r): InstitutionalClient
    {
        return Institutions::forProject($this->project($r))
            ?? throw ApiException::forbidden('institutional_client_required', 'This endpoint is for institutional clients only.');
    }

    public function me(Request $r): array
    {
        return Institutions::presentClient($this->client($r)) + ['livemode' => $this->env($r) === 'live'];
    }

    /**
     * Provider detection. Without an authoritative operator lookup (not yet contracted with the MNOs or a
     * number-portability database) this is a prefix HINT: the client must let the customer correct it.
     */
    public function detectProvider(Request $r, Payments $payments): array
    {
        $e164 = TanzaniaPhone::normalize($r->validate(['phone' => ['required', 'string', 'max:20']])['phone'])
            ?? throw ApiException::invalid('phone_invalid', 'Not a valid Tanzanian mobile number.', 'phone');
        $eligible = $payments->eligibleMethods($this->project($r), $this->env($r))->where('method_type', 'mobile_money');
        $hint = TanzaniaPhone::suggestOperator($e164);
        $provider = $hint ? $eligible->firstWhere('key', $hint) : null;

        return [
            'object' => 'provider_detection',
            'phone' => $e164,
            'provider' => $provider ? ['id' => $provider->key, 'name' => $provider->name] : null,
            'detection_source' => 'number_prefix',
            'confidence' => $provider ? 'low' : 'none',
            'definitive' => false,
            'requires_confirmation' => true,   // show the detected network with a discreet "change" option
            'alternatives' => $eligible->reject(fn (Provider $p) => $p->key === $provider?->key)
                ->map(fn (Provider $p) => ['id' => $p->key, 'name' => $p->name])->values(),
        ];
    }

    /* ---------------- merchants (subaccounts) ---------------- */

    public function merchants(Request $r): array
    {
        $rows = InstitutionalMerchant::where('institutional_client_id', $this->client($r)->id)->where('environment', $this->env($r))
            ->orderBy('merchant_reference')->limit(500)->get();

        return ['object' => 'list', 'data' => $rows->map(fn ($m) => Institutions::presentMerchant($m))->values()];
    }

    public function upsertMerchant(Request $r): JsonResponse
    {
        $client = $this->client($r);
        $d = $r->validate([
            'merchant_reference' => ['required', 'string', 'max:80', 'regex:/^[A-Za-z0-9_.:-]+$/'],
            'name' => ['required', 'string', 'max:160'],
            'outlets' => ['sometimes', 'array', 'max:200'],
            'outlets.*' => ['string', 'max:80'],
        ]);
        // Settlement destinations are NOT accepted from the client: they are configured by 2kPay staff after KYB.
        $m = InstitutionalMerchant::firstOrNew([
            'institutional_client_id' => $client->id, 'environment' => $this->env($r), 'merchant_reference' => $d['merchant_reference'],
        ]);
        $created = ! $m->exists;
        $m->fill(['name' => $d['name'], 'outlets' => $d['outlets'] ?? $m->outlets ?? []])->save();

        return response()->json(Institutions::presentMerchant($m), $created ? 201 : 200);
    }

    /* ---------------- linked payment instruments ---------------- */

    public function linkInstrument(Request $r): JsonResponse
    {
        $this->client($r);
        $r->validate([
            'customer_reference' => ['required', 'string', 'max:120'],
            'type' => ['required', 'in:mobile_money,card,bank_account'],
            'phone' => ['sometimes', 'string', 'max:20'],
            'provider' => ['sometimes', 'string', 'max:60'],
            'card_token' => ['sometimes', 'string', 'max:80'],
        ]);
        $i = $this->instruments->link($this->project($r), $this->env($r), $r->all());

        return response()->json(PaymentInstruments::present($i), $i->wasRecentlyCreated ? 201 : 200);
    }

    public function unlinkInstrument(Request $r): array
    {
        $d = $r->validate(['payment_instrument_token' => ['required', 'string', 'max:40'], 'customer_reference' => ['required', 'string', 'max:120']]);

        return PaymentInstruments::present($this->instruments->unlink($this->project($r), $this->env($r), $d['payment_instrument_token'], $d['customer_reference']));
    }

    public function customerInstruments(Request $r, string $customer): array
    {
        $rows = PaymentInstrument::with('provider')->where('project_id', $this->project($r)->id)->where('environment', $this->env($r))
            ->where('customer_reference', $customer)->where('status', 'active')->orderBy('created_at')->get();

        return ['object' => 'list', 'data' => $rows->map(fn ($i) => PaymentInstruments::present($i))->values()];
    }

    /** Wallet balances need the approved e-money operating model; there is no wallet ledger to report yet. */
    public function wallet(): never
    {
        throw ApiException::forbidden('capability_restricted',
            'Wallet balances and wallet transactions require the approved e-money / partner wallet operating model, which is not active yet.');
    }

    /* ---------------- financial records ---------------- */

    /** Ledger-backed financial transactions (payments, refunds, settlements) for this client only. */
    public function transactions(Request $r): array
    {
        $limit = max(1, min(100, (int) $r->query('limit', 20)));
        $q = $this->ledgerScope($r);
        if ($after = $r->query('starting_after')) {
            $q->where('id', '<', (int) str_replace('txn_', '', $after));
        }
        $rows = $q->with('entries.account')->orderByDesc('id')->limit($limit + 1)->get();

        return ['object' => 'list', 'data' => $rows->take($limit)->map(fn ($t) => self::presentTransaction($t))->values(), 'has_more' => $rows->count() > $limit];
    }

    public function transaction(Request $r, string $id): array
    {
        $t = $this->ledgerScope($r)->with('entries.account')->whereKey((int) str_replace('txn_', '', $id))->first()
            ?? throw ApiException::notFound('transaction', $id);

        return self::presentTransaction($t);
    }

    private function ledgerScope(Request $r)
    {
        $p = $this->project($r)->id;
        $env = $this->env($r);

        return LedgerTransaction::query()->where(fn ($w) => $w
            ->where(fn ($q) => $q->where('source_type', 'payment_intent')->whereIn('source_id', PaymentIntent::select('id')->where('project_id', $p)->where('environment', $env)))
            ->orWhere(fn ($q) => $q->where('source_type', 'refund')->whereIn('source_id', \App\Models\Refund::select('id')->where('project_id', $p)->where('environment', $env)))
            ->orWhere(fn ($q) => $q->where('source_type', 'settlement')->whereIn('source_id', Settlement::select('id')->where('project_id', $p)->where('environment', $env))));
    }

    private static function presentTransaction(LedgerTransaction $t): array
    {
        return [
            'id' => 'txn_'.$t->id,
            'object' => 'transaction',
            'type' => ['payment_intent' => 'payment', 'refund' => 'refund', 'settlement' => 'settlement'][$t->source_type] ?? $t->source_type,
            'source' => $t->source_id,
            'description' => $t->description,
            'entries' => $t->entries->map(fn ($e) => [
                'account' => explode(':', $e->account->code)[0],
                'direction' => $e->direction,
                'amount' => $e->amount,
                'currency' => $e->currency,
            ])->values(),
            'posted_at' => $t->posted_at?->getTimestamp(),
        ];
    }

    public function settlements(Request $r): array
    {
        return $this->paginate($r, $this->scoped($r, Settlement::class)->when($r->query('status'), fn ($q, $s) => $q->where('status', $s)),
            fn ($s) => Settlements::present($s));
    }

    public function settlement(Request $r, string $id): array
    {
        return Settlements::present($this->findScoped($r, Settlement::class, $id, 'settlement'));
    }

    /**
     * Cash taken at the counter (TAIFA Express "Pay with cash"), reported AFTER the cashier confirmed it.
     * Informational only: no payment intent, no ledger posting, no settlement.
     */
    public function reportCash(Request $r): JsonResponse
    {
        $client = $this->client($r);
        $d = $r->validate([
            'merchant_reference' => ['required', 'string', 'max:80'],
            'order_reference' => ['required', 'string', 'max:120'],
            'amount' => ['required', 'integer', 'min:1', 'max:100000000000'],
            'currency' => ['required', 'string', 'size:3'],
            'confirmed_by' => ['required', 'string', 'max:120'],
            'received_at' => ['sometimes', 'date'],
        ]);
        $env = $this->env($r);
        $merchant = $this->institutions->merchant($client, $env, $d['merchant_reference']);

        $electronic = PaymentIntent::query()->join('payment_origins as o', 'o.payment_intent_id', '=', 'payment_intents.id')
            ->where('o.institutional_merchant_id', $merchant->id)->where('o.order_reference', $d['order_reference'])
            ->whereNotIn('payment_intents.status', [S::RequiresPaymentMethod->value, S::Failed->value, S::Canceled->value, S::Expired->value])
            ->exists();
        if ($electronic) {
            throw ApiException::state('order_has_electronic_payment', 'This order already has an electronic payment in progress or completed.');
        }

        $report = DB::transaction(function () use ($client, $env, $merchant, $d) {
            if (CashReport::where('project_id', $client->project_id)->where('environment', $env)->where('order_reference', $d['order_reference'])->exists()) {
                throw ApiException::state('cash_already_reported', 'Cash for this order was already reported.');
            }
            $c = CashReport::create([
                'project_id' => $client->project_id, 'environment' => $env, 'institutional_merchant_id' => $merchant->id,
                'order_reference' => $d['order_reference'], 'amount' => $d['amount'], 'currency' => strtoupper($d['currency']),
                'confirmed_by' => $d['confirmed_by'], 'received_at' => $d['received_at'] ?? now(),
            ]);
            $this->events->record($client->project_id, $env, 'cash.reported', $c->id, self::presentCash($c, $merchant));

            return $c;
        });

        return response()->json(self::presentCash($report, $merchant), 201);
    }

    private static function presentCash(CashReport $c, InstitutionalMerchant $m): array
    {
        return [
            'id' => $c->id, 'object' => 'cash_report', 'merchant_reference' => $m->merchant_reference,
            'order_reference' => $c->order_reference, 'amount' => $c->amount, 'currency' => $c->currency,
            'confirmed_by' => $c->confirmed_by, 'received_at' => $c->received_at?->getTimestamp(),
            'electronic' => false, 'livemode' => $c->environment === 'live',
        ];
    }
}
