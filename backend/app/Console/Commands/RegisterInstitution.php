<?php

namespace App\Console\Commands;

use App\Models\InstitutionalClient;
use App\Models\InstitutionalMerchant;
use App\Models\Settlement;
use App\Services\Institutions;
use App\Services\Settlements;
use Illuminate\Console\Command;

/**
 * Operator commands for institutional clients. Only runnable on the server: credentials are printed once.
 *
 *   php artisan twok:institution register                      # registers TAIFA (defaults below)
 *   php artisan twok:institution key TAIFA --mode=test          # issue / rotate a scoped key
 *   php artisan twok:institution settle TAIFA --mode=test       # batch unsettled payments per merchant
 *   php artisan twok:institution complete stl_... --ref=X      # sandbox: mark a settlement paid
 *   php artisan twok:institution settlement-config TAIFA MERCHANT_001 NMB-ACC-REF
 */
class RegisterInstitution extends Command
{
    protected $signature = 'twok:institution {action} {code=TAIFA} {arg?} {arg2?}
        {--mode=test : test or live} {--name=TAIFA Super App} {--organization=The Next Technology Company Limited} {--ref=} {--reason=}';
    protected $description = 'Register and operate institutional clients (TAIFA)';

    public function handle(Institutions $institutions, Settlements $settlements): int
    {
        $code = strtoupper($this->argument('code'));

        return match ($this->argument('action')) {
            'register' => $this->register($institutions, $code),
            'key' => $this->key($institutions, $code),
            'settle' => $this->settle($settlements, $code),
            'complete' => $this->completeSettlement($settlements),
            'fail' => $this->failSettlement($settlements),
            'settlement-config' => $this->settlementConfig($code),
            default => $this->fail('Unknown action. Use register, key, settle, complete, fail or settlement-config.'),
        };
    }

    private function register(Institutions $institutions, string $code): int
    {
        [$client, $secret] = $institutions->register([
            'code' => $code, 'name' => $this->option('name'), 'organization' => $this->option('organization'),
            'category' => 'enterprise', 'integration_category' => 'first_party_api', 'country' => 'TZ', 'currency' => 'TZS',
        ]);
        $this->info(($secret ? 'Registered ' : 'Already registered ').$client->code." ({$client->id}), sandbox.");
        if ($secret) {
            $this->line('Test secret key (shown once, store it in TAIFA\'s server-side secret manager, never in the app):');
            $this->line($secret);
        }

        return self::SUCCESS;
    }

    private function key(Institutions $institutions, string $code): int
    {
        $client = InstitutionalClient::where('code', $code)->firstOrFail();
        $this->line($institutions->issueKey($client, $this->option('mode'), 'Issued '.now()->toDateString()));
        $this->comment('Revoke the old key in the dashboard once TAIFA has switched.');

        return self::SUCCESS;
    }

    private function settle(Settlements $settlements, string $code): int
    {
        $client = InstitutionalClient::where('code', $code)->firstOrFail();
        $made = $settlements->build($client, $this->option('mode'));
        $this->info($made->count().' settlement(s) created.');
        foreach ($made as $s) {
            $this->line("{$s->id}  net {$s->net_amount} {$s->currency}  ({$s->payment_count} payments)  pending");
        }

        return self::SUCCESS;
    }

    private function completeSettlement(Settlements $settlements): int
    {
        $s = Settlement::findOrFail($this->argument('code'));
        $settlements->complete($s, $this->option('ref') ?: 'SBX-SETTLE-'.now()->format('YmdHis'));
        $this->info("{$s->id} completed.");

        return self::SUCCESS;
    }

    private function failSettlement(Settlements $settlements): int
    {
        $s = Settlement::findOrFail($this->argument('code'));
        $settlements->fail($s, $this->option('reason') ?: 'Rejected by settlement partner');
        $this->info("{$s->id} failed; its payments return to the next batch.");

        return self::SUCCESS;
    }

    /** Settlement destinations are set by staff after KYB, never by the client's API. */
    private function settlementConfig(string $code): int
    {
        $client = InstitutionalClient::where('code', $code)->firstOrFail();
        $m = InstitutionalMerchant::where('institutional_client_id', $client->id)->where('environment', $this->option('mode'))
            ->where('merchant_reference', $this->argument('arg'))->firstOrFail();
        $m->update(['settlement_config_reference' => $this->argument('arg2')]);
        $this->info("Settlement configuration set for {$m->merchant_reference}.");

        return self::SUCCESS;
    }
}
