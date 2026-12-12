<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

class LedgerAccount extends Model
{
    protected $table = 'ledger_accounts';
    protected $guarded = [];

    public function entries() { return $this->hasMany(LedgerEntry::class); }
}
