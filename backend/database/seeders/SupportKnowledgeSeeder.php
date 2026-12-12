<?php

namespace Database\Seeders;

use App\Models\SupportKnowledge;
use Illuminate\Database\Seeder;

/**
 * Starter knowledge for the AI support assistant, written from what the system actually does.
 * Staff edit, disable or add entries in Admin → AI assistant. Re-running never overwrites staff edits.
 */
class SupportKnowledgeSeeder extends Seeder
{
    public function run(): void
    {
        $entries = [
            ['Getting started', 'everyone', 'Create a free account at /register. You get a sandbox project straight away with test API keys, test payment links and simulated M-Pesa, Mixx by Yas, Airtel Money, HaloPesa and card payments. No documents are needed to use the sandbox. Real (live) payments need a verified business and an approved project.'],
            ['Sandbox test numbers', 'developers', 'In the sandbox any valid Tanzanian mobile number works. Numbers ending in 0002 fail with insufficient funds, 0003 time out (the payment stays pending confirmation), and 0004 fail because the provider is unavailable. Use the "simulate" action in the dashboard or POST /v1/sandbox/payment-intents/{id}/simulate to make a pending test payment succeed or fail. Sandbox payments never move real money.'],
            ['Going live', 'merchants', 'To take real payments: 1) complete business verification in Dashboard → Verification, 2) once verified, request production access for your project in Dashboard → Projects. 2kPay staff review each request. Live methods are switched on per method only when the provider agreement and certification for that method are in place, so some methods may still show as sandbox only.'],
            ['Verification documents (individual)', 'merchants', 'Individuals provide: one government ID (NIDA national ID, passport, driver\'s licence or voter ID), a selfie holding that ID, and a TIN certificate, plus legal name, TIN, industry, phone, address and region. Upload them in Dashboard → Verification and press submit. Staff review the documents; you will see the result on the same page.'],
            ['Verification documents (company)', 'merchants', 'Companies provide: BRELA certificate of incorporation, business licence, company TIN certificate and the ID of a director, plus legal name, registration number, TIN, industry, phone, address, region and a short business description.'],
            ['Payment links', 'merchants', 'Dashboard → Payment links lets you create a link for a fixed amount or let the customer type the amount, with your logo and colours from a payment profile. Share it on WhatsApp, Instagram, SMS or email. The customer opens it, picks their network, enters their number and approves the prompt on their phone. Links have a short form /p/{code}.'],
            ['How a mobile money payment works', 'everyone', 'The customer enters their mobile money number, 2kPay sends a payment prompt to that phone, and the customer approves it with their own PIN on their phone. 2kPay never asks for a PIN. A payment only shows as paid once the network confirms it; if the network has not answered yet it shows as pending confirmation, never as failed.'],
            ['Refunds', 'merchants', 'You can refund a paid payment fully or partly from the payment\'s details in the dashboard, or with POST /v1/refunds. A refund can never exceed what is left of the payment. Some networks do not support refunds through the API in live mode; the dashboard will say so.'],
            ['Webhooks', 'developers', 'Add an endpoint in Dashboard → Developers → Webhooks. 2kPay signs every event with the header 2K-Signature: t=<timestamp>,v1=<HMAC-SHA256 of "<timestamp>.<raw body>" with your endpoint secret>. Verify against the raw body and reject old timestamps. Deliveries retry with backoff for up to 8 attempts; check delivery logs in the dashboard. Main events: payment.succeeded, payment.failed, payment.requires_action, refund.completed.'],
            ['API keys and security', 'developers', 'Secret keys (sk_test_ / sk_live_) must only be used on your server, never in a mobile app or website code. Publishable keys (pk_) are safe in apps. Send an Idempotency-Key header on every POST that creates or confirms a payment so retries never double-charge. Keys can be rotated and restricted to IP addresses in Dashboard → Developers → API keys.'],
            ['Pricing', 'everyone', 'Building and testing in the sandbox is free. Live rates are agreed per method when the project is activated, with no setup or monthly fees. 2kPay does not publish live rates until each provider agreement is signed, so the assistant must not quote a live percentage.'],
            ['Settlement', 'merchants', 'Payment status and settlement are separate: a payment can be paid before the money has been settled to your account. Settlement to your bank or wallet is done through a licensed settlement partner and is being set up; the dashboard shows settlement status where it applies.'],
        ];
        foreach ($entries as $i => [$title, $audience, $content]) {
            SupportKnowledge::firstOrCreate(['title' => $title], ['content' => $content, 'audience' => $audience, 'sort' => $i + 1]);
        }
    }
}
