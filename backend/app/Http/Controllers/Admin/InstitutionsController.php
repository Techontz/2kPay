<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ApiRequestLog;
use App\Models\CashReport;
use App\Models\InstitutionalClient;
use App\Models\InstitutionalMerchant;
use App\Models\Provider;
use App\Models\Settlement;
use App\Services\Institutions;
use App\Services\Settlements;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Staff workspace for institutional clients (TAIFA). Every figure is a query over real records. */
class InstitutionsController extends Controller
{
    public function index(): array
    {
        return ['data' => InstitutionalClient::with('organization')->orderBy('created_at')->get()
            ->map(fn ($c) => Institutions::presentClient($c) + [
                'merchants' => InstitutionalMerchant::where('institutional_client_id', $c->id)->count(),
            ])];
    }

    public function show(Request $r, string $id): array
    {
        $c = InstitutionalClient::with('organization')->findOrFail($id);
        $env = $r->query('env') === 'live' ? 'live' : 'test';
        $since = now()->subDays(max(1, min(365, (int) $r->query('days', 30))));
        $paid = ['succeeded', 'partially_refunded', 'refunded'];

        $base = fn () => DB::table('payment_intents as p')->join('payment_origins as o', 'o.payment_intent_id', '=', 'p.id')
            ->where('o.institutional_client_id', $c->id)->where('p.environment', $env)->where('p.created_at', '>=', $since);

        $byStatus = $base()->selectRaw('p.status, count(*) n, coalesce(sum(p.amount),0) amount')->groupBy('p.status')->get()->keyBy('status');
        $sumWhere = fn (array $s) => (int) collect($s)->sum(fn ($k) => $byStatus[$k]->amount ?? 0);
        $countWhere = fn (array $s) => (int) collect($s)->sum(fn ($k) => $byStatus[$k]->n ?? 0);

        $group = fn (string $col) => $base()->selectRaw("{$col} as k, count(*) n, sum(case when p.status in ('".implode("','", $paid)."') then p.amount else 0 end) volume,
                sum(case when p.status in ('".implode("','", $paid)."') then 1 else 0 end) paid")
            ->groupBy($col)->orderByDesc('volume')->get()
            ->map(fn ($row) => ['key' => $row->k, 'count' => (int) $row->n, 'paid' => (int) $row->paid, 'volume' => (int) $row->volume]);

        $settlements = Settlement::where('project_id', $c->project_id)->where('environment', $env)
            ->selectRaw('status, count(*) n, coalesce(sum(net_amount),0) net')->groupBy('status')->get()->keyBy('status');
        $unsettled = (int) $base()->whereIn('p.status', $paid)->whereNull('o.settlement_id')->sum(DB::raw('p.amount - p.amount_refunded - p.fee_amount'));

        $logs = ApiRequestLog::where('project_id', $c->project_id)->where('environment', $env)->where('created_at', '>=', now()->subDay());
        $deadWebhooks = DB::table('webhook_deliveries as d')->join('webhook_endpoints as e', 'e.id', '=', 'd.webhook_endpoint_id')
            ->where('e.project_id', $c->project_id)->where('e.environment', $env)->where('d.status', 'dead')->count();

        return [
            'client' => Institutions::presentClient($c),
            'environment' => $env,
            'since' => $since->toIso8601String(),
            'totals' => [
                'volume' => $sumWhere($paid),
                'payments' => (int) $byStatus->sum('n'),
                'succeeded' => $countWhere($paid),
                'failed' => $countWhere(['failed', 'canceled', 'expired']),
                'pending' => $countWhere(['requires_customer_action', 'processing', 'authorized']),
                'pending_confirmation' => $countWhere(['unknown_outcome', 'reconciliation_required']),
                'refunded' => (int) $base()->sum('p.amount_refunded'),
                'cash_reported' => (int) CashReport::where('project_id', $c->project_id)->where('environment', $env)->where('created_at', '>=', $since)->sum('amount'),
            ],
            'by_module' => $group('o.source_module'),
            'by_interaction' => $group('o.interaction_type'),
            'by_provider' => $group('p.provider_key')->filter(fn ($row) => $row['key'] !== null)->values(),
            'settlement' => [
                'unsettled_net' => $unsettled,
                'pending' => ['count' => (int) ($settlements['pending']->n ?? 0), 'net' => (int) ($settlements['pending']->net ?? 0)],
                'completed' => ['count' => (int) ($settlements['completed']->n ?? 0), 'net' => (int) ($settlements['completed']->net ?? 0)],
                'failed' => ['count' => (int) ($settlements['failed']->n ?? 0)],
                'recent' => Settlement::where('project_id', $c->project_id)->where('environment', $env)->latest()->limit(5)->get()->map(fn ($s) => Settlements::present($s)),
            ],
            'merchants' => InstitutionalMerchant::where('institutional_client_id', $c->id)->where('environment', $env)->orderBy('merchant_reference')->limit(50)->get()
                ->map(fn ($m) => Institutions::presentMerchant($m)),
            'api' => [
                'requests_24h' => (clone $logs)->count(),
                'errors_24h' => (clone $logs)->where('status', '>=', 500)->count(),
                'client_errors_24h' => (clone $logs)->whereBetween('status', [400, 499])->count(),
                'p95_ms' => (int) ((clone $logs)->selectRaw('percentile_cont(0.95) within group (order by duration_ms) p')->value('p') ?? 0),
            ],
            'risk' => [
                'reconciliation_required' => $countWhere(['reconciliation_required']),
                'unknown_outcome' => $countWhere(['unknown_outcome']),
                'dead_webhooks' => $deadWebhooks,
                'limit_rejections_24h' => (clone $logs)->whereIn('error_code', ['amount_over_limit', 'daily_limit_reached'])->count(),
            ],
            'providers' => Provider::whereIn('key', ['nmb', 'mpesa_tz', 'mixx_by_yas', 'airtel_money_tz', 'halopesa', 'card'])->orderBy('sort')->get()
                ->map(fn ($p) => ['key' => $p->key, 'name' => $p->name, 'status' => $p->status, 'sandbox' => $p->sandbox_available, 'live' => $p->live_enabled]),
        ];
    }
}
