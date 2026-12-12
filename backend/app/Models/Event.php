<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

class Event extends Model
{
    protected $table = 'events';
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';

    protected static function booted(): void
    {
        static::creating(function (self $m) { $m->id ??= Id::make('evt'); });
    }

    protected function casts(): array
    {
        return [
            'payload' => 'array',
        ];
    }

    public const UPDATED_AT = null;
}
