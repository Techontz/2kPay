<?php

namespace App\Services;

use App\Domain\Payments\PaymentStatus as S;
use App\Exceptions\ApiException;
use App\Models\CheckoutSession;
use App\Models\PaymentIntent;
use App\Models\PaymentProfile;
use App\Models\Project;
use App\Models\Provider;
use App\Support\TanzaniaPhone;
use Illuminate\Support\Facades\DB;

/**
 * Hosted checkout and payment links. A session wraps one or more payment intents: the customer may
 * retry after a failure, but never while a collection is still in progress (PDF §16).
 */
class CheckoutSessions
{
    private const IN_PROGRESS = [S::Processing, S::RequiresCustomerAction, S::UnknownOutcome, S::Authorized];

    public function __construct(private readonly Payments $payments, private readonly Events $events) {}

    /** Validation rules shared by the API and the dashboard. */
    public static function rules(): array
    {
        return [
            'profile_id' => ['sometimes', 'nullable', 'string', 'max:40'],
            'amount' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100000000'],
            'allow_custom_amount' => ['sometimes', 'boolean'],
            'min_amount' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100000000'],
            'max_amount' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100000000'],
            'currency' => ['sometimes', 'in:TZS'],
            'description' => ['sometimes', 'nullable', 'string', 'max:500'],
            'customer' => ['sometimes', 'array'],
            'customer.name' => ['sometimes', 'nullable', 'string', 'max:200'],
            'customer.phone' => ['sometimes', 'nullable', 'string', 'max:20'],
            'customer.email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'redirect_url' => ['sometimes', 'nullable', 'url:https,http', 'max:500'],
            'expires_in' => ['sometimes', 'integer', 'min:60', 'max:604800'],
            'metadata' => ['sometimes', 'array', 'max:50'],
            'metadata.*' => ['nullable', 'max:500'],
            'line_items' => ['sometimes', 'array', 'max:50'],
            'line_items.*.name' => ['required', 'string', 'max:200'],
            'line_items.*.quantity' => ['required', 'integer', 'min:1', 'max:10000'],
            'line_items.*.unit_price' => ['required', 'integer', 'min:0', 'max:100000000'],
            'line_items.*.description' => ['sometimes', 'nullable', 'string', 'max:500'],
            'line_items.*.image_url' => ['sometimes', 'nullable', 'url', 'max:500'],
            'line_items.*.sku' => ['sometimes', 'nullable', 'string', 'max:80'],
            'custom_fields' => ['sometimes', 'array', 'max:20'],
            'custom_fields.*.key' => ['required', 'string', 'regex:/^[a-z0-9_]{1,40}$/i'],
            'custom_fields.*.label' => ['required', 'string', 'max:120'],
            'custom_fields.*.type' => ['required', 'in:text,email,phone,number,date,select,textarea'],
            'custom_fields.*.required' => ['required', 'boolean'],
            'custom_fields.*.placeholder' => ['sometimes', 'nullable', 'string', 'max:120'],
            'custom_fields.*.options' => ['required_if:custom_fields.*.type,select', 'array', 'max:30'],
            'custom_fields.*.options.*' => ['string', 'max:120'],
            'display' => ['sometimes', 'array'],
            'display.show_line_items' => ['sometimes', 'boolean'],
            'display.show_description' => ['sometimes', 'boolean'],
            'display.success_message' => ['sometimes', 'nullable', 'string', 'max:200'],
            'display.button_text' => ['sometimes', 'nullable', 'string', 'max:40'],
        ];
    }

    public function defaultProfile(Project $project): PaymentProfile
    {
        return PaymentProfile::where('project_id', $project->id)->where('is_default', true)->first()
            ?? PaymentProfile::create(['project_id' => $project->id, 'name' => $project->name, 'is_default' => true]);
    }

    public function create(Project $project, string $env, array $data, string $source, ?int $userId = null): CheckoutSession
    {
        $profile = isset($data['profile_id'])
            ? (PaymentProfile::where('project_id', $project->id)->find($data['profile_id'])
                ?? throw ApiException::invalid('profile_not_found', 'No such payment profile in this project.', 'profile_id'))
            : $this->defaultProfile($project);

        $custom = (bool) ($data['allow_custom_amount'] ?? false);
        $min = config('twok.checkout_min_amount');
        if ($custom) {
            $lo = (int) ($data['min_amount'] ?? $min);
            $hi = (int) ($data['max_amount'] ?? 0);
            if ($lo < $min || $hi <= $lo) {
                throw ApiException::invalid('amount_range_invalid', "min_amount must be at least {$min} and below max_amount.", 'min_amount');
            }
            if (isset($data['amount']) && ($data['amount'] < $lo || $data['amount'] > $hi)) {
                throw ApiException::invalid('amount_out_of_range', 'The suggested amount must be between min_amount and max_amount.', 'amount');
            }
        } elseif (! isset($data['amount']) || $data['amount'] < $min) {
            throw ApiException::invalid('amount_required', "amount is required and must be at least {$min}.", 'amount');
        }

        $lineItems = array_values($data['line_items'] ?? []);
        if ($lineItems && ! $custom) {
            $sum = array_sum(array_map(fn ($li) => (int) $li['unit_price'] * (int) $li['quantity'], $lineItems));
            if ($sum !== (int) $data['amount']) {
                throw ApiException::invalid('line_items_mismatch', "Line items add up to {$sum}, but amount is {$data['amount']}.", 'line_items');
            }
        }

        $session = CheckoutSession::create([
            'project_id' => $project->id,
            'environment' => $env,
            'profile_id' => $profile->id,
            'source' => $source,
            'status' => 'pending',
            'amount' => isset($data['amount']) ? (int) $data['amount'] : null,
            'allow_custom_amount' => $custom,
            'min_amount' => $custom ? (int) ($data['min_amount'] ?? $min) : null,
            'max_amount' => $custom ? (int) $data['max_amount'] : null,
            'currency' => 'TZS',
            'display_currency' => 'TZS',
            'description' => $data['description'] ?? null,
            'customer' => array_filter($data['customer'] ?? []),
            'line_items' => $lineItems,
            'custom_fields' => array_values($data['custom_fields'] ?? []),
            'display' => $data['display'] ?? [],
            'metadata' => $data['metadata'] ?? [],
            'redirect_url' => $data['redirect_url'] ?? $profile->redirect_url,
            'created_by' => $userId,
            'expires_at' => now()->addSeconds((int) ($data['expires_in'] ?? 3600)),
        ]);
        $this->events->record($project->id, $env, 'checkout.session.created', $session->id, self::present($session));

        return $session;
    }

    /** Mark expired sessions lazily on read. */
    public function refresh(CheckoutSession $s): CheckoutSession
    {
        if (in_array($s->status, CheckoutSession::OPEN, true) && $s->expires_at->isPast()) {
            $intent = $s->payment_intent_id ? PaymentIntent::find($s->payment_intent_id) : null;
            if (! $intent || ! in_array($intent->status, self::IN_PROGRESS, true)) {
                $s->status = 'expired';
                $s->save();
                $this->events->record($s->project_id, $s->environment, 'checkout.session.expired', $s->id, self::present($s));
            }
        }

        return $s;
    }

    /**
     * Start a payment from the hosted page. Returns [session, intent, next_action].
     *
     * @param  array{payment_method:string, phone?:?string, amount?:?int, name?:?string, email?:?string, fields?:array}  $in
     */
    public function pay(CheckoutSession $s, array $in): array
    {
        $intent = DB::transaction(function () use ($s, $in) {
            $s = CheckoutSession::lockForUpdate()->findOrFail($s->id);
            $this->refresh($s);
            if (! $s->isOpen()) {
                throw ApiException::state('checkout_closed', 'This checkout is no longer accepting payments.');
            }
            if ($s->payment_intent_id) {
                $prev = PaymentIntent::find($s->payment_intent_id);
                if ($prev && in_array($prev->status, self::IN_PROGRESS, true)) {
                    throw ApiException::state('payment_in_progress', 'A payment is already waiting for approval. Finish or cancel it first.');
                }
            }

            $amount = $s->allow_custom_amount ? (int) ($in['amount'] ?? 0) : (int) $s->amount;
            if ($s->allow_custom_amount && ($amount < $s->min_amount || $amount > $s->max_amount)) {
                throw ApiException::invalid('amount_out_of_range', "Enter an amount between {$s->min_amount} and {$s->max_amount}.", 'amount');
            }

            $profile = $s->profile;
            $email = $in['email'] ?? ($s->customer['email'] ?? null);
            if ($profile?->collect_email && ! $email) {
                throw ApiException::invalid('email_required', 'An email address is required.', 'email');
            }
            $values = [];
            foreach ($s->custom_fields as $f) {
                $v = trim((string) ($in['fields'][$f['key']] ?? ''));
                if ($f['required'] && $v === '') {
                    throw ApiException::invalid('field_required', "{$f['label']} is required.", "fields.{$f['key']}");
                }
                if ($v !== '') {
                    $values[$f['key']] = mb_substr($v, 0, 1000);
                }
            }

            $phone = TanzaniaPhone::normalize($in['phone'] ?? ($s->customer['phone'] ?? null));
            $name = $in['name'] ?? ($s->customer['name'] ?? null);
            $intent = $this->payments->create($s->project, $s->environment, [
                'amount' => $amount,
                'currency' => $s->currency,
                'payment_methods' => [$in['payment_method']],
                'reference' => $s->metadata['reference'] ?? strtoupper($s->source).'-'.$s->short_code,
                'description' => $s->description ? mb_substr($s->description, 0, 255) : null,
                'customer' => ['phone' => $phone, 'email' => $email],
                'metadata' => array_merge($s->metadata, array_filter([
                    'checkout_session' => $s->id,
                    'customer_name' => $name,
                ])),
                'expires_in' => max(300, min(86400, now()->diffInSeconds($s->expires_at, true))),
            ]);

            $s->payment_intent_id = $intent->id;
            $s->status = 'active';
            $s->customer = array_filter(['name' => $name, 'phone' => $phone, 'email' => $email]);
            $s->field_values = $values;
            $s->save();

            return $intent;
        });

        [$intent, $next] = $this->payments->confirm($intent, $in['payment_method'], $in['phone'] ?? null);

        return [$s->fresh(), $intent, $next];
    }

    /** Called inside the payment success transaction. Idempotent. */
    public function onPaymentSucceeded(PaymentIntent $intent): void
    {
        $s = CheckoutSession::lockForUpdate()->where('payment_intent_id', $intent->id)->first();
        if (! $s || $s->status === 'completed') {
            return;
        }
        $s->forceFill(['status' => 'completed', 'amount_paid' => $intent->amount, 'completed_at' => now()])->save();
        $this->events->record($s->project_id, $s->environment, 'checkout.session.completed', $s->id, self::present($s));
    }

    public function cancel(CheckoutSession $s): CheckoutSession
    {
        return DB::transaction(function () use ($s) {
            $s = CheckoutSession::lockForUpdate()->findOrFail($s->id);
            if (! in_array($s->status, CheckoutSession::OPEN, true)) {
                throw ApiException::state('checkout_not_cancellable', "A {$s->status} checkout cannot be cancelled.");
            }
            $intent = $s->payment_intent_id ? PaymentIntent::find($s->payment_intent_id) : null;
            if ($intent && in_array($intent->status, self::IN_PROGRESS, true)) {
                throw ApiException::state('payment_in_progress', 'A payment is waiting for the customer. Try again once it finishes.');
            }
            if ($intent && $intent->status === S::RequiresPaymentMethod) {
                $this->payments->cancel($intent);
            }
            $s->status = 'cancelled';
            $s->save();
            $this->events->record($s->project_id, $s->environment, 'checkout.session.cancelled', $s->id, self::present($s));

            return $s;
        });
    }

    /** Providers the customer can choose on this checkout (project + environment + profile methods). */
    public function methods(CheckoutSession $s): array
    {
        $types = $s->profile?->methods ?: ['mobile_money'];

        return $this->payments->eligibleMethods($s->project, $s->environment)
            ->filter(fn (Provider $p) => in_array($p->method_type, $types, true) && in_array($s->currency, $p->currencies, true))
            ->map(fn (Provider $p) => ['key' => $p->key, 'name' => $p->name, 'type' => $p->method_type])
            ->values()->all();
    }

    public static function url(CheckoutSession $s): string
    {
        return config('twok.web_url').'/pay/'.$s->short_code;
    }

    public static function present(CheckoutSession $s): array
    {
        $intent = $s->payment_intent_id ? PaymentIntent::find($s->payment_intent_id) : null;

        return [
            'id' => $s->id,
            'object' => 'checkout_session',
            'source' => $s->source,
            'status' => $s->status,
            'livemode' => $s->environment === 'live',
            'url' => self::url($s),
            'short_code' => $s->short_code,
            'amount' => $s->amount,
            'allow_custom_amount' => $s->allow_custom_amount,
            'min_amount' => $s->min_amount,
            'max_amount' => $s->max_amount,
            'currency' => $s->currency,
            'description' => $s->description,
            'customer' => (object) ($s->customer ?? []),
            'line_items' => $s->line_items,
            'custom_fields' => $s->custom_fields,
            'field_values' => (object) ($s->field_values ?? []),
            'display' => (object) ($s->display ?? []),
            'metadata' => (object) ($s->metadata ?? []),
            'redirect_url' => $s->redirect_url,
            'profile' => $s->profile ? ['id' => $s->profile->id, 'name' => $s->profile->name] : null,
            'payment' => $intent ? ['id' => $intent->id, 'status' => $intent->status->value, 'payment_method' => $intent->provider_key] : null,
            'amount_paid' => $s->amount_paid,
            'expires_at' => $s->expires_at?->toIso8601String(),
            'completed_at' => $s->completed_at?->toIso8601String(),
            'created' => $s->created_at?->getTimestamp(),
        ];
    }

    /** What the public checkout page may see: no metadata, no internal ids beyond the code. */
    public function presentPublic(CheckoutSession $s): array
    {
        $intent = $s->payment_intent_id ? PaymentIntent::find($s->payment_intent_id) : null;
        $p = $s->profile;
        $state = match (true) {
            $s->status === 'completed' => 'paid',
            ! $s->isOpen() => $s->status === 'cancelled' ? 'cancelled' : 'expired',
            $intent && in_array($intent->status, self::IN_PROGRESS, true) => 'awaiting_approval',
            $intent && $intent->failure_code => 'failed',
            default => 'open',
        };

        return [
            'code' => $s->short_code,
            'state' => $state,
            'livemode' => $s->environment === 'live',
            'amount' => $s->amount,
            'allow_custom_amount' => $s->allow_custom_amount,
            'min_amount' => $s->min_amount,
            'max_amount' => $s->max_amount,
            'amount_paid' => $s->amount_paid,
            'currency' => $s->currency,
            'description' => $s->description,
            'line_items' => $s->line_items,
            'custom_fields' => array_map(fn ($f) => array_intersect_key($f, array_flip(['key', 'label', 'type', 'required', 'placeholder', 'options'])), $s->custom_fields),
            'display' => (object) ($s->display ?? []),
            'customer' => ['name' => $s->customer['name'] ?? null, 'phone' => $s->customer['phone'] ?? null, 'email' => $s->customer['email'] ?? null],
            'merchant' => [
                'name' => $p?->name ?? $s->project->name,
                'logo_url' => $p?->logoUrl(),
                'brand_color' => $p?->brand_color ?? '#1c1c1c',
                'website' => $p?->website,
                'locale' => $p?->locale ?? 'en',
                'collect_email' => (bool) $p?->collect_email,
            ],
            'methods' => $this->methods($s),
            'payment' => $intent ? [
                'status' => $intent->status->value,
                'payment_method' => $intent->provider_key,
                'failure_message' => $intent->failure_message,
            ] : null,
            'redirect_url' => $s->status === 'completed' ? $s->redirect_url : null,
            'expires_at' => $s->expires_at->toIso8601String(),
        ];
    }
}
