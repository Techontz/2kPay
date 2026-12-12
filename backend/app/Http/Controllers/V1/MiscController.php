<?php

namespace App\Http\Controllers\V1;

use App\Exceptions\ApiException;
use App\Models\Event;
use App\Models\PaymentAttempt;
use App\Models\PaymentIntent;
use App\Models\Provider;
use App\Payments\Providers\ProviderRegistry;
use App\Payments\Providers\SandboxProvider;
use App\Services\Events;
use App\Services\Payments;
use App\Services\SandboxSimulator;
use App\Support\TanzaniaPhone;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MiscController extends ApiController
{
    public function status(): array
    {
        try {
            DB::select('select 1');
            $db = 'operational';
        } catch (\Throwable) {
            $db = 'degraded';
        }

        return ['object' => 'status', 'api' => 'operational', 'database' => $db, 'version' => 'v1', 'time' => now()->toIso8601String()];
    }

    public function paymentMethods(Request $r, Payments $payments): array
    {
        $methods = $payments->eligibleMethods($this->project($r), $this->env($r));

        return ['object' => 'list', 'data' => $methods->map(fn (Provider $p) => [
            'id' => $p->key,
            'name' => $p->name,
            'type' => $p->method_type,
            'country' => $p->country,
            'currencies' => $p->currencies,
            'min_amount' => $p->min_amount,
            'max_amount' => $p->max_amount,
            'supports_refunds' => $p->supports_refunds,
        ])->values()];
    }

    /** Operator suggestion for a phone number. A hint only: the customer can always change it. */
    public function lookupPhone(Request $r): array
    {
        $e164 = TanzaniaPhone::normalize($r->validate(['phone' => ['required', 'string', 'max:20']])['phone'])
            ?? throw ApiException::invalid('phone_invalid', 'Not a valid Tanzanian mobile number.', 'phone');

        return ['phone' => $e164, 'suggested_payment_method' => TanzaniaPhone::suggestOperator($e164), 'definitive' => false];
    }

    public function events(Request $r): array
    {
        $q = $this->scoped($r, Event::class)->when($r->query('type'), fn ($q, $t) => $q->where('type', $t));

        return $this->paginate($r, $q, fn ($e) => Events::present($e));
    }

    public function event(Request $r, string $id): array
    {
        return Events::present($this->findScoped($r, Event::class, $id, 'event'));
    }

    /**
     * Sandbox only: make the simulated provider send its (signed) callback for the open attempt.
     * Exercises exactly the same callback path a real provider uses.
     */
    public function simulate(Request $r, string $id, SandboxSimulator $simulator): array
    {
        if ($this->env($r) !== 'test') {
            throw ApiException::forbidden('sandbox_only', 'Simulation is only available with test keys.');
        }
        $data = $r->validate(['outcome' => ['required', 'in:'.implode(',', SandboxSimulator::OUTCOMES)]]);
        $intent = $this->findScoped($r, PaymentIntent::class, $id, 'payment_intent');

        return Payments::present($simulator->resolve($intent, $data['outcome']));
    }
}
