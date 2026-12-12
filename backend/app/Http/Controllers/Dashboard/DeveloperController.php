<?php

namespace App\Http\Controllers\Dashboard;

use App\Exceptions\ApiException;
use App\Models\ApiKey;
use App\Models\ApiRequestLog;
use App\Models\WebhookDelivery;
use App\Models\WebhookEndpoint;
use App\Services\ApiKeys;
use App\Services\Events;
use App\Support\Id;
use App\Support\UrlGuard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** API keys, webhooks and request logs (PDF §10, §32). */
class DeveloperController extends DashboardController
{
    public function __construct(private readonly ApiKeys $keys) {}

    public function keys(Request $r, string $projectId): array
    {
        $project = $this->project($r, $projectId);

        return ['data' => ApiKey::where('project_id', $project->id)->orderByDesc('created_at')->get()->map(fn ($k) => ApiKeys::present($k))];
    }

    public function createKey(Request $r, string $projectId): JsonResponse
    {
        $project = $this->project($r, $projectId, self::MANAGE);
        $data = $r->validate([
            'environment' => ['required', 'in:test,live'],
            'type' => ['required', 'in:secret,publishable,link'],
            'name' => ['sometimes', 'nullable', 'string', 'max:80'],
            'ip_allowlist' => ['sometimes', 'array', 'max:20'],
            'ip_allowlist.*' => ['string', 'max:64'],
        ]);
        if ($data['environment'] === 'live' && $project->live_status !== 'approved') {
            throw ApiException::forbidden('live_not_approved', 'Live keys are available once production access is approved.');
        }
        [$key, $plain] = $this->keys->issue($project, $data['environment'], $data['type'], $r->user()->id, $data['name'] ?? null, $data['ip_allowlist'] ?? []);

        return response()->json(['key' => ApiKeys::present($key, $plain)], 201);
    }

    /** Rotate: issue a replacement and expire the old key after a grace period (default 24h). */
    public function rotateKey(Request $r, string $projectId, string $keyId): JsonResponse
    {
        $project = $this->project($r, $projectId, self::MANAGE);
        $grace = (int) ($r->validate(['grace_hours' => ['sometimes', 'integer', 'min:0', 'max:168']])['grace_hours'] ?? 24);
        $old = ApiKey::where('project_id', $project->id)->whereNull('revoked_at')->findOrFail($keyId);

        [$new, $plain] = DB::transaction(function () use ($old, $project, $r, $grace) {
            $old->update(['expires_at' => now()->addHours($grace)]);

            return $this->keys->issue($project, $old->environment, $old->type, $r->user()->id, $old->name, $old->ip_allowlist ?? []);
        });

        return response()->json(['key' => ApiKeys::present($new, $plain), 'previous' => ApiKeys::present($old->fresh())], 201);
    }

    public function revokeKey(Request $r, string $projectId, string $keyId): array
    {
        $project = $this->project($r, $projectId, self::MANAGE);
        $key = ApiKey::where('project_id', $project->id)->findOrFail($keyId);
        $key->update(['revoked_at' => now()]);

        return ['key' => ApiKeys::present($key)];
    }

    public function webhooks(Request $r, string $projectId): array
    {
        $project = $this->project($r, $projectId);

        return ['data' => WebhookEndpoint::where('project_id', $project->id)->orderBy('created_at')->get()->map(fn ($w) => $this->presentWebhook($w))];
    }

    public function createWebhook(Request $r, string $projectId): JsonResponse
    {
        $project = $this->project($r, $projectId, self::MANAGE);
        $data = $r->validate([
            'url' => ['required', 'string', 'max:2048'],
            'environment' => ['required', 'in:test,live'],
            'events' => ['sometimes', 'array', 'min:1'],
            'events.*' => ['string', 'max:60'],
        ]);
        UrlGuard::assertDeliverable($data['url'], $data['environment']);
        $secret = 'whsec_'.Id::secret(24);
        $endpoint = WebhookEndpoint::create([
            'project_id' => $project->id,
            'environment' => $data['environment'],
            'url' => $data['url'],
            'secret' => $secret,
            'events' => $data['events'] ?? ['*'],
        ]);

        return response()->json(['webhook' => $this->presentWebhook($endpoint) + ['secret' => $secret]], 201);
    }

    public function deleteWebhook(Request $r, string $projectId, string $id): array
    {
        $project = $this->project($r, $projectId, self::MANAGE);
        WebhookEndpoint::where('project_id', $project->id)->findOrFail($id)->delete();

        return ['deleted' => true];
    }

    public function testWebhook(Request $r, string $projectId, string $id, Events $events): array
    {
        $project = $this->project($r, $projectId, self::MANAGE);
        $endpoint = WebhookEndpoint::where('project_id', $project->id)->findOrFail($id);
        $event = DB::transaction(fn () => $events->record($project->id, $endpoint->environment, 'webhook.test', $endpoint->id,
            ['object' => 'webhook_test', 'message' => 'This is a test event from 2kPay.']));

        return ['event' => Events::present($event)];
    }

    public function deliveries(Request $r, string $projectId): array
    {
        $project = $this->project($r, $projectId);
        $rows = WebhookDelivery::with('event')->whereHas('endpoint', fn ($q) => $q->where('project_id', $project->id))
            ->latest()->limit(100)->get();

        return ['data' => $rows->map(fn ($d) => [
            'id' => $d->id, 'event_id' => $d->event_id, 'event_type' => $d->event?->type, 'endpoint_id' => $d->webhook_endpoint_id,
            'status' => $d->status, 'attempts' => $d->attempts, 'last_response_code' => $d->last_response_code,
            'last_error' => $d->last_error, 'next_attempt_at' => $d->next_attempt_at?->toIso8601String(),
            'created_at' => $d->created_at?->toIso8601String(),
        ])];
    }

    public function logs(Request $r, string $projectId): array
    {
        $project = $this->project($r, $projectId);
        $rows = ApiRequestLog::where('project_id', $project->id)->where('environment', $this->env($r))
            ->when($r->query('errors_only'), fn ($q) => $q->where('status', '>=', 400))
            ->orderByDesc('id')->limit(100)->get();

        return ['data' => $rows->map(fn ($l) => $l->only(['request_id', 'method', 'path', 'status', 'duration_ms', 'error_code']) + ['created_at' => $l->created_at?->toIso8601String()])];
    }

    private function presentWebhook(WebhookEndpoint $w): array
    {
        return ['id' => $w->id, 'url' => $w->url, 'environment' => $w->environment, 'events' => $w->events, 'enabled' => $w->enabled,
            'created_at' => $w->created_at?->toIso8601String()];
    }
}
