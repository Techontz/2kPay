<?php

return [
    // Shared secret used to sign sandbox provider callbacks. Never used for live traffic.
    'sandbox_provider_secret' => env('TWOK_SANDBOX_PROVIDER_SECRET', 'sandbox-provider-dev-secret'),

    // Default payment intent lifetime (seconds).
    'intent_ttl' => (int) env('TWOK_INTENT_TTL', 1800),

    // Webhook delivery
    'webhooks' => [
        'timeout' => 10,
        'max_attempts' => 8,                       // exponential backoff, then dead-letter
        'tolerance_seconds' => 300,                // signature timestamp tolerance (documented for receivers)
        // Allow http:// and private addresses for TEST endpoints only when explicitly enabled (local development).
        'allow_private_test_urls' => (bool) env('TWOK_ALLOW_PRIVATE_WEBHOOKS', false),
    ],

    'idempotency_ttl_hours' => 24,

    // Public web app (hosted checkout pages live at {web_url}/pay/{code}).
    'web_url' => rtrim((string) env('TWOK_WEB_URL', 'http://localhost:3100'), '/'),

    // Default live transaction limits by account type (TZS). 2kPay may change them for a business after review.
    'limits' => [
        'individual' => ['collection_min' => 500, 'collection_max' => 5_000_000, 'collection_daily' => 20_000_000,
            'payout_min' => 5_000, 'payout_max' => 2_000_000, 'payout_daily' => 5_000_000],
        'company' => ['collection_min' => 500, 'collection_max' => 100_000_000, 'collection_daily' => 500_000_000,
            'payout_min' => 5_000, 'payout_max' => 10_000_000, 'payout_daily' => 100_000_000],
    ],

    // Smallest amount a payment link or checkout may ask for (TZS, integer minor units).
    'checkout_min_amount' => 500,

    // Homepage payments counter: also count sandbox payments on top of the admin-set starting number.
    // Set TWOK_STATS_COUNT_SANDBOX=false in production so only real (live) payments are added.
    // On AWS: trust CloudFront's viewer-address header for the client IP (see ViewerAddress middleware).
    'behind_cloudfront' => (bool) env('TWOK_BEHIND_CLOUDFRONT', false),
    'viewer_header' => env('TWOK_VIEWER_HEADER', 'CloudFront-Viewer-Address'),

    'stats_count_sandbox' => (bool) env('TWOK_STATS_COUNT_SANDBOX', true),
];
