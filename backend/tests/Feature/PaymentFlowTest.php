<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\LedgerTransaction;
use App\Models\PaymentAttempt;
use App\Payments\Providers\SandboxProvider;
use App\Services\Ledger;
use Illuminate\Support\Facades\DB;

class PaymentFlowTest extends TwoKTestCase
{
    public function test_successful_mobile_money_payment_end_to_end(): void
    {
        $pi = $this->createIntent();
        $this->assertSame('requires_payment_method', $pi['status']);
        $this->assertStringStartsWith('pi_', $pi['id']);
        $this->assertArrayHasKey('client_secret', $pi);

        $this->confirm($pi['id'])->assertOk()
            ->assertJsonPath('status', 'requires_customer_action')
            ->assertJsonPath('next_action.type', 'mobile_money_prompt')
            ->assertJsonPath('customer.phone', '+255754123456');

        $this->simulate($pi['id'], 'succeeded')->assertOk()
            ->assertJsonPath('status', 'succeeded')
            ->assertJsonPath('fee', 375);                       // 1.5% sandbox demo rate on 25,000

        $this->assertEqualsCanonicalizing(['payment.created', 'payment.processing', 'payment.requires_action', 'payment.succeeded'],
            Event::where('object_id', $pi['id'])->pluck('type')->all());

        // Ledger: clearing +25,000 / merchant payable +24,625 / fee revenue +375
        $ledger = app(Ledger::class);
        $this->assertSame(25000, $ledger->balance($ledger->account('provider_clearing', 'mpesa_tz', 'test', 'TZS')));
        $this->assertSame(24625, $ledger->balance($ledger->account('merchant_payable', $this->project->id, 'test', 'TZS')));
        $this->assertSame(375, $ledger->balance($ledger->account('fee_revenue', null, 'test', 'TZS')));
    }

    public function test_duplicate_provider_callbacks_do_not_double_post(): void
    {
        $pi = $this->createIntent();
        $this->confirm($pi['id'])->assertOk();
        $attempt = PaymentAttempt::where('payment_intent_id', $pi['id'])->firstOrFail();
        $body = json_encode(['outcome' => 'succeeded', 'provider_reference' => $attempt->provider_reference]);

        foreach ([1, 2, 3] as $_) {
            $this->call('POST', '/callbacks/mpesa_tz', [], [], [], [
                'CONTENT_TYPE' => 'application/json', 'HTTP_X_SANDBOX_SIGNATURE' => SandboxProvider::sign($body),
            ], $body)->assertOk();
        }

        $this->assertSame(1, LedgerTransaction::where('reference', "payment:{$pi['id']}")->count());
        $this->assertSame(1, Event::where('object_id', $pi['id'])->where('type', 'payment.succeeded')->count());
    }

    public function test_forged_callback_is_rejected_and_changes_nothing(): void
    {
        $pi = $this->createIntent();
        $this->confirm($pi['id'])->assertOk();
        $attempt = PaymentAttempt::where('payment_intent_id', $pi['id'])->firstOrFail();
        $body = json_encode(['outcome' => 'succeeded', 'provider_reference' => $attempt->provider_reference]);

        $this->call('POST', '/callbacks/mpesa_tz', [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_X_SANDBOX_SIGNATURE' => str_repeat('0', 64),
        ], $body)->assertStatus(401);

        $this->api('GET', "/v1/payment-intents/{$pi['id']}")->assertJsonPath('status', 'requires_customer_action');
        $this->assertSame(0, LedgerTransaction::count());
    }

    public function test_cannot_start_second_collection_while_one_is_open(): void
    {
        $pi = $this->createIntent();
        $this->confirm($pi['id'])->assertOk();
        $this->confirm($pi['id'], 'airtel_money_tz', '0784123456')->assertStatus(409)
            ->assertJsonPath('error.code', 'payment_in_progress');
    }

    public function test_failed_attempt_can_be_retried_with_another_method(): void
    {
        $pi = $this->createIntent();
        $this->confirm($pi['id'])->assertOk();
        $this->simulate($pi['id'], 'insufficient_funds')->assertOk()
            ->assertJsonPath('status', 'requires_payment_method')
            ->assertJsonPath('last_error.code', 'insufficient_funds');

        $this->confirm($pi['id'], 'airtel_money_tz', '0784123456')->assertOk()->assertJsonPath('payment_method', 'airtel_money_tz');
        $this->simulate($pi['id'], 'succeeded')->assertJsonPath('status', 'succeeded');
        $this->assertSame(2, PaymentAttempt::where('payment_intent_id', $pi['id'])->count());
    }

    public function test_provider_timeout_is_unknown_outcome_not_failure(): void
    {
        $pi = $this->createIntent();
        $this->confirm($pi['id'], 'mpesa_tz', '0754120003')->assertOk()->assertJsonPath('status', 'unknown_outcome');

        // Must not allow a new collection: the first may still complete.
        $this->confirm($pi['id'], 'airtel_money_tz', '0784123456')->assertStatus(409);

        // The late provider confirmation is still honoured.
        $this->simulate($pi['id'], 'succeeded')->assertJsonPath('status', 'succeeded');
    }

    public function test_initiation_failure_for_magic_number(): void
    {
        $pi = $this->createIntent();
        $this->confirm($pi['id'], 'mpesa_tz', '0754120002')->assertOk()
            ->assertJsonPath('status', 'requires_payment_method')
            ->assertJsonPath('last_error.code', 'insufficient_funds');
    }

    public function test_payment_method_must_be_allowed_and_phone_valid(): void
    {
        $pi = $this->createIntent(['payment_methods' => ['mpesa_tz']]);
        $this->confirm($pi['id'], 'airtel_money_tz')->assertStatus(400)->assertJsonPath('error.code', 'payment_method_not_allowed');
        $this->confirm($pi['id'], 'mpesa_tz', '12345')->assertStatus(400)->assertJsonPath('error.code', 'phone_invalid');
    }

    public function test_methods_without_sandbox_cannot_be_requested(): void
    {
        $this->api('POST', '/v1/payment-intents', ['amount' => 5000, 'currency' => 'TZS', 'payment_methods' => ['tpesa']], null, 'x1')
            ->assertStatus(400)->assertJsonPath('error.code', 'payment_method_unavailable');
    }

    public function test_cancel_only_before_collection(): void
    {
        $a = $this->createIntent();
        $this->api('POST', "/v1/payment-intents/{$a['id']}/cancel")->assertOk()->assertJsonPath('status', 'canceled');

        $b = $this->createIntent();
        $this->confirm($b['id'])->assertOk();
        $this->api('POST', "/v1/payment-intents/{$b['id']}/cancel")->assertStatus(409);
    }

    public function test_expired_intents(): void
    {
        $pi = $this->createIntent();
        DB::table('payment_intents')->where('id', $pi['id'])->update(['expires_at' => now()->subMinute()]);
        $this->artisan('twok:expire-payments')->assertSuccessful();
        $this->api('GET', "/v1/payment-intents/{$pi['id']}")->assertJsonPath('status', 'expired');
        $this->assertTrue(Event::where('object_id', $pi['id'])->where('type', 'payment.expired')->exists());
    }

    public function test_refunds_partial_full_and_over_refund(): void
    {
        $pi = $this->createIntent(['amount' => 10000]);
        $this->confirm($pi['id']);
        $this->simulate($pi['id'], 'succeeded');

        $this->api('POST', '/v1/refunds', ['payment_intent' => $pi['id'], 'amount' => 4000], null, 'r1')
            ->assertCreated()->assertJsonPath('status', 'succeeded');
        $this->api('GET', "/v1/payment-intents/{$pi['id']}")->assertJsonPath('status', 'partially_refunded')->assertJsonPath('amount_refunded', 4000);

        $this->api('POST', '/v1/refunds', ['payment_intent' => $pi['id'], 'amount' => 6001], null, 'r2')
            ->assertStatus(400)->assertJsonPath('error.code', 'amount_too_large');

        $this->api('POST', '/v1/refunds', ['payment_intent' => $pi['id']], null, 'r3')->assertCreated()->assertJsonPath('amount', 6000);
        $this->api('GET', "/v1/payment-intents/{$pi['id']}")->assertJsonPath('status', 'refunded');

        $ledger = app(Ledger::class);
        // 10,000 - 150 fee - 10,000 refunded = -150: merchant owes the retained fee.
        $this->assertSame(-150, $ledger->balance($ledger->account('merchant_payable', $this->project->id, 'test', 'TZS')));
        $this->assertSame(0, $ledger->balance($ledger->account('provider_clearing', 'mpesa_tz', 'test', 'TZS')));
    }

    public function test_cannot_refund_unpaid_payment(): void
    {
        $pi = $this->createIntent();
        $this->api('POST', '/v1/refunds', ['payment_intent' => $pi['id']], null, 'r1')->assertStatus(409);
    }

    public function test_sandbox_simulator_refuses_without_open_attempt(): void
    {
        $pi = $this->createIntent();
        $this->simulate($pi['id'], 'succeeded')->assertStatus(409)->assertJsonPath('error.code', 'no_open_attempt');
    }

    public function test_list_and_pagination(): void
    {
        foreach (range(1, 3) as $i) {
            $this->createIntent(['reference' => "R{$i}"]);
        }
        $page = $this->api('GET', '/v1/payment-intents?limit=2')->assertOk()->assertJsonPath('has_more', true)->json();
        $this->assertCount(2, $page['data']);
        $next = $this->api('GET', '/v1/payment-intents?limit=2&starting_after='.$page['data'][1]['id'])->json();
        $this->assertCount(1, $next['data']);
        $this->assertFalse($next['has_more']);
    }

    public function test_phone_lookup_is_only_a_hint(): void
    {
        $this->api('POST', '/v1/payment-methods/lookup', ['phone' => '0714 123 456'])->assertOk()
            ->assertJsonPath('phone', '+255714123456')
            ->assertJsonPath('suggested_payment_method', 'mixx_by_yas')
            ->assertJsonPath('definitive', false);
    }
}
