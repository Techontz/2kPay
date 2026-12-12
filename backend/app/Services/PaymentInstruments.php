<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\PaymentInstrument;
use App\Models\PaymentIntent;
use App\Models\Project;
use App\Models\Provider;
use App\Support\TanzaniaPhone;

/**
 * Linked payment instruments (TAIFA Wallet carousel). The instrument id is the token the client stores;
 * the underlying number or partner token is encrypted here and never returned.
 *
 * What is real today:
 *  - Sandbox: mobile money accounts and two published sandbox card tokens can be linked and paid with.
 *  - Live: blocked until each provider's account-verification / tokenisation is contracted. Raw card
 *    numbers and CVVs are refused outright: cards can only arrive as an acquirer token.
 */
class PaymentInstruments
{
    /** Published sandbox card tokens (like a provider's test cards). Never accepted in live. */
    public const SANDBOX_CARDS = [
        'tok_sandbox_visa' => ['brand' => 'visa', 'last4' => '4242'],
        'tok_sandbox_mastercard' => ['brand' => 'mastercard', 'last4' => '4444'],
    ];

    private const RAW_CARD_FIELDS = ['number', 'card_number', 'pan', 'cvv', 'cvc', 'cvv2', 'card'];

    public function __construct(private readonly Payments $payments) {}

    public function link(Project $project, string $env, array $input): PaymentInstrument
    {
        foreach (self::RAW_CARD_FIELDS as $f) {
            if (array_key_exists($f, $input)) {
                throw ApiException::invalid('raw_card_data_forbidden',
                    'Never send card numbers or CVVs to 2kPay. Cards are linked with an acquirer token only.', $f);
            }
        }

        return match ($input['type']) {
            'mobile_money' => $this->linkMobileMoney($project, $env, $input),
            'card' => $this->linkCard($project, $env, $input),
            default => throw ApiException::forbidden('instrument_type_unavailable',
                'Bank account linking needs a contracted bank partner (for example NMB) and is not available yet.'),
        };
    }

    private function linkMobileMoney(Project $project, string $env, array $in): PaymentInstrument
    {
        $phone = TanzaniaPhone::normalize($in['phone'] ?? null)
            ?? throw ApiException::invalid('phone_invalid', 'A valid Tanzanian mobile number is required.', 'phone');
        $providerKey = $in['provider'] ?? TanzaniaPhone::suggestOperator($phone)
            ?? throw ApiException::invalid('provider_required', 'Could not detect the network for this number. Send provider.', 'provider');
        $this->assertEligible($project, $env, $providerKey, 'mobile_money');
        $this->assertVerifiable($env);

        $existing = PaymentInstrument::where('project_id', $project->id)->where('environment', $env)
            ->where('customer_reference', $in['customer_reference'])->where('status', 'active')
            ->where('provider_key', $providerKey)->get()
            ->first(fn (PaymentInstrument $i) => $i->account_secret === $phone);
        if ($existing) {
            return $existing;
        }

        return PaymentInstrument::create([
            'project_id' => $project->id,
            'environment' => $env,
            'customer_reference' => $in['customer_reference'],
            'type' => 'mobile_money',
            'provider_key' => $providerKey,
            'account_secret' => $phone,
            'masked' => substr($phone, 0, 4).' '.substr($phone, 4, 3).' ••• '.substr($phone, -3),
            'verification' => 'sandbox_verified',
        ]);
    }

    private function linkCard(Project $project, string $env, array $in): PaymentInstrument
    {
        $this->assertVerifiable($env);
        $card = self::SANDBOX_CARDS[$in['card_token'] ?? ''] ?? throw ApiException::invalid('card_token_invalid',
            'Unknown card token. In the sandbox use tok_sandbox_visa or tok_sandbox_mastercard.', 'card_token');
        $this->assertEligible($project, $env, 'card', 'card');

        return PaymentInstrument::create([
            'project_id' => $project->id,
            'environment' => $env,
            'customer_reference' => $in['customer_reference'],
            'type' => 'card',
            'provider_key' => 'card',
            'account_secret' => $in['card_token'],
            'masked' => '•••• '.$card['last4'],
            'brand' => $card['brand'],
            'exp_month' => 12,
            'exp_year' => (int) now()->addYears(4)->format('Y'),
            'verification' => 'sandbox_verified',
        ]);
    }

    /** Live linking needs each provider's verification / tokenisation service, which is not contracted yet. */
    private function assertVerifiable(string $env): void
    {
        if ($env === 'live') {
            throw ApiException::forbidden('instrument_verification_unavailable',
                'Linking accounts in live mode requires the provider\'s account verification or tokenisation service. Not yet available.');
        }
    }

    private function assertEligible(Project $project, string $env, string $providerKey, string $type): void
    {
        $p = $this->payments->eligibleMethods($project, $env)->firstWhere('key', $providerKey);
        if (! $p instanceof Provider || $p->method_type !== $type) {
            throw ApiException::invalid('payment_method_unavailable', "{$providerKey} is not enabled for this client.", 'provider');
        }
    }

    public function unlink(Project $project, string $env, string $token, string $customerRef): PaymentInstrument
    {
        $i = $this->find($project, $env, $token);
        if ($i->customer_reference !== $customerRef) {
            throw ApiException::notFound('payment_instrument', $token);   // never reveal another customer's token exists
        }
        $i->forceFill(['status' => 'unlinked', 'unlinked_at' => now(), 'account_secret' => null])->save();

        return $i;
    }

    public function find(Project $project, string $env, string $token): PaymentInstrument
    {
        return PaymentInstrument::where('project_id', $project->id)->where('environment', $env)->whereKey($token)->first()
            ?? throw ApiException::notFound('payment_instrument', $token);
    }

    /** Ownership, status and eligibility checks before a token can pay for an intent. */
    public function resolveForPayment(PaymentIntent $intent, string $token): PaymentInstrument
    {
        $i = PaymentInstrument::where('project_id', $intent->project_id)->where('environment', $intent->environment)->whereKey($token)->first();
        $customer = $intent->origin?->customer_reference;
        if (! $i || $customer === null || $i->customer_reference !== $customer) {
            throw ApiException::invalid('payment_instrument_invalid',
                'This payment instrument cannot be used for this payment. The payment needs the customer_reference the instrument was linked to.', 'payment_instrument_token');
        }
        if ($i->status !== 'active') {
            throw ApiException::state('payment_instrument_unlinked', 'This payment instrument has been unlinked.');
        }

        return $i;
    }

    public static function present(PaymentInstrument $i): array
    {
        return array_filter([
            'id' => $i->id,
            'object' => 'payment_instrument',
            'customer_reference' => $i->customer_reference,
            'type' => $i->type,
            'provider' => $i->provider_key,
            'provider_name' => $i->provider?->name,
            'masked' => $i->masked,
            'brand' => $i->brand,
            'exp_month' => $i->exp_month,
            'exp_year' => $i->exp_year,
            'status' => $i->status,
            'verification' => $i->verification,
            'livemode' => $i->environment === 'live',
            'created' => $i->created_at?->getTimestamp(),
        ], fn ($v) => $v !== null);
    }
}
