<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Scoped API keys. Merchant keys carry ["*"] and keep full access; institutional keys (TAIFA) carry
 * an explicit list, so a leaked key can only do what it was issued for.
 */
class RequireScope
{
    public function handle(Request $request, Closure $next, string $scope): Response
    {
        $scopes = $request->attributes->get('api_key')?->scopes ?? [];
        if (! in_array('*', $scopes, true) && ! in_array($scope, $scopes, true)) {
            throw ApiException::forbidden('insufficient_scope', "This API key is missing the {$scope} scope.");
        }

        return $next($request);
    }
}
