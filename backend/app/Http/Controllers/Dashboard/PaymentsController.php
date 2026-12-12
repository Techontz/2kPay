<?php

namespace App\Http\Controllers\Dashboard;

use App\Domain\Payments\PaymentStatus as S;
use App\Models\Event;
use App\Models\PaymentIntent;
use App\Services\Events;
use App\Services\Payments;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Transaction monitoring and analytics for dashboards (PDF §7 Home/Payments). */
class PaymentsController extends DashboardController
{
    public function index(Request $r, string $projectId): array
    {
        $project = $this->project($r, $projectId);
        $q = PaymentIntent::where('project_id', $project->id)->where('environment', $this->env($r))
            ->when($r->query('status'), fn ($q, $s) => $q->whereIn('status', explode(',', $s)))
            ->when($r->query('payment_method'), fn ($q, $m) => $q->where('provider_key', $m))
            ->when($r->query('q'), function ($q, $term) {
                $q->where(fn ($w) => $w->where('id', $term)->orWhere('reference', 'ilike', "%{$term}%")
                    ->orWhere('customer_phone', 'like', '%'.preg_replace('/\D/', '', $term).'%'));
            });
        $limit = max(1, min(100, (int) $r->query('limit', 25)));
        if ($after = $r->query('starting_after')) {
            $q->where('id', '<', $after);
        }
        $rows = $q->orderByDesc('id')->limit($limit + 1)->get();

        return ['data' => $rows->take($limit)->map(fn ($i) => Payments::present($i))->values(), 'has_more' => $rows->count() > $limit];
    }

    public function show(Request $r, string $projectId, string $id): array
    {
        $project = $this->project($r, $projectId);
        $intent = PaymentIntent::with(['attempts', 'refunds'])->where('project_id', $project->id)->findOrFail($id);

        return [
            'payment' => Payments::present($intent),
            'attempts' => $intent->attempts->sortBy('created_at')->values()->map(fn ($a) => [
                'id' => $a->id, 'payment_method' => $a->provider_key, 'status' => $a->status,
                'provider_reference' => $a->provider_reference, 'failure_code' => $a->failure_code,
                'created_at' => $a->created_at?->toIso8601String(),
            ]),
            'refunds' => $intent->refunds->map(fn ($x) => Payments::presentRefund($x)),
            'events' => Event::where('project_id', $project->id)->where('object_id', $intent->id)->orderBy('created_at')->orderBy('id')->get()
                ->map(fn ($e) => Events::present($e)),
        ];
    }

    public function summary(Request $r, string $projectId): array
    {
        $project = $this->project($r, $projectId);
        $env = $this->env($r);
        $days = max(1, min(90, (int) $r->query('days', 30)));
        $from = now()->subDays($days - 1)->startOfDay();
        $base = fn () => DB::table('payment_intents')->where('project_id', $project->id)->where('environment', $env)->where('created_at', '>=', $from);

        $succeededStates = [S::Succeeded->value, S::PartiallyRefunded->value, S::Refunded->value];
        $totals = $base()->selectRaw('
            COUNT(*) AS total,
            COUNT(*) FILTER (WHERE status = ANY(?)) AS succeeded,
            COUNT(*) FILTER (WHERE status IN (?,?,?)) AS pending,
            COUNT(*) FILTER (WHERE failure_code IS NOT NULL AND status = ?) AS failed,
            COALESCE(SUM(amount) FILTER (WHERE status = ANY(?)),0) AS volume,
            COALESCE(SUM(amount_refunded),0) AS refunded,
            COALESCE(SUM(fee_amount) FILTER (WHERE status = ANY(?)),0) AS fees',
            ['{'.implode(',', $succeededStates).'}', S::Processing->value, S::RequiresCustomerAction->value, S::UnknownOutcome->value,
                S::RequiresPaymentMethod->value, '{'.implode(',', $succeededStates).'}', '{'.implode(',', $succeededStates).'}'])->first();

        $series = $base()->selectRaw("to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
                COALESCE(SUM(amount) FILTER (WHERE status = ANY(?)),0) AS volume, COUNT(*) AS count", ['{'.implode(',', $succeededStates).'}'])
            ->groupBy('day')->orderBy('day')->get()->keyBy('day');
        $filled = [];
        for ($d = $from->copy(); $d->lte(now()); $d->addDay()) {
            $k = $d->format('Y-m-d');
            $filled[] = ['date' => $k, 'volume' => (int) ($series[$k]->volume ?? 0), 'count' => (int) ($series[$k]->count ?? 0)];
        }

        // Success rate per method is measured on provider attempts, not intents.
        $byMethod = DB::table('payment_attempts as a')->join('payment_intents as i', 'i.id', '=', 'a.payment_intent_id')
            ->where('i.project_id', $project->id)->where('i.environment', $env)->where('a.created_at', '>=', $from)
            ->selectRaw("a.provider_key, COUNT(*) AS attempts, COUNT(*) FILTER (WHERE a.status='succeeded') AS succeeded")
            ->groupBy('a.provider_key')->get()
            ->map(fn ($x) => ['payment_method' => $x->provider_key, 'attempts' => (int) $x->attempts, 'succeeded' => (int) $x->succeeded,
                'success_rate' => $x->attempts ? round($x->succeeded / $x->attempts, 4) : null]);

        // Per-network volume, daily trend and change against the previous period of the same length.
        $paidArr = '{'.implode(',', $succeededStates).'}';
        $prevFrom = $from->copy()->subDays($days);
        $methodDaily = DB::table('payment_intents')->where('project_id', $project->id)->where('environment', $env)
            ->where('created_at', '>=', $from)->whereNotNull('provider_key')
            ->selectRaw("provider_key, to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day, COALESCE(SUM(amount) FILTER (WHERE status = ANY(?)),0) AS volume, COUNT(*) AS count", [$paidArr])
            ->groupBy('provider_key', 'day')->get()->groupBy('provider_key');
        $prevByMethod = DB::table('payment_intents')->where('project_id', $project->id)->where('environment', $env)
            ->whereBetween('created_at', [$prevFrom, $from])->whereNotNull('provider_key')
            ->selectRaw('provider_key, COALESCE(SUM(amount) FILTER (WHERE status = ANY(?)),0) AS volume', [$paidArr])
            ->groupBy('provider_key')->pluck('volume', 'provider_key');
        $methods = $methodDaily->map(function ($rows, $key) use ($filled, $prevByMethod) {
            $byDay = $rows->keyBy('day');
            $volume = (int) $rows->sum('volume');
            $prev = (int) ($prevByMethod[$key] ?? 0);

            return [
                'payment_method' => $key,
                'volume' => $volume,
                'payments' => (int) $rows->sum('count'),
                'previous_volume' => $prev,
                'change' => $prev > 0 ? round(($volume - $prev) / $prev, 4) : null,
                'series' => array_map(fn ($d) => (int) ($byDay[$d['date']]->volume ?? 0), $filled),
            ];
        })->sortByDesc('volume')->values();

        // Success rate over fixed windows (attempts that reached a final provider answer).
        $rateSince = function ($since) use ($project, $env) {
            $r = DB::table('payment_attempts as a')->join('payment_intents as i', 'i.id', '=', 'a.payment_intent_id')
                ->where('i.project_id', $project->id)->where('i.environment', $env)->where('a.created_at', '>=', $since)
                ->selectRaw("COUNT(*) FILTER (WHERE a.status='succeeded') AS ok, COUNT(*) FILTER (WHERE a.status IN ('succeeded','failed')) AS done")->first();

            return ['rate' => $r->done ? round($r->ok / $r->done, 4) : null, 'attempts' => (int) $r->done];
        };
        $prevTotals = DB::table('payment_intents')->where('project_id', $project->id)->where('environment', $env)
            ->whereBetween('created_at', [$prevFrom, $from])
            ->selectRaw('COALESCE(SUM(amount) FILTER (WHERE status = ANY(?)),0) AS volume', [$paidArr])->first();

        return [
            'environment' => $env,
            'currency' => $project->currencies[0] ?? 'TZS',
            'period_days' => $days,
            'previous_volume' => (int) $prevTotals->volume,
            'methods' => $methods,
            'success' => [
                'today' => $rateSince(now()->startOfDay()),
                'week' => $rateSince(now()->subDays(7)),
                'month' => $rateSince(now()->subDays(30)),
                'period' => $rateSince($from),
            ],
            'totals' => [
                'payments' => (int) $totals->total,
                'succeeded' => (int) $totals->succeeded,
                'pending' => (int) $totals->pending,
                'failed' => (int) $totals->failed,
                'volume' => (int) $totals->volume,
                'refunded' => (int) $totals->refunded,
                'fees' => (int) $totals->fees,
                'net' => (int) $totals->volume - (int) $totals->refunded - (int) $totals->fees,
            ],
            'series' => $filled,
            'by_payment_method' => $byMethod,
        ];
    }
}
