<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2kPay staff accounts (admin panel) and review notes on production access requests. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->boolean('is_staff')->default(false);
        });
        Schema::table('projects', function (Blueprint $t) {
            $t->timestamp('live_requested_at')->nullable();
            $t->string('live_note', 500)->nullable();
            $t->foreignId('live_reviewed_by')->nullable()->constrained('users')->nullOnDelete();
        });
        Schema::table('organizations', function (Blueprint $t) {
            $t->foreignId('verification_reviewed_by')->nullable()->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('organizations', fn (Blueprint $t) => $t->dropConstrainedForeignId('verification_reviewed_by'));
        Schema::table('projects', function (Blueprint $t) {
            $t->dropConstrainedForeignId('live_reviewed_by');
            $t->dropColumn(['live_requested_at', 'live_note']);
        });
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('is_staff'));
    }
};
