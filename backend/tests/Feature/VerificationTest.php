<?php

namespace Tests\Feature;

use App\Models\PaymentIntent;
use App\Services\Verification;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

class VerificationTest extends TwoKTestCase
{
    private function v(string $method, string $uri = '', array $data = [])
    {
        return $this->actingAs($this->user)->json($method, "/dashboard/organizations/{$this->org->id}/verification{$uri}", $data);
    }

    private function completeIndividual(): void
    {
        $this->v('PATCH', '', ['legal_name' => 'Asha Mushi', 'tin' => '123-456-789', 'industry' => 'Retail', 'phone' => '0754123456', 'address' => 'Mikocheni B', 'region' => 'Dar es Salaam'])->assertOk();
        foreach (['national_id' => 'id.jpg', 'selfie' => 'me.jpg', 'tin_certificate' => 'tin.pdf'] as $type => $name) {
            $file = str_ends_with($name, '.pdf') ? UploadedFile::fake()->create($name, 200, 'application/pdf') : UploadedFile::fake()->image($name);
            $this->actingAs($this->user)->post("/dashboard/organizations/{$this->org->id}/verification/documents", ['type' => $type, 'file' => $file], ['Accept' => 'application/json'])->assertCreated();
        }
    }

    public function test_individual_submits_documents_and_staff_approve(): void
    {
        Storage::fake('local');
        $this->v('GET')->assertOk()->assertJsonPath('status', 'unverified')->assertJsonCount(3, 'checklist');
        $this->v('POST', '/submit')->assertStatus(400)->assertJsonPath('error.code', 'verification_incomplete');

        $this->completeIndividual();
        $state = $this->v('GET')->json();
        $this->assertSame([], $state['missing']['documents']);
        $this->assertTrue(collect($state['checklist'])->every('done'));

        $this->v('POST', '/submit')->assertOk()->assertJsonPath('status', 'pending')->assertJsonPath('editable', false);
        $this->v('PATCH', '', ['tin' => '999-999-999'])->assertStatus(409);

        $this->artisan('twok:review-verification', ['organization' => $this->org->id, 'decision' => 'approve'])->assertSuccessful();
        $this->v('GET')->assertJsonPath('status', 'verified')->assertJsonPath('limits.collection_max', 5_000_000)
            ->assertJsonPath('checklist.0.document.status', 'approved');
    }

    public function test_rejection_returns_a_reason_and_allows_resubmission(): void
    {
        Storage::fake('local');
        $this->completeIndividual();
        $this->v('POST', '/submit')->assertOk();
        $this->artisan('twok:review-verification', ['organization' => $this->org->id, 'decision' => 'reject', '--note' => 'The selfie is blurry.'])->assertSuccessful();

        $this->v('GET')->assertJsonPath('status', 'rejected')->assertJsonPath('note', 'The selfie is blurry.')->assertJsonPath('editable', true);
        $this->v('POST', '/submit')->assertOk()->assertJsonPath('status', 'pending');
    }

    public function test_company_needs_company_documents(): void
    {
        $this->v('PATCH', '', ['type' => 'company'])->assertOk()->assertJsonCount(4, 'checklist')
            ->assertJsonPath('checklist.0.key', 'brela_certificate');
        $this->assertContains('registration_number', $this->v('GET')->json('missing.fields'));
    }

    public function test_documents_are_private_to_the_organization(): void
    {
        Storage::fake('local');
        $this->completeIndividual();
        $doc = $this->v('GET')->json('checklist.0.document.id');
        $this->actingAs($this->user)->get("/dashboard/organizations/{$this->org->id}/verification/documents/{$doc}/file")->assertOk();

        [$other] = $this->makeTenant('other@shop.test');
        $this->actingAs($other)->getJson("/dashboard/organizations/{$this->org->id}/verification")->assertNotFound();
        $this->actingAs($other)->get("/dashboard/organizations/{$this->org->id}/verification/documents/{$doc}/file", ['Accept' => 'application/json'])->assertNotFound();
    }

    public function test_rejects_executables_and_unknown_document_types(): void
    {
        $this->actingAs($this->user)->post("/dashboard/organizations/{$this->org->id}/verification/documents",
            ['type' => 'national_id', 'file' => UploadedFile::fake()->create('x.exe', 10, 'application/x-msdownload')], ['Accept' => 'application/json'])->assertStatus(400);
        $this->actingAs($this->user)->post("/dashboard/organizations/{$this->org->id}/verification/documents",
            ['type' => 'bank_statement', 'file' => UploadedFile::fake()->image('a.jpg')], ['Accept' => 'application/json'])->assertStatus(400);
    }

    public function test_production_access_and_live_payments_require_verification(): void
    {
        $this->actingAs($this->user)->postJson("/dashboard/projects/{$this->project->id}/live-request")
            ->assertStatus(409)->assertJsonPath('error.code', 'verification_required');

        $this->org->update(['verification_status' => 'verified', 'type' => 'individual']);
        $this->project->update(['live_status' => 'approved']);
        $this->project->paymentMethods()->updateExistingPivot('mpesa_tz', ['enabled' => true]);
        \App\Models\Provider::where('key', 'mpesa_tz')->update(['live_enabled' => true]);

        $payments = app(\App\Services\Payments::class);
        $this->expectExceptionMessage('between 500 and 5000000');
        $payments->create($this->project->fresh(), 'live', ['amount' => 6_000_000, 'currency' => 'TZS']);
    }

    public function test_limits_are_null_until_verified(): void
    {
        $this->assertNull(Verification::limits($this->org));
        $this->assertSame(0, PaymentIntent::where('environment', 'live')->count());
    }
}
