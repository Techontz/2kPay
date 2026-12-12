<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

class PaymentIntent extends Model
{
    protected $table = 'payment_intents';
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';

    protected static function booted(): void
    {
        static::creating(function (self $m) { $m->id ??= Id::make('pi'); });
    }

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'amount_refunded' => 'integer',
            'fee_amount' => 'integer',
            'allowed_methods' => 'array',
            'metadata' => 'array',
            'expires_at' => 'datetime',
            'succeeded_at' => 'datetime',
            'status' => \App\Domain\Payments\PaymentStatus::class,
        ];
    }

    public function project() { return $this->belongsTo(Project::class); }
    public function attempts() { return $this->hasMany(PaymentAttempt::class); }
    public function refunds() { return $this->hasMany(Refund::class); }
    public function provider() { return $this->belongsTo(Provider::class, 'provider_key', 'key'); }
    public function origin() { return $this->hasOne(PaymentOrigin::class, 'payment_intent_id'); }
}
