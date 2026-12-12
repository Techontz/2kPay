<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Organization;
use App\Models\VerificationDocument;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Identity (KYC) and business (KYB) verification. Staff review every submission; nothing is
 * approved automatically. Documents are stored on the private disk and never served publicly.
 */
class Verification
{
    public const ID_TYPES = ['national_id', 'passport', 'drivers_licence', 'voter_id'];

    public const DOCUMENT_LABELS = [
        'national_id' => 'National ID (NIDA)',
        'passport' => 'Passport',
        'drivers_licence' => "Driver's licence",
        'voter_id' => 'Voter ID',
        'selfie' => 'Selfie holding your ID',
        'brela_certificate' => 'BRELA certificate of incorporation',
        'business_licence' => 'Business licence',
        'tin_certificate' => 'TIN certificate',
        'memart' => 'Memorandum and articles of association',
        'proof_of_address' => 'Proof of address',
    ];

    /** What each account type must provide. 'identity' is satisfied by any one ID document. */
    public static function requirements(string $type): array
    {
        return $type === 'company'
            ? [
                ['key' => 'brela_certificate', 'label' => 'BRELA certificate of incorporation', 'accepts' => ['brela_certificate']],
                ['key' => 'business_licence', 'label' => 'Business licence', 'accepts' => ['business_licence']],
                ['key' => 'tin_certificate', 'label' => 'Company TIN certificate', 'accepts' => ['tin_certificate']],
                ['key' => 'identity', 'label' => 'ID of a director', 'accepts' => self::ID_TYPES],
            ]
            : [
                ['key' => 'identity', 'label' => 'Government ID', 'accepts' => self::ID_TYPES],
                ['key' => 'selfie', 'label' => 'Selfie holding your ID', 'accepts' => ['selfie']],
                ['key' => 'tin_certificate', 'label' => 'TIN certificate', 'accepts' => ['tin_certificate']],
            ];
    }

    public static function requiredFields(string $type): array
    {
        return $type === 'company'
            ? ['legal_name', 'registration_number', 'tin', 'industry', 'phone', 'address', 'region', 'business_description']
            : ['legal_name', 'tin', 'industry', 'phone', 'address', 'region'];
    }

    public function editable(Organization $org): bool
    {
        return in_array($org->verification_status, ['unverified', 'rejected'], true);
    }

    public function updateBusiness(Organization $org, array $data): Organization
    {
        if (! $this->editable($org)) {
            throw ApiException::state('verification_locked', 'Your details are under review or already verified. Contact support to change them.');
        }
        $org->update($data);

        return $org;
    }

    public function upload(Organization $org, string $type, UploadedFile $file, ?string $number, int $userId): VerificationDocument
    {
        if (! $this->editable($org)) {
            throw ApiException::state('verification_locked', 'Documents cannot be changed while under review or after approval.');
        }
        $path = $file->store("verification/{$org->id}", 'local');

        return VerificationDocument::create([
            'organization_id' => $org->id, 'type' => $type, 'document_number' => $number,
            'path' => $path, 'original_name' => mb_substr($file->getClientOriginalName(), 0, 255),
            'mime' => (string) $file->getMimeType(), 'size' => (int) $file->getSize(), 'uploaded_by' => $userId,
        ]);
    }

    public function delete(Organization $org, VerificationDocument $doc): void
    {
        if (! $this->editable($org) || $doc->status === 'approved') {
            throw ApiException::state('verification_locked', 'This document can no longer be removed.');
        }
        Storage::disk('local')->delete($doc->path);
        $doc->delete();
    }

    /** Requirements with the document that satisfies each (latest non-rejected upload wins). */
    public function checklist(Organization $org): array
    {
        $docs = VerificationDocument::where('organization_id', $org->id)->orderByDesc('created_at')->get();

        return array_map(function ($req) use ($docs) {
            $doc = $docs->first(fn ($d) => in_array($d->type, $req['accepts'], true) && $d->status !== 'rejected')
                ?? $docs->first(fn ($d) => in_array($d->type, $req['accepts'], true));

            return $req + ['document' => $doc ? self::presentDocument($doc) : null, 'done' => $doc && $doc->status !== 'rejected'];
        }, self::requirements($org->type));
    }

    public function missing(Organization $org): array
    {
        $fields = array_values(array_filter(self::requiredFields($org->type), fn ($f) => blank($org->{$f})));
        $docs = array_values(array_map(fn ($r) => $r['label'], array_filter($this->checklist($org), fn ($r) => ! $r['done'])));

        return ['fields' => $fields, 'documents' => $docs];
    }

    public function submit(Organization $org): Organization
    {
        if (! $this->editable($org)) {
            throw ApiException::state('verification_locked', "Verification is already {$org->verification_status}.");
        }
        $missing = $this->missing($org);
        if ($missing['fields'] || $missing['documents']) {
            throw ApiException::invalid('verification_incomplete',
                'Complete everything before submitting: '.implode(', ', array_merge(
                    array_map(fn ($f) => str_replace('_', ' ', $f), $missing['fields']), $missing['documents'])).'.');
        }
        $org->update(['verification_status' => 'pending', 'verification_submitted_at' => now(), 'verification_note' => null]);

        return $org;
    }

    /** Staff decision (artisan twok:review-verification). */
    public function review(Organization $org, string $decision, ?string $note = null): Organization
    {
        if ($org->verification_status !== 'pending') {
            throw new \RuntimeException("Organization is {$org->verification_status}, not pending review.");
        }

        return DB::transaction(function () use ($org, $decision, $note) {
            $docs = VerificationDocument::where('organization_id', $org->id)->where('status', 'submitted');
            if ($decision === 'approve') {
                $docs->update(['status' => 'approved', 'reviewed_at' => now()]);
                $org->update(['verification_status' => 'verified', 'verified_at' => now(), 'verification_note' => null]);
            } else {
                $org->update(['verification_status' => 'rejected', 'verification_note' => $note ?: 'Some documents could not be verified.']);
            }

            return $org;
        });
    }

    public static function limits(Organization $org): ?array
    {
        return $org->verification_status === 'verified' ? config('twok.limits.'.$org->type) : null;
    }

    public static function presentDocument(VerificationDocument $d): array
    {
        return [
            'id' => $d->id, 'type' => $d->type, 'label' => self::DOCUMENT_LABELS[$d->type] ?? $d->type,
            'document_number' => $d->document_number, 'status' => $d->status, 'file_name' => $d->original_name,
            'size' => $d->size, 'note' => $d->note, 'uploaded_at' => $d->created_at?->toIso8601String(),
        ];
    }

    public function present(Organization $org): array
    {
        return [
            'organization' => [
                'id' => $org->id, 'name' => $org->name, 'type' => $org->type, 'country' => $org->country,
                'legal_name' => $org->legal_name, 'registration_number' => $org->registration_number, 'tin' => $org->tin,
                'industry' => $org->industry, 'website' => $org->website, 'phone' => $org->phone, 'address' => $org->address,
                'region' => $org->region, 'business_description' => $org->business_description,
            ],
            'status' => $org->verification_status,
            'editable' => $this->editable($org),
            'note' => $org->verification_note,
            'submitted_at' => $org->verification_submitted_at?->toIso8601String(),
            'verified_at' => $org->verified_at?->toIso8601String(),
            'required_fields' => self::requiredFields($org->type),
            'checklist' => $this->checklist($org),
            'missing' => $this->missing($org),
            'document_types' => self::DOCUMENT_LABELS,
            'limits' => self::limits($org),
            'default_limits' => config('twok.limits.'.$org->type),
        ];
    }
}
