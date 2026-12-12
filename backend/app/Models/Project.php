<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

class Project extends Model
{
    protected $table = 'projects';
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';

    protected static function booted(): void
    {
        static::creating(function (self $m) { $m->id ??= Id::make('prj'); });
    }

    protected function casts(): array
    {
        return [
            'live_requested_at' => 'datetime',
            'countries' => 'array',
            'currencies' => 'array',
        ];
    }

    public function organization() { return $this->belongsTo(Organization::class); }
    public function apiKeys() { return $this->hasMany(ApiKey::class); }
    public function paymentIntents() { return $this->hasMany(PaymentIntent::class); }
    public function institutionalClient() { return $this->hasOne(InstitutionalClient::class); }
    public function webhookEndpoints() { return $this->hasMany(WebhookEndpoint::class); }
    public function paymentMethods() { return $this->belongsToMany(Provider::class, 'project_payment_methods', 'project_id', 'provider_key')->withPivot('enabled')->withTimestamps(); }
    public function services() { return $this->belongsToMany(Service::class, 'project_services', 'project_id', 'service_key')->withPivot('environment', 'enabled', 'activated_at')->withTimestamps(); }
}
