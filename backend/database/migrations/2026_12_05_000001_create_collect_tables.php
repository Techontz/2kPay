<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Collect without code: payment profiles (checkout branding) and checkout sessions.
 * A payment link is a checkout session with source = 'link'; the public page is /pay/{short_code}.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_profiles', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // prof_...
            $t->string('project_id', 40)->index();
            $t->string('name', 120);
            $t->string('website', 255)->nullable();
            $t->string('logo_path', 255)->nullable();
            $t->string('brand_color', 7)->default('#1c1c1c');
            $t->string('locale', 2)->default('en');                // en | sw
            $t->jsonb('methods')->default('["mobile_money"]');      // mobile_money | card | qr
            $t->string('redirect_url', 500)->nullable();
            $t->boolean('collect_email')->default(false);
            $t->boolean('is_default')->default(false);
            $t->timestamps();
            $t->foreign('project_id')->references('id')->on('projects')->cascadeOnDelete();
        });

        Schema::create('checkout_sessions', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // chk_...
            $t->string('project_id', 40);
            $t->string('environment', 10);
            $t->string('profile_id', 40)->nullable();
            $t->string('source', 12)->default('api');              // api | link | dashboard | page
            $t->string('short_code', 12)->unique();
            $t->string('status', 12)->default('pending');          // pending | active | completed | expired | cancelled
            $t->bigInteger('amount')->nullable();                  // fixed amount, or suggested when custom
            $t->boolean('allow_custom_amount')->default(false);
            $t->bigInteger('min_amount')->nullable();
            $t->bigInteger('max_amount')->nullable();
            $t->char('currency', 3)->default('TZS');
            $t->char('display_currency', 3)->default('TZS');
            $t->string('description', 500)->nullable();
            $t->jsonb('customer')->default('{}');
            $t->jsonb('line_items')->default('[]');
            $t->jsonb('custom_fields')->default('[]');
            $t->jsonb('field_values')->default('{}');
            $t->jsonb('display')->default('{}');
            $t->jsonb('metadata')->default('{}');
            $t->string('redirect_url', 500)->nullable();
            $t->string('payment_intent_id', 40)->nullable()->index();
            $t->bigInteger('amount_paid')->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('expires_at');
            $t->timestamp('completed_at')->nullable();
            $t->timestamps();
            $t->index(['project_id', 'environment', 'source', 'created_at']);
            $t->foreign('project_id')->references('id')->on('projects')->cascadeOnDelete();
            $t->foreign('profile_id')->references('id')->on('payment_profiles')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('checkout_sessions');
        Schema::dropIfExists('payment_profiles');
    }
};
