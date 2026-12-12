<?php

namespace Tests\Feature;

use App\Http\Controllers\Public\StatsController;
use App\Models\Partner;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

class PublicStatsTest extends TwoKTestCase
{
    private function staff(): User
    {
        $u = User::create(['name' => 'Staff', 'email' => 'staff@2kpay.test', 'password' => 'staff-password-1']);
        $u->forceFill(['is_staff' => true])->save();

        return $u;
    }

    public function test_stats_start_from_the_default_base_and_add_real_counts(): void
    {
        Cache::forget(StatsController::CACHE_KEY);

        $this->getJson('/public/stats')->assertOk()
            ->assertJsonPath('businesses', 1001)   // 1,000 base + the one test organization
            ->assertJsonPath('payments', 10000);
    }

    public function test_staff_can_change_the_base_numbers_and_the_cache_is_cleared(): void
    {
        $this->getJson('/public/stats')->assertOk();

        $this->actingAs($this->staff())->patchJson('/admin/site-settings', ['stats_base_businesses' => 2500, 'stats_base_payments' => 50000])
            ->assertOk()->assertJsonPath('stats_base_businesses', 2500);

        $this->getJson('/public/stats')->assertJsonPath('businesses', 2501)->assertJsonPath('payments', 50000);
    }

    public function test_only_staff_manage_partners(): void
    {
        $this->actingAs($this->user)->postJson('/admin/partners', ['name' => 'Sneaky'])->assertNotFound();
        $this->actingAs($this->user)->patchJson('/admin/site-settings', ['stats_base_payments' => 9])->assertNotFound();
        $this->assertSame(0, Partner::count());
    }

    public function test_staff_add_partners_with_logos_and_only_active_ones_are_public(): void
    {
        Storage::fake('public');
        $staff = $this->staff();

        $id = $this->actingAs($staff)->postJson('/admin/partners', ['name' => '2kTunes', 'url' => 'https://2ktunes.com'])->assertOk()->json('id');
        $this->actingAs($staff)->post("/admin/partners/{$id}/logo", ['logo' => UploadedFile::fake()->image('logo.png')], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('logo_url', fn ($u) => str_contains($u, '/storage/partners/'));
        $hidden = $this->actingAs($staff)->postJson('/admin/partners', ['name' => 'Hidden Co'])->json('id');
        $this->actingAs($staff)->patchJson("/admin/partners/{$hidden}", ['is_active' => false])->assertOk();

        $this->actingAs($staff)->postJson('/admin/partners', ['name' => 'Bad', 'url' => 'javascript:alert(1)'])->assertStatus(400);

        $this->getJson('/public/partners')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', '2kTunes');

        $this->actingAs($staff)->deleteJson("/admin/partners/{$id}")->assertOk();
        $this->getJson('/public/partners')->assertJsonCount(0, 'data');
    }
}
