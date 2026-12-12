<?php

namespace Tests\Feature;

use App\Models\CheckoutSession;
use App\Models\Event;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

class CheckoutTest extends TwoKTestCase
{
    private function dashboard(string $method, string $uri, array $data = [])
    {
        return $this->actingAs($this->user)->json($method, "/dashboard/projects/{$this->project->id}{$uri}", $data);
    }

    public function test_payment_link_is_paid_on_the_hosted_page_and_completes(): void
    {
        $link = $this->dashboard('POST', '/links', ['amount' => 12500, 'description' => 'Cake order', 'expires_in' => 3600])
            ->assertCreated()->assertJsonPath('link.source', 'link')->assertJsonPath('link.status', 'pending')->json('link');
        $this->assertStringEndsWith('/pay/'.$link['short_code'], $link['url']);

        $page = $this->getJson("/checkout/{$link['short_code']}")->assertOk()
            ->assertJsonPath('state', 'open')->assertJsonPath('amount', 12500)->assertJsonPath('livemode', false)->json();
        $this->assertArrayNotHasKey('metadata', $page);
        $this->assertNotEmpty($page['methods']);

        $this->postJson("/checkout/{$link['short_code']}/pay", ['payment_method' => 'mpesa_tz', 'phone' => '0754 123 456', 'name' => 'Asha'])
            ->assertOk()->assertJsonPath('state', 'awaiting_approval')->assertJsonPath('next_action.type', 'mobile_money_prompt');

        // A second attempt while the first waits for the customer is refused.
        $this->postJson("/checkout/{$link['short_code']}/pay", ['payment_method' => 'mpesa_tz', 'phone' => '0754123456'])
            ->assertStatus(409);

        $this->postJson("/checkout/{$link['short_code']}/sandbox", ['outcome' => 'succeeded'])->assertOk()
            ->assertJsonPath('state', 'paid')->assertJsonPath('amount_paid', 12500);

        $this->assertSame('completed', CheckoutSession::find($link['id'])->status);
        $this->assertTrue(Event::where('object_id', $link['id'])->where('type', 'checkout.session.completed')->exists());
        $this->postJson("/checkout/{$link['short_code']}/pay", ['payment_method' => 'mpesa_tz', 'phone' => '0754123456'])->assertStatus(409);
    }

    public function test_customer_can_retry_after_a_failed_attempt(): void
    {
        $code = $this->dashboard('POST', '/links', ['amount' => 5000])->json('link.short_code');

        $this->postJson("/checkout/{$code}/pay", ['payment_method' => 'mpesa_tz', 'phone' => '0754120002'])
            ->assertOk()->assertJsonPath('state', 'failed');
        $this->postJson("/checkout/{$code}/pay", ['payment_method' => 'mpesa_tz', 'phone' => '0754123456'])
            ->assertOk()->assertJsonPath('state', 'awaiting_approval');
    }

    public function test_custom_amount_must_stay_within_the_range(): void
    {
        $code = $this->dashboard('POST', '/links', ['allow_custom_amount' => true, 'min_amount' => 1000, 'max_amount' => 50000])
            ->assertCreated()->json('link.short_code');

        $this->postJson("/checkout/{$code}/pay", ['payment_method' => 'mpesa_tz', 'phone' => '0754123456', 'amount' => 999])
            ->assertStatus(400)->assertJsonPath('error.code', 'amount_out_of_range');
        $this->postJson("/checkout/{$code}/pay", ['payment_method' => 'mpesa_tz', 'phone' => '0754123456', 'amount' => 20000])
            ->assertOk();
    }

    public function test_required_custom_fields_are_enforced(): void
    {
        $code = $this->dashboard('POST', '/links', ['amount' => 5000, 'custom_fields' => [
            ['key' => 'delivery_address', 'label' => 'Delivery address', 'type' => 'textarea', 'required' => true],
        ]])->assertCreated()->json('link.short_code');

        $this->postJson("/checkout/{$code}/pay", ['payment_method' => 'mpesa_tz', 'phone' => '0754123456'])
            ->assertStatus(400)->assertJsonPath('error.code', 'field_required');
        $this->postJson("/checkout/{$code}/pay", ['payment_method' => 'mpesa_tz', 'phone' => '0754123456', 'fields' => ['delivery_address' => 'Mikocheni B']])
            ->assertOk();
    }

    public function test_expired_and_cancelled_links_refuse_payment(): void
    {
        $link = $this->dashboard('POST', '/links', ['amount' => 5000, 'expires_in' => 60])->json('link');
        CheckoutSession::whereKey($link['id'])->update(['expires_at' => now()->subMinute()]);
        $this->getJson("/checkout/{$link['short_code']}")->assertJsonPath('state', 'expired');
        $this->postJson("/checkout/{$link['short_code']}/pay", ['payment_method' => 'mpesa_tz', 'phone' => '0754123456'])->assertStatus(409);

        $other = $this->dashboard('POST', '/links', ['amount' => 5000])->json('link');
        $this->dashboard('POST', "/links/{$other['id']}/cancel")->assertOk()->assertJsonPath('link.status', 'cancelled');
        $this->getJson("/checkout/{$other['short_code']}")->assertJsonPath('state', 'cancelled');
    }

    public function test_line_items_must_add_up_to_the_amount(): void
    {
        $this->api('POST', '/v1/checkout-sessions', ['amount' => 10000, 'line_items' => [
            ['name' => 'Shirt', 'quantity' => 2, 'unit_price' => 4000],
        ]])->assertStatus(400)->assertJsonPath('error.code', 'line_items_mismatch');

        $this->api('POST', '/v1/checkout-sessions', ['amount' => 8000, 'line_items' => [
            ['name' => 'Shirt', 'quantity' => 2, 'unit_price' => 4000],
        ]])->assertCreated()->assertJsonPath('source', 'api')->assertJsonPath('line_items.0.name', 'Shirt');
    }

    public function test_link_keys_can_only_create_and_read_links(): void
    {
        $plain = $this->dashboard('POST', '/link-key')->assertCreated()->json('key.secret');
        $this->assertStringStartsWith('plk_test_', $plain);

        $this->api('POST', '/v1/checkout-sessions', ['amount' => 5000], $plain)->assertCreated()->assertJsonPath('source', 'link');
        $this->api('GET', '/v1/payment-intents', [], $plain)->assertStatus(403)->assertJsonPath('error.code', 'insufficient_scope');
        $this->api('POST', '/v1/refunds', ['payment_intent' => 'pi_x'], $plain)->assertStatus(403);

        // Regenerating revokes the old key at once.
        $this->dashboard('POST', '/link-key')->assertCreated();
        $this->api('GET', '/v1/checkout-sessions', [], $plain)->assertStatus(401);
    }

    public function test_other_tenants_cannot_see_links(): void
    {
        $id = $this->dashboard('POST', '/links', ['amount' => 5000])->json('link.id');
        [$other] = $this->makeTenant('other@shop.test');
        $this->actingAs($other)->getJson("/dashboard/projects/{$this->project->id}/links/{$id}")->assertNotFound();
    }

    public function test_profiles_brand_the_checkout(): void
    {
        Storage::fake('public');
        $profile = $this->dashboard('POST', '/profiles', [
            'name' => 'Kahawa Café', 'brand_color' => '#8a12ec', 'locale' => 'sw', 'collect_email' => true, 'is_default' => true,
        ])->assertCreated()->json('profile');
        $this->dashboard('POST', "/profiles/{$profile['id']}/logo", ['logo' => UploadedFile::fake()->image('logo.png', 200, 200)])
            ->assertOk()->assertJsonPath('profile.id', $profile['id']);

        $code = $this->dashboard('POST', '/links', ['amount' => 5000])->json('link.short_code');
        $page = $this->getJson("/checkout/{$code}")->assertOk()
            ->assertJsonPath('merchant.name', 'Kahawa Café')->assertJsonPath('merchant.locale', 'sw')
            ->assertJsonPath('merchant.collect_email', true)->json();
        $this->assertNotNull($page['merchant']['logo_url']);

        $this->postJson("/checkout/{$code}/pay", ['payment_method' => 'mpesa_tz', 'phone' => '0754123456'])
            ->assertStatus(400)->assertJsonPath('error.code', 'email_required');
    }

    public function test_dashboard_payment_request_pushes_a_prompt(): void
    {
        $id = $this->dashboard('POST', '/payment-requests', ['payment_method' => 'mpesa_tz', 'phone' => '0754123456', 'amount' => 7000, 'name' => 'Juma'])
            ->assertCreated()->assertJsonPath('payment.status', 'requires_customer_action')
            ->assertJsonPath('payment.metadata.customer_name', 'Juma')->json('payment.id');
        $this->dashboard('POST', "/payments/{$id}/simulate", ['outcome' => 'succeeded'])->assertOk()->assertJsonPath('payment.status', 'succeeded');
    }

    public function test_live_checkouts_cannot_be_simulated(): void
    {
        $s = CheckoutSession::create(['project_id' => $this->project->id, 'environment' => 'live', 'amount' => 5000, 'expires_at' => now()->addHour()]);
        $this->postJson("/checkout/{$s->short_code}/sandbox", ['outcome' => 'succeeded'])->assertForbidden();
    }
}
