<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\ApiKey;
use App\Models\CheckoutSession;
use App\Models\PaymentProfile;
use App\Services\ApiKeys;
use App\Services\CheckoutSessions;
use App\Services\Payments;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/** Collect without code: payment profiles, payment links and payment requests. */
class CollectController extends DashboardController
{
    public function __construct(private readonly CheckoutSessions $sessions) {}

    /* ----------------------------- Profiles ----------------------------- */

    private static function presentProfile(PaymentProfile $p): array
    {
        return [
            'id' => $p->id, 'name' => $p->name, 'website' => $p->website, 'logo_url' => $p->logoUrl(),
            'brand_color' => $p->brand_color, 'locale' => $p->locale, 'methods' => $p->methods,
            'redirect_url' => $p->redirect_url, 'collect_email' => $p->collect_email, 'is_default' => $p->is_default,
            'created_at' => $p->created_at?->toIso8601String(),
        ];
    }

    private function profileRules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'website' => ['sometimes', 'nullable', 'url:https,http', 'max:255'],
            'brand_color' => ['sometimes', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'locale' => ['sometimes', 'in:en,sw'],
            'methods' => ['sometimes', 'array', 'min:1'],
            'methods.*' => ['in:mobile_money,card'],
            'redirect_url' => ['sometimes', 'nullable', 'url:https,http', 'max:500'],
            'collect_email' => ['sometimes', 'boolean'],
            'is_default' => ['sometimes', 'boolean'],
        ];
    }

    public function profiles(Request $r, string $projectId): array
    {
        $project = $this->project($r, $projectId);
        $this->sessions->defaultProfile($project);

        return ['data' => PaymentProfile::where('project_id', $project->id)->orderByDesc('is_default')->orderBy('created_at')->get()->map(fn ($p) => self::presentProfile($p))];
    }

    public function createProfile(Request $r, string $projectId): JsonResponse
    {
        $project = $this->project($r, $projectId, self::MANAGE);
        $data = $r->validate($this->profileRules());
        $profile = DB::transaction(function () use ($project, $data) {
            if ($data['is_default'] ?? false) {
                PaymentProfile::where('project_id', $project->id)->update(['is_default' => false]);
            }

            return PaymentProfile::create($data + ['project_id' => $project->id]);
        });

        return response()->json(['profile' => self::presentProfile($profile)], 201);
    }

    public function updateProfile(Request $r, string $projectId, string $id): array
    {
        $project = $this->project($r, $projectId, self::MANAGE);
        $profile = PaymentProfile::where('project_id', $project->id)->findOrFail($id);
        $rules = $this->profileRules();
        $rules['name'][0] = 'sometimes';
        $data = $r->validate($rules);
        DB::transaction(function () use ($project, $profile, $data) {
            if ($data['is_default'] ?? false) {
                PaymentProfile::where('project_id', $project->id)->update(['is_default' => false]);
            }
            $profile->update($data);
        });

        return ['profile' => self::presentProfile($profile->fresh())];
    }

    public function uploadLogo(Request $r, string $projectId, string $id): array
    {
        $project = $this->project($r, $projectId, self::MANAGE);
        $profile = PaymentProfile::where('project_id', $project->id)->findOrFail($id);
        $r->validate(['logo' => ['required', 'image', 'mimes:png,jpg,jpeg,webp', 'max:5120']]);
        if ($profile->logo_path) {
            Storage::disk('public')->delete($profile->logo_path);
        }
        $profile->update(['logo_path' => $r->file('logo')->store("logos/{$project->id}", 'public')]);

        return ['profile' => self::presentProfile($profile)];
    }

    public function deleteProfile(Request $r, string $projectId, string $id): JsonResponse
    {
        $project = $this->project($r, $projectId, self::MANAGE);
        $profile = PaymentProfile::where('project_id', $project->id)->findOrFail($id);
        abort_if($profile->is_default, 422, 'Make another profile the default before deleting this one.');
        $profile->delete();

        return response()->json(null, 204);
    }

    /* ------------------------------ Links ------------------------------- */

    public function links(Request $r, string $projectId): array
    {
        $project = $this->project($r, $projectId);
        $q = CheckoutSession::with('profile')->where('project_id', $project->id)->where('environment', $this->env($r))
            ->whereIn('source', ['link', 'dashboard'])
            ->when($r->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($r->query('q'), fn ($q, $t) => $q->where(fn ($w) => $w->where('short_code', $t)->orWhere('id', $t)->orWhere('description', 'ilike', "%{$t}%")))
            ->when($r->query('from'), fn ($q, $d) => $q->where('created_at', '>=', $d))
            ->when($r->query('to'), fn ($q, $d) => $q->where('created_at', '<', \Illuminate\Support\Carbon::parse($d)->addDay()));
        $limit = max(1, min(100, (int) $r->query('limit', 25)));
        if ($after = $r->query('starting_after')) {
            $q->where('id', '<', $after);
        }
        $rows = $q->orderByDesc('id')->limit($limit + 1)->get();

        return ['data' => $rows->take($limit)->map(fn ($s) => CheckoutSessions::present($this->sessions->refresh($s)))->values(), 'has_more' => $rows->count() > $limit];
    }

    public function createLink(Request $r, string $projectId): JsonResponse
    {
        $project = $this->project($r, $projectId, ['owner', 'admin', 'developer', 'finance']);
        $data = $r->validate(CheckoutSessions::rules());
        $session = $this->sessions->create($project, $this->env($r), $data, 'link', $r->user()->id);

        return response()->json(['link' => CheckoutSessions::present($session)], 201);
    }

    public function showLink(Request $r, string $projectId, string $id): array
    {
        $project = $this->project($r, $projectId);
        $s = CheckoutSession::where('project_id', $project->id)->findOrFail($id);

        return ['link' => CheckoutSessions::present($this->sessions->refresh($s))];
    }

    public function cancelLink(Request $r, string $projectId, string $id): array
    {
        $project = $this->project($r, $projectId, ['owner', 'admin', 'developer', 'finance']);
        $s = CheckoutSession::where('project_id', $project->id)->findOrFail($id);

        return ['link' => CheckoutSessions::present($this->sessions->cancel($s))];
    }

    /* ------------------------- Payment requests ------------------------- */

    /** "New payment": push a mobile-money prompt to a customer's phone from the dashboard. */
    public function requestPayment(Request $r, string $projectId, Payments $payments): JsonResponse
    {
        $project = $this->project($r, $projectId, ['owner', 'admin', 'developer', 'finance']);
        $data = $r->validate([
            'payment_method' => ['required', 'string', 'max:60'],
            'phone' => ['required', 'string', 'max:20'],
            'amount' => ['required', 'integer', 'min:'.config('twok.checkout_min_amount'), 'max:100000000'],
            'name' => ['sometimes', 'nullable', 'string', 'max:200'],
            'email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:255'],
            'reference' => ['sometimes', 'nullable', 'string', 'max:120'],
            'fields' => ['sometimes', 'array', 'max:20'],
            'fields.*' => ['nullable', 'string', 'max:500'],
        ]);
        $intent = $payments->create($project, $this->env($r), [
            'amount' => $data['amount'], 'currency' => 'TZS', 'payment_methods' => [$data['payment_method']],
            'reference' => $data['reference'] ?? 'REQ-'.strtoupper(substr(\App\Support\Id::secret(6), 0, 8)), 'description' => $data['description'] ?? null,
            'customer' => ['phone' => $data['phone'], 'email' => $data['email'] ?? null],
            'metadata' => array_filter(['source' => 'dashboard', 'customer_name' => $data['name'] ?? null, 'requested_by' => $r->user()->email]
                + ($data['fields'] ?? [])),
        ]);
        [$intent, $next] = $payments->confirm($intent, $data['payment_method'], $data['phone']);

        return response()->json(['payment' => Payments::present($intent, $next)], 201);
    }

    /** Sandbox only: act as the customer's phone for a test payment. */
    public function simulatePayment(Request $r, string $projectId, string $id, \App\Services\SandboxSimulator $simulator): array
    {
        $project = $this->project($r, $projectId, ['owner', 'admin', 'developer', 'finance']);
        $data = $r->validate(['outcome' => ['required', 'in:'.implode(',', \App\Services\SandboxSimulator::OUTCOMES)]]);
        $intent = \App\Models\PaymentIntent::where('project_id', $project->id)->findOrFail($id);

        return ['payment' => Payments::present($simulator->resolve($intent, $data['outcome']))];
    }

    /* ----------------------------- Link key ----------------------------- */

    public function linkKey(Request $r, string $projectId): array
    {
        $project = $this->project($r, $projectId);
        $key = ApiKey::where('project_id', $project->id)->where('environment', $this->env($r))->where('type', 'link')
            ->whereNull('revoked_at')->latest()->first();

        return ['key' => $key ? ApiKeys::present($key) : null];
    }

    /** Issue a new link key and revoke the previous one immediately. The plaintext is shown once. */
    public function regenerateLinkKey(Request $r, string $projectId, ApiKeys $keys): JsonResponse
    {
        $project = $this->project($r, $projectId, self::MANAGE);
        $env = $this->env($r);
        abort_if($env === 'live' && $project->live_status !== 'approved', 403, 'Live keys are available once production access is approved.');
        [$key, $plain] = DB::transaction(function () use ($project, $env, $keys, $r) {
            ApiKey::where('project_id', $project->id)->where('environment', $env)->where('type', 'link')
                ->whereNull('revoked_at')->update(['revoked_at' => now()]);

            return $keys->issue($project, $env, 'link', $r->user()->id, 'Payment links');
        });

        return response()->json(['key' => ApiKeys::present($key, $plain)], 201);
    }
}
