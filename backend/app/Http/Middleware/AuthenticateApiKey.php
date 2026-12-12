<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use App\Services\ApiKeys;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\IpUtils;
use Symfony\Component\HttpFoundation\Response;

/**
 * Authenticates the public API with a SECRET key:
 *   Authorization: Bearer sk_test_...   (or HTTP Basic with the key as username)
 * Publishable keys are rejected here; they are only for client-side checkout lookups.
 * Link keys (plk_) are accepted only on routes that opt in with twok.key:secret,link.
 */
class AuthenticateApiKey
{
    public function __construct(private readonly ApiKeys $keys) {}

    /** @param  string  ...$types  key types accepted on this route (default: secret only) */
    public function handle(Request $request, Closure $next, string ...$types): Response
    {
        $types = $types ?: ['secret'];
        $plain = $request->bearerToken() ?: $request->getUser();
        if (! $plain) {
            throw ApiException::auth('No API key provided. Use "Authorization: Bearer sk_test_...".', 'api_key_missing');
        }

        $key = $this->keys->find($plain);
        if (! $key || ! $key->isUsable()) {
            throw ApiException::auth('Invalid, expired or revoked API key.');
        }
        if (! in_array($key->type, $types, true)) {
            throw $key->type === 'link'
                ? ApiException::forbidden('insufficient_scope', 'Link keys can only create and read payment links.')
                : ApiException::forbidden('secret_key_required', 'This endpoint requires a secret key. Never use secret keys in apps or browsers.');
        }
        if ($key->ip_allowlist && ! IpUtils::checkIp((string) $request->ip(), $key->ip_allowlist)) {
            throw ApiException::forbidden('ip_not_allowed', 'Requests from this IP address are not allowed for this key.');
        }

        if (! $key->last_used_at || $key->last_used_at->lt(now()->subMinute())) {
            $key->forceFill(['last_used_at' => now()])->saveQuietly();
        }

        $request->attributes->set('api_key', $key);
        $request->attributes->set('project', $key->project);
        $request->attributes->set('environment', $key->environment);

        return $next($request);
    }
}
