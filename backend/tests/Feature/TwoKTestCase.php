<?php

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\Project;
use App\Models\User;
use App\Services\Onboarding;
use Database\Seeders\CatalogueSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

abstract class TwoKTestCase extends TestCase
{
    use RefreshDatabase;

    protected User $user;
    protected Organization $org;
    protected Project $project;
    protected string $secret;
    protected string $publishable;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CatalogueSeeder::class);
        [$this->user, $this->org, $this->project, $keys] = $this->makeTenant('owner@duka.test');
        $this->secret = $keys['secret'];
        $this->publishable = $keys['publishable'];
    }

    protected function makeTenant(string $email): array
    {
        $user = User::create(['name' => 'Test', 'email' => $email, 'password' => 'secret-password-1']);
        $onboarding = app(Onboarding::class);
        $org = $onboarding->registerOrganization($user, 'Org '.$email);
        [$project, $keys] = $onboarding->createProject($org, ['name' => 'Shop'], $user->id);

        return [$user, $org, $project, $keys];
    }

    protected function api(string $method, string $uri, array $data = [], ?string $key = null, ?string $idem = null): TestResponse
    {
        $headers = ['Authorization' => 'Bearer '.($key ?? $this->secret), 'Accept' => 'application/json'];
        if ($idem !== null) {
            $headers['Idempotency-Key'] = $idem;
        }

        return $this->json($method, $uri, $data, $headers);
    }

    protected function createIntent(array $overrides = [], ?string $key = null): array
    {
        return $this->api('POST', '/v1/payment-intents', array_merge(['amount' => 25000, 'currency' => 'TZS', 'reference' => 'ORDER-1'], $overrides),
            $key, 'idem-'.uniqid())->assertCreated()->json();
    }

    protected function confirm(string $id, string $method = 'mpesa_tz', string $phone = '0754123456'): TestResponse
    {
        return $this->api('POST', "/v1/payment-intents/{$id}/confirm", ['payment_method' => $method, 'phone' => $phone], null, 'conf-'.uniqid());
    }

    protected function simulate(string $id, string $outcome): TestResponse
    {
        return $this->api('POST', "/v1/sandbox/payment-intents/{$id}/simulate", ['outcome' => $outcome]);
    }
}
