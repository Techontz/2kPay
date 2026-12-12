<?php

namespace App\Services;

use App\Models\LedgerAccount;
use App\Models\LedgerEntry;
use App\Models\LedgerTransaction;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * Double-entry ledger (PDF §19).
 * - Integer minor units only.
 * - Postings are idempotent by reference.
 * - Balance is enforced again by a DEFERRED Postgres constraint trigger at commit,
 *   and rows are immutable (UPDATE/DELETE raise). Corrections are reversals.
 *
 * The ledger records obligations; it does not mean 2K holds funds. Funds sit with licensed partners.
 */
class Ledger
{
    /**
     * @param  list<array{account: LedgerAccount, direction: 'debit'|'credit', amount: int}>  $lines
     */
    public function post(string $reference, string $description, array $lines, ?string $sourceType = null, ?string $sourceId = null): LedgerTransaction
    {
        if ($existing = LedgerTransaction::where('reference', $reference)->first()) {
            return $existing;                                   // idempotent re-post
        }

        $lines = array_values(array_filter($lines, fn ($l) => $l['amount'] !== 0));
        $net = [];
        foreach ($lines as $l) {
            if (! is_int($l['amount']) || $l['amount'] < 0) {
                throw new InvalidArgumentException('Ledger amounts must be positive integers (minor units).');
            }
            $cur = $l['account']->currency;
            $net[$cur] = ($net[$cur] ?? 0) + ($l['direction'] === 'debit' ? $l['amount'] : -$l['amount']);
        }
        if ($lines === [] || array_filter($net) !== []) {
            throw new InvalidArgumentException("Unbalanced ledger posting {$reference}.");
        }

        return DB::transaction(function () use ($reference, $description, $lines, $sourceType, $sourceId) {
            $tx = LedgerTransaction::create(compact('reference', 'description') + [
                'source_type' => $sourceType, 'source_id' => $sourceId,
            ]);
            foreach ($lines as $l) {
                LedgerEntry::create([
                    'ledger_transaction_id' => $tx->id,
                    'ledger_account_id' => $l['account']->id,
                    'direction' => $l['direction'],
                    'amount' => $l['amount'],
                    'currency' => $l['account']->currency,
                ]);
            }

            return $tx;
        });
    }

    public function account(string $kind, ?string $owner, string $environment, string $currency): LedgerAccount
    {
        [$type, $name] = match ($kind) {
            'provider_clearing' => ['asset', "Provider clearing ({$owner})"],
            'merchant_payable' => ['liability', "Merchant payable ({$owner})"],
            'fee_revenue' => ['revenue', 'Processing fee revenue'],
            default => throw new InvalidArgumentException("Unknown ledger account kind {$kind}"),
        };
        $code = implode(':', array_filter([$kind, $owner, $environment, $currency]));

        return LedgerAccount::firstOrCreate(['code' => $code], [
            'name' => $name,
            'type' => $type,
            'project_id' => $kind === 'merchant_payable' ? $owner : null,
            'environment' => $environment,
            'currency' => $currency,
        ]);
    }

    /** Signed balance in the account's normal direction (assets debit-normal, others credit-normal). */
    public function balance(LedgerAccount $account): int
    {
        $row = DB::table('ledger_entries')->where('ledger_account_id', $account->id)
            ->selectRaw("COALESCE(SUM(CASE WHEN direction='debit' THEN amount ELSE -amount END),0) AS net")->first();
        $net = (int) $row->net;

        return in_array($account->type, ['asset', 'expense'], true) ? $net : -$net;
    }
}
