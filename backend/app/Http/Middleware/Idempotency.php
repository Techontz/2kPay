<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use App\Models\IdempotencyKey;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Idempotency-Key support for POST requests (PDF §12, §45).
 *  - Same key + same body  → the original response is replayed (header Idempotent-Replayed: true).
 *  - Same key + different body → 422 idempotency_key_reused.
 *  - Same key while the first request is still running → 409 idempotency_key_in_use.
 * Required on endpoints that move money (payment intents, confirmations, refunds).
 */
class Idempotency
{
    public function handle(Request $request, Closure $next, string $required = 'optional'): Response
    {
        $key = $request->header('Idempotency-Key');
        if (! $key) {
            if ($required === 'required') {
                throw ApiException::invalid('idempotency_key_missing', 'This request requires an Idempotency-Key header.');
            }

            return $next($request);
        }
        if (strlen($key) > 255) {
            throw ApiException::invalid('idempotency_key_invalid', 'Idempotency-Key must be at most 255 characters.');
        }

        $project = $request->attributes->get('project');
        $env = $request->attributes->get('environment');
        $hash = hash('sha256', $request->method().' '.$request->path().' '.$request->getContent());

        // Atomic claim: INSERT ... ON CONFLICT DO NOTHING (no exception, so no aborted Postgres transaction).
        $claimed = IdempotencyKey::query()->insertOrIgnore([
            'project_id' => $project->id,
            'environment' => $env,
            'key' => $key,
            'method' => $request->method(),
            'path' => $request->path(),
            'request_hash' => $hash,
            'locked_until' => now()->addMinute(),
            'created_at' => now(),
            'updated_at' => now(),
        ]) === 1;
        $record = IdempotencyKey::where(['project_id' => $project->id, 'environment' => $env, 'key' => $key])->first();

        if (! $claimed) {
            $existing = $record;
            if ($existing->request_hash !== $hash) {
                throw new ApiException('idempotency_error', 'idempotency_key_reused',
                    'This Idempotency-Key was already used with different request parameters.', 422);
            }
            if ($existing->response_status === null) {
                if ($existing->locked_until?->isFuture()) {
                    throw ApiException::state('idempotency_key_in_use', 'A request with this Idempotency-Key is still being processed.');
                }
                $existing->update(['locked_until' => now()->addMinute()]);   // previous attempt crashed: retry
                $record = $existing;
            } else {
                return (new JsonResponse($existing->response_body, $existing->response_status))
                    ->header('Idempotent-Replayed', 'true');
            }
        }

        $response = $next($request);

        // Cache definitive answers. Server errors are not cached so the client can safely retry.
        if ($response->getStatusCode() < 500) {
            $record->update([
                'response_status' => $response->getStatusCode(),
                'response_body' => json_decode($response->getContent(), true),
                'locked_until' => null,
            ]);
        } else {
            $record->delete();
        }

        return $response;
    }
}
