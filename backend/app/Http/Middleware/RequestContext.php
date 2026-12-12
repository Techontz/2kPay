<?php

namespace App\Http\Middleware;

use App\Models\ApiRequestLog;
use App\Support\Id;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/** Assigns a request id, adds API version headers and records a request log row for the dashboard. */
class RequestContext
{
    public function handle(Request $request, Closure $next): Response
    {
        $start = hrtime(true);
        $requestId = Id::make('req');
        $request->attributes->set('request_id', $requestId);

        $response = $next($request);
        $response->headers->set('Request-Id', $requestId);
        $response->headers->set('2K-Version', 'v1');

        if ($project = $request->attributes->get('project')) {
            try {
                $body = json_decode((string) $response->getContent(), true);
                ApiRequestLog::create([
                    'request_id' => $requestId,
                    'project_id' => $project->id,
                    'environment' => $request->attributes->get('environment'),
                    'method' => $request->method(),
                    'path' => '/'.$request->path(),
                    'status' => $response->getStatusCode(),
                    'duration_ms' => (int) ((hrtime(true) - $start) / 1e6),
                    'ip' => $request->ip(),
                    'error_code' => $body['error']['code'] ?? null,
                ]);
            } catch (Throwable $e) {
                report($e);                                     // logging must never break a payment
            }
        }

        return $response;
    }
}
