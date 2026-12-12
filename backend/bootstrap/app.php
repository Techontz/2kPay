<?php

use App\Exceptions\ApiException;
use App\Http\Middleware\AuthenticateApiKey;
use App\Http\Middleware\Idempotency;
use App\Http\Middleware\RequestContext;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        apiPrefix: '',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->prepend(\App\Http\Middleware\ViewerAddress::class);
        $middleware->alias([
            'twok.context' => RequestContext::class,
            'twok.key' => AuthenticateApiKey::class,
            'twok.idempotency' => Idempotency::class,
            'twok.staff' => \App\Http\Middleware\RequireStaff::class,
            'twok.scope' => \App\Http\Middleware\RequireScope::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $isApi = fn (Request $r) => $r->is('v1/*', 'dashboard/*', 'callbacks/*', 'admin/*', 'checkout/*') || $r->expectsJson();
        $exceptions->shouldRenderJsonWhen($isApi);

        $rid = fn (Request $r) => $r->attributes->get('request_id');
        $exceptions->render(fn (ApiException $e, Request $r) => response()->json($e->toArray($rid($r)), $e->status));

        $exceptions->render(function (ValidationException $e, Request $r) use ($isApi, $rid) {
            if (! $isApi($r)) {
                return null;
            }
            $field = array_key_first($e->errors());

            return response()->json((new ApiException('invalid_request_error', 'parameter_invalid', $e->errors()[$field][0], 400, $field))
                ->toArray($rid($r)) + ['errors' => $e->errors()], 400);
        });
        $exceptions->render(function (AuthenticationException $e, Request $r) use ($isApi, $rid) {
            return $isApi($r) ? response()->json(ApiException::auth('Authentication required.', 'unauthenticated')->toArray($rid($r)), 401) : null;
        });
        $exceptions->render(function (ModelNotFoundException|NotFoundHttpException $e, Request $r) use ($isApi, $rid) {
            return $isApi($r) ? response()->json((new ApiException('invalid_request_error', 'resource_missing', 'The requested resource does not exist.', 404))->toArray($rid($r)), 404) : null;
        });
        $exceptions->render(function (ThrottleRequestsException $e, Request $r) use ($isApi, $rid) {
            return $isApi($r) ? response()->json((new ApiException('rate_limit_error', 'rate_limited', 'Too many requests. Slow down and retry with backoff.', 429))->toArray($rid($r)), 429, $e->getHeaders()) : null;
        });
        $exceptions->render(function (Throwable $e, Request $r) use ($isApi, $rid) {
            if (! $isApi($r) || $e instanceof HttpExceptionInterface || config('app.debug')) {
                return null;
            }

            return response()->json((new ApiException('api_error', 'internal_error', 'Something went wrong on our side. It is safe to retry with the same Idempotency-Key.', 500))->toArray($rid($r)), 500);
        });
    })->create();
