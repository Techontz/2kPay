<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Business and identity verification (KYC / KYB). Documents live on the private disk only. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('organizations', function (Blueprint $t) {
            $t->string('legal_name')->nullable();
            $t->string('registration_number', 60)->nullable();       // BRELA number (companies)
            $t->string('tin', 30)->nullable();
            $t->string('industry', 80)->nullable();
            $t->string('website')->nullable();
            $t->string('phone', 20)->nullable();
            $t->string('address')->nullable();
            $t->string('region', 60)->nullable();
            $t->text('business_description')->nullable();
            $t->timestamp('verification_submitted_at')->nullable();
            $t->timestamp('verified_at')->nullable();
            $t->string('verification_note', 500)->nullable();        // reason shown when rejected
        });

        Schema::create('verification_documents', function (Blueprint $t) {
            $t->string('id', 40)->primary();                          // vdoc_...
            $t->string('organization_id', 40)->index();
            $t->string('type', 30);
            $t->string('document_number', 60)->nullable();
            $t->string('status', 12)->default('submitted');          // submitted | approved | rejected
            $t->string('path');
            $t->string('original_name');
            $t->string('mime', 80);
            $t->unsignedInteger('size');
            $t->string('note', 500)->nullable();
            $t->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('reviewed_at')->nullable();
            $t->timestamps();
            $t->foreign('organization_id')->references('id')->on('organizations')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('verification_documents');
        Schema::table('organizations', function (Blueprint $t) {
            $t->dropColumn(['legal_name', 'registration_number', 'tin', 'industry', 'website', 'phone', 'address', 'region',
                'business_description', 'verification_submitted_at', 'verified_at', 'verification_note']);
        });
    }
};
