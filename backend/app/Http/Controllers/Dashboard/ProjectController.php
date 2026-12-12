<?php

namespace App\Http\Controllers\Dashboard;

use App\Exceptions\ApiException;
use App\Models\ApiKey;
use App\Models\Project;
use App\Models\Provider;
use App\Models\Service;
use App\Services\Onboarding;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProjectController extends DashboardController
{
    public function catalogue(): array
    {
        return [
            'services' => Service::orderBy('sort')->get()->map(fn (Service $s) => [
                'key' => $s->key, 'name' => $s->name, 'description' => $s->description, 'status' => $s->status,
                'sandbox_available' => $s->sandbox_available, 'api_version' => $s->api_version,
                'pricing_model' => $s->pricing_model, 'regulatory_requirements' => $s->regulatory_requirements,
                'provider_dependencies' => $s->provider_dependencies, 'docs_path' => $s->docs_path,
            ]),
            'payment_methods' => Provider::orderBy('sort')->get()->map(fn (Provider $p) => self::presentProvider($p)),
        ];
    }

    public function index(Request $r): array
    {
        $orgIds = $r->user()->organizations()->pluck('organizations.id');

        return ['data' => Project::whereIn('organization_id', $orgIds)->orderBy('created_at')->get()->map(fn ($p) => $this->present($p))];
    }

    public function store(Request $r, Onboarding $onboarding): JsonResponse
    {
        $data = $r->validate([
            'organization_id' => ['required', 'string'],
            'name' => ['required', 'string', 'max:80'],
            'description' => ['sometimes', 'nullable', 'string', 'max:500'],
            'platform' => ['sometimes', 'in:web,mobile,pos,erp,other'],
            'category' => ['sometimes', 'nullable', 'string', 'max:60'],
            'currencies' => ['sometimes', 'array', 'min:1'],
            'currencies.*' => ['string', 'size:3'],
            'payment_methods' => ['sometimes', 'array'],
            'payment_methods.*' => ['string', 'exists:providers,key'],
            'services' => ['sometimes', 'array'],
            'services.*' => ['string', 'exists:services,key'],
        ]);
        $org = $this->organization($r, $data['organization_id']);
        [$project, $keys] = $onboarding->createProject($org, $data, $r->user()->id);

        // Test keys are shown once here; afterwards only redacted values are available.
        return response()->json(['project' => $this->present($project, true), 'test_keys' => $keys], 201);
    }

    public function show(Request $r, string $id): array
    {
        return ['project' => $this->present($this->project($r, $id), true)];
    }

    public function update(Request $r, string $id): array
    {
        $project = $this->project($r, $id, self::MANAGE);
        $data = $r->validate([
            'name' => ['sometimes', 'string', 'max:80'],
            'description' => ['sometimes', 'nullable', 'string', 'max:500'],
            'category' => ['sometimes', 'nullable', 'string', 'max:60'],
            'payment_methods' => ['sometimes', 'array'],
            'payment_methods.*' => ['string', 'exists:providers,key'],
            'services' => ['sometimes', 'array'],
            'services.*' => ['string', 'exists:services,key'],
        ]);
        $project->fill(collect($data)->only(['name', 'description', 'category'])->all())->save();

        if (isset($data['payment_methods'])) {
            $project->paymentMethods()->sync(collect($data['payment_methods'])->mapWithKeys(fn ($k) => [$k => ['enabled' => true]])->all());
        }
        if (isset($data['services'])) {
            $project->services()->wherePivot('environment', 'test')->detach();
            $ok = Service::whereIn('key', $data['services'])->where('sandbox_available', true)->pluck('key');
            foreach ($ok as $key) {
                $project->services()->attach($key, ['environment' => 'test', 'enabled' => true, 'activated_at' => now()]);
            }
        }

        return ['project' => $this->present($project->fresh(), true)];
    }

    /** Production access request. Approval is a manual compliance decision, never automatic. */
    public function requestLive(Request $r, string $id): array
    {
        $project = $this->project($r, $id, ['owner', 'admin']);
        if ($project->live_status !== 'sandbox') {
            throw ApiException::state('live_request_exists', "Production access is already {$project->live_status}.");
        }
        if ($project->organization->verification_status !== 'verified') {
            throw ApiException::state('verification_required', 'Verify your business before requesting production access.');
        }
        $project->forceFill(['live_status' => 'requested', 'live_requested_at' => now(), 'live_note' => null])->save();

        return ['project' => $this->present($project, true)];
    }

    private function present(Project $p, bool $detail = false): array
    {
        $base = [
            'id' => $p->id,
            'organization_id' => $p->organization_id,
            'name' => $p->name,
            'description' => $p->description,
            'platform' => $p->platform,
            'category' => $p->category,
            'countries' => $p->countries,
            'currencies' => $p->currencies,
            'live_status' => $p->live_status,
            'live_note' => $p->live_note,
            'created_at' => $p->created_at?->toIso8601String(),
        ];
        if (! $detail) {
            return $base;
        }

        return $base + [
            'payment_methods' => $p->paymentMethods()->orderBy('sort')->get()->map(fn ($m) => self::presentProvider($m) + ['enabled' => (bool) $m->pivot->enabled]),
            'services' => $p->services()->get()->map(fn ($s) => ['key' => $s->key, 'name' => $s->name, 'environment' => $s->pivot->environment, 'enabled' => (bool) $s->pivot->enabled]),
            'counts' => [
                'api_keys' => ApiKey::where('project_id', $p->id)->whereNull('revoked_at')->count(),
                'webhook_endpoints' => $p->webhookEndpoints()->count(),
            ],
            'go_live_checklist' => $this->checklist($p),
        ];
    }

    private function checklist(Project $p): array
    {
        $env = fn ($q) => $q->where('environment', 'test');

        return [
            ['key' => 'create_project', 'label' => 'Create a project', 'done' => true],
            ['key' => 'test_keys', 'label' => 'Get sandbox API keys', 'done' => ApiKey::where('project_id', $p->id)->where('environment', 'test')->exists()],
            ['key' => 'first_payment', 'label' => 'Create a test payment', 'done' => $p->paymentIntents()->where($env)->exists()],
            ['key' => 'successful_payment', 'label' => 'Complete a successful test payment', 'done' => $p->paymentIntents()->where($env)->whereNotNull('succeeded_at')->exists()],
            ['key' => 'webhook', 'label' => 'Add a webhook endpoint', 'done' => $p->webhookEndpoints()->exists()],
            ['key' => 'verification', 'label' => 'Verify your business', 'done' => $p->organization->verification_status === 'verified'],
            ['key' => 'go_live', 'label' => 'Request production access', 'done' => $p->live_status !== 'sandbox'],
        ];
    }

    public static function presentProvider(Provider $p): array
    {
        return [
            'key' => $p->key, 'name' => $p->name, 'type' => $p->method_type, 'country' => $p->country,
            'currencies' => $p->currencies, 'status' => $p->status, 'sandbox_available' => $p->sandbox_available,
            'live_enabled' => $p->live_enabled, 'min_amount' => $p->min_amount, 'max_amount' => $p->max_amount,
        ];
    }
}
