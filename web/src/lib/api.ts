/**
 * Thin client for the Laravel dashboard API. Requests go to /api/*, which next.config.ts
 * rewrites to the Laravel server, so the browser never needs CORS and the API origin can
 * change per environment without a rebuild of this file.
 */
export type ApiError = { type: string; code: string; message: string; param?: string; request_id?: string };

export class ApiFailure extends Error {
  constructor(public status: number, public error: ApiError) {
    super(error.message);
  }
}

const TOKEN_KEY = "2kpay.token";

export const session = {
  get: () => (typeof window === "undefined" ? null : window.localStorage.getItem(TOKEN_KEY)),
  set: (t: string) => window.localStorage.setItem(TOKEN_KEY, t),
  clear: () => window.localStorage.removeItem(TOKEN_KEY),
};

export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown; query?: Record<string, string | number | undefined> } = {}): Promise<T> {
  const qs = init.query
    ? "?" + new URLSearchParams(Object.entries(init.query).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString()
    : "";
  const token = session.get();
  const res = await fetch(`/api${path}${qs === "?" ? "" : qs}`, {
    method: init.method ?? "GET",
    headers: {
      Accept: "application/json",
      ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && typeof window !== "undefined" && !path.startsWith("/dashboard/login")) {
      session.clear();
      window.location.assign("/login");
    }
    throw new ApiFailure(res.status, data.error ?? { type: "api_error", code: "unknown", message: "Something went wrong. Try again." });
  }
  return data as T;
}

/** Multipart upload (files). Same auth and error handling as api(). */
export async function upload<T = unknown>(path: string, form: FormData): Promise<T> {
  const token = session.get();
  const res = await fetch(`/api${path}`, {
    method: "POST",
    headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiFailure(res.status, data.error ?? { type: "api_error", code: "unknown", message: data.message ?? "Upload failed. Try again." });
  return data as T;
}

/* ---- Response shapes (mirrors backend presenters) ---- */
export type Organization = { id: string; name: string; type: string; role: string; verification_status: string };
export type User = { id: number; name: string; email: string; is_staff?: boolean; organizations: Organization[] };

export type PaymentMethod = {
  key: string; name: string; type: string; country: string; currencies: string[]; status: string;
  sandbox_available: boolean; live_enabled: boolean; min_amount: number | null; max_amount: number | null; enabled?: boolean;
};

export type Project = {
  id: string; organization_id: string; name: string; description: string | null; platform: string; category: string | null;
  countries: string[]; currencies: string[]; live_status: "sandbox" | "requested" | "approved" | "suspended"; created_at: string;
  payment_methods?: PaymentMethod[];
  services?: { key: string; name: string; environment: string; enabled: boolean }[];
  counts?: { api_keys: number; webhook_endpoints: number };
  go_live_checklist?: { key: string; label: string; done: boolean }[];
};

export type Payment = {
  id: string; amount: number; amount_refunded: number; currency: string; status: string; livemode: boolean;
  payment_methods: string[]; payment_method?: string; reference?: string; description?: string;
  customer: { phone: string | null; email: string | null }; fee?: number;
  last_error?: { code: string; message: string }; created: number; succeeded_at?: number; expires_at?: number;
};

export type Summary = {
  environment: string; currency: string; period_days: number;
  totals: { payments: number; succeeded: number; pending: number; failed: number; volume: number; refunded: number; fees: number; net: number };
  series: { date: string; volume: number; count: number }[];
  by_payment_method: { payment_method: string; attempts: number; succeeded: number; success_rate: number | null }[];
  previous_volume: number;
  methods: { payment_method: string; volume: number; payments: number; previous_volume: number; change: number | null; series: number[] }[];
  success: Record<"today" | "week" | "month" | "period", { rate: number | null; attempts: number }>;
};

export type ApiKey = {
  id: string; name: string | null; type: "secret" | "publishable" | "link"; environment: "test" | "live"; redacted: string; secret?: string;
  ip_allowlist?: string[]; last_used_at?: string; expires_at?: string; revoked_at?: string; created_at: string;
};

export type Webhook = { id: string; url: string; environment: string; events: string[]; enabled: boolean; created_at: string; secret?: string };
export type Delivery = {
  id: number; event_id: string; event_type: string; endpoint_id: string; status: string; attempts: number;
  last_response_code: number | null; last_error: string | null; next_attempt_at: string | null; created_at: string;
};
export type RequestLog = { request_id: string; method: string; path: string; status: number; duration_ms: number; error_code: string | null; created_at: string };
export type ApiEvent = { id: string; type: string; created: number; data: { object: Record<string, unknown> } };

export type PaymentProfile = {
  id: string; name: string; website: string | null; logo_url: string | null; brand_color: string; locale: "en" | "sw";
  methods: ("mobile_money" | "card")[]; redirect_url: string | null; collect_email: boolean; is_default: boolean; created_at: string;
};

export type CustomField = { key: string; label: string; type: "text" | "email" | "phone" | "number" | "date" | "select" | "textarea"; required: boolean; placeholder?: string | null; options?: string[] };
export type LineItem = { name: string; quantity: number; unit_price: number; description?: string | null; image_url?: string | null; sku?: string | null };

export type CheckoutLink = {
  id: string; source: "api" | "link" | "dashboard" | "page"; status: "pending" | "active" | "completed" | "expired" | "cancelled";
  livemode: boolean; url: string; short_code: string; amount: number | null; allow_custom_amount: boolean;
  min_amount: number | null; max_amount: number | null; currency: string; description: string | null;
  customer: { name?: string; phone?: string; email?: string }; line_items: LineItem[]; custom_fields: CustomField[];
  field_values: Record<string, string>; metadata: Record<string, unknown>; redirect_url: string | null;
  profile: { id: string; name: string } | null; payment: { id: string; status: string; payment_method: string | null } | null;
  amount_paid: number | null; expires_at: string; completed_at: string | null; created: number;
};

export type PublicCheckout = {
  code: string; state: "open" | "awaiting_approval" | "failed" | "paid" | "expired" | "cancelled"; livemode: boolean;
  amount: number | null; allow_custom_amount: boolean; min_amount: number | null; max_amount: number | null; amount_paid: number | null;
  currency: string; description: string | null; line_items: LineItem[]; custom_fields: CustomField[];
  display: { show_line_items?: boolean; show_description?: boolean; success_message?: string | null; button_text?: string | null };
  customer: { name: string | null; phone: string | null; email: string | null };
  merchant: { name: string; logo_url: string | null; brand_color: string; website: string | null; locale: "en" | "sw"; collect_email: boolean };
  methods: { key: string; name: string; type: string }[];
  payment: { status: string; payment_method: string | null; failure_message: string | null } | null;
  redirect_url: string | null; expires_at: string; next_action?: { type: string; message?: string; url?: string } | null;
};
