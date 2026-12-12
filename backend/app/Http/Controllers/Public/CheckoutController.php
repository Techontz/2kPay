<?php

namespace App\Http\Controllers\Public;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\CheckoutSession;
use App\Models\PaymentIntent;
use App\Services\CheckoutSessions;
use App\Services\SandboxSimulator;
use Illuminate\Http\Request;

/** Unauthenticated endpoints behind the hosted checkout page /pay/{code}. */
class CheckoutController extends Controller
{
    public function __construct(private readonly CheckoutSessions $sessions) {}

    private function find(string $code): CheckoutSession
    {
        $s = CheckoutSession::with(['profile', 'project'])->where('short_code', $code)->first()
            ?? throw ApiException::notFound('checkout', $code);

        return $this->sessions->refresh($s);
    }

    public function show(string $code): array
    {
        return $this->sessions->presentPublic($this->find($code));
    }

    public function pay(Request $r, string $code): array
    {
        $data = $r->validate([
            'payment_method' => ['required', 'string', 'max:60'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:20'],
            'amount' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100000000'],
            'name' => ['sometimes', 'nullable', 'string', 'max:200'],
            'email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'fields' => ['sometimes', 'array', 'max:20'],
            'fields.*' => ['nullable', 'string', 'max:1000'],
        ]);
        $s = $this->find($code);
        if (! collect($this->sessions->methods($s))->contains('key', $data['payment_method'])) {
            throw ApiException::invalid('payment_method_unavailable', 'That payment method is not available here.', 'payment_method');
        }
        [$s, , $next] = $this->sessions->pay($s, $data);

        return $this->sessions->presentPublic($s->fresh(['profile', 'project'])) + ['next_action' => $next];
    }

    /** Sandbox only: play the customer's phone (approve or decline the prompt). */
    public function simulate(Request $r, string $code, SandboxSimulator $simulator): array
    {
        $data = $r->validate(['outcome' => ['required', 'in:succeeded,failed,insufficient_funds']]);
        $s = $this->find($code);
        if ($s->environment !== 'test') {
            throw ApiException::forbidden('sandbox_only', 'Only sandbox checkouts can be simulated.');
        }
        $intent = ($s->payment_intent_id ? PaymentIntent::find($s->payment_intent_id) : null)
            ?? throw ApiException::state('no_payment', 'Start a payment first.');
        $simulator->resolve($intent, $data['outcome']);

        return $this->sessions->presentPublic($s->fresh(['profile', 'project']));
    }
}
