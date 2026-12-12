<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Where a payment came from inside an institutional client's product (module, interaction, order, merchant). */
class PaymentOrigin extends Model
{
    protected $table = 'payment_origins';
    protected $guarded = [];
    protected $primaryKey = 'payment_intent_id';

    public $incrementing = false;
    protected $keyType = 'string';

    public function intent() { return $this->belongsTo(PaymentIntent::class, 'payment_intent_id'); }
    public function merchant() { return $this->belongsTo(InstitutionalMerchant::class, 'institutional_merchant_id'); }
    public function client() { return $this->belongsTo(InstitutionalClient::class, 'institutional_client_id'); }
}
