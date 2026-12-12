<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

/** A batch of succeeded payments owed to one merchant. Payment status and settlement status are separate. */
class Settlement extends Model
{
    protected $table = 'settlements';
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';

    protected static function booted(): void
    {
        static::creating(function (self $m) { $m->id ??= Id::make('stl'); });
    }

    protected function casts(): array
    {
        return ['completed_at' => 'datetime'];
    }
}
