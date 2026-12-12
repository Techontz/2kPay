<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\InstitutionalClient;
use App\Models\LedgerEntry;
use App\Models\PaymentIntent;
use App\Services\Institutions;
use App\Services\Settlements;
use Illuminate\Support\Facades\DB;

/** TAIFA × 2kPay integration contract v1 (docs/taifa-integration). Sandbox only. */
class InstitutionalTest extends TwoKTestCase
{
    private string $taifa;
    private InstitutionalClient $client;

    protected function setUp(): void
    {
        parent::setUp();
        [$this->client, $this->taifa] = app(Institutions::class)->register([
            'code' => 'TAIFA', 'name' => 'TAIFA Super App', 'organization' => 'The Next Technology Company Limited',
        ]);
        $this->api('POST', '/v1/merchants', ['merchant_reference' => 'MERCHANT_001', 'name' => 'Mama Lishe', 'outlets' => ['TABLE_04']], $this->taifa)
            ->assertCreated();
    }

    private function intent(array $over = [], ?string $idem = null)
    {
        return $this->api('POST', '/v1/payment-intents', array_merge([
            'client_reference' => 'TAIFA', 'source_module' => 'TAIFA_EXPRESS', 'interaction_type' => 'QR_SCAN',
            'merchant_reference' => 'MERCHANT_001', 'outlet_reference' => 'TABLE_04', 'order_reference' => 'INV_1024',
            'amount' => 70000, 'currency' => 'TZS',
        ], $over), $this->taifa, $idem ?? 'idem-'.uniqid());
    }

    public function test_registration_creates_a_scoped_sandbox_client(): void
    {
        $this->assertStringStartsWith('sk_test_', $this->taifa);
        $this->api('GET', '/v1/institution', [], $this->taifa)->assertOk()
            ->assertJsonPath('code', 'TAIFA')->assertJsonPath('organization', 'The Next Technology Company Limited')
            ->assertJsonPath('live_status', 'sandbox')->assertJsonPath('default_currency', 'TZS');
        [$again, $secret] = app(Institutions::class)->register(['code' => 'TAIFA', 'name' => 'x', 'organization' => 'y']);
        $this->assertSame($this->client->id, $again->id);
        $this->assertNull($secret);                                     // never re-issues silently
        $this->expectExceptionMessage('not approved for live');
        app(Institutions::class)->issueKey($this->client, 'live', 'live');
    }

    public function test_scan_and_pay_guest_flow_with_provider_detection(): void
    {
        $pi = $this->intent()->assertCreated()
            ->assertJsonPath('origin.source_module', 'TAIFA_EXPRESS')->assertJsonPath('origin.interaction_type', 'QR_SCAN')
            ->assertJsonPath('origin.merchant_reference', 'MERCHANT_001')->assertJsonPath('reference', 'INV_1024')
            ->assertJsonPath('lifecycle_state', 'REQUIRES_PAYMENT_METHOD')->json();

        $this->api('POST', '/v1/payment-methods/detect-provider', ['phone' => '0754 123 456'], $this->taifa)->assertOk()
            ->assertJsonPath('phone', '+255754123456')->assertJsonPath('provider.id', 'mpesa_tz')
            ->assertJsonPath('definitive', false)->assertJsonPath('requires_confirmation', true);

        $this->api('POST', "/v1/payment-intents/{$pi['id']}/confirm", ['payment_method' => 'mpesa_tz', 'phone' => '0754123456'], $this->taifa, 'c1')
            ->assertOk()->assertJsonPath('lifecycle_state', 'REQUIRES_AUTHORISATION')->assertJsonPath('next_action.type', 'mobile_money_prompt');
        $this->simulate($pi['id'], 'succeeded')->assertStatus(404);   // another client's key cannot touch it
        $this->api('POST', "/v1/sandbox/payment-intents/{$pi['id']}/simulate", ['outcome' => 'succeeded'], $this->taifa)->assertOk()
            ->assertJsonPath('lifecycle_state', 'SUCCEEDED')->assertJsonPath('settlement_status', 'unsettled');

        $types = Event::where('object_id', $pi['id'])->pluck('type')->all();
        $this->assertEqualsCanonicalizing(['payment.created', 'payment.processing', 'payment.requires_action', 'payment.succeeded'], $types);
    }

    public function test_rescanning_the_same_bill_never_creates_a_second_charge(): void
    {
        $a = $this->intent()->assertCreated()->json('id');
        $this->intent()->assertOk()->assertJsonPath('id', $a);                       // same open order → same intent
        $this->intent(['amount' => 71000])->assertStatus(409)->assertJsonPath('error.code', 'order_amount_changed');

        $this->api('POST', "/v1/payment-intents/{$a}/confirm", ['payment_method' => 'mpesa_tz', 'phone' => '0754123456'], $this->taifa, 'c1')->assertOk();
        $this->api('POST', "/v1/payment-intents/{$a}/confirm", ['payment_method' => 'airtel_money_tz', 'phone' => '0784123456'], $this->taifa, 'c2')
            ->assertStatus(409)->assertJsonPath('error.code', 'payment_in_progress');   // no second rail while pending
        $this->api('POST', "/v1/sandbox/payment-intents/{$a}/simulate", ['outcome' => 'succeeded'], $this->taifa)->assertOk();
        $this->intent()->assertStatus(409)->assertJsonPath('error.code', 'order_already_paid');
        $this->assertSame(1, PaymentIntent::count());
    }

    public function test_server_side_validation_of_merchant_client_and_limits(): void
    {
        $this->intent(['merchant_reference' => 'NOPE'])->assertStatus(400)->assertJsonPath('error.code', 'merchant_not_registered');
        $this->intent(['outlet_reference' => 'TABLE_99'])->assertStatus(400)->assertJsonPath('error.code', 'outlet_not_registered');
        $this->intent(['client_reference' => 'OTHER'])->assertStatus(403)->assertJsonPath('error.code', 'client_reference_mismatch');
        $this->intent(['amount' => 10_000_001])->assertStatus(400)->assertJsonPath('error.code', 'amount_over_limit');
        $this->intent(['interaction_type' => 'TELEPATHY'])->assertStatus(400);
        $this->intent(['source_module' => null])->assertStatus(400);
    }

    public function test_tap_and_pay_with_linked_accounts_and_ownership_checks(): void
    {
        $mm = $this->api('POST', '/v1/payment-instruments/link', ['customer_reference' => 'cus_neema', 'type' => 'mobile_money', 'phone' => '0714 555 218'], $this->taifa, 'l1')
            ->assertCreated()->assertJsonPath('provider', 'mixx_by_yas')->assertJsonPath('masked', '+255 714 ••• 218')
            ->assertJsonMissingPath('account_secret')->json();
        $card = $this->api('POST', '/v1/payment-instruments/link', ['customer_reference' => 'cus_neema', 'type' => 'card', 'card_token' => 'tok_sandbox_visa'], $this->taifa, 'l2')
            ->assertCreated()->assertJsonPath('masked', '•••• 4242')->assertJsonPath('brand', 'visa')->json();
        $this->api('POST', '/v1/payment-instruments/link', ['customer_reference' => 'cus_neema', 'type' => 'card', 'card_number' => '4242424242424242', 'cvv' => '123'], $this->taifa, 'l3')
            ->assertStatus(400)->assertJsonPath('error.code', 'raw_card_data_forbidden');
        $this->api('POST', '/v1/payment-instruments/link', ['customer_reference' => 'cus_neema', 'type' => 'bank_account'], $this->taifa, 'l4')
            ->assertStatus(403)->assertJsonPath('error.code', 'instrument_type_unavailable');
        $this->api('GET', '/v1/customers/cus_neema/payment-instruments', [], $this->taifa)->assertOk()->assertJsonCount(2, 'data');
        $this->api('GET', '/v1/customers/cus_other/payment-instruments', [], $this->taifa)->assertOk()->assertJsonCount(0, 'data');

        // Another customer's payment cannot use Neema's token.
        $other = $this->intent(['interaction_type' => 'TAP_PAY', 'source_module' => 'TAIFA_WALLET', 'order_reference' => 'INV_2', 'customer_reference' => 'cus_juma'])->json('id');
        $this->api('POST', "/v1/payment-intents/{$other}/confirm", ['payment_instrument_token' => $mm['id']], $this->taifa, 'c0')
            ->assertStatus(400)->assertJsonPath('error.code', 'payment_instrument_invalid');

        $pi = $this->intent(['interaction_type' => 'TAP_PAY', 'source_module' => 'TAIFA_WALLET', 'order_reference' => 'INV_3', 'customer_reference' => 'cus_neema'])->json('id');
        $this->api('POST', "/v1/payment-intents/{$pi}/confirm", ['payment_instrument_token' => $mm['id'], 'authorisation_reference' => 'faceid_abc'], $this->taifa, 'c1')
            ->assertOk()->assertJsonPath('payment_method', 'mixx_by_yas')->assertJsonPath('customer.phone', '+255714555218')
            ->assertJsonPath('origin.payment_instrument', $mm['id'])
            ->assertJsonPath('lifecycle_state', 'REQUIRES_AUTHORISATION');   // device auth is NOT provider authorisation

        $cardPi = $this->intent(['interaction_type' => 'TAP_PAY', 'source_module' => 'TAIFA_WALLET', 'order_reference' => 'INV_4', 'customer_reference' => 'cus_neema'])->json('id');
        $this->api('POST', "/v1/payment-intents/{$cardPi}/confirm", ['payment_instrument_token' => $card['id']], $this->taifa, 'c2')
            ->assertOk()->assertJsonPath('payment_method', 'card')->assertJsonPath('next_action.type', 'redirect');

        $this->api('POST', '/v1/payment-instruments/unlink', ['payment_instrument_token' => $mm['id'], 'customer_reference' => 'cus_juma'], $this->taifa, 'u0')->assertNotFound();
        $this->api('POST', '/v1/payment-instruments/unlink', ['payment_instrument_token' => $mm['id'], 'customer_reference' => 'cus_neema'], $this->taifa, 'u1')
            ->assertOk()->assertJsonPath('status', 'unlinked');
        $this->assertNull(DB::table('payment_instruments')->where('id', $mm['id'])->value('account_secret'));
    }

    public function test_clients_are_isolated_and_scopes_are_enforced(): void
    {
        // A normal merchant key cannot use institutional endpoints or see TAIFA data.
        $this->api('GET', '/v1/institution')->assertStatus(403)->assertJsonPath('error.code', 'institutional_client_required');
        $pi = $this->intent()->json('id');
        $this->api('GET', "/v1/payment-intents/{$pi}")->assertNotFound();

        // An institutional key with a narrowed scope list cannot write payments.
        $key = \App\Models\ApiKey::where('project_id', $this->client->project_id)->first();
        $key->update(['scopes' => ['payments:read']]);
        $this->intent(['order_reference' => 'X'])->assertStatus(403)->assertJsonPath('error.code', 'insufficient_scope');
    }

    public function test_cash_is_reported_but_never_becomes_an_electronic_payment(): void
    {
        $this->api('POST', '/v1/cash-reports', ['merchant_reference' => 'MERCHANT_001', 'order_reference' => 'INV_CASH', 'amount' => 15000,
            'currency' => 'TZS', 'confirmed_by' => 'cashier:amina'], $this->taifa, 'k1')->assertCreated()->assertJsonPath('electronic', false);
        $this->api('POST', '/v1/cash-reports', ['merchant_reference' => 'MERCHANT_001', 'order_reference' => 'INV_CASH', 'amount' => 15000,
            'currency' => 'TZS', 'confirmed_by' => 'cashier:amina'], $this->taifa, 'k2')->assertStatus(409);
        $this->assertSame(0, PaymentIntent::count());
        $this->assertSame(0, LedgerEntry::count());
    }

    public function test_settlement_is_separate_from_payment_and_keeps_the_ledger_balanced(): void
    {
        foreach (['A', 'B'] as $i => $ref) {
            $pi = $this->intent(['order_reference' => $ref, 'amount' => 10000 * ($i + 1)])->json('id');
            $this->api('POST', "/v1/payment-intents/{$pi}/confirm", ['payment_method' => 'mpesa_tz', 'phone' => '0754123456'], $this->taifa, "c{$i}");
            $this->api('POST', "/v1/sandbox/payment-intents/{$pi}/simulate", ['outcome' => 'succeeded'], $this->taifa)->assertOk();
        }
        $svc = app(Settlements::class);
        $batch = $svc->build($this->client, 'test');
        $this->assertCount(1, $batch);
        $s = $batch->first();
        $this->assertSame(30000, $s->gross_amount);
        $this->assertSame(450, $s->fee_amount);                                   // sandbox 1.5%
        $this->api('GET', "/v1/payment-intents/{$s->id}", [], $this->taifa)->assertNotFound();
        $this->api('GET', "/v1/settlements/{$s->id}", [], $this->taifa)->assertOk()->assertJsonPath('status', 'pending')->assertJsonPath('net_amount', 29550);

        $svc->complete($s, 'SBX-1');
        $this->api('GET', '/v1/settlements', [], $this->taifa)->assertOk()->assertJsonPath('data.0.status', 'completed');
        $this->assertCount(0, $svc->build($this->client, 'test'));                // nothing settled twice

        $tx = $this->api('GET', '/v1/transactions', [], $this->taifa)->assertOk()->json('data');
        $this->assertSame(['settlement', 'payment', 'payment'], array_column($tx, 'type'));
        $net = DB::table('ledger_entries')->selectRaw("SUM(CASE WHEN direction='debit' THEN amount ELSE -amount END) n")->value('n');
        $this->assertSame(0, (int) $net);
        // Events share a timestamp within a request, so compare as a set; order is carried by each event's own state.
        $this->assertEqualsCanonicalizing(['settlement.created', 'settlement.completed'], Event::where('object_id', $s->id)->pluck('type')->all());
    }

    public function test_wallet_balances_are_honestly_unavailable(): void
    {
        $this->api('GET', '/v1/wallets/w_1/balance', [], $this->taifa)->assertStatus(403)->assertJsonPath('error.code', 'capability_restricted');
    }

    public function test_staff_workspace_reports_taifa_activity(): void
    {
        $pi = $this->intent()->json('id');
        $this->api('POST', "/v1/payment-intents/{$pi}/confirm", ['payment_method' => 'mpesa_tz', 'phone' => '0754123456'], $this->taifa, 'c1');
        $this->api('POST', "/v1/sandbox/payment-intents/{$pi}/simulate", ['outcome' => 'succeeded'], $this->taifa)->assertOk();

        $staff = \App\Models\User::create(['name' => 'S', 'email' => 's@2kpay.test', 'password' => 'staff-password-1']);
        $staff->forceFill(['is_staff' => true])->save();
        $this->actingAs($this->user)->getJson('/admin/institutions')->assertNotFound();
        $this->actingAs($staff)->getJson("/admin/institutions/{$this->client->id}?env=test")->assertOk()
            ->assertJsonPath('totals.volume', 70000)->assertJsonPath('by_module.0.key', 'TAIFA_EXPRESS')
            ->assertJsonPath('by_interaction.0.key', 'QR_SCAN')->assertJsonPath('settlement.unsettled_net', 70000 - 1050);
    }
}
