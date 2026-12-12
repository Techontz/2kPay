<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

/** A linked mobile money account, card or bank account. The id is the token; account_secret never leaves 2kPay. */
class PaymentInstrument extends Model
{
    protected $table = 'payment_instruments';
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';

    protected static function booted(): void
    {
        static::creating(function (self $m) { $m->id ??= Id::make('pit'); });
    }

    protected function casts(): array
    {
        return ['account_secret' => 'encrypted', 'unlinked_at' => 'datetime'];
    }

    public function provider() { return $this->belongsTo(Provider::class, 'provider_key', 'key'); }
}
