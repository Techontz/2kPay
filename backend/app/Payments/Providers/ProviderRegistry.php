<?php

namespace App\Payments\Providers;

use App\Exceptions\ApiException;
use App\Models\Provider;

/**
 * Resolves the adapter for a provider in an environment and enforces activation gates (PDF §42):
 *  - test: only providers with a sandbox simulator.
 *  - live: only providers marked live_enabled (contract + licence + certification) AND with a real adapter class.
 */
class ProviderRegistry
{
    public function for(Provider $provider, string $environment): PaymentProvider
    {
        if ($environment === 'test') {
            if (! $provider->sandbox_available) {
                throw ApiException::state('payment_method_unavailable', "{$provider->name} has no sandbox yet (status: {$provider->status}).");
            }

            return new SandboxProvider($provider);
        }

        if (! $provider->live_enabled || ! $provider->adapter || ! class_exists($provider->adapter)) {
            throw ApiException::forbidden('payment_method_not_activated',
                "{$provider->name} is not activated for live payments. Live processing requires an approved partner agreement and certified integration.");
        }

        return app()->make($provider->adapter, ['provider' => $provider]);
    }
}
