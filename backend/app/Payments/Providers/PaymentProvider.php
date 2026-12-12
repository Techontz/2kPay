<?php

namespace App\Payments\Providers;

use App\Models\PaymentAttempt;
use App\Models\PaymentIntent;
use App\Models\Refund;
use Illuminate\Http\Request;

/**
 * Contract every rail (mobile money operator, bank, card acquirer, PSP, national switch) implements.
 * The core never talks to a provider except through this interface (PDF §5).
 */
interface PaymentProvider
{
    public function key(): string;

    /** Start a collection. Must not block on the customer; return pending + next_action. */
    public function initiate(PaymentIntent $intent, PaymentAttempt $attempt): ProviderResult;

    /** Ask the provider for the authoritative status of an attempt (used for unknown outcomes). */
    public function queryStatus(PaymentAttempt $attempt): ProviderResult;

    public function refund(Refund $refund, PaymentAttempt $attempt): ProviderResult;

    /** Verify a callback really came from the provider (signature, IP, mTLS...). */
    public function verifyCallback(Request $request): bool;

    /** Normalise a verified callback. The core then re-validates the state transition. */
    public function parseCallback(Request $request): ProviderResult;
}
