<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

/** Checkout branding and defaults (logo, colour, language, methods, redirect). */
class PaymentProfile extends Model
{
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';

    protected static function booted(): void
    {
        static::creating(function (self $m) { $m->id ??= Id::make('prof'); });
    }

    protected function casts(): array
    {
        return ['methods' => 'array', 'collect_email' => 'boolean', 'is_default' => 'boolean'];
    }

    public function project() { return $this->belongsTo(Project::class); }

    public function logoUrl(): ?string
    {
        return $this->logo_path ? Storage::disk('public')->url($this->logo_path) : null;
    }
}
