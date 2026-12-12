<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

class Organization extends Model
{
    protected $table = 'organizations';
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';

    protected static function booted(): void
    {
        static::creating(function (self $m) { $m->id ??= Id::make('org'); });
    }

    public function users() { return $this->belongsToMany(User::class)->withPivot('role')->withTimestamps(); }
    public function projects() { return $this->hasMany(Project::class); }
    public function documents() { return $this->hasMany(VerificationDocument::class); }

    protected function casts(): array
    {
        return ['verification_submitted_at' => 'datetime', 'verified_at' => 'datetime'];
    }
}
