<?php

namespace App\Http\Controllers\V1;

use App\Models\CheckoutSession;
use App\Services\CheckoutSessions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Hosted checkout sessions and payment links over the API.
 * A link key (plk_) may only create and read payment links; a secret key may do everything here.
 */
class CheckoutSessionController extends ApiController
{
    public function __construct(private readonly CheckoutSessions $sessions) {}

    private function linkOnly(Request $r): bool
    {
        return $r->attributes->get('api_key')->type === 'link';
    }

    public function index(Request $r): array
    {
        $q = $this->scoped($r, CheckoutSession::class)
            ->when($this->linkOnly($r), fn ($q) => $q->where('source', 'link'))
            ->when($r->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($r->query('source') && ! $this->linkOnly($r), fn ($q) => $q->where('source', $r->query('source')));

        return $this->paginate($r, $q, fn ($s) => CheckoutSessions::present($this->sessions->refresh($s)));
    }

    public function store(Request $r): JsonResponse
    {
        $data = $r->validate(CheckoutSessions::rules() + ['type' => ['sometimes', 'in:checkout,link']]);
        $source = $this->linkOnly($r) || ($data['type'] ?? 'checkout') === 'link' ? 'link' : 'api';
        $session = $this->sessions->create($this->project($r), $this->env($r), $data, $source);

        return response()->json(CheckoutSessions::present($session), 201);
    }

    public function show(Request $r, string $id): array
    {
        $s = $this->findScoped($r, CheckoutSession::class, $id, 'checkout_session');
        abort_if($this->linkOnly($r) && $s->source !== 'link', 404);

        return CheckoutSessions::present($this->sessions->refresh($s));
    }

    public function cancel(Request $r, string $id): array
    {
        abort_if($this->linkOnly($r), 403, 'Link keys cannot cancel checkouts.');

        return CheckoutSessions::present($this->sessions->cancel($this->findScoped($r, CheckoutSession::class, $id, 'checkout_session')));
    }
}
