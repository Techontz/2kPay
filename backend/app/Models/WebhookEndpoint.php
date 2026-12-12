<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

class WebhookEndpoint extends Model
{
    protected $table = 'webhook_endpoints';
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';

    protected static function booted(): void
    {
        static::creating(function (self $m) { $m->id ??= Id::make('we'); });
    }

    protected function casts(): array
    {
        return [
            'events' => 'array',
            'enabled' => 'boolean',
            'secret' => 'encrypted',
        ];
    }

    protected $hidden = ['secret'];
    public function project() { return $this->belongsTo(Project::class); }
    public function wants(string $type): bool { return in_array('*', $this->events, true) || in_array($type, $this->events, true); }
}
