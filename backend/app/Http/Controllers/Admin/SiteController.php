<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Public\StatsController;
use App\Models\Partner;
use App\Models\SiteSetting;
use App\Models\SupportKnowledge;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

/** Staff-managed homepage content: the partner strip and the stats starting numbers. */
class SiteController extends Controller
{
    public function partners(): array
    {
        return ['data' => Partner::query()->orderBy('sort')->orderBy('id')->get()->map->present()];
    }

    public function createPartner(Request $r): array
    {
        $data = $r->validate($this->rules(true));
        $data['sort'] ??= (int) Partner::max('sort') + 1;

        return Partner::create($data)->present();
    }

    public function updatePartner(Request $r, int $id): array
    {
        $p = Partner::findOrFail($id);
        $p->update($r->validate($this->rules(false)));

        return $p->present();
    }

    public function partnerLogo(Request $r, int $id): array
    {
        $p = Partner::findOrFail($id);
        $r->validate(['logo' => ['required', 'file', 'image', 'mimes:png,jpg,jpeg,webp', 'max:2048']]);
        if ($p->logo_path) {
            Storage::disk('public')->delete($p->logo_path);
        }
        $p->update(['logo_path' => $r->file('logo')->store('partners', 'public')]);

        return $p->present();
    }

    public function removePartnerLogo(int $id): array
    {
        $p = Partner::findOrFail($id);
        if ($p->logo_path) {
            Storage::disk('public')->delete($p->logo_path);
        }
        $p->update(['logo_path' => null]);

        return $p->present();
    }

    public function deletePartner(int $id): array
    {
        $p = Partner::findOrFail($id);
        if ($p->logo_path) {
            Storage::disk('public')->delete($p->logo_path);
        }
        $p->delete();

        return ['deleted' => true];
    }

    public function settings(): array
    {
        return SiteSetting::all_();
    }

    public function updateSettings(Request $r): array
    {
        $data = $r->validate([
            'stats_base_businesses' => ['sometimes', 'integer', 'min:0', 'max:100000000'],
            'stats_base_payments' => ['sometimes', 'integer', 'min:0', 'max:1000000000000'],
            'assistant_enabled' => ['sometimes', 'boolean'],
            'assistant_instructions' => ['sometimes', 'nullable', 'string', 'max:4000'],
            'support_email' => ['sometimes', 'nullable', 'email', 'max:160'],
            'support_whatsapp' => ['sometimes', 'nullable', 'string', 'regex:/^\\+?[0-9 ]{9,16}$/'],
        ]);
        foreach ($data as $k => $v) {
            SiteSetting::put($k, match (true) {
                str_starts_with($k, 'stats_base_') => (int) $v,
                $k === 'assistant_enabled' => (bool) $v,
                default => (string) ($v ?? ''),
            });
        }
        Cache::forget(StatsController::CACHE_KEY);
        Cache::forget('twok:assistant-knowledge');

        return SiteSetting::all_();
    }

    private function rules(bool $create): array
    {
        $req = $create ? 'required' : 'sometimes';

        return [
            'name' => [$req, 'string', 'max:80'],
            'url' => ['sometimes', 'nullable', 'url:http,https', 'max:255'],
            'sort' => ['sometimes', 'integer', 'min:0', 'max:100000'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /* ---------------- AI assistant knowledge ---------------- */

    public function knowledge(): array
    {
        return ['data' => SupportKnowledge::orderBy('sort')->orderBy('id')->get()->map->present()];
    }

    public function saveKnowledge(Request $r, ?int $id = null): array
    {
        $data = $r->validate([
            'title' => [$id ? 'sometimes' : 'required', 'string', 'max:160'],
            'content' => [$id ? 'sometimes' : 'required', 'string', 'max:6000'],
            'audience' => ['sometimes', 'in:everyone,merchants,developers'],
            'is_active' => ['sometimes', 'boolean'],
            'sort' => ['sometimes', 'integer', 'min:0', 'max:100000'],
        ]);
        $k = $id ? SupportKnowledge::findOrFail($id) : new SupportKnowledge(['sort' => (int) SupportKnowledge::max('sort') + 1]);
        $k->fill($data)->save();
        Cache::forget('twok:assistant-knowledge');

        return $k->present();
    }

    public function deleteKnowledge(int $id): array
    {
        SupportKnowledge::findOrFail($id)->delete();
        Cache::forget('twok:assistant-knowledge');

        return ['deleted' => true];
    }
}
