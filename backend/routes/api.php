<?php

use App\Http\Controllers\Dashboard\AuthController;
use App\Http\Controllers\Dashboard\CollectController;
use App\Http\Controllers\Dashboard\DeveloperController;
use App\Http\Controllers\Dashboard\PaymentsController;
use App\Http\Controllers\Dashboard\ProjectController;
use App\Http\Controllers\Dashboard\VerificationController;
use App\Http\Controllers\Public\CheckoutController;
use App\Http\Controllers\Public\StatsController;
use App\Http\Controllers\V1\CallbackController;
use App\Http\Controllers\V1\CheckoutSessionController;
use App\Http\Controllers\V1\InstitutionalController;
use App\Http\Controllers\V1\MiscController;
use App\Http\Controllers\V1\PaymentIntentController;
use App\Http\Controllers\V1\RefundController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public payments API  —  https://api.2kpay.co.tz/v1  (secret key auth)
|--------------------------------------------------------------------------
*/
// Public platform counts for the marketing site (real COUNTs, cached 10 minutes)
Route::get('/public/stats', [StatsController::class, 'show'])->middleware('throttle:60,1');
Route::get('/public/partners', [StatsController::class, 'partners'])->middleware('throttle:60,1');
Route::get('/public/assistant-knowledge', [StatsController::class, 'assistantKnowledge'])->middleware('throttle:120,1');

Route::get('/v1/status', [MiscController::class, 'status'])->middleware('twok.context');

Route::prefix('v1')->middleware(['twok.context', 'twok.key', 'throttle:twok-api'])->group(function () {
    // Scopes: merchant keys hold "*" (unchanged behaviour); institutional keys (TAIFA) hold an explicit list.
    Route::get('payment-methods', [MiscController::class, 'paymentMethods'])->middleware('twok.scope:payments:read');
    Route::post('payment-methods/lookup', [MiscController::class, 'lookupPhone'])->middleware('twok.scope:payments:read');
    Route::post('payment-methods/detect-provider', [InstitutionalController::class, 'detectProvider'])->middleware('twok.scope:payments:read');

    Route::get('payment-intents', [PaymentIntentController::class, 'index'])->middleware('twok.scope:payments:read');
    Route::post('payment-intents', [PaymentIntentController::class, 'store'])->middleware(['twok.scope:payments:write', 'twok.idempotency:required']);
    Route::get('payment-intents/{id}', [PaymentIntentController::class, 'show'])->middleware('twok.scope:payments:read');
    Route::post('payment-intents/{id}/confirm', [PaymentIntentController::class, 'confirm'])->middleware(['twok.scope:payments:write', 'twok.idempotency:required']);
    Route::post('payment-intents/{id}/cancel', [PaymentIntentController::class, 'cancel'])->middleware(['twok.scope:payments:write', 'twok.idempotency']);

    Route::get('refunds', [RefundController::class, 'index'])->middleware('twok.scope:refunds:read');
    Route::post('refunds', [RefundController::class, 'store'])->middleware(['twok.scope:refunds:write', 'twok.idempotency:required']);
    Route::get('refunds/{id}', [RefundController::class, 'show'])->middleware('twok.scope:refunds:read');

    Route::get('events', [MiscController::class, 'events'])->middleware('twok.scope:events:read');
    Route::get('events/{id}', [MiscController::class, 'event'])->middleware('twok.scope:events:read');

    Route::post('sandbox/payment-intents/{id}/simulate', [MiscController::class, 'simulate'])->middleware('twok.scope:payments:write');

    // Institutional clients (TAIFA integration contract v1, docs/taifa-integration/openapi.yaml)
    Route::get('institution', [InstitutionalController::class, 'me']);
    Route::get('merchants', [InstitutionalController::class, 'merchants'])->middleware('twok.scope:merchants:read');
    Route::post('merchants', [InstitutionalController::class, 'upsertMerchant'])->middleware(['twok.scope:merchants:write', 'twok.idempotency']);
    Route::get('customers/{customer}/payment-instruments', [InstitutionalController::class, 'customerInstruments'])->middleware('twok.scope:instruments:read');
    Route::post('payment-instruments/link', [InstitutionalController::class, 'linkInstrument'])->middleware(['twok.scope:instruments:write', 'twok.idempotency:required']);
    Route::post('payment-instruments/unlink', [InstitutionalController::class, 'unlinkInstrument'])->middleware(['twok.scope:instruments:write', 'twok.idempotency']);
    Route::get('wallets/{id}/balance', [InstitutionalController::class, 'wallet'])->middleware('twok.scope:payments:read');
    Route::get('wallets/{id}/transactions', [InstitutionalController::class, 'wallet'])->middleware('twok.scope:payments:read');
    Route::get('transactions', [InstitutionalController::class, 'transactions'])->middleware('twok.scope:transactions:read');
    Route::get('transactions/{id}', [InstitutionalController::class, 'transaction'])->middleware('twok.scope:transactions:read');
    Route::get('settlements', [InstitutionalController::class, 'settlements'])->middleware('twok.scope:settlements:read');
    Route::get('settlements/{id}', [InstitutionalController::class, 'settlement'])->middleware('twok.scope:settlements:read');
    Route::post('cash-reports', [InstitutionalController::class, 'reportCash'])->middleware(['twok.scope:cash:write', 'twok.idempotency:required']);
});

// Provider callbacks: verified by each provider adapter, never by API key.
// Checkout sessions and payment links: secret keys, or link keys (plk_) which may only create/read links.
Route::prefix('v1')->middleware(['twok.context', 'twok.key:secret,link', 'throttle:twok-api'])->group(function () {
    Route::get('checkout-sessions', [CheckoutSessionController::class, 'index'])->middleware('twok.scope:payments:read');
    Route::post('checkout-sessions', [CheckoutSessionController::class, 'store'])->middleware(['twok.scope:payments:write', 'twok.idempotency']);
    Route::get('checkout-sessions/{id}', [CheckoutSessionController::class, 'show'])->middleware('twok.scope:payments:read');
    Route::post('checkout-sessions/{id}/cancel', [CheckoutSessionController::class, 'cancel'])->middleware('twok.scope:payments:write');
});

// Hosted checkout page (public, no auth). The web app renders it at /pay/{code}.
Route::prefix('checkout/{code}')->middleware(['twok.context', 'throttle:twok-checkout'])->group(function () {
    Route::get('/', [CheckoutController::class, 'show']);
    Route::post('pay', [CheckoutController::class, 'pay']);
    Route::post('sandbox', [CheckoutController::class, 'simulate']);
});

Route::post('/callbacks/{provider}', [CallbackController::class, 'handle'])->middleware('throttle:twok-callbacks');

/*
|--------------------------------------------------------------------------
| Dashboard API  —  used by the web portal and the mobile app (Sanctum tokens)
|--------------------------------------------------------------------------
*/
Route::prefix('dashboard')->group(function () {
    Route::post('register', [AuthController::class, 'register'])->middleware('throttle:twok-auth');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:twok-auth');
    Route::get('catalogue', [ProjectController::class, 'catalogue']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);

        Route::get('organizations/{org}/verification', [VerificationController::class, 'show']);
        Route::patch('organizations/{org}/verification', [VerificationController::class, 'update']);
        Route::post('organizations/{org}/verification/documents', [VerificationController::class, 'upload']);
        Route::delete('organizations/{org}/verification/documents/{doc}', [VerificationController::class, 'destroy']);
        Route::get('organizations/{org}/verification/documents/{doc}/file', [VerificationController::class, 'file']);
        Route::post('organizations/{org}/verification/submit', [VerificationController::class, 'submit']);

        Route::get('projects', [ProjectController::class, 'index']);
        Route::post('projects', [ProjectController::class, 'store']);
        Route::get('projects/{id}', [ProjectController::class, 'show']);
        Route::patch('projects/{id}', [ProjectController::class, 'update']);
        Route::post('projects/{id}/live-request', [ProjectController::class, 'requestLive']);

        Route::get('projects/{p}/keys', [DeveloperController::class, 'keys']);
        Route::post('projects/{p}/keys', [DeveloperController::class, 'createKey']);
        Route::post('projects/{p}/keys/{key}/rotate', [DeveloperController::class, 'rotateKey']);
        Route::post('projects/{p}/keys/{key}/revoke', [DeveloperController::class, 'revokeKey']);

        Route::get('projects/{p}/webhooks', [DeveloperController::class, 'webhooks']);
        Route::post('projects/{p}/webhooks', [DeveloperController::class, 'createWebhook']);
        Route::delete('projects/{p}/webhooks/{id}', [DeveloperController::class, 'deleteWebhook']);
        Route::post('projects/{p}/webhooks/{id}/test', [DeveloperController::class, 'testWebhook']);
        Route::get('projects/{p}/webhook-deliveries', [DeveloperController::class, 'deliveries']);
        Route::get('projects/{p}/logs', [DeveloperController::class, 'logs']);

        Route::get('projects/{p}/payments', [PaymentsController::class, 'index']);
        Route::get('projects/{p}/payments/{id}', [PaymentsController::class, 'show']);
        Route::get('projects/{p}/summary', [PaymentsController::class, 'summary']);

        Route::get('projects/{p}/profiles', [CollectController::class, 'profiles']);
        Route::post('projects/{p}/profiles', [CollectController::class, 'createProfile']);
        Route::patch('projects/{p}/profiles/{id}', [CollectController::class, 'updateProfile']);
        Route::post('projects/{p}/profiles/{id}/logo', [CollectController::class, 'uploadLogo']);
        Route::delete('projects/{p}/profiles/{id}', [CollectController::class, 'deleteProfile']);
        Route::get('projects/{p}/links', [CollectController::class, 'links']);
        Route::post('projects/{p}/links', [CollectController::class, 'createLink']);
        Route::get('projects/{p}/links/{id}', [CollectController::class, 'showLink']);
        Route::post('projects/{p}/links/{id}/cancel', [CollectController::class, 'cancelLink']);
        Route::get('projects/{p}/link-key', [CollectController::class, 'linkKey']);
        Route::post('projects/{p}/link-key', [CollectController::class, 'regenerateLinkKey']);
        Route::post('projects/{p}/payment-requests', [CollectController::class, 'requestPayment']);
        Route::post('projects/{p}/payments/{id}/simulate', [CollectController::class, 'simulatePayment']);
    });
});

/*
|--------------------------------------------------------------------------
| Admin panel API (2kPay staff only)
|--------------------------------------------------------------------------
*/
Route::prefix('admin')->middleware(['auth:sanctum', 'twok.staff'])->group(function () {
    Route::get('overview', [\App\Http\Controllers\Admin\AdminController::class, 'overview']);
    Route::get('merchants', [\App\Http\Controllers\Admin\AdminController::class, 'merchants']);
    Route::get('merchants/{id}', [\App\Http\Controllers\Admin\AdminController::class, 'merchant']);
    Route::get('merchants/{org}/documents/{doc}/file', [\App\Http\Controllers\Admin\AdminController::class, 'document']);
    Route::post('merchants/{id}/verification', [\App\Http\Controllers\Admin\AdminController::class, 'decide']);
    Route::get('live-requests', [\App\Http\Controllers\Admin\AdminController::class, 'liveRequests']);
    Route::post('live-requests/{id}', [\App\Http\Controllers\Admin\AdminController::class, 'decideLive']);

    // Homepage content
    Route::get('partners', [\App\Http\Controllers\Admin\SiteController::class, 'partners']);
    Route::post('partners', [\App\Http\Controllers\Admin\SiteController::class, 'createPartner']);
    Route::patch('partners/{id}', [\App\Http\Controllers\Admin\SiteController::class, 'updatePartner'])->whereNumber('id');
    Route::delete('partners/{id}', [\App\Http\Controllers\Admin\SiteController::class, 'deletePartner'])->whereNumber('id');
    Route::post('partners/{id}/logo', [\App\Http\Controllers\Admin\SiteController::class, 'partnerLogo'])->whereNumber('id');
    Route::delete('partners/{id}/logo', [\App\Http\Controllers\Admin\SiteController::class, 'removePartnerLogo'])->whereNumber('id');
    // Institutional clients (TAIFA workspace)
    Route::get('institutions', [\App\Http\Controllers\Admin\InstitutionsController::class, 'index']);
    Route::get('institutions/{id}', [\App\Http\Controllers\Admin\InstitutionsController::class, 'show']);
    Route::get('assistant/knowledge', [\App\Http\Controllers\Admin\SiteController::class, 'knowledge']);
    Route::post('assistant/knowledge', [\App\Http\Controllers\Admin\SiteController::class, 'saveKnowledge']);
    Route::patch('assistant/knowledge/{id}', [\App\Http\Controllers\Admin\SiteController::class, 'saveKnowledge'])->whereNumber('id');
    Route::delete('assistant/knowledge/{id}', [\App\Http\Controllers\Admin\SiteController::class, 'deleteKnowledge'])->whereNumber('id');
    Route::get('site-settings', [\App\Http\Controllers\Admin\SiteController::class, 'settings']);
    Route::patch('site-settings', [\App\Http\Controllers\Admin\SiteController::class, 'updateSettings']);
});
