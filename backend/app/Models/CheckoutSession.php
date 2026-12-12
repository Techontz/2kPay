<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

/** A hosted checkout. Payment links are sessions with source = 'link'. */
class CheckoutSession extends Model
{
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';

    public const OPEN = ['pending', 'active'];

    protected static function booted(): void
    {
        static::creating(function (self $m) {
            $m->id ??= Id::make('chk');
            // Short, unambiguous public code (no 0/O/1/l/I).
            if (! $m->short_code) {
                do {
                    $code = '';
                    for ($i = 0; $i < 8; $i++) {
                        $code .= '23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ'[random_int(0, 53)];
                    }
                } while (static::where('short_code', $code)->exists());
                $m->short_code = $code;
            }
        });
    }

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'min_amount' => 'integer',
            'max_amount' => 'integer',
            'amount_paid' => 'integer',
            'allow_custom_amount' => 'boolean',
            'customer' => 'array',
            'line_items' => 'array',
            'custom_fields' => 'array',
            'field_values' => 'array',
            'display' => 'array',
            'metadata' => 'array',
            'expires_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function project() { return $this->belongsTo(Project::class); }
    public function profile() { return $this->belongsTo(PaymentProfile::class, 'profile_id'); }
    public function paymentIntent() { return $this->belongsTo(PaymentIntent::class); }

    public function isOpen(): bool
    {
        return in_array($this->status, self::OPEN, true) && $this->expires_at->isFuture();
    }
}
