<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Admin panel routes: 2kPay staff only. Others get a 404 so the panel's existence isn't revealed. */
class RequireStaff
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->user()?->is_staff) {
            throw ApiException::notFound('route', $request->path());
        }

        return $next($request);
    }
}
