<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(\App\Payments\Providers\ProviderRegistry::class);
    }

    public function boot(): void
    {
        // Behind the Next.js proxy the request host is internal; generated URLs must use the public address.
        if ($this->app->environment('production')) {
            \Illuminate\Support\Facades\URL::forceRootUrl((string) config('app.url'));
            \Illuminate\Support\Facades\URL::forceScheme('https');
        }

        // Per API key (falls back to IP). Live keys get a higher ceiling than test keys.
        RateLimiter::for('twok-api', function (Request $r) {
            $key = $r->attributes->get('api_key');

            // Institutional clients (TAIFA) get the rate agreed at registration; merchants keep the defaults.
            $institution = $key ? \App\Models\InstitutionalClient::where('project_id', $key->project_id)->first() : null;
            $perMinute = $institution?->rate_limit_per_minute ?? ($key?->environment === 'live' ? 600 : 200);

            return Limit::perMinute($perMinute)->by($key?->id ?? $r->ip());
        });
        RateLimiter::for('twok-auth', fn (Request $r) => Limit::perMinute(10)->by($r->ip().'|'.strtolower((string) $r->input('email'))));
        RateLimiter::for('twok-callbacks', fn (Request $r) => Limit::perMinute(1200)->by($r->ip()));
        RateLimiter::for('twok-checkout', fn (Request $r) => Limit::perMinute(60)->by($r->ip().'|'.$r->route('code')));
    }
}
