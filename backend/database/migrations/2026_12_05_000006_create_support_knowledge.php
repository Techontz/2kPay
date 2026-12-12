<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** What the AI support assistant knows beyond the built-in product facts. Written by 2kPay staff in the admin panel. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('support_knowledge', function (Blueprint $t) {
            $t->id();
            $t->string('title', 160);
            $t->text('content');                                   // the answer / article the assistant may use
            $t->string('audience', 20)->default('everyone');       // everyone | merchants | developers
            $t->boolean('is_active')->default(true);
            $t->unsignedInteger('sort')->default(0);
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('support_knowledge');
    }
};
