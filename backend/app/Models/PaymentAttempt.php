<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

class PaymentAttempt extends Model
{
    protected $table = 'payment_attempts';
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';

    protected static function booted(): void
    {
        static::creating(function (self $m) { $m->id ??= Id::make('pa'); });
    }

    protected function casts(): array
    {
        return [
            'provider_request' => 'array',
            'provider_response' => 'array',
        ];
    }

    public function paymentIntent() { return $this->belongsTo(PaymentIntent::class); }
}
