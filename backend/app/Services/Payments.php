<?php

namespace App\Services;

use App\Domain\Payments\PaymentStatus as S;
use App\Exceptions\ApiException;
use App\Models\PaymentAttempt;
use App\Models\PaymentIntent;
use App\Models\PaymentOrigin;
use App\Models\Settlement;
use App\Models\Project;
use App\Models\Provider;
use App\Models\Refund;
use App\Payments\Providers\ProviderRegistry;
use App\Payments\Providers\ProviderResult;
use App\Support\Id;
use App\Support\TanzaniaPhone;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Payment orchestration (PDF §6, §16, §18, §45).
 *
 * Rules enforced here:
 *  - One unresolved provider attempt per intent (also a partial unique index in Postgres).
 *  - Provider network calls happen OUTSIDE database transactions/locks.
 *  - Outcomes are applied under a row lock and are idempotent (duplicate callbacks are no-ops).
 *  - A timeout is an unknown outcome, never a failure; no automatic re-route while it may still succeed.
 *  - Success posts a balanced ledger transaction and an event in the same DB transaction.
 */
class Payments
{
    public function __construct(
        private readonly ProviderRegistry $registry,
        private readonly Ledger $ledger,
        private readonly FeeCalculator $fees,
        private readonly Events $events,
    ) {}

    /** Methods a project can offer in an environment (enabled on the project AND usable in that env). */
    public function eligibleMethods(Project $project, string $env): Collection
    {
        return $project->paymentMethods()->wherePivot('enabled', true)
            ->when($env === 'test', fn ($q) => $q->where('sandbox_available', true))
            ->when($env === 'live', fn ($q) => $q->where('live_enabled', true))
            ->orderBy('sort')->get();
    }

    public function create(Project $project, string $env, array $data): PaymentIntent
    {
        $currency = strtoupper($data['currency']);
        if (! in_array($currency, $project->currencies, true)) {
            throw ApiException::invalid('currency_not_supported', "This project does not accept {$currency}.", 'currency');
        }

        $eligible = $this->eligibleMethods($project, $env)->filter(fn (Provider $p) => in_array($currency, $p->currencies, true));
        $requested = $data['payment_methods'] ?? null;
        if ($requested) {
            $unknown = array_diff($requested, $eligible->pluck('key')->all());
            if ($unknown) {
                throw ApiException::invalid('payment_method_unavailable',
                    'Not enabled or not available in this environment: '.implode(', ', $unknown), 'payment_methods');
            }
            $methods = array_values($requested);
        } else {
            $methods = $eligible->pluck('key')->values()->all();
        }
        if ($methods === []) {
            throw ApiException::invalid('no_payment_methods', 'No payment methods are enabled for this project and currency.');
        }

        if ($env === 'live') {
            $this->enforceLimits($project, (int) $data['amount']);
        }

        return DB::transaction(function () use ($project, $env, $data, $currency, $methods) {
            $intent = PaymentIntent::create([
                'project_id' => $project->id,
                'environment' => $env,
                'amount' => (int) $data['amount'],
                'currency' => $currency,
                'status' => S::RequiresPaymentMethod,
                'reference' => $data['reference'] ?? null,
                'description' => $data['description'] ?? null,
                'allowed_methods' => $methods,
                'customer_phone' => TanzaniaPhone::normalize($data['customer']['phone'] ?? null),
                'customer_email' => $data['customer']['email'] ?? null,
                'client_secret' => Id::make('cs').'_'.Id::secret(18),
                'metadata' => $data['metadata'] ?? (object) [],
                'expires_at' => now()->addSeconds((int) ($data['expires_in'] ?? config('twok.intent_ttl'))),
            ]);
            // Institutional origin (module, interaction, merchant, order) commits atomically with the intent.
            if (isset($data['_origin'])) {
                $intent->setRelation('origin', PaymentOrigin::create(['payment_intent_id' => $intent->id] + $data['_origin']));
            }
            $this->events->record($project->id, $env, 'payment.created', $intent->id, self::present($intent));

            return $intent;
        });
    }

    /** Live collection limits from the business's verified account type (config twok.limits). */
    private function enforceLimits(Project $project, int $amount): void
    {
        $org = $project->organization;
        $limits = Verification::limits($org)
            ?? throw ApiException::forbidden('verification_required', 'Live payments need a verified business.');
        if ($amount < $limits['collection_min'] || $amount > $limits['collection_max']) {
            throw ApiException::invalid('amount_over_limit',
                "Live payments must be between {$limits['collection_min']} and {$limits['collection_max']} TZS for your account.", 'amount');
        }
        $today = PaymentIntent::whereIn('project_id', $org->projects()->pluck('id'))->where('environment', 'live')
            ->where('created_at', '>=', now()->startOfDay())
            ->whereIn('status', [S::Succeeded->value, S::Processing->value, S::RequiresCustomerAction->value, S::UnknownOutcome->value, S::PartiallyRefunded->value])
            ->sum('amount');
        if ($today + $amount > $limits['collection_daily']) {
            throw ApiException::forbidden('daily_limit_reached', 'This payment would exceed your daily collection limit. Contact support to raise it.');
        }
    }

    /** Select a method and start the collection. Returns [intent, next_action]. */
    public function confirm(PaymentIntent $intent, string $providerKey, ?string $phone): array
    {
        // 1) Validate and open an attempt under lock.
        [$intent, $attempt, $provider] = DB::transaction(function () use ($intent, $providerKey, $phone) {
            $intent = PaymentIntent::lockForUpdate()->findOrFail($intent->id);

            if ($intent->status->hasOpenAttempt()) {
                throw ApiException::state('payment_in_progress',
                    'A collection for this payment is still in progress. Wait for its outcome before trying again.');
            }
            if ($intent->status !== S::RequiresPaymentMethod) {
                throw ApiException::state('payment_intent_unexpected_state', "Cannot confirm a payment in status {$intent->status->value}.");
            }
            if ($intent->expires_at->isPast()) {
                $this->transition($intent, S::Expired);
                $intent->save();
                $this->events->record($intent->project_id, $intent->environment, 'payment.expired', $intent->id, self::present($intent));
                throw ApiException::state('payment_intent_expired', 'This payment has expired.');
            }
            if (! in_array($providerKey, $intent->allowed_methods, true)) {
                throw ApiException::invalid('payment_method_not_allowed', "{$providerKey} is not allowed for this payment.", 'payment_method');
            }
            $provider = Provider::findOrFail($providerKey);
            if ($intent->amount < $provider->min_amount || $intent->amount > $provider->max_amount) {
                throw ApiException::invalid('amount_out_of_range',
                    "{$provider->name} accepts amounts between {$provider->min_amount} and {$provider->max_amount} {$intent->currency}.", 'amount');
            }

            $msisdn = TanzaniaPhone::normalize($phone ?? $intent->customer_phone);
            if ($provider->method_type === 'mobile_money' && ! $msisdn) {
                throw ApiException::invalid('phone_invalid', 'A valid Tanzanian mobile number is required.', 'phone');
            }

            $attempt = PaymentAttempt::create([
                'payment_intent_id' => $intent->id,
                'provider_key' => $provider->key,
                'status' => 'pending',
                'customer_phone' => $msisdn,
            ]);
            $intent->provider_key = $provider->key;
            $intent->customer_phone = $msisdn ?? $intent->customer_phone;
            $intent->failure_code = $intent->failure_message = null;
            $this->transition($intent, S::Processing);
            $intent->save();
            $this->events->record($intent->project_id, $intent->environment, 'payment.processing', $intent->id, self::present($intent));

            return [$intent, $attempt, $provider];
        });

        // 2) Talk to the provider with no locks held. Exceptions become an unknown outcome, not a failure.
        $adapter = $this->registry->for($provider, $intent->environment);
        try {
            $result = $adapter->initiate($intent, $attempt);
        } catch (\Throwable $e) {
            report($e);
            $result = ProviderResult::unknown($attempt->provider_reference, ['exception' => class_basename($e)]);
        }

        // 3) Record the provider's answer.
        DB::transaction(function () use ($attempt, $result) {
            $attempt = PaymentAttempt::lockForUpdate()->findOrFail($attempt->id);
            $attempt->provider_reference = $result->providerReference;
            $attempt->provider_response = ['initiate' => $result->raw, 'next_action' => $result->nextAction];
            $attempt->save();

            if ($result->status === 'pending') {
                $intent = PaymentIntent::lockForUpdate()->findOrFail($attempt->payment_intent_id);
                if ($intent->status === S::Processing && $result->nextAction) {
                    $this->transition($intent, S::RequiresCustomerAction);
                    $intent->save();
                    $this->events->record($intent->project_id, $intent->environment, 'payment.requires_action', $intent->id,
                        self::present($intent, $result->nextAction));
                }
            }
        });
        if ($result->status !== 'pending') {
            $this->applyOutcome($attempt->fresh(), $result);
        }

        return [$intent->fresh(), $result->nextAction];
    }

    /** Apply an authoritative provider outcome. Idempotent and safe under concurrent callbacks. */
    public function applyOutcome(PaymentAttempt $attempt, ProviderResult $result): PaymentIntent
    {
        return DB::transaction(function () use ($attempt, $result) {
            $intent = PaymentIntent::lockForUpdate()->findOrFail($attempt->payment_intent_id);
            $attempt = PaymentAttempt::lockForUpdate()->findOrFail($attempt->id);

            if ($attempt->status === $result->status) {
                return $intent;                                 // duplicate callback: no-op
            }
            $wasResolved = in_array($attempt->status, ['succeeded', 'failed'], true);
            $attempt->status = $result->status;
            $attempt->failure_code = $result->failureCode;
            $attempt->provider_response = array_merge($attempt->provider_response ?? [], ['outcome' => $result->raw]);
            $attempt->save();

            switch ($result->status) {
                case 'succeeded':
                    if (! $intent->status->canTransitionTo(S::Succeeded)) {
                        // Late success after we already moved on: money may have moved. Flag, never ignore.
                        if ($intent->status->canTransitionTo(S::ReconciliationRequired)) {
                            $this->transition($intent, S::ReconciliationRequired);
                        }
                        $intent->failure_code = 'late_provider_success';
                        $intent->save();
                        $this->events->record($intent->project_id, $intent->environment, 'payment.reconciliation_required', $intent->id, self::present($intent));
                        break;
                    }
                    $this->succeed($intent, $attempt);
                    break;

                case 'failed':
                    if ($wasResolved || ! $intent->status->canTransitionTo(S::RequiresPaymentMethod)) {
                        break;
                    }
                    $this->transition($intent, S::RequiresPaymentMethod);
                    $intent->failure_code = $result->failureCode;
                    $intent->failure_message = $result->failureMessage;
                    $intent->save();
                    $this->events->record($intent->project_id, $intent->environment, 'payment.failed', $intent->id, self::present($intent));
                    break;

                case 'unknown':
                    if ($intent->status->canTransitionTo(S::UnknownOutcome)) {
                        $this->transition($intent, S::UnknownOutcome);
                        $intent->save();
                    }
                    break;
            }

            return $intent;
        });
    }

    private function succeed(PaymentIntent $intent, PaymentAttempt $attempt): void
    {
        $fee = $this->fees->feeFor($intent->project_id, $attempt->provider_key, $intent->environment, $intent->currency, $intent->amount);
        $this->transition($intent, S::Succeeded);
        $intent->fee_amount = $fee;
        $intent->succeeded_at = now();
        $intent->failure_code = $intent->failure_message = null;
        $intent->save();

        $env = $intent->environment;
        $cur = $intent->currency;
        $this->ledger->post("payment:{$intent->id}", "Payment {$intent->id} via {$attempt->provider_key}", [
            ['account' => $this->ledger->account('provider_clearing', $attempt->provider_key, $env, $cur), 'direction' => 'debit', 'amount' => $intent->amount],
            ['account' => $this->ledger->account('merchant_payable', $intent->project_id, $env, $cur), 'direction' => 'credit', 'amount' => $intent->amount - $fee],
            ['account' => $this->ledger->account('fee_revenue', null, $env, $cur), 'direction' => 'credit', 'amount' => $fee],
        ], 'payment_intent', $intent->id);

        $this->events->record($intent->project_id, $env, 'payment.succeeded', $intent->id, self::present($intent));
        app(CheckoutSessions::class)->onPaymentSucceeded($intent);
    }

    public function cancel(PaymentIntent $intent): PaymentIntent
    {
        return DB::transaction(function () use ($intent) {
            $intent = PaymentIntent::lockForUpdate()->findOrFail($intent->id);
            if ($intent->status !== S::RequiresPaymentMethod) {
                throw ApiException::state('payment_intent_unexpected_state', "Cannot cancel a payment in status {$intent->status->value}.");
            }
            $this->transition($intent, S::Canceled);
            $intent->save();
            $this->events->record($intent->project_id, $intent->environment, 'payment.canceled', $intent->id, self::present($intent));

            return $intent;
        });
    }

    /** Expire intents that never started a collection. Intents with an open attempt are left for reconciliation. */
    public function expireDue(): int
    {
        $count = 0;
        PaymentIntent::where('status', S::RequiresPaymentMethod->value)->where('expires_at', '<', now())
            ->pluck('id')->each(function ($id) use (&$count) {
                DB::transaction(function () use ($id, &$count) {
                    $intent = PaymentIntent::lockForUpdate()->find($id);
                    if ($intent && $intent->status === S::RequiresPaymentMethod && $intent->expires_at->isPast()) {
                        $this->transition($intent, S::Expired);
                        $intent->save();
                        $this->events->record($intent->project_id, $intent->environment, 'payment.expired', $intent->id, self::present($intent));
                        $count++;
                    }
                });
            });

        return $count;
    }

    public function refund(PaymentIntent $intent, ?int $amount, ?string $reason): Refund
    {
        // 1) Reserve the amount under lock so concurrent refunds can never exceed the payment.
        [$refund, $attempt] = DB::transaction(function () use ($intent, $amount, $reason) {
            $intent = PaymentIntent::lockForUpdate()->findOrFail($intent->id);
            if (! in_array($intent->status, [S::Succeeded, S::PartiallyRefunded], true)) {
                throw ApiException::state('payment_not_refundable', "Cannot refund a payment in status {$intent->status->value}.");
            }
            $remaining = $intent->amount - $intent->amount_refunded;
            $amount ??= $remaining;
            if ($amount <= 0 || $amount > $remaining) {
                throw ApiException::invalid('amount_too_large', "Refund amount must be between 1 and {$remaining}.", 'amount');
            }
            $provider = Provider::findOrFail($intent->provider_key);
            if ($intent->environment === 'live' && ! $provider->supports_refunds) {
                throw ApiException::state('refund_not_supported', "{$provider->name} does not support refunds through the API.");
            }
            $intent->amount_refunded += $amount;
            $intent->save();

            $refund = Refund::create([
                'payment_intent_id' => $intent->id,
                'project_id' => $intent->project_id,
                'environment' => $intent->environment,
                'amount' => $amount,
                'currency' => $intent->currency,
                'status' => 'pending',
                'reason' => $reason,
            ]);
            $this->events->record($intent->project_id, $intent->environment, 'refund.created', $refund->id, self::presentRefund($refund));

            return [$refund, $intent->attempts()->where('status', 'succeeded')->latest()->firstOrFail()];
        });

        // 2) Provider call without locks.
        $adapter = $this->registry->for(Provider::findOrFail($attempt->provider_key), $refund->environment);
        $result = $adapter->refund($refund, $attempt);

        // 3) Settle.
        return DB::transaction(function () use ($refund, $result) {
            $refund = Refund::lockForUpdate()->findOrFail($refund->id);
            $intent = PaymentIntent::lockForUpdate()->findOrFail($refund->payment_intent_id);
            $refund->provider_reference = $result->providerReference;

            if ($result->status === 'succeeded') {
                $refund->status = 'succeeded';
                $refund->save();
                $next = $intent->amount_refunded >= $intent->amount ? S::Refunded : S::PartiallyRefunded;
                $this->transition($intent, $next);
                $intent->save();
                $this->ledger->post("refund:{$refund->id}", "Refund {$refund->id} of {$intent->id}", [
                    ['account' => $this->ledger->account('merchant_payable', $intent->project_id, $intent->environment, $intent->currency), 'direction' => 'debit', 'amount' => $refund->amount],
                    ['account' => $this->ledger->account('provider_clearing', $intent->provider_key, $intent->environment, $intent->currency), 'direction' => 'credit', 'amount' => $refund->amount],
                ], 'refund', $refund->id);
                $this->events->record($intent->project_id, $intent->environment, 'refund.completed', $refund->id, self::presentRefund($refund));
            } elseif ($result->status === 'failed') {
                $refund->status = 'failed';
                $refund->save();
                $intent->amount_refunded -= $refund->amount;    // release reservation
                $intent->save();
                $this->events->record($intent->project_id, $intent->environment, 'refund.failed', $refund->id, self::presentRefund($refund));
            } else {
                $refund->save();                                // stays pending; resolved by reconciliation
            }

            return $refund;
        });
    }

    private function transition(PaymentIntent $intent, S $next): void
    {
        if (! $intent->status->canTransitionTo($next)) {
            throw ApiException::state('invalid_state_transition', "Cannot move payment from {$intent->status->value} to {$next->value}.");
        }
        $intent->status = $next;
    }

    /**
     * Shared lifecycle vocabulary for institutional clients (TAIFA integration contract §14).
     * `status` stays unchanged for existing integrations; `lifecycle_state` is the cross-system name.
     */
    public static function lifecycleState(S $s): string
    {
        return match ($s) {
            S::RequiresPaymentMethod => 'REQUIRES_PAYMENT_METHOD',
            S::RequiresCustomerAction => 'REQUIRES_AUTHORISATION',
            S::Processing, S::Authorized => 'PROCESSING',
            S::UnknownOutcome, S::ReconciliationRequired => 'PENDING_CONFIRMATION',
            S::Succeeded => 'SUCCEEDED',
            S::Failed => 'FAILED',
            S::Canceled => 'CANCELLED',
            S::Expired => 'EXPIRED',
            S::Refunded => 'REFUNDED',
            S::PartiallyRefunded => 'PARTIALLY_REFUNDED',
            S::Reversed => 'REVERSED',
            S::Disputed => 'DISPUTED',
        };
    }

    /** Settlement is tracked separately from payment status: a paid order is not yet a settled merchant. */
    private static function settlementStatus(PaymentIntent $i, ?PaymentOrigin $o): ?string
    {
        if (! $o || ! in_array($i->status, [S::Succeeded, S::PartiallyRefunded, S::Refunded], true)) {
            return null;
        }
        if (! $o->settlement_id) {
            return 'unsettled';
        }

        return Settlement::whereKey($o->settlement_id)->value('status') ?? 'unsettled';
    }

    public static function present(PaymentIntent $i, ?array $nextAction = null, bool $withSecret = false): array
    {
        $origin = $i->relationLoaded('origin') ? $i->origin : $i->origin()->with('merchant')->first();

        return array_filter([
            'id' => $i->id,
            'object' => 'payment_intent',
            'amount' => $i->amount,
            'amount_refunded' => $i->amount_refunded,
            'currency' => $i->currency,
            'status' => $i->status->value,
            'lifecycle_state' => self::lifecycleState($i->status),
            'settlement_status' => self::settlementStatus($i, $origin),
            'origin' => $origin ? \App\Services\Institutions::presentOrigin($origin) : null,
            'livemode' => $i->environment === 'live',
            'payment_methods' => $i->allowed_methods,
            'payment_method' => $i->provider_key,
            'reference' => $i->reference,
            'description' => $i->description,
            'customer' => ['phone' => $i->customer_phone, 'email' => $i->customer_email],
            'fee' => $i->status === S::Succeeded || $i->succeeded_at ? $i->fee_amount : null,
            'last_error' => $i->failure_code ? ['code' => $i->failure_code, 'message' => $i->failure_message] : null,
            'next_action' => $nextAction,
            'client_secret' => $withSecret ? $i->client_secret : null,
            'metadata' => (object) ($i->metadata ?? []),
            'expires_at' => $i->expires_at?->getTimestamp(),
            'succeeded_at' => $i->succeeded_at?->getTimestamp(),
            'created' => $i->created_at?->getTimestamp(),
        ], fn ($v) => $v !== null);
    }

    public static function presentRefund(Refund $r): array
    {
        return [
            'id' => $r->id,
            'object' => 'refund',
            'payment_intent' => $r->payment_intent_id,
            'amount' => $r->amount,
            'currency' => $r->currency,
            'status' => $r->status,
            'reason' => $r->reason,
            'created' => $r->created_at?->getTimestamp(),
        ];
    }
}
