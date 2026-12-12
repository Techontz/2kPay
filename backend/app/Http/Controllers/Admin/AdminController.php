<?php

namespace App\Http\Controllers\Admin;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Models\PaymentIntent;
use App\Models\Project;
use App\Models\VerificationDocument;
use App\Services\Verification;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** 2kPay staff back office: verification review, production access, merchants. */
class AdminController extends Controller
{
    public function __construct(private readonly Verification $verification) {}

    public function overview(): array
    {
        $live = fn () => PaymentIntent::where('environment', 'live');

        return [
            'merchants' => Organization::count(),
            'verified' => Organization::where('verification_status', 'verified')->count(),
            'pending_verifications' => Organization::where('verification_status', 'pending')->count(),
            'pending_live_requests' => Project::where('live_status', 'requested')->count(),
            'live_volume_today' => (int) $live()->whereIn('status', ['succeeded', 'partially_refunded', 'refunded'])->where('created_at', '>=', now()->startOfDay())->sum('amount'),
            'live_payments_today' => $live()->where('created_at', '>=', now()->startOfDay())->count(),
            'test_payments_today' => PaymentIntent::where('environment', 'test')->where('created_at', '>=', now()->startOfDay())->count(),
        ];
    }

    private function orgRow(Organization $o): array
    {
        return [
            'id' => $o->id, 'name' => $o->name, 'legal_name' => $o->legal_name, 'type' => $o->type,
            'verification_status' => $o->verification_status, 'region' => $o->region, 'industry' => $o->industry,
            'submitted_at' => $o->verification_submitted_at?->toIso8601String(), 'verified_at' => $o->verified_at?->toIso8601String(),
            'projects' => $o->projects_count ?? $o->projects()->count(), 'documents' => $o->documents_count ?? $o->documents()->count(),
            'owner' => $o->users()->wherePivot('role', 'owner')->first(['users.name', 'users.email'])?->only(['name', 'email']),
            'created_at' => $o->created_at?->toIso8601String(),
        ];
    }

    /** Merchants, optionally filtered by verification status or a search term. */
    public function merchants(Request $r): array
    {
        $q = Organization::withCount(['projects', 'documents'])
            ->when($r->query('status'), fn ($q, $s) => $q->where('verification_status', $s))
            ->when($r->query('q'), fn ($q, $t) => $q->where(fn ($w) => $w->where('name', 'ilike', "%{$t}%")->orWhere('legal_name', 'ilike', "%{$t}%")
                ->orWhere('id', $t)->orWhere('tin', $t)->orWhereHas('users', fn ($u) => $u->where('email', 'ilike', "%{$t}%"))));
        $q = $r->query('status') === 'pending' ? $q->orderBy('verification_submitted_at') : $q->orderByDesc('created_at');

        return ['data' => $q->limit(200)->get()->map(fn ($o) => $this->orgRow($o))];
    }

    public function merchant(string $id): array
    {
        $org = Organization::findOrFail($id);

        return $this->verification->present($org) + [
            'summary' => $this->orgRow($org),
            'members' => $org->users()->get()->map(fn ($u) => ['name' => $u->name, 'email' => $u->email, 'role' => $u->pivot->role]),
            'projects' => $org->projects()->get()->map(fn ($p) => [
                'id' => $p->id, 'name' => $p->name, 'platform' => $p->platform, 'live_status' => $p->live_status,
                'live_requested_at' => $p->live_requested_at?->toIso8601String(), 'live_note' => $p->live_note,
                'test_payments' => PaymentIntent::where('project_id', $p->id)->where('environment', 'test')->count(),
                'live_payments' => PaymentIntent::where('project_id', $p->id)->where('environment', 'live')->count(),
            ]),
        ];
    }

    public function document(string $orgId, string $docId): StreamedResponse
    {
        $doc = VerificationDocument::where('organization_id', $orgId)->findOrFail($docId);

        return Storage::disk('local')->response($doc->path, $doc->original_name, ['Cache-Control' => 'private, no-store']);
    }

    /** Approve or reject a pending verification. Rejections may flag individual documents with a reason. */
    public function decide(Request $r, string $id): array
    {
        $data = $r->validate([
            'decision' => ['required', 'in:approve,reject'],
            'note' => ['required_if:decision,reject', 'nullable', 'string', 'max:500'],
            'documents' => ['sometimes', 'array'],
            'documents.*.id' => ['required', 'string'],
            'documents.*.note' => ['required', 'string', 'max:500'],
        ]);
        $org = Organization::findOrFail($id);
        if ($org->verification_status !== 'pending') {
            throw ApiException::state('not_pending', "This business is {$org->verification_status}, not waiting for review.");
        }
        DB::transaction(function () use ($org, $data, $r) {
            foreach ($data['documents'] ?? [] as $d) {
                VerificationDocument::where('organization_id', $org->id)->whereKey($d['id'])
                    ->update(['status' => 'rejected', 'note' => $d['note'], 'reviewed_at' => now()]);
            }
            $this->verification->review($org, $data['decision'], $data['note'] ?? null);
            $org->forceFill(['verification_reviewed_by' => $r->user()->id])->save();
        });

        return $this->merchant($org->id);
    }

    public function liveRequests(): array
    {
        return ['data' => Project::with('organization')->where('live_status', 'requested')->orderBy('live_requested_at')->get()->map(fn ($p) => [
            'id' => $p->id, 'name' => $p->name, 'platform' => $p->platform, 'requested_at' => $p->live_requested_at?->toIso8601String(),
            'organization' => ['id' => $p->organization->id, 'name' => $p->organization->name, 'verification_status' => $p->organization->verification_status],
            'test_payments' => PaymentIntent::where('project_id', $p->id)->where('environment', 'test')->count(),
            'test_succeeded' => PaymentIntent::where('project_id', $p->id)->where('environment', 'test')->where('status', 'succeeded')->count(),
            'webhooks' => $p->webhookEndpoints()->count(),
        ])];
    }

    public function decideLive(Request $r, string $id): array
    {
        $data = $r->validate(['decision' => ['required', 'in:approve,reject'], 'note' => ['required_if:decision,reject', 'nullable', 'string', 'max:500']]);
        $project = Project::with('organization')->findOrFail($id);
        if ($project->live_status !== 'requested') {
            throw ApiException::state('not_requested', "Production access is {$project->live_status}.");
        }
        if ($data['decision'] === 'approve' && $project->organization->verification_status !== 'verified') {
            throw ApiException::state('verification_required', 'The business must be verified before production access is approved.');
        }
        $project->forceFill([
            'live_status' => $data['decision'] === 'approve' ? 'approved' : 'sandbox',
            'live_note' => $data['decision'] === 'reject' ? $data['note'] : null,
            'live_reviewed_by' => $r->user()->id,
        ])->save();

        return ['project' => ['id' => $project->id, 'live_status' => $project->live_status, 'live_note' => $project->live_note]];
    }
}
