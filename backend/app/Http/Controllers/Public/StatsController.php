<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Models\Partner;
use App\Models\PaymentIntent;
use App\Models\SiteSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;

/**
 * Homepage numbers and partner strip. Each stat is a starting number set by staff
 * (admin panel, defaults 1,000 businesses and 10,000 payments) plus the real database count,
 * so the figures grow with every sign-up and every successful payment.
 */
class StatsController extends Controller
{
    public const CACHE_KEY = 'twok:public-stats';

    public function show(): JsonResponse
    {
        $stats = Cache::remember(self::CACHE_KEY, now()->addMinutes(10), function () {
            // A payment that was later refunded still went through, so it counts as processed.
            $paid = PaymentIntent::query()->whereIn('status', ['succeeded', 'partially_refunded', 'refunded'])
                ->when(! config('twok.stats_count_sandbox'), fn ($q) => $q->where('environment', 'live'));

            return [
                'businesses' => (int) SiteSetting::get('stats_base_businesses') + Organization::query()->count(),
                'payments' => (int) SiteSetting::get('stats_base_payments') + $paid->count(),
                'networks' => 8,
                'updated_at' => now()->toIso8601String(),
            ];
        });

        return response()->json($stats)->header('Cache-Control', 'public, max-age=60');
    }

    /** Active partners for the homepage strip, in the order staff set. */
    public function partners(): JsonResponse
    {
        $rows = Partner::query()->where('is_active', true)->orderBy('sort')->orderBy('id')->get();

        return response()->json(['data' => $rows->map(fn (Partner $p) => [
            'id' => $p->id, 'name' => $p->name, 'url' => $p->url, 'logo_url' => $p->logoUrl(),
        ])])->header('Cache-Control', 'public, max-age=300');
    }

    /**
     * Everything the AI support assistant is allowed to know, all of it public information:
     * staff-written knowledge, the live service and provider catalogue with real statuses, and contact options.
     */
    public function assistantKnowledge(): JsonResponse
    {
        $data = Cache::remember('twok:assistant-knowledge', now()->addMinutes(5), fn () => [
            'enabled' => (bool) SiteSetting::get('assistant_enabled'),
            'instructions' => (string) SiteSetting::get('assistant_instructions'),
            'contact' => array_filter(['email' => SiteSetting::get('support_email'), 'whatsapp' => SiteSetting::get('support_whatsapp')]),
            'knowledge' => \App\Models\SupportKnowledge::where('is_active', true)->orderBy('sort')->orderBy('id')->get(['title', 'content', 'audience'])->values()->toArray(),
            'services' => \App\Models\Service::orderBy('sort')->get(['key', 'name', 'description', 'status'])->values()->toArray(),
            'providers' => \App\Models\Provider::orderBy('sort')->get(['key', 'name', 'method_type', 'status', 'sandbox_available', 'live_enabled', 'min_amount', 'max_amount', 'supports_refunds'])->values()->toArray(),
        ]);

        return response()->json($data);
    }
}
