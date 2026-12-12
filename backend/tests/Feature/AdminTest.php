<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\VerificationDocument;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

class AdminTest extends TwoKTestCase
{
    private User $staff;

    protected function setUp(): void
    {
        parent::setUp();
        $this->staff = User::create(['name' => 'Staff', 'email' => 'staff@2kpay.test', 'password' => 'staff-password-1']);
        $this->artisan('twok:staff', ['email' => 'staff@2kpay.test'])->assertSuccessful();
        $this->staff->refresh();
    }

    private function submitVerification(): void
    {
        Storage::fake('local');
        $base = "/dashboard/organizations/{$this->org->id}/verification";
        $this->actingAs($this->user)->patchJson($base, ['legal_name' => 'Asha Mushi', 'tin' => '123-456-789', 'industry' => 'Retail', 'phone' => '0754123456', 'address' => 'Mikocheni', 'region' => 'Dar es Salaam'])->assertOk();
        foreach (['national_id', 'selfie', 'tin_certificate'] as $type) {
            $this->actingAs($this->user)->post("{$base}/documents", ['type' => $type, 'file' => UploadedFile::fake()->image("{$type}.jpg")], ['Accept' => 'application/json'])->assertCreated();
        }
        $this->actingAs($this->user)->postJson("{$base}/submit")->assertOk();
    }

    public function test_merchants_cannot_reach_the_admin_api(): void
    {
        $this->getJson('/admin/overview')->assertUnauthorized();
        $this->actingAs($this->user)->getJson('/admin/overview')->assertNotFound();
        $this->actingAs($this->user)->getJson('/dashboard/me')->assertJsonPath('user.is_staff', false);
    }

    public function test_registration_cannot_grant_staff(): void
    {
        $this->postJson('/dashboard/register', ['name' => 'Eve', 'email' => 'eve@x.test', 'password' => 'long-password-1', 'is_staff' => true]);
        $this->assertFalse((bool) User::where('email', 'eve@x.test')->value('is_staff'));
    }

    public function test_staff_reviews_a_verification_and_rejects_one_document(): void
    {
        $this->submitVerification();
        $this->actingAs($this->staff)->getJson('/admin/overview')->assertOk()->assertJsonPath('pending_verifications', 1);
        $this->actingAs($this->staff)->getJson('/admin/merchants?status=pending')->assertOk()->assertJsonPath('data.0.id', $this->org->id);

        $detail = $this->actingAs($this->staff)->getJson("/admin/merchants/{$this->org->id}")->assertOk()->json();
        $selfie = collect($detail['checklist'])->firstWhere('key', 'selfie')['document']['id'];
        $this->actingAs($this->staff)->get("/admin/merchants/{$this->org->id}/documents/{$selfie}/file")->assertOk();

        $this->actingAs($this->staff)->postJson("/admin/merchants/{$this->org->id}/verification", [
            'decision' => 'reject', 'note' => 'Please retake the selfie.', 'documents' => [['id' => $selfie, 'note' => 'Face not visible.']],
        ])->assertOk()->assertJsonPath('status', 'rejected');

        $this->assertSame('rejected', VerificationDocument::find($selfie)->status);
        $this->actingAs($this->user)->getJson("/dashboard/organizations/{$this->org->id}/verification")
            ->assertJsonPath('note', 'Please retake the selfie.')
            ->assertJsonPath('missing.documents.0', 'Selfie holding your ID');
    }

    public function test_production_access_needs_a_verified_business_and_staff_approval(): void
    {
        $this->submitVerification();
        $this->actingAs($this->staff)->postJson("/admin/merchants/{$this->org->id}/verification", ['decision' => 'approve'])->assertOk()->assertJsonPath('status', 'verified');

        $this->actingAs($this->user)->postJson("/dashboard/projects/{$this->project->id}/live-request")->assertOk();
        $this->actingAs($this->staff)->getJson('/admin/live-requests')->assertJsonPath('data.0.id', $this->project->id);
        $this->actingAs($this->staff)->postJson("/admin/live-requests/{$this->project->id}", ['decision' => 'approve'])->assertOk()->assertJsonPath('project.live_status', 'approved');
        $this->actingAs($this->staff)->postJson("/admin/live-requests/{$this->project->id}", ['decision' => 'approve'])->assertStatus(409);
    }

    public function test_rejecting_production_access_returns_the_project_to_sandbox_with_a_reason(): void
    {
        $this->org->update(['verification_status' => 'verified']);
        $this->actingAs($this->user)->postJson("/dashboard/projects/{$this->project->id}/live-request")->assertOk();
        $this->actingAs($this->staff)->postJson("/admin/live-requests/{$this->project->id}", ['decision' => 'reject'])->assertStatus(400);
        $this->actingAs($this->staff)->postJson("/admin/live-requests/{$this->project->id}", ['decision' => 'reject', 'note' => 'Add a webhook endpoint first.'])
            ->assertOk()->assertJsonPath('project.live_status', 'sandbox')->assertJsonPath('project.live_note', 'Add a webhook endpoint first.');
    }
}
