<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * 2K Payment Core schema.
 *
 * Money is always stored as BIGINT minor units + ISO currency. Never floats.
 * Public API objects use prefixed string ids (pi_, re_, evt_ ...).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('organizations', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // org_...
            $t->string('name');
            $t->string('type', 20)->default('individual');         // individual | company
            $t->char('country', 2)->default('TZ');
            $t->string('verification_status', 20)->default('unverified'); // unverified | pending | verified | rejected
            $t->timestamps();
        });

        Schema::create('organization_user', function (Blueprint $t) {
            $t->string('organization_id', 40);
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('role', 20)->default('owner');              // owner | admin | developer | finance | viewer
            $t->timestamps();
            $t->primary(['organization_id', 'user_id']);
            $t->foreign('organization_id')->references('id')->on('organizations')->cascadeOnDelete();
        });

        Schema::create('projects', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // prj_...
            $t->string('organization_id', 40)->index();
            $t->string('name');
            $t->text('description')->nullable();
            $t->string('platform', 20)->default('web');            // web | mobile | pos | erp | other
            $t->string('category', 60)->nullable();
            $t->jsonb('countries')->default('["TZ"]');
            $t->jsonb('currencies')->default('["TZS"]');
            $t->string('live_status', 20)->default('sandbox');     // sandbox | requested | approved | suspended
            $t->timestamps();
            $t->foreign('organization_id')->references('id')->on('organizations')->cascadeOnDelete();
        });

        // Service catalogue (PDF §9). Status vocabulary is fixed.
        Schema::create('services', function (Blueprint $t) {
            $t->string('key', 60)->primary();
            $t->string('name');
            $t->text('description');
            $t->string('api_version', 20)->default('v1');
            $t->string('status', 30);                              // available | sandbox_available | pilot_only | restricted | coming_soon | temporarily_unavailable | deprecated
            $t->boolean('sandbox_available')->default(false);
            $t->string('pricing_model', 60)->nullable();
            $t->jsonb('regulatory_requirements')->default('[]');
            $t->jsonb('provider_dependencies')->default('[]');
            $t->string('docs_path')->nullable();
            $t->unsignedSmallInteger('sort')->default(0);
            $t->timestamps();
        });

        Schema::create('project_services', function (Blueprint $t) {
            $t->string('project_id', 40);
            $t->string('service_key', 60);
            $t->string('environment', 10);                         // test | live
            $t->boolean('enabled')->default(true);
            $t->timestamp('activated_at')->nullable();
            $t->timestamps();
            $t->primary(['project_id', 'service_key', 'environment']);
            $t->foreign('project_id')->references('id')->on('projects')->cascadeOnDelete();
            $t->foreign('service_key')->references('key')->on('services');
        });

        // Provider registry (PDF §5). live_enabled stays false until contracts + certification exist.
        Schema::create('providers', function (Blueprint $t) {
            $t->string('key', 60)->primary();                      // mpesa_tz, mixx_by_yas, airtel_money_tz, card ...
            $t->string('name');
            $t->string('method_type', 20);                         // mobile_money | card | bank | wallet | rail
            $t->char('country', 2)->nullable();
            $t->jsonb('currencies')->default('["TZS"]');
            $t->string('status', 30);                              // same vocabulary as services
            $t->boolean('sandbox_available')->default(false);
            $t->boolean('live_enabled')->default(false);
            $t->bigInteger('min_amount')->default(100);
            $t->bigInteger('max_amount')->default(5000000);
            $t->boolean('supports_refunds')->default(false);
            $t->boolean('supports_payouts')->default(false);
            $t->string('adapter')->nullable();                     // FQCN of adapter
            $t->unsignedSmallInteger('sort')->default(0);
            $t->timestamps();
        });

        Schema::create('project_payment_methods', function (Blueprint $t) {
            $t->string('project_id', 40);
            $t->string('provider_key', 60);
            $t->boolean('enabled')->default(true);
            $t->timestamps();
            $t->primary(['project_id', 'provider_key']);
            $t->foreign('project_id')->references('id')->on('projects')->cascadeOnDelete();
            $t->foreign('provider_key')->references('key')->on('providers');
        });

        // API credentials. Only a SHA-256 hash of the secret is stored.
        Schema::create('api_keys', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // key_...
            $t->string('project_id', 40)->index();
            $t->string('environment', 10);                         // test | live
            $t->string('type', 15);                                // secret | publishable
            $t->string('name')->nullable();
            $t->string('prefix', 16);                              // sk_test_ / pk_live_ ...
            $t->string('last4', 4);
            $t->char('hash', 64)->unique();
            $t->jsonb('scopes')->default('["*"]');
            $t->jsonb('ip_allowlist')->default('[]');
            $t->timestamp('expires_at')->nullable();
            $t->timestamp('revoked_at')->nullable();
            $t->timestamp('last_used_at')->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->foreign('project_id')->references('id')->on('projects')->cascadeOnDelete();
        });

        Schema::create('payment_intents', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // pi_...
            $t->string('project_id', 40);
            $t->string('environment', 10);
            $t->bigInteger('amount');
            $t->char('currency', 3);
            $t->bigInteger('amount_refunded')->default(0);
            $t->bigInteger('fee_amount')->default(0);
            $t->string('status', 40);
            $t->string('reference', 120)->nullable();
            $t->string('description')->nullable();
            $t->jsonb('allowed_methods');
            $t->string('provider_key', 60)->nullable();
            $t->string('customer_phone', 20)->nullable();
            $t->string('customer_email')->nullable();
            $t->string('client_secret', 80)->unique();
            $t->jsonb('metadata')->default('{}');
            $t->string('failure_code', 60)->nullable();
            $t->string('failure_message')->nullable();
            $t->timestamp('expires_at');
            $t->timestamp('succeeded_at')->nullable();
            $t->timestamps();
            $t->index(['project_id', 'environment', 'created_at']);
            $t->index(['project_id', 'environment', 'status']);
            $t->foreign('project_id')->references('id')->on('projects')->cascadeOnDelete();
            $t->foreign('provider_key')->references('key')->on('providers');
        });

        Schema::create('payment_attempts', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // pa_...
            $t->string('payment_intent_id', 40)->index();
            $t->string('provider_key', 60);
            $t->string('status', 30);                              // pending | succeeded | failed | unknown
            $t->string('provider_reference', 120)->nullable();
            $t->string('customer_phone', 20)->nullable();
            $t->jsonb('provider_request')->default('{}');
            $t->jsonb('provider_response')->default('{}');
            $t->string('failure_code', 60)->nullable();
            $t->timestamps();
            $t->unique(['provider_key', 'provider_reference']);
            $t->foreign('payment_intent_id')->references('id')->on('payment_intents')->cascadeOnDelete();
        });
        // At most ONE unresolved attempt per intent (PDF §16): no second collection while one is pending.
        DB::statement("CREATE UNIQUE INDEX payment_attempts_one_open ON payment_attempts (payment_intent_id) WHERE status IN ('pending','unknown')");

        Schema::create('idempotency_keys', function (Blueprint $t) {
            $t->id();
            $t->string('project_id', 40);
            $t->string('environment', 10);
            $t->string('key', 255);
            $t->string('method', 10);
            $t->string('path');
            $t->char('request_hash', 64);
            $t->unsignedSmallInteger('response_status')->nullable();
            $t->jsonb('response_body')->nullable();
            $t->timestamp('locked_until')->nullable();
            $t->timestamps();
            $t->unique(['project_id', 'environment', 'key']);
        });

        Schema::create('refunds', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // re_...
            $t->string('payment_intent_id', 40)->index();
            $t->string('project_id', 40)->index();
            $t->string('environment', 10);
            $t->bigInteger('amount');
            $t->char('currency', 3);
            $t->string('status', 20);                              // pending | succeeded | failed
            $t->string('reason', 60)->nullable();
            $t->string('provider_reference', 120)->nullable();
            $t->timestamps();
            $t->foreign('payment_intent_id')->references('id')->on('payment_intents');
        });

        // Commercial pricing (PDF §39): never hardcoded. Snapshotted onto each payment via fee_amount.
        Schema::create('pricing_rules', function (Blueprint $t) {
            $t->id();
            $t->string('project_id', 40)->nullable()->index();     // null = platform default
            $t->string('provider_key', 60)->nullable();            // null = any method
            $t->string('environment', 10)->default('live');
            $t->char('currency', 3)->default('TZS');
            $t->unsignedInteger('percent_bps')->default(0);        // 150 = 1.50%
            $t->bigInteger('fixed_amount')->default(0);
            $t->timestamp('effective_from')->useCurrent();
            $t->timestamps();
        });

        // ---------- Double-entry ledger (PDF §19) ----------
        Schema::create('ledger_accounts', function (Blueprint $t) {
            $t->id();
            $t->string('code', 120)->unique();                     // e.g. merchant_payable:prj_x:test:TZS
            $t->string('name');
            $t->string('type', 12);                                // asset | liability | revenue | expense | equity
            $t->string('project_id', 40)->nullable()->index();
            $t->string('environment', 10);
            $t->char('currency', 3);
            $t->timestamps();
        });

        Schema::create('ledger_transactions', function (Blueprint $t) {
            $t->id();
            $t->string('reference', 160)->unique();                // idempotent posting key
            $t->string('description');
            $t->string('source_type', 40)->nullable();
            $t->string('source_id', 40)->nullable();
            $t->timestamp('posted_at')->useCurrent();
            $t->timestamp('created_at')->useCurrent();
        });

        Schema::create('ledger_entries', function (Blueprint $t) {
            $t->id();
            $t->foreignId('ledger_transaction_id')->constrained();
            $t->foreignId('ledger_account_id')->constrained();
            $t->string('direction', 6);                            // debit | credit
            $t->bigInteger('amount');
            $t->char('currency', 3);
            $t->timestamp('created_at')->useCurrent();
        });
        DB::statement("ALTER TABLE ledger_entries ADD CONSTRAINT ledger_entries_amount_positive CHECK (amount > 0)");
        DB::statement("ALTER TABLE ledger_entries ADD CONSTRAINT ledger_entries_direction CHECK (direction IN ('debit','credit'))");

        // Every ledger transaction must balance per currency, checked at COMMIT (deferred).
        DB::unprepared(<<<'SQL'
            CREATE OR REPLACE FUNCTION ledger_assert_balanced() RETURNS trigger AS $$
            DECLARE bad record;
            BEGIN
              SELECT currency,
                     SUM(CASE WHEN direction = 'debit' THEN amount ELSE -amount END) AS net
                INTO bad
                FROM ledger_entries
               WHERE ledger_transaction_id = NEW.ledger_transaction_id
               GROUP BY currency
              HAVING SUM(CASE WHEN direction = 'debit' THEN amount ELSE -amount END) <> 0
               LIMIT 1;
              IF FOUND THEN
                RAISE EXCEPTION 'Ledger transaction % is unbalanced in % by %', NEW.ledger_transaction_id, bad.currency, bad.net;
              END IF;
              RETURN NULL;
            END $$ LANGUAGE plpgsql;

            CREATE CONSTRAINT TRIGGER ledger_entries_balanced
              AFTER INSERT ON ledger_entries
              DEFERRABLE INITIALLY DEFERRED
              FOR EACH ROW EXECUTE FUNCTION ledger_assert_balanced();

            CREATE OR REPLACE FUNCTION ledger_forbid_mutation() RETURNS trigger AS $$
            BEGIN
              RAISE EXCEPTION 'Ledger records are immutable; post a reversal instead';
            END $$ LANGUAGE plpgsql;

            CREATE TRIGGER ledger_entries_immutable BEFORE UPDATE OR DELETE ON ledger_entries
              FOR EACH ROW EXECUTE FUNCTION ledger_forbid_mutation();
            CREATE TRIGGER ledger_transactions_immutable BEFORE UPDATE OR DELETE ON ledger_transactions
              FOR EACH ROW EXECUTE FUNCTION ledger_forbid_mutation();
        SQL);

        // ---------- Events + webhooks (PDF §32) ----------
        Schema::create('events', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // evt_...
            $t->string('project_id', 40);
            $t->string('environment', 10);
            $t->string('type', 60);
            $t->string('object_id', 40)->nullable();
            $t->jsonb('payload');
            $t->timestamp('created_at')->useCurrent();
            $t->index(['project_id', 'environment', 'created_at']);
        });

        Schema::create('webhook_endpoints', function (Blueprint $t) {
            $t->string('id', 40)->primary();                       // we_...
            $t->string('project_id', 40)->index();
            $t->string('environment', 10);
            $t->string('url', 2048);
            $t->text('secret');                                    // encrypted at rest (cast)
            $t->jsonb('events')->default('["*"]');
            $t->boolean('enabled')->default(true);
            $t->timestamps();
            $t->foreign('project_id')->references('id')->on('projects')->cascadeOnDelete();
        });

        Schema::create('webhook_deliveries', function (Blueprint $t) {
            $t->id();
            $t->string('event_id', 40);
            $t->string('webhook_endpoint_id', 40);
            $t->string('status', 20)->default('pending');          // pending | succeeded | failed | dead
            $t->unsignedSmallInteger('attempts')->default(0);
            $t->unsignedSmallInteger('last_response_code')->nullable();
            $t->text('last_error')->nullable();
            $t->timestamp('next_attempt_at')->nullable();
            $t->timestamps();
            $t->unique(['event_id', 'webhook_endpoint_id']);
            $t->foreign('event_id')->references('id')->on('events')->cascadeOnDelete();
            $t->foreign('webhook_endpoint_id')->references('id')->on('webhook_endpoints')->cascadeOnDelete();
        });

        // Request log for the developer dashboard (PDF §9 "Request logs").
        Schema::create('api_request_logs', function (Blueprint $t) {
            $t->id();
            $t->string('request_id', 40)->unique();
            $t->string('project_id', 40)->index();
            $t->string('environment', 10);
            $t->string('method', 10);
            $t->string('path');
            $t->unsignedSmallInteger('status');
            $t->unsignedInteger('duration_ms');
            $t->string('ip', 45)->nullable();
            $t->string('error_code', 60)->nullable();
            $t->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        foreach (['api_request_logs', 'webhook_deliveries', 'webhook_endpoints', 'events'] as $t) {
            Schema::dropIfExists($t);
        }
        DB::unprepared('DROP TABLE IF EXISTS ledger_entries CASCADE; DROP TABLE IF EXISTS ledger_transactions CASCADE;
            DROP FUNCTION IF EXISTS ledger_assert_balanced() CASCADE; DROP FUNCTION IF EXISTS ledger_forbid_mutation() CASCADE;');
        foreach (['ledger_accounts', 'pricing_rules', 'refunds', 'idempotency_keys', 'payment_attempts', 'payment_intents',
            'api_keys', 'project_payment_methods', 'providers', 'project_services', 'services', 'projects',
            'organization_user', 'organizations'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
