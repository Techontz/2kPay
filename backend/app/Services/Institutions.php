<?php

namespace App\Services;

use App\Domain\Payments\PaymentStatus as S;
use App\Exceptions\ApiException;
use App\Models\ApiKey;
use App\Models\InstitutionalClient;
use App\Models\InstitutionalMerchant;
use App\Models\Organization;
use App\Models\PaymentIntent;
use App\Models\PaymentOrigin;
use App\Models\Project;
use Illuminate\Support\Facades\DB;

/**
 * Institutional clients (TAIFA first). The client's identity always comes from its API key,
 * never from anything it writes in a request body. Merchants, outlets, amounts and limits are
 * validated here on the server before a payment intent exists.
 */
class Institutions
{
    /** Scopes an institutional key can hold. '*' (legacy merchant keys) keeps every existing integration working. */
    public const SCOPES = [
        'payments:read', 'payments:write', 'refunds:read', 'refunds:write',
        'instruments:read', 'instruments:write', 'merchants:read', 'merchants:write',
        'transactions:read', 'settlements:read', 'cash:write', 'events:read',
    ];

    public const MODULES = [
        'TAIFA_EXPRESS', 'TAIFA_WALLET', 'WINGA_MARKETPLACE', 'FOOD', 'MOBILITY', 'BODA_TAXI', 'PUBLIC_TRANSPORT',
        'LOGISTICS', 'TAIFA_BOOK', 'EVENTS', 'TOURISM', 'BILLS', 'TOLLS', 'MERCHANT_SUBSCRIPTIONS', 'OTHER',
    ];

    public const INTERACTIONS = ['QR_SCAN', 'TAP_PAY', 'IN_APP_CHECKOUT', 'WALLET_PAYMENT', 'MOBILE_MONEY', 'CARD_PAYMENT', 'PAYMENT_LINK'];

    public function __construct(private readonly ApiKeys $keys) {}

    /**
     * Register (or return) an institutional client with its own organisation and project.
     *
     * @return array{0: InstitutionalClient, 1: ?string} client and, when newly created, a one-time test secret key
     */
    public function register(array $d): array
    {
        if ($existing = InstitutionalClient::where('code', $d['code'])->first()) {
            return [$existing, null];
        }

        return DB::transaction(function () use ($d) {
            $org = Organization::firstOrCreate(['name' => $d['organization']], ['type' => 'company']);
            $project = Project::create([
                'organization_id' => $org->id,
                'name' => $d['name'],
                'description' => 'Institutional client '.$d['code'],
                'platform' => 'other',
                'category' => 'Institutional',
                'countries' => [$d['country'] ?? 'TZ'],
                'currencies' => [$d['currency'] ?? 'TZS'],
            ]);
            $project->paymentMethods()->sync(\App\Models\Provider::where('sandbox_available', true)->pluck('key')
                ->mapWithKeys(fn ($k) => [$k => ['enabled' => true]])->all());

            $client = InstitutionalClient::create([
                'code' => $d['code'],
                'name' => $d['name'],
                'organization_id' => $org->id,
                'project_id' => $project->id,
                'category' => $d['category'] ?? 'enterprise',
                'integration_category' => $d['integration_category'] ?? 'first_party_api',
                'default_country' => $d['country'] ?? 'TZ',
                'default_currency' => $d['currency'] ?? 'TZS',
                'limits' => $d['limits'] ?? ['per_transaction_max' => 10_000_000, 'daily_max' => 500_000_000],
            ]);
            $secret = $this->issueKey($client, 'test', 'Institutional test key');

            return [$client, $secret];
        });
    }

    /** Issue a scoped server-to-server secret key. Returned once; only its hash is stored. */
    public function issueKey(InstitutionalClient $client, string $env, string $name, array $ipAllowlist = []): string
    {
        if ($env === 'live' && $client->live_status !== 'approved') {
            throw ApiException::forbidden('live_not_approved', "{$client->code} is not approved for live payments.");
        }
        [$key, $plain] = $this->keys->issue($client->project, $env, 'secret', null, $name, $ipAllowlist);
        $key->forceFill(['scopes' => self::SCOPES])->save();

        return $plain;
    }

    public static function forProject(Project $project): ?InstitutionalClient
    {
        return InstitutionalClient::where('project_id', $project->id)->first();
    }

    public static function forKey(ApiKey $key): ?InstitutionalClient
    {
        return self::forProject($key->project);
    }

    /** Validation rules for the origin block of an institutional payment intent. */
    public static function originRules(): array
    {
        return [
            'source_module' => ['required', 'string', 'in:'.implode(',', self::MODULES)],
            'interaction_type' => ['required', 'string', 'in:'.implode(',', self::INTERACTIONS)],
            'merchant_reference' => ['required', 'string', 'max:80'],
            'outlet_reference' => ['sometimes', 'nullable', 'string', 'max:80'],
            'order_reference' => ['required', 'string', 'max:120'],
            'customer_reference' => ['sometimes', 'nullable', 'string', 'max:120'],
            'client_reference' => ['sometimes', 'nullable', 'string', 'max:30'],
        ];
    }

    public function merchant(InstitutionalClient $client, string $env, string $reference, ?string $outlet = null): InstitutionalMerchant
    {
        $m = InstitutionalMerchant::where('institutional_client_id', $client->id)->where('environment', $env)
            ->where('merchant_reference', $reference)->first()
            ?? throw ApiException::invalid('merchant_not_registered', "Merchant {$reference} is not registered for {$client->code}.", 'merchant_reference');
        if ($m->status !== 'active') {
            throw ApiException::forbidden('merchant_suspended', "Merchant {$reference} cannot take payments.");
        }
        if ($outlet !== null && $m->outlets && ! in_array($outlet, $m->outlets, true)) {
            throw ApiException::invalid('outlet_not_registered', "Outlet {$outlet} does not belong to {$reference}.", 'outlet_reference');
        }

        return $m;
    }

    /**
     * Server-side checks before an institutional intent is created. Returns an existing open intent for the same
     * order (QR rescans, double taps, retries after a timeout) instead of creating a second one.
     */
    public function precheck(InstitutionalClient $client, string $env, array $d): array
    {
        if (isset($d['client_reference']) && strcasecmp($d['client_reference'], $client->code) !== 0) {
            throw ApiException::forbidden('client_reference_mismatch', 'client_reference does not match the client this API key belongs to.');
        }
        if (isset($d['currency']) && strtoupper($d['currency']) !== $client->default_currency) {
            throw ApiException::invalid('currency_not_supported', "{$client->code} payments are in {$client->default_currency}.", 'currency');
        }
        $merchant = $this->merchant($client, $env, $d['merchant_reference'], $d['outlet_reference'] ?? null);

        $amount = (int) $d['amount'];
        $max = (int) ($client->limits['per_transaction_max'] ?? PHP_INT_MAX);
        if ($amount > $max) {
            throw ApiException::invalid('amount_over_limit', "Payments for {$client->code} are limited to {$max} {$client->default_currency} each.", 'amount');
        }
        $today = PaymentIntent::where('project_id', $client->project_id)->where('environment', $env)
            ->where('created_at', '>=', now()->startOfDay())
            ->whereIn('status', [S::Succeeded->value, S::Processing->value, S::RequiresCustomerAction->value, S::UnknownOutcome->value, S::PartiallyRefunded->value])
            ->sum('amount');
        if ($today + $amount > (int) ($client->limits['daily_max'] ?? PHP_INT_MAX)) {
            throw ApiException::forbidden('daily_limit_reached', "{$client->code} has reached its daily payment limit.");
        }

        $existing = PaymentIntent::query()->join('payment_origins as o', 'o.payment_intent_id', '=', 'payment_intents.id')
            ->where('o.institutional_client_id', $client->id)->where('o.institutional_merchant_id', $merchant->id)
            ->where('o.order_reference', $d['order_reference'])->where('payment_intents.environment', $env)
            ->whereNotIn('payment_intents.status', [S::Failed->value, S::Canceled->value, S::Expired->value])
            ->select('payment_intents.*')->latest('payment_intents.created_at')->first();
        if ($existing) {
            if (in_array($existing->status, [S::Succeeded, S::PartiallyRefunded, S::Refunded], true)) {
                throw ApiException::state('order_already_paid', "Order {$d['order_reference']} is already paid ({$existing->id}).");
            }
            if ($existing->amount !== $amount) {
                throw ApiException::state('order_amount_changed',
                    "Order {$d['order_reference']} already has an open payment ({$existing->id}) for a different amount. Cancel it first.");
            }
        }

        return [$merchant, $existing];
    }

    public static function presentClient(InstitutionalClient $c): array
    {
        return [
            'id' => $c->id, 'object' => 'institutional_client', 'code' => $c->code, 'name' => $c->name,
            'organization' => $c->organization?->name, 'category' => $c->category, 'integration_category' => $c->integration_category,
            'default_country' => $c->default_country, 'default_currency' => $c->default_currency,
            'status' => $c->status, 'live_status' => $c->live_status, 'limits' => $c->limits,
            'rate_limit_per_minute' => $c->rate_limit_per_minute, 'project_id' => $c->project_id,
        ];
    }

    public static function presentOrigin(PaymentOrigin $o): array
    {
        return array_filter([
            'source_module' => $o->source_module,
            'interaction_type' => $o->interaction_type,
            'merchant_reference' => $o->merchant?->merchant_reference,
            'outlet_reference' => $o->outlet_reference,
            'order_reference' => $o->order_reference,
            'customer_reference' => $o->customer_reference,
            'payment_instrument' => $o->payment_instrument_id,
        ], fn ($v) => $v !== null);
    }

    public static function presentMerchant(InstitutionalMerchant $m): array
    {
        return [
            'id' => $m->id, 'object' => 'merchant', 'merchant_reference' => $m->merchant_reference, 'name' => $m->name,
            'status' => $m->status, 'outlets' => $m->outlets,
            'settlement_configured' => $m->settlement_config_reference !== null,
            'livemode' => $m->environment === 'live',
        ];
    }
}
