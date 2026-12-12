<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

class LedgerEntry extends Model
{
    protected $table = 'ledger_entries';
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
        ];
    }

    public const UPDATED_AT = null;
    public function account() { return $this->belongsTo(LedgerAccount::class, 'ledger_account_id'); }
}
