<?php

namespace App\Http\Controllers\V1;

use App\Http\Controllers\Controller;
use App\Models\PaymentAttempt;
use App\Models\Provider;
use App\Payments\Providers\ProviderRegistry;
use App\Services\Payments;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Inbound provider callbacks. Unauthenticated by API key; authenticated by the provider's own
 * verification (signature/IP/mTLS) inside its adapter. Unverified callbacks change nothing.
 */
class CallbackController extends Controller
{
    public function handle(Request $request, string $provider, ProviderRegistry $registry, Payments $payments): JsonResponse
    {
        $model = Provider::find($provider);
        if (! $model) {
            return response()->json(['received' => false], 404);
        }

        $ref = (string) $request->input('provider_reference');
        $attempt = $ref !== '' ? PaymentAttempt::with('paymentIntent')->where('provider_key', $provider)->where('provider_reference', $ref)->first() : null;
        if (! $attempt) {
            return response()->json(['received' => false, 'error' => 'unknown_reference'], 404);
        }

        $adapter = $registry->for($model, $attempt->paymentIntent->environment);
        if (! $adapter->verifyCallback($request)) {
            return response()->json(['received' => false, 'error' => 'invalid_signature'], 401);
        }

        $payments->applyOutcome($attempt, $adapter->parseCallback($request));

        return response()->json(['received' => true]);
    }
}
