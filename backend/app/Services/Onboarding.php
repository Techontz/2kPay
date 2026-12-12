<?php

namespace App\Services;

use App\Models\Organization;
use App\Models\Project;
use App\Models\Provider;
use App\Models\Service;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/** Account + first project creation. Sandbox needs no business documents (PDF §8). */
class Onboarding
{
    public function __construct(private readonly ApiKeys $keys) {}

    public function registerOrganization(User $user, string $orgName, string $type = 'individual'): Organization
    {
        $org = Organization::create(['name' => $orgName, 'type' => $type]);
        $org->users()->attach($user->id, ['role' => 'owner']);

        return $org;
    }

    /** Creates a project with every sandbox-capable method and service enabled, plus test keys. */
    public function createProject(Organization $org, array $data, ?int $userId = null): array
    {
        return DB::transaction(function () use ($org, $data, $userId) {
            $project = Project::create([
                'organization_id' => $org->id,
                'name' => $data['name'],
                'description' => $data['description'] ?? null,
                'platform' => $data['platform'] ?? 'web',
                'category' => $data['category'] ?? null,
                'countries' => $data['countries'] ?? ['TZ'],
                'currencies' => $data['currencies'] ?? ['TZS'],
            ]);

            $methods = $data['payment_methods'] ?? Provider::where('sandbox_available', true)->pluck('key')->all();
            $project->paymentMethods()->sync(collect($methods)->mapWithKeys(fn ($k) => [$k => ['enabled' => true]])->all());

            $services = $data['services'] ?? Service::where('sandbox_available', true)->pluck('key')->all();
            foreach ($services as $key) {
                $project->services()->attach($key, ['environment' => 'test', 'enabled' => true, 'activated_at' => now()]);
            }

            [, $secret] = $this->keys->issue($project, 'test', 'secret', $userId, 'Default test secret key');
            [, $publishable] = $this->keys->issue($project, 'test', 'publishable', $userId, 'Default test publishable key');

            return [$project, ['secret' => $secret, 'publishable' => $publishable]];
        });
    }
}
