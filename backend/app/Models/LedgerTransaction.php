<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

class LedgerTransaction extends Model
{
    protected $table = 'ledger_transactions';
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'posted_at' => 'datetime',
        ];
    }

    public const UPDATED_AT = null;
    public function entries() { return $this->hasMany(LedgerEntry::class); }
}
