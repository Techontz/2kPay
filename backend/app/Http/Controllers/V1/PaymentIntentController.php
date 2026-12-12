<?php

namespace App\Http\Controllers\V1;

use App\Exceptions\ApiException;
use App\Models\PaymentIntent;
use App\Services\Institutions;
use App\Services\PaymentInstruments;
use App\Services\Payments;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentIntentController extends ApiController
{
    public function __construct(
        private readonly Payments $payments,
        private readonly Institutions $institutions,
        private readonly PaymentInstruments $instruments,
    ) {}

    public function index(Request $r): array
    {
        $q = $this->scoped($r, PaymentIntent::class)
            ->when($r->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($r->query('reference'), fn ($q, $s) => $q->where('reference', $s));

        return $this->paginate($r, $q, fn ($i) => Payments::present($i));
    }

    public function store(Request $r): JsonResponse
    {
        $client = Institutions::forProject($this->project($r));
        $data = $r->validate([
            'amount' => ['required', 'integer', 'min:1', 'max:100000000000'],
            'currency' => ['required', 'string', 'size:3'],
            'payment_methods' => ['sometimes', 'array', 'min:1'],
            'payment_methods.*' => ['string', 'max:60'],
            'reference' => ['sometimes', 'nullable', 'string', 'max:120'],
            'description' => ['sometimes', 'nullable', 'string', 'max:255'],
            'customer.phone' => ['sometimes', 'nullable', 'string', 'max:20'],
            'customer.email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'metadata' => ['sometimes', 'array', 'max:20'],
            'expires_in' => ['sometimes', 'integer', 'min:300', 'max:86400'],
        ] + ($client ? Institutions::originRules() : []));

        // Institutional clients (TAIFA): identity from the key, merchant/outlet/limits checked server-side,
        // and a second request for the same open order returns the same payment instead of a new one.
        if ($client) {
            [$merchant, $existing] = $this->institutions->precheck($client, $this->env($r), $data);
            if ($existing) {
                return response()->json(Payments::present($existing, withSecret: true), 200);
            }
            $data['reference'] ??= $data['order_reference'];
            $data['_origin'] = [
                'institutional_client_id' => $client->id,
                'institutional_merchant_id' => $merchant->id,
                'source_module' => $data['source_module'],
                'interaction_type' => $data['interaction_type'],
                'outlet_reference' => $data['outlet_reference'] ?? null,
                'order_reference' => $data['order_reference'],
                'customer_reference' => $data['customer_reference'] ?? null,
            ];
        }
        $intent = $this->payments->create($this->project($r), $this->env($r), $data);

        return response()->json(Payments::present($intent, withSecret: true), 201);
    }

    public function show(Request $r, string $id): array
    {
        return Payments::present($this->findScoped($r, PaymentIntent::class, $id, 'payment_intent'));
    }

    public function confirm(Request $r, string $id): array
    {
        $data = $r->validate([
            'payment_method' => ['required_without:payment_instrument_token', 'string', 'max:60'],
            'payment_instrument_token' => ['sometimes', 'string', 'max:40'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:20'],
            'authorisation_reference' => ['sometimes', 'nullable', 'string', 'max:120'],
        ]);
        $intent = $this->findScoped($r, PaymentIntent::class, $id, 'payment_intent');

        $method = $data['payment_method'] ?? null;
        $phone = $data['phone'] ?? null;
        $instrument = null;
        if (isset($data['payment_instrument_token'])) {
            // Linked account (TAIFA Wallet carousel): no number or card re-entry. Ownership is checked here.
            $instrument = $this->instruments->resolveForPayment($intent, $data['payment_instrument_token']);
            if ($method !== null && $method !== $instrument->provider_key) {
                throw ApiException::invalid('payment_method_mismatch', 'payment_method does not match the payment instrument.', 'payment_method');
            }
            $method = $instrument->provider_key;
            $phone = $instrument->type === 'mobile_money' ? $instrument->account_secret : null;
        }
        if ($origin = $intent->origin) {
            // Device authentication (Face ID, PIN...) is recorded for audit only. It is never treated as the
            // provider's financial authorisation: the provider still authorises the payment itself.
            $origin->forceFill(array_filter([
                'payment_instrument_id' => $instrument?->id,
                'authorisation_reference' => $data['authorisation_reference'] ?? null,
            ]))->save();
        }
        [$intent, $nextAction] = $this->payments->confirm($intent, $method, $phone);

        return Payments::present($intent, $nextAction);
    }

    public function cancel(Request $r, string $id): array
    {
        $intent = $this->findScoped($r, PaymentIntent::class, $id, 'payment_intent');

        return Payments::present($this->payments->cancel($intent));
    }
}
