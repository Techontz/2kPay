<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\SupportKnowledgeSeeder;

class AssistantKnowledgeTest extends TwoKTestCase
{
    public function test_staff_train_the_assistant_and_only_active_public_knowledge_is_served(): void
    {
        $this->seed(SupportKnowledgeSeeder::class);
        $staff = User::create(['name' => 'S', 'email' => 's@2kpay.test', 'password' => 'staff-password-1']);
        $staff->forceFill(['is_staff' => true])->save();

        $this->actingAs($this->user)->postJson('/admin/assistant/knowledge', ['title' => 'x', 'content' => 'y'])->assertNotFound();

        $id = $this->actingAs($staff)->postJson('/admin/assistant/knowledge', ['title' => 'Support hours', 'content' => 'Weekdays 8:00 to 17:00 EAT.'])
            ->assertOk()->json('id');
        $this->actingAs($staff)->patchJson('/admin/site-settings', ['support_email' => 'help@2kpay.co.tz', 'assistant_instructions' => 'Be brief.'])->assertOk();

        $kb = $this->getJson('/public/assistant-knowledge')->assertOk()
            ->assertJsonPath('enabled', true)->assertJsonPath('contact.email', 'help@2kpay.co.tz')->assertJsonPath('instructions', 'Be brief.')->json();
        $this->assertContains('Support hours', array_column($kb['knowledge'], 'title'));
        $this->assertNotEmpty($kb['providers']);
        $this->assertArrayNotHasKey('adapter', $kb['providers'][0]);        // nothing internal leaks

        $this->actingAs($staff)->patchJson("/admin/assistant/knowledge/{$id}", ['is_active' => false])->assertOk();
        $this->assertNotContains('Support hours', array_column($this->getJson('/public/assistant-knowledge')->json('knowledge'), 'title'));

        $this->actingAs($staff)->patchJson('/admin/site-settings', ['support_whatsapp' => 'call me maybe'])->assertStatus(400);
    }
}
