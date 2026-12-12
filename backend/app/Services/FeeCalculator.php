<?php

namespace App\Services;

use App\Models\PricingRule;

/** Configurable pricing (PDF §39). Most specific rule wins; the result is snapshotted on the payment. */
class FeeCalculator
{
    public function feeFor(string $projectId, string $providerKey, string $environment, string $currency, int $amount): int
    {
        $rule = PricingRule::query()
            ->where('environment', $environment)
            ->where('currency', $currency)
            ->where('effective_from', '<=', now())
            ->where(fn ($q) => $q->whereNull('project_id')->orWhere('project_id', $projectId))
            ->where(fn ($q) => $q->whereNull('provider_key')->orWhere('provider_key', $providerKey))
            ->orderByRaw('(project_id IS NOT NULL) DESC, (provider_key IS NOT NULL) DESC, effective_from DESC')
            ->first();

        if (! $rule) {
            return 0;
        }
        // Round half up on integer minor units.
        $fee = intdiv($amount * $rule->percent_bps + 5000, 10000) + $rule->fixed_amount;

        return max(0, min($fee, $amount));
    }
}
