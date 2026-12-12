<?php

namespace Tests\Feature;

use App\Models\ApiKey;
use App\Models\WebhookEndpoint;
use App\Services\ApiKeys;
use App\Services\Ledger;
use App\Support\WebhookSignature;
use Illuminate\Database\QueryException;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class SecurityAndIntegrityTest extends TwoKTestCase
{
    public function test_missing_invalid_publishable_and_revoked_keys(): void
    {
        $this->getJson('/v1/payment-intents')->assertStatus(401)->assertJsonPath('error.code', 'api_key_missing');
        $this->api('GET', '/v1/payment-intents', key: 'sk_test_nope')->assertStatus(401)->assertJsonPath('error.code', 'invalid_api_key');
        $this->api('GET', '/v1/payment-intents', key: $this->publishable)->assertStatus(403)->assertJsonPath('error.code', 'secret_key_required');

        ApiKey::where('hash', hash('sha256', $this->secret))->update(['revoked_at' => now()]);
        $this->api('GET', '/v1/payment-intents')->assertStatus(401);
    }

    public function test_secrets_are_stored_only_as_hashes(): void
    {
        $this->assertFalse(ApiKey::where('hash', $this->secret)->exists());
        $this->assertTrue(ApiKey::where('hash', hash('sha256', $this->secret))->exists());
        $this->assertDatabaseMissing('api_keys', ['prefix' => $this->secret]);
    }

    public function test_ip_allowlist(): void
    {
        [, $plain] = app(ApiKeys::class)->issue($this->project, 'test', 'secret', null, 'locked', ['10.9.9.9']);
        $this->api('GET', '/v1/payment-intents', key: $plain)->assertStatus(403)->assertJsonPath('error.code', 'ip_not_allowed');
    }

    public function test_tenant_isolation_between_projects(): void
    {
        $pi = $this->createIntent();
        [, , , $otherKeys] = $this->makeTenant('other@shop.test');

        $this->api('GET', "/v1/payment-intents/{$pi['id']}", key: $otherKeys['secret'])->assertStatus(404);
        $this->api('POST', "/v1/payment-intents/{$pi['id']}/confirm", ['payment_method' => 'mpesa_tz', 'phone' => '0754123456'], $otherKeys['secret'], 'k')->assertStatus(404);
        $this->assertCount(0, $this->api('GET', '/v1/payment-intents', key: $otherKeys['secret'])->json('data'));
    }

    public function test_idempotency_replay_conflict_and_required(): void
    {
        $body = ['amount' => 5000, 'currency' => 'TZS'];
        $this->api('POST', '/v1/payment-intents', $body)->assertStatus(400)->assertJsonPath('error.code', 'idempotency_key_missing');

        $first = $this->api('POST', '/v1/payment-intents', $body, null, 'order-77')->assertCreated();
        $again = $this->api('POST', '/v1/payment-intents', $body, null, 'order-77')->assertCreated()->assertHeader('Idempotent-Replayed', 'true');
        $this->assertSame($first->json('id'), $again->json('id'));
        $this->assertDatabaseCount('payment_intents', 1);

        $this->api('POST', '/v1/payment-intents', ['amount' => 9999, 'currency' => 'TZS'], null, 'order-77')
            ->assertStatus(422)->assertJsonPath('error.code', 'idempotency_key_reused');
    }

    public function test_live_mode_blocks_unactivated_providers(): void
    {
        $this->project->update(['live_status' => 'approved']);
        [, $live] = app(ApiKeys::class)->issue($this->project, 'live', 'secret');

        // No provider is live_enabled, so nothing can be offered in live mode.
        $this->api('POST', '/v1/payment-intents', ['amount' => 5000, 'currency' => 'TZS'], $live, 'live-1')
            ->assertStatus(400)->assertJsonPath('error.code', 'no_payment_methods');
        $this->api('POST', '/v1/sandbox/payment-intents/pi_x/simulate', ['outcome' => 'succeeded'], $live)->assertStatus(403);
    }

    public function test_ledger_rows_are_immutable(): void
    {
        $pi = $this->createIntent();
        $this->confirm($pi['id']);
        $this->simulate($pi['id'], 'succeeded');

        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('immutable');
        DB::table('ledger_entries')->update(['amount' => 1]);
    }

    public function test_database_rejects_unbalanced_ledger_transactions(): void
    {
        $ledger = app(Ledger::class);
        $a = $ledger->account('provider_clearing', 'mpesa_tz', 'test', 'TZS');
        $b = $ledger->account('fee_revenue', null, 'test', 'TZS');

        // Application guard
        try {
            $ledger->post('bad:1', 'bad', [
                ['account' => $a, 'direction' => 'debit', 'amount' => 100],
                ['account' => $b, 'direction' => 'credit', 'amount' => 90],
            ]);
            $this->fail('Unbalanced posting was accepted');
        } catch (\InvalidArgumentException) {
        }

        // Database guard (bypassing the application), checked at commit; force it now.
        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('unbalanced');
        DB::statement('SET CONSTRAINTS ALL IMMEDIATE');
        $tx = DB::table('ledger_transactions')->insertGetId(['reference' => 'raw:1', 'description' => 'raw']);
        DB::table('ledger_entries')->insert(['ledger_transaction_id' => $tx, 'ledger_account_id' => $a->id, 'direction' => 'debit', 'amount' => 100, 'currency' => 'TZS']);
    }

    public function test_one_open_attempt_enforced_by_database(): void
    {
        $pi = $this->createIntent();
        $this->confirm($pi['id']);

        $this->expectException(QueryException::class);
        DB::table('payment_attempts')->insert(['id' => 'pa_dup', 'payment_intent_id' => $pi['id'], 'provider_key' => 'airtel_money_tz', 'status' => 'pending',
            'created_at' => now(), 'updated_at' => now()]);
    }

    public function test_webhooks_are_signed_and_delivered(): void
    {
        config(['twok.webhooks.allow_private_test_urls' => true]);
        Http::fake(['hooks.duka.test/*' => Http::response('ok', 200)]);
        $secret = 'whsec_test_secret';
        WebhookEndpoint::create(['project_id' => $this->project->id, 'environment' => 'test',
            'url' => 'http://hooks.duka.test/2k', 'secret' => $secret, 'events' => ['payment.succeeded']]);

        $pi = $this->createIntent();
        $this->confirm($pi['id']);
        $this->simulate($pi['id'], 'succeeded');

        Http::assertSentCount(1);                                // payment.created was not subscribed
        Http::assertSent(function (HttpRequest $req) use ($secret, $pi) {
            $payload = json_decode($req->body(), true);

            return WebhookSignature::verify($secret, $req->body(), $req->header('2K-Signature')[0])
                && $payload['type'] === 'payment.succeeded'
                && $payload['data']['object']['id'] === $pi['id'];
        });
        $this->assertDatabaseHas('webhook_deliveries', ['status' => 'succeeded', 'attempts' => 1]);
    }

    public function test_failed_webhook_is_retried_then_dead_lettered(): void
    {
        config(['twok.webhooks.allow_private_test_urls' => true, 'twok.webhooks.max_attempts' => 3]);
        Http::fake(['*' => Http::response('nope', 500)]);
        WebhookEndpoint::create(['project_id' => $this->project->id, 'environment' => 'test',
            'url' => 'http://hooks.duka.test/2k', 'secret' => 's', 'events' => ['payment.created']]);

        $this->createIntent();                                    // sync queue runs retries immediately
        $this->assertDatabaseHas('webhook_deliveries', ['status' => 'dead', 'attempts' => 3, 'last_response_code' => 500]);
    }

    public function test_webhook_signature_rejects_old_or_tampered_payloads(): void
    {
        $h = WebhookSignature::header('s', '{"a":1}', 1_000_000);
        $this->assertTrue(WebhookSignature::verify('s', '{"a":1}', $h, 300, 1_000_100));
        $this->assertFalse(WebhookSignature::verify('s', '{"a":2}', $h, 300, 1_000_100));
        $this->assertFalse(WebhookSignature::verify('s', '{"a":1}', $h, 300, 1_000_400));
    }

    public function test_errors_have_a_consistent_shape_and_request_id(): void
    {
        $this->api('GET', '/v1/payment-intents/pi_missing')->assertStatus(404)
            ->assertJsonStructure(['error' => ['type', 'code', 'message', 'request_id']])
            ->assertHeader('Request-Id');
        $this->api('POST', '/v1/payment-intents', ['currency' => 'TZS'], null, 'v1')->assertStatus(400)
            ->assertJsonPath('error.code', 'parameter_invalid')->assertJsonPath('error.param', 'amount');
    }
}
