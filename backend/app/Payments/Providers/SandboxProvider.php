<?php

namespace App\Payments\Providers;

use App\Models\PaymentAttempt;
use App\Models\PaymentIntent;
use App\Models\Provider;
use App\Models\Refund;
use App\Support\Id;
use Illuminate\Http\Request;

/**
 * Simulated provider for the sandbox. Behaves like a real asynchronous rail:
 * initiation returns pending, the outcome arrives later as a signed callback
 * (sent by the simulator endpoint), or immediately for magic test numbers.
 *
 * Magic customer phone endings (documented for developers):
 *   ...0002  → fails at initiation with insufficient_funds
 *   ...0003  → provider times out (unknown outcome)
 *   ...0004  → fails at initiation with provider_unavailable
 */
class SandboxProvider implements PaymentProvider
{
    public function __construct(private readonly Provider $provider) {}

    public function key(): string
    {
        return $this->provider->key;
    }

    public function initiate(PaymentIntent $intent, PaymentAttempt $attempt): ProviderResult
    {
        $ref = 'SBX'.strtoupper(substr(Id::make('x'), 2, 18));
        $suffix = substr((string) $attempt->customer_phone, -4);

        return match (true) {
            $suffix === '0002' => ProviderResult::failed($ref, 'insufficient_funds', 'The customer has insufficient funds.'),
            $suffix === '0003' => ProviderResult::unknown($ref, ['simulated' => 'timeout']),
            $suffix === '0004' => ProviderResult::failed($ref, 'provider_unavailable', 'The provider is temporarily unavailable.'),
            $this->provider->method_type === 'card' => ProviderResult::pending($ref, [
                'type' => 'redirect',
                'url' => url("/sandbox/3ds/{$attempt->id}"),
            ]),
            default => ProviderResult::pending($ref, [
                'type' => 'mobile_money_prompt',
                'message' => "Confirm the payment on {$this->provider->name} on your phone.",
            ]),
        };
    }

    public function queryStatus(PaymentAttempt $attempt): ProviderResult
    {
        // The sandbox has no hidden state: an unresolved attempt stays pending until simulated.
        return ProviderResult::pending((string) $attempt->provider_reference);
    }

    public function refund(Refund $refund, PaymentAttempt $attempt): ProviderResult
    {
        return ProviderResult::succeeded('SBXR'.strtoupper(substr(Id::make('x'), 2, 16)));
    }

    public function verifyCallback(Request $request): bool
    {
        $sig = (string) $request->header('X-Sandbox-Signature');

        return $sig !== '' && hash_equals(self::sign($request->getContent()), $sig);
    }

    public function parseCallback(Request $request): ProviderResult
    {
        $ref = (string) $request->input('provider_reference');

        return match ($request->input('outcome')) {
            'succeeded' => ProviderResult::succeeded($ref, $request->all()),
            'failed' => ProviderResult::failed($ref, (string) $request->input('failure_code', 'declined'),
                (string) $request->input('failure_message', 'The payment was declined.'), $request->all()),
            default => ProviderResult::unknown($ref, $request->all()),
        };
    }

    public static function sign(string $body): string
    {
        return hash_hmac('sha256', $body, (string) config('twok.sandbox_provider_secret'));
    }
}
