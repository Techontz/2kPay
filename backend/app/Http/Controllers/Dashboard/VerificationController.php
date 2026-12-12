<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\Organization;
use App\Models\VerificationDocument;
use App\Services\Verification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Business and identity verification for an organization (owners and admins manage it). */
class VerificationController extends DashboardController
{
    public function __construct(private readonly Verification $verification) {}

    private function org(Request $r, string $id, bool $manage = false): Organization
    {
        $org = $this->organization($r, $id);
        if ($manage && ! in_array($org->pivot->role, ['owner', 'admin'], true)) {
            throw \App\Exceptions\ApiException::forbidden('insufficient_role', 'Only owners and admins can change verification details.');
        }

        return Organization::findOrFail($org->id);
    }

    public function show(Request $r, string $orgId): array
    {
        return $this->verification->present($this->org($r, $orgId));
    }

    public function update(Request $r, string $orgId): array
    {
        $org = $this->org($r, $orgId, true);
        $data = $r->validate([
            'type' => ['sometimes', 'in:individual,company'],
            'name' => ['sometimes', 'string', 'max:120'],
            'legal_name' => ['sometimes', 'nullable', 'string', 'max:200'],
            'registration_number' => ['sometimes', 'nullable', 'string', 'max:60'],
            'tin' => ['sometimes', 'nullable', 'regex:/^[0-9-]{9,15}$/'],
            'industry' => ['sometimes', 'nullable', 'string', 'max:80'],
            'website' => ['sometimes', 'nullable', 'url:https,http', 'max:255'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:20'],
            'address' => ['sometimes', 'nullable', 'string', 'max:255'],
            'region' => ['sometimes', 'nullable', 'string', 'max:60'],
            'business_description' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ], ['tin.regex' => 'Enter your TIN as 9 digits, for example 123-456-789.']);

        return $this->verification->present($this->verification->updateBusiness($org, $data));
    }

    public function upload(Request $r, string $orgId): JsonResponse
    {
        $org = $this->org($r, $orgId, true);
        $data = $r->validate([
            'type' => ['required', 'in:'.implode(',', array_keys(Verification::DOCUMENT_LABELS))],
            'document_number' => ['sometimes', 'nullable', 'string', 'max:60'],
            'file' => ['required', 'file', 'mimes:pdf,png,jpg,jpeg,webp', 'max:10240'],
        ]);
        $doc = $this->verification->upload($org, $data['type'], $r->file('file'), $data['document_number'] ?? null, $r->user()->id);

        return response()->json(['document' => Verification::presentDocument($doc)] + $this->verification->present($org->fresh()), 201);
    }

    public function destroy(Request $r, string $orgId, string $docId): array
    {
        $org = $this->org($r, $orgId, true);
        $this->verification->delete($org, VerificationDocument::where('organization_id', $org->id)->findOrFail($docId));

        return $this->verification->present($org->fresh());
    }

    /** Members of the organization can view their own uploads (never public). */
    public function file(Request $r, string $orgId, string $docId): StreamedResponse
    {
        $org = $this->org($r, $orgId);
        $doc = VerificationDocument::where('organization_id', $org->id)->findOrFail($docId);

        return Storage::disk('local')->response($doc->path, $doc->original_name, ['Cache-Control' => 'private, no-store']);
    }

    public function submit(Request $r, string $orgId): array
    {
        return $this->verification->present($this->verification->submit($this->org($r, $orgId, true)));
    }
}
