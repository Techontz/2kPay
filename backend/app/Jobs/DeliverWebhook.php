<?php

namespace App\Jobs;

use App\Exceptions\ApiException;
use App\Models\WebhookDelivery;
use App\Services\Events;
use App\Support\UrlGuard;
use App\Support\WebhookSignature;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Http;
use Throwable;

/** At-least-once delivery with exponential backoff and a dead-letter state. */
class DeliverWebhook implements ShouldQueue
{
    use Queueable;

    public int $tries = 1; // retries are scheduled explicitly so the backoff is visible in delivery logs

    public function __construct(public int $deliveryId) {}

    public function handle(): void
    {
        $delivery = WebhookDelivery::with(['event', 'endpoint'])->find($this->deliveryId);
        if (! $delivery || in_array($delivery->status, ['succeeded', 'dead'], true) || ! $delivery->endpoint?->enabled) {
            return;
        }

        $endpoint = $delivery->endpoint;
        $body = json_encode(Events::present($delivery->event), JSON_UNESCAPED_SLASHES);
        $delivery->attempts++;

        try {
            UrlGuard::assertDeliverable($endpoint->url, $endpoint->environment);
            $res = Http::timeout(config('twok.webhooks.timeout'))
                ->withoutRedirecting()
                ->withHeaders([
                    'Content-Type' => 'application/json',
                    'User-Agent' => '2kPay-Webhooks/1.0',
                    '2K-Signature' => WebhookSignature::header($endpoint->secret, $body),
                    '2K-Event-Id' => $delivery->event_id,
                ])
                ->withBody($body, 'application/json')
                ->post($endpoint->url);

            $delivery->last_response_code = $res->status();
            if ($res->successful()) {
                $delivery->status = 'succeeded';
                $delivery->last_error = null;
                $delivery->next_attempt_at = null;
                $delivery->save();

                return;
            }
            $delivery->last_error = 'HTTP '.$res->status();
        } catch (ApiException $e) {
            $delivery->last_error = $e->getMessage();
        } catch (Throwable $e) {
            $delivery->last_error = substr($e->getMessage(), 0, 500);
        }

        if ($delivery->attempts >= config('twok.webhooks.max_attempts')) {
            $delivery->status = 'dead';
            $delivery->next_attempt_at = null;
            $delivery->save();

            return;
        }

        $delay = min(2 ** $delivery->attempts * 30, 6 * 3600);   // 1m, 2m, 4m ... capped at 6h
        $delivery->status = 'failed';
        $delivery->next_attempt_at = now()->addSeconds($delay);
        $delivery->save();                                        // persist BEFORE scheduling the retry
        self::dispatch($delivery->id)->delay($delay);
    }
}
