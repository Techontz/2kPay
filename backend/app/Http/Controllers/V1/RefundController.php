<?php

namespace App\Http\Controllers\V1;

use App\Models\PaymentIntent;
use App\Models\Refund;
use App\Services\Payments;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RefundController extends ApiController
{
    public function __construct(private readonly Payments $payments) {}

    public function index(Request $r): array
    {
        $q = $this->scoped($r, Refund::class)
            ->when($r->query('payment_intent'), fn ($q, $id) => $q->where('payment_intent_id', $id));

        return $this->paginate($r, $q, fn ($x) => Payments::presentRefund($x));
    }

    public function store(Request $r): JsonResponse
    {
        $data = $r->validate([
            'payment_intent' => ['required', 'string', 'max:40'],
            'amount' => ['sometimes', 'integer', 'min:1'],
            'reason' => ['sometimes', 'nullable', 'in:requested_by_customer,duplicate,fraudulent,other'],
        ]);
        $intent = $this->findScoped($r, PaymentIntent::class, $data['payment_intent'], 'payment_intent');
        $refund = $this->payments->refund($intent, $data['amount'] ?? null, $data['reason'] ?? null);

        return response()->json(Payments::presentRefund($refund), 201);
    }

    public function show(Request $r, string $id): array
    {
        return Payments::presentRefund($this->findScoped($r, Refund::class, $id, 'refund'));
    }
}
