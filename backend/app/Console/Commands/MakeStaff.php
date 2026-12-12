<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

/** Grant or revoke 2kPay staff access (admin panel). Only possible from the server's command line. */
class MakeStaff extends Command
{
    protected $signature = 'twok:staff {email} {--revoke}';
    protected $description = 'Grant (or revoke) admin panel access for an existing user';

    public function handle(): int
    {
        $user = User::where('email', $this->argument('email'))->first();
        if (! $user) {
            $this->error('No user with that email. They must register first.');

            return self::FAILURE;
        }
        $user->forceFill(['is_staff' => ! $this->option('revoke')])->save();
        $this->info($user->email.($user->is_staff ? ' is now staff.' : ' is no longer staff.'));

        return self::SUCCESS;
    }
}
