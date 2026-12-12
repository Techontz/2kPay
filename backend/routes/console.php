<?php

use App\Services\Payments;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('twok:expire-payments', function (Payments $payments) {
    $this->info('Expired '.$payments->expireDue().' payment intents.');
})->purpose('Expire payment intents that never started a collection');

Schedule::command('twok:expire-payments')->everyMinute()->withoutOverlapping();
