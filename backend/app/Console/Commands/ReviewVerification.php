<?php

namespace App\Console\Commands;

use App\Models\Organization;
use App\Services\Verification;
use Illuminate\Console\Command;

/** Staff tool: approve or reject a pending business verification. */
class ReviewVerification extends Command
{
    protected $signature = 'twok:review-verification {organization? : Organization id (omit to list pending)} {decision? : approve|reject} {--note= : Reason shown to the business when rejecting}';
    protected $description = 'List pending verifications, or approve/reject one';

    public function handle(Verification $verification): int
    {
        $id = $this->argument('organization');
        if (! $id) {
            $rows = Organization::where('verification_status', 'pending')->orderBy('verification_submitted_at')->get()
                ->map(fn ($o) => [$o->id, $o->name, $o->type, $o->legal_name, $o->documents()->count(), $o->verification_submitted_at]);
            $this->table(['ID', 'Name', 'Type', 'Legal name', 'Documents', 'Submitted'], $rows);

            return self::SUCCESS;
        }
        $decision = $this->argument('decision');
        if (! in_array($decision, ['approve', 'reject'], true)) {
            $this->error('Decision must be approve or reject.');

            return self::INVALID;
        }
        $org = $verification->review(Organization::findOrFail($id), $decision, $this->option('note'));
        $this->info("{$org->name}: {$org->verification_status}");

        return self::SUCCESS;
    }
}
