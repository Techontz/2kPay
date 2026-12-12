<?php

namespace App\Services;

use App\Jobs\DeliverWebhook;
use App\Models\Event;
use App\Models\WebhookDelivery;
use App\Models\WebhookEndpoint;

/**
 * Event log + transactional outbox (PDF §32, §45).
 * Call inside the same DB transaction as the state change: the event and its pending deliveries
 * commit atomically with it, and delivery jobs are only dispatched after commit.
 */
class Events
{
    public function record(string $projectId, string $environment, string $type, string $objectId, array $object): Event
    {
        $event = Event::create([
            'project_id' => $projectId,
            'environment' => $environment,
            'type' => $type,
            'object_id' => $objectId,
            'payload' => ['object' => $object],
        ]);

        $endpoints = WebhookEndpoint::where('project_id', $projectId)
            ->where('environment', $environment)->where('enabled', true)->get()
            ->filter(fn (WebhookEndpoint $e) => $e->wants($type));

        foreach ($endpoints as $endpoint) {
            $delivery = WebhookDelivery::create([
                'event_id' => $event->id,
                'webhook_endpoint_id' => $endpoint->id,
                'status' => 'pending',
                'next_attempt_at' => now(),
            ]);
            DeliverWebhook::dispatch($delivery->id)->afterCommit();
        }

        return $event;
    }

    public static function present(Event $e): array
    {
        return [
            'id' => $e->id,
            'object' => 'event',
            'type' => $e->type,
            'livemode' => $e->environment === 'live',
            'created' => $e->created_at?->getTimestamp(),
            'data' => $e->payload,
        ];
    }
}
