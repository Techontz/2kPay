<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

/** A first-party platform (e.g. TAIFA) that sends payment instructions for its own merchants and customers. */
class InstitutionalClient extends Model
{
    protected $table = 'institutional_clients';
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';

    protected static function booted(): void
    {
        static::creating(function (self $m) { $m->id ??= Id::make('ic'); });
    }

    protected function casts(): array
    {
        return ['limits' => 'array'];
    }

    public function project() { return $this->belongsTo(Project::class); }
    public function organization() { return $this->belongsTo(Organization::class); }
    public function merchants() { return $this->hasMany(InstitutionalMerchant::class); }
}
