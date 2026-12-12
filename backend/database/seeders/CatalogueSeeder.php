<?php

namespace Database\Seeders;

use App\Models\PricingRule;
use App\Models\Provider;
use App\Models\Service;
use Illuminate\Database\Seeder;

/**
 * Service catalogue (PDF §9) and provider registry (PDF §5).
 * Nothing is marked live: live_enabled stays false until a partner agreement,
 * licence and certified integration exist (PDF §3, §42).
 */
class CatalogueSeeder extends Seeder
{
    public function run(): void
    {
        $sandbox = 'sandbox_available';
        $soon = 'coming_soon';
        $restricted = 'restricted';
        $services = [
            ['mobile_money_collection', 'Mobile money collection', 'Collect from M-Pesa, Mixx by Yas, Airtel Money and HaloPesa through one API.', $sandbox, true, 'per_transaction', ['PSP partner agreement', 'BoT payment service authorisation'], ['mpesa_tz', 'mixx_by_yas', 'airtel_money_tz', 'halopesa']],
            ['card_payments', 'Card payments', 'Visa and Mastercard via hosted fields and 3-D Secure through an acquiring partner.', $sandbox, true, 'per_transaction', ['Acquiring partner', 'PCI DSS scope assessment'], ['card']],
            ['bank_payments', 'Bank payments', 'Pay by bank transfer and bank-hosted gateways.', $soon, false, 'per_transaction', ['Bank partnership agreements'], ['nmb', 'crdb', 'nbc']],
            ['hosted_checkout', 'Hosted checkout', 'A ready-made, bilingual checkout page that shows only the methods you enable.', $soon, false, 'included', [], []],
            ['payment_links', 'Payment links', 'Single-use and reusable links you can share without code.', $soon, false, 'included', [], []],
            ['qr_payments', 'QR payment acceptance', 'Static and dynamic merchant QR codes.', $soon, false, 'per_transaction', ['National QR standard compliance'], []],
            ['payment_status', 'Payment status verification', 'Authoritative status lookups and signed webhooks.', $sandbox, true, 'included', [], []],
            ['refunds', 'Refunds', 'Full and partial refunds with ledger-backed reconciliation.', $sandbox, true, 'included', [], []],
            ['recurring_payments', 'Recurring payments', 'Payment requests and approved mandates on a schedule.', $soon, false, 'per_transaction', ['Provider mandate support'], []],
            ['subscriptions', 'Subscriptions', 'Plans, trials, upgrades and failed-payment recovery.', $soon, false, 'subscription', [], []],
            ['invoicing', 'Invoicing', 'Invoices, reminders, partial payments and receipts.', $soon, false, 'subscription', ['TRA fiscal integration for official receipts'], []],
            ['mass_payouts', 'Mass payouts', 'Bulk disbursements with maker-checker approval.', $restricted, false, 'per_payout', ['Disbursement partner', 'Enhanced KYB'], []],
            ['merchant_settlement', 'Merchant settlement', 'Scheduled settlement to merchant bank or wallet accounts.', $restricted, false, 'included', ['Licensed settlement partner'], []],
            ['split_payments', 'Split payments', 'Marketplace allocations by amount, percentage or rule.', $soon, false, 'per_transaction', ['Licensed partner for fund movement'], []],
            ['escrow', 'Escrow', 'Partner-operated conditional release linked to delivery events.', $restricted, false, 'per_transaction', ['Licensed escrow partner'], []],
            ['currency_conversion', 'Currency conversion', 'Approved FX for multi-currency acceptance.', $soon, false, 'fx_margin', ['FX partner', 'BoT FX rules'], []],
            ['cross_border', 'Cross-border payments', 'Regional rails such as PAPSS.', $soon, false, 'per_transaction', ['Cross-border authorisation'], []],
            ['fraud_prevention', 'Fraud prevention', 'Velocity limits, device risk and manual review.', $soon, false, 'included', [], []],
            ['payment_routing', 'Payment routing', 'Rule-based routing with controlled failover.', $soon, false, 'included', [], []],
            ['reconciliation', 'Reconciliation', 'Statement matching with exception queues.', $soon, false, 'subscription', [], []],
            ['softpos', 'SoftPOS', 'Tap-to-phone acceptance on certified devices.', $restricted, false, 'per_transaction', ['Acquirer + scheme certification'], []],
            ['financial_analytics', 'Financial analytics', 'Volume, success rates and net revenue.', $sandbox, true, 'included', [], []],
            ['ai_payment_intelligence', 'AI payment intelligence', 'Anomaly detection and natural-language search. Advisory only.', $soon, false, 'subscription', [], []],
            ['merchant_verification', 'Merchant verification', 'KYC and KYB through approved verification providers.', $soon, false, 'included', [], []],
            ['white_label', 'White-label processing', 'Your brand on checkout and receipts.', $soon, false, 'custom', [], []],
        ];
        foreach ($services as $i => [$key, $name, $desc, $status, $sbx, $pricing, $reg, $deps]) {
            Service::updateOrCreate(['key' => $key], [
                'name' => $name, 'description' => $desc, 'status' => $status, 'sandbox_available' => $sbx,
                'pricing_model' => $pricing, 'regulatory_requirements' => $reg, 'provider_dependencies' => $deps,
                'docs_path' => "/docs/{$key}", 'sort' => $i,
            ]);
        }

        $providers = [
            // key, name, type, sandbox, refunds, min, max
            ['mpesa_tz', 'M-Pesa', 'mobile_money', true, true, 100, 5_000_000],
            ['mixx_by_yas', 'Mixx by Yas', 'mobile_money', true, true, 100, 5_000_000],
            ['airtel_money_tz', 'Airtel Money', 'mobile_money', true, true, 100, 5_000_000],
            ['halopesa', 'HaloPesa', 'mobile_money', true, false, 100, 3_000_000],
            ['tpesa', 'T-Pesa', 'mobile_money', false, false, 100, 3_000_000],
            ['azampesa', 'AzamPesa', 'mobile_money', false, false, 100, 3_000_000],
            ['card', 'Visa / Mastercard', 'card', true, true, 1_000, 20_000_000],
            ['nmb', 'NMB Bank', 'bank', false, false, 1_000, 100_000_000],
            ['crdb', 'CRDB Bank', 'bank', false, false, 1_000, 100_000_000],
            ['nbc', 'NBC Bank', 'bank', false, false, 1_000, 100_000_000],
            ['tips', 'TIPS', 'rail', false, false, 100, 20_000_000],
            ['gepg', 'GePG', 'rail', false, false, 100, 100_000_000],
        ];
        foreach ($providers as $i => [$key, $name, $type, $sbx, $refunds, $min, $max]) {
            Provider::updateOrCreate(['key' => $key], [
                'name' => $name, 'method_type' => $type, 'country' => 'TZ', 'currencies' => ['TZS'],
                'status' => $sbx ? 'sandbox_available' : 'coming_soon', 'sandbox_available' => $sbx,
                'live_enabled' => false, 'supports_refunds' => $refunds, 'min_amount' => $min, 'max_amount' => $max, 'sort' => $i,
            ]);
        }

        // Sandbox-only demonstration pricing so fee maths is visible in test mode. No live pricing is seeded:
        // commercial rates are configured per contract by the commercial team.
        PricingRule::updateOrCreate(['project_id' => null, 'provider_key' => null, 'environment' => 'test', 'currency' => 'TZS'],
            ['percent_bps' => 150, 'fixed_amount' => 0, 'effective_from' => now()->subYear()]);
    }
}
