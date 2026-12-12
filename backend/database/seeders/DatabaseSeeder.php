<?php

namespace Database\Seeders;

use App\Models\PaymentIntent;
use App\Models\User;
use App\Services\Onboarding;
use App\Services\Payments;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(CatalogueSeeder::class);
        $this->call(SupportKnowledgeSeeder::class);

        // First homepage partner. Staff add, edit and reorder the rest in the admin panel (/admin/site).
        \App\Models\Partner::firstOrCreate(['name' => '2kTunes'], ['url' => 'https://2ktunes.com', 'sort' => 1]);

        if (! app()->environment('local')) {
            return;
        }

        // TAIFA Super App: first institutional client (sandbox). Its key is printed by `php artisan twok:institution key TAIFA`.
        [$taifa] = app(\App\Services\Institutions::class)->register([
            'code' => 'TAIFA', 'name' => 'TAIFA Super App', 'organization' => 'The Next Technology Company Limited',
        ]);
        foreach ([['MERCHANT_001', 'Mama Lishe Kariakoo', ['TABLE_01', 'TABLE_02', 'TILL_1']], ['WINGA_014', 'Winga Electronics', []]] as [$ref, $name, $outlets]) {
            \App\Models\InstitutionalMerchant::firstOrCreate(
                ['institutional_client_id' => $taifa->id, 'environment' => 'test', 'merchant_reference' => $ref],
                ['name' => $name, 'outlets' => $outlets]);
        }

        // Local staff account for the admin panel (/admin). Never created outside local.
        User::firstOrCreate(['email' => 'admin@2kpay.test'], ['name' => '2kPay Staff', 'password' => 'admin-password-2k'])
            ->forceFill(['is_staff' => true])->save();

        // Local demo workspace. Sandbox data only, created through the real payment engine.
        $user = User::firstOrCreate(['email' => 'demo@2kpay.test'], ['name' => 'Neema Mushi', 'password' => 'demo-password-2k']);
        if ($user->organizations()->exists()) {
            return;
        }
        $onboarding = app(Onboarding::class);
        $org = $onboarding->registerOrganization($user, 'Duka Online Ltd', 'company');
        [$project, $keys] = $onboarding->createProject($org, ['name' => 'Duka Online', 'platform' => 'web', 'category' => 'E-commerce'], $user->id);
        $onboarding->createProject($org, ['name' => 'Safari Rides', 'platform' => 'mobile', 'category' => 'Mobility',
            'payment_methods' => ['mixx_by_yas', 'halopesa', 'mpesa_tz']], $user->id);

        $payments = app(Payments::class);
        $methods = ['mpesa_tz', 'mpesa_tz', 'mpesa_tz', 'mixx_by_yas', 'mixx_by_yas', 'airtel_money_tz', 'airtel_money_tz', 'halopesa', 'card'];
        $phones = ['mpesa_tz' => '0754', 'mixx_by_yas' => '0714', 'airtel_money_tz' => '0784', 'halopesa' => '0624', 'card' => '0754'];
        mt_srand(2026);
        // Oldest first, so IDs (time-ordered ULIDs) and created_at agree, as they do in production.
        $offsets = array_map(fn () => mt_rand(5, 30 * 24 * 60), range(1, 140));
        rsort($offsets);

        for ($n = 1; $n <= 140; $n++) {
            $method = $methods[array_rand($methods)];
            $amount = [5_000, 12_500, 25_000, 48_000, 75_000, 120_000, 250_000][mt_rand(0, 6)];
            $intent = $payments->create($project, 'test', ['amount' => $amount, 'currency' => 'TZS', 'reference' => sprintf('ORDER-%04d', 1000 + $n)]);
            $phone = $phones[$method].sprintf('%06d', mt_rand(100000, 999999));
            $payments->confirm($intent, $method, $phone);

            $roll = mt_rand(1, 100);
            $attempt = $intent->attempts()->latest()->first();
            if ($roll <= 86) {
                $payments->applyOutcome($attempt, \App\Payments\Providers\ProviderResult::succeeded($attempt->provider_reference));
            } elseif ($roll <= 95) {
                $payments->applyOutcome($attempt, \App\Payments\Providers\ProviderResult::failed($attempt->provider_reference, 'insufficient_funds', 'The customer has insufficient funds.'));
            } // else: left pending, as in real life

            // Spread history over the last 30 days (intents are mutable; ledger rows are not touched).
            $at = now()->subMinutes($offsets[$n - 1]);
            DB::table('payment_intents')->where('id', $intent->id)->update(['created_at' => $at, 'updated_at' => $at,
                'succeeded_at' => DB::raw("CASE WHEN succeeded_at IS NULL THEN NULL ELSE '{$at->copy()->addMinute()}'::timestamp END")]);
            DB::table('payment_attempts')->where('payment_intent_id', $intent->id)->update(['created_at' => $at]);
            DB::table('events')->where('object_id', $intent->id)->update(['created_at' => DB::raw("'{$at}'::timestamp + (CASE WHEN type = 'payment.created' THEN interval '0' ELSE interval '1 minute' END)")]);
        }
        $refundable = PaymentIntent::where('project_id', $project->id)->where('status', 'succeeded')->limit(3)->get();
        foreach ($refundable as $i => $pi) {
            $payments->refund($pi, $i === 0 ? null : intdiv($pi->amount, 2), 'requested_by_customer');
        }

        $this->command?->info("Demo login: demo@2kpay.test / demo-password-2k");
        $this->command?->info("Duka Online test secret key: {$keys['secret']}");
    }
}
