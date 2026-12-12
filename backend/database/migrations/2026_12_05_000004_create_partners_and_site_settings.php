<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Businesses shown in the homepage "we work with" strip. Managed by staff in the admin panel.
        Schema::create('partners', function (Blueprint $t) {
            $t->id();
            $t->string('name', 80);
            $t->string('url', 255)->nullable();
            $t->string('logo_path')->nullable();
            $t->unsignedInteger('sort')->default(0);
            $t->boolean('is_active')->default(true);
            $t->timestamps();
        });

        // Small key/value store for site-wide settings staff can edit (homepage stats starting counts).
        Schema::create('site_settings', function (Blueprint $t) {
            $t->string('key', 80)->primary();
            $t->json('value');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_settings');
        Schema::dropIfExists('partners');
    }
};
