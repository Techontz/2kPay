<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

class Refund extends Model
{
    protected $table = 'refunds';
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';

    protected static function booted(): void
    {
        static::creating(function (self $m) { $m->id ??= Id::make('re'); });
    }

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
        ];
    }

    public function paymentIntent() { return $this->belongsTo(PaymentIntent::class); }
}
