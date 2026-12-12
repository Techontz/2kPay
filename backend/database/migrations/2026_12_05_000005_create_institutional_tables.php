<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Institutional clients (TAIFA is the first): first-party platforms that send payment instructions
 * to 2kPay on behalf of their own merchants and customers. Additive only: no existing column changes,
 * so existing merchants and API consumers are unaffected. Rollback drops only what this adds.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('institutional_clients', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // ic_...
            $t->string('code', 30)->unique();                      // TAIFA
            $t->string('name');
            $t->string('organization_id', 40)->index();            // legal owner, e.g. The Next Technology Company Limited
            $t->string('project_id', 40)->unique();                // the project whose API keys this client uses
            $t->string('category', 30)->default('enterprise');     // enterprise | institutional
            $t->string('integration_category', 40)->default('first_party_api');
            $t->char('default_country', 2)->default('TZ');
            $t->char('default_currency', 3)->default('TZS');
            $t->string('status', 20)->default('active');           // active | suspended
            $t->string('live_status', 20)->default('sandbox');     // sandbox | requested | approved | suspended
            $t->unsignedInteger('rate_limit_per_minute')->default(1200);
            $t->jsonb('limits')->default('{}');                    // per-transaction and daily caps (TZS)
            $t->timestamps();
            $t->foreign('organization_id')->references('id')->on('organizations');
            $t->foreign('project_id')->references('id')->on('projects');
        });

        // Merchant subaccounts of an institutional client (restaurants, drivers, sellers...).
        Schema::create('institutional_merchants', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // imr_...
            $t->string('institutional_client_id', 40)->index();
            $t->string('environment', 10);
            $t->string('merchant_reference', 80);                  // the client's own id, e.g. MERCHANT_001
            $t->string('name');
            $t->string('status', 20)->default('active');           // active | suspended
            $t->jsonb('outlets')->default('[]');                   // allowed outlet references
            $t->string('settlement_config_reference', 80)->nullable(); // approved settlement destination (held by the partner)
            $t->timestamps();
            $t->unique(['institutional_client_id', 'environment', 'merchant_reference']);
            $t->foreign('institutional_client_id')->references('id')->on('institutional_clients')->cascadeOnDelete();
        });

        // Where a payment came from inside the client's product. Kept off payment_intents to stay additive.
        Schema::create('payment_origins', function (Blueprint $t) {
            $t->string('payment_intent_id', 40)->primary();
            $t->string('institutional_client_id', 40)->index();
            $t->string('institutional_merchant_id', 40)->nullable()->index();
            $t->string('source_module', 40);                       // TAIFA_EXPRESS, TAIFA_WALLET, WINGA ...
            $t->string('interaction_type', 30);                    // QR_SCAN | TAP_PAY | ...
            $t->string('outlet_reference', 80)->nullable();
            $t->string('order_reference', 120)->nullable();
            $t->string('customer_reference', 120)->nullable();
            $t->string('payment_instrument_id', 40)->nullable();
            $t->string('authorisation_reference', 120)->nullable(); // device-auth reference from the client; NOT financial authorisation
            $t->string('settlement_id', 40)->nullable()->index();
            $t->timestamps();
            $t->foreign('payment_intent_id')->references('id')->on('payment_intents')->cascadeOnDelete();
            $t->index(['institutional_client_id', 'source_module']);
        });

        // Linked payment instruments. Only tokens and masked display data leave this table.
        Schema::create('payment_instruments', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // pit_... (this id IS the token clients store)
            $t->string('project_id', 40)->index();
            $t->string('environment', 10);
            $t->string('customer_reference', 120);
            $t->string('type', 20);                                // mobile_money | card | bank_account
            $t->string('provider_key', 60);
            $t->text('account_secret')->nullable();                // encrypted MSISDN / partner token; never returned
            $t->string('masked', 40);                              // +255 754 ••• 456 / •••• 4242
            $t->string('brand', 30)->nullable();                   // visa | mastercard
            $t->unsignedTinyInteger('exp_month')->nullable();
            $t->unsignedSmallInteger('exp_year')->nullable();
            $t->string('status', 20)->default('active');           // active | unlinked
            $t->string('verification', 30);                        // sandbox_verified | provider_verified
            $t->timestamp('unlinked_at')->nullable();
            $t->timestamps();
            $t->index(['project_id', 'environment', 'customer_reference']);
            $t->foreign('project_id')->references('id')->on('projects')->cascadeOnDelete();
            $t->foreign('provider_key')->references('key')->on('providers');
        });

        Schema::create('settlements', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // stl_...
            $t->string('project_id', 40)->index();
            $t->string('environment', 10);
            $t->string('institutional_merchant_id', 40)->nullable()->index();
            $t->char('currency', 3);
            $t->bigInteger('gross_amount');
            $t->bigInteger('fee_amount');
            $t->bigInteger('net_amount');
            $t->unsignedInteger('payment_count');
            $t->string('status', 20);                              // pending | completed | failed
            $t->string('partner_reference', 120)->nullable();
            $t->string('failure_reason')->nullable();
            $t->timestamp('completed_at')->nullable();
            $t->timestamps();
            $t->foreign('project_id')->references('id')->on('projects')->cascadeOnDelete();
        });

        // Cash taken at the counter, reported for consolidated merchant reporting ONLY.
        // Never a payment intent, never a ledger posting, never settled by 2kPay.
        Schema::create('cash_reports', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // cash_...
            $t->string('project_id', 40)->index();
            $t->string('environment', 10);
            $t->string('institutional_merchant_id', 40)->nullable()->index();
            $t->string('order_reference', 120);
            $t->bigInteger('amount');
            $t->char('currency', 3);
            $t->string('confirmed_by', 120);                       // cashier / POS that confirmed receipt
            $t->timestamp('received_at');
            $t->timestamps();
            $t->unique(['project_id', 'environment', 'order_reference']);
        });
    }

    public function down(): void
    {
        foreach (['cash_reports', 'settlements', 'payment_instruments', 'payment_origins', 'institutional_merchants', 'institutional_clients'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
