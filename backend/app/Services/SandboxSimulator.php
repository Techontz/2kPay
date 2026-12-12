<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Http\Controllers\V1\CallbackController;
use App\Models\PaymentAttempt;
use App\Models\PaymentIntent;
use App\Payments\Providers\ProviderRegistry;
use App\Payments\Providers\SandboxProvider;
use Illuminate\Http\Request;

/**
 * Plays the provider's side in the sandbox: sends a signed callback for the open attempt,
 * through the same callback path a real provider uses. Never available for live payments.
 */
class SandboxSimulator
{
    public const OUTCOMES = ['succeeded', 'failed', 'insufficient_funds', 'timeout'];

    public function __construct(private readonly Payments $payments) {}

    public function resolve(PaymentIntent $intent, string $outcome): PaymentIntent
    {
        if ($intent->environment !== 'test') {
            throw ApiException::forbidden('sandbox_only', 'Simulation is only available for test payments.');
        }
        $attempt = PaymentAttempt::where('payment_intent_id', $intent->id)->whereIn('status', ['pending', 'unknown'])->latest()->first()
            ?? throw ApiException::state('no_open_attempt', 'Confirm the payment first; there is no collection in progress.');

        $payload = match ($outcome) {
            'succeeded' => ['outcome' => 'succeeded'],
            'failed' => ['outcome' => 'failed', 'failure_code' => 'declined', 'failure_message' => 'The customer declined the payment.'],
            'insufficient_funds' => ['outcome' => 'failed', 'failure_code' => 'insufficient_funds', 'failure_message' => 'The customer has insufficient funds.'],
            'timeout' => ['outcome' => 'timeout'],
        };
        $body = json_encode($payload + ['provider_reference' => $attempt->provider_reference]);
        $callback = Request::create("/callbacks/{$attempt->provider_key}", 'POST', server: [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_SANDBOX_SIGNATURE' => SandboxProvider::sign($body),
        ], content: $body);
        app(CallbackController::class)->handle($callback, $attempt->provider_key, app(ProviderRegistry::class), $this->payments);

        return $intent->fresh();
    }
}
