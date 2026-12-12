<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

/** A merchant subaccount registered by an institutional client. */
class InstitutionalMerchant extends Model
{
    protected $table = 'institutional_merchants';
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';

    protected static function booted(): void
    {
        static::creating(function (self $m) { $m->id ??= Id::make('imr'); });
    }

    protected function casts(): array
    {
        return ['outlets' => 'array'];
    }

    public function client() { return $this->belongsTo(InstitutionalClient::class, 'institutional_client_id'); }
}
