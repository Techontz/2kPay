<?php

namespace Tests\Feature;

class DashboardApiTest extends TwoKTestCase
{
    private function login(string $email = 'owner@duka.test', string $password = 'secret-password-1'): string
    {
        return $this->postJson('/dashboard/login', compact('email', 'password'))->assertOk()->json('token');
    }

    private function dash(string $method, string $uri, array $data = [], ?string $token = null)
    {
        return $this->json($method, $uri, $data, ['Authorization' => 'Bearer '.($token ?? $this->login())]);
    }

    public function test_register_create_project_and_receive_test_keys_once(): void
    {
        $res = $this->postJson('/dashboard/register', ['name' => 'Asha', 'email' => 'asha@dev.tz', 'password' => 'Str0ngPassw0rd'])
            ->assertCreated()->assertJsonStructure(['token', 'user' => ['organizations']]);
        $token = $res->json('token');
        $orgId = $res->json('user.organizations.0.id');

        $created = $this->dash('POST', '/dashboard/projects', ['organization_id' => $orgId, 'name' => 'Pharmacy app', 'platform' => 'mobile'], $token)
            ->assertCreated()->json();
        $this->assertStringStartsWith('sk_test_', $created['test_keys']['secret']);
        $this->assertStringStartsWith('pk_test_', $created['test_keys']['publishable']);

        $keys = $this->dash('GET', "/dashboard/projects/{$created['project']['id']}/keys", [], $token)->assertOk()->json('data');
        $this->assertCount(2, $keys);
        foreach ($keys as $k) {
            $this->assertArrayNotHasKey('secret', $k);
            $this->assertStringContainsString('••••', $k['redacted']);
        }
    }

    public function test_wrong_password_and_validation(): void
    {
        $this->postJson('/dashboard/login', ['email' => 'owner@duka.test', 'password' => 'wrong'])->assertStatus(401)
            ->assertJsonPath('error.code', 'invalid_credentials');
        $this->postJson('/dashboard/register', ['name' => 'x', 'email' => 'bad', 'password' => 'short'])->assertStatus(400);
    }

    public function test_users_cannot_see_other_tenants_projects(): void
    {
        [$other] = $this->makeTenant('intruder@x.test');
        $token = $this->login('intruder@x.test');
        $this->dash('GET', "/dashboard/projects/{$this->project->id}", [], $token)->assertStatus(404);
        $this->dash('GET', "/dashboard/projects/{$this->project->id}/payments", [], $token)->assertStatus(404);
    }

    public function test_live_keys_require_approval_and_rotation_keeps_grace(): void
    {
        $token = $this->login();
        $pid = $this->project->id;
        $this->dash('POST', "/dashboard/projects/{$pid}/keys", ['environment' => 'live', 'type' => 'secret'], $token)
            ->assertStatus(403)->assertJsonPath('error.code', 'live_not_approved');

        $keyId = $this->dash('GET', "/dashboard/projects/{$pid}/keys", [], $token)->json('data.0.id');
        $rot = $this->dash('POST', "/dashboard/projects/{$pid}/keys/{$keyId}/rotate", ['grace_hours' => 1], $token)->assertCreated();
        $this->assertNotNull($rot->json('key.secret'));
        $this->assertNotNull($rot->json('previous.expires_at'));
    }

    public function test_webhook_registration_blocks_private_addresses(): void
    {
        $token = $this->login();
        $pid = $this->project->id;
        foreach (['https://127.0.0.1/hook', 'https://10.0.0.5/hook', 'https://169.254.169.254/latest', 'http://example.com/hook'] as $url) {
            $this->dash('POST', "/dashboard/projects/{$pid}/webhooks", ['url' => $url, 'environment' => 'test'], $token)->assertStatus(400);
        }
    }

    public function test_payments_listing_detail_and_summary(): void
    {
        $pi = $this->createIntent(['reference' => 'ORDER-9001']);
        $this->confirm($pi['id']);
        $this->simulate($pi['id'], 'succeeded');
        $failed = $this->createIntent(['reference' => 'ORDER-9002']);
        $this->confirm($failed['id']);
        $this->simulate($failed['id'], 'failed');

        $token = $this->login();
        $pid = $this->project->id;
        $this->dash('GET', "/dashboard/projects/{$pid}/payments?q=9001", [], $token)->assertOk()->assertJsonCount(1, 'data');
        $this->dash('GET', "/dashboard/projects/{$pid}/payments/{$pi['id']}", [], $token)->assertOk()
            ->assertJsonCount(1, 'attempts')->assertJsonPath('events.3.type', 'payment.succeeded');

        $sum = $this->dash('GET', "/dashboard/projects/{$pid}/summary?days=7", [], $token)->assertOk()->json();
        $this->assertSame(25000, $sum['totals']['volume']);
        $this->assertSame(1, $sum['totals']['succeeded']);
        $this->assertSame(1, $sum['totals']['failed']);
        $this->assertSame(375, $sum['totals']['fees']);
        $this->assertCount(7, $sum['series']);
        $this->assertEquals(0.5, collect($sum['by_payment_method'])->firstWhere('payment_method', 'mpesa_tz')['success_rate']);

        $show = $this->dash('GET', "/dashboard/projects/{$pid}", [], $token)->json('project.go_live_checklist');
        $this->assertTrue(collect($show)->firstWhere('key', 'successful_payment')['done']);
    }

    public function test_catalogue_never_claims_live_availability(): void
    {
        $cat = $this->getJson('/dashboard/catalogue')->assertOk()->json();
        $this->assertNotEmpty($cat['services']);
        foreach ($cat['payment_methods'] as $m) {
            $this->assertFalse($m['live_enabled'], "{$m['key']} must not be live without agreements");
        }
        $this->assertNotContains('available', collect($cat['services'])->pluck('status')->all());
    }
}
