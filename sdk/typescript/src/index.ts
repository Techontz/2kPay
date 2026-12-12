/**
 * 2kPay institutional client (TAIFA integration contract v1, docs/taifa-integration/openapi.yaml).
 *
 * SERVER-SIDE ONLY. The secret key must live in TAIFA's backend secret manager. Never bundle this
 * client into the TAIFA mobile app or a browser: the app talks to TAIFA's backend, which calls 2kPay.
 *
 * Zero dependencies. Node 18+ (global fetch, node:crypto).
 */
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export type SourceModule =
  | "TAIFA_EXPRESS" | "TAIFA_WALLET" | "WINGA_MARKETPLACE" | "FOOD" | "MOBILITY" | "BODA_TAXI" | "PUBLIC_TRANSPORT"
  | "LOGISTICS" | "TAIFA_BOOK" | "EVENTS" | "TOURISM" | "BILLS" | "TOLLS" | "MERCHANT_SUBSCRIPTIONS" | "OTHER";
export type InteractionType = "QR_SCAN" | "TAP_PAY" | "IN_APP_CHECKOUT" | "WALLET_PAYMENT" | "MOBILE_MONEY" | "CARD_PAYMENT" | "PAYMENT_LINK";
export type LifecycleState =
  | "REQUIRES_PAYMENT_METHOD" | "REQUIRES_AUTHORISATION" | "PROCESSING" | "PENDING_CONFIRMATION" | "SUCCEEDED" | "FAILED"
  | "CANCELLED" | "EXPIRED" | "REFUNDED" | "PARTIALLY_REFUNDED" | "REVERSED" | "DISPUTED";

export interface PaymentIntent {
  id: string;
  object: "payment_intent";
  amount: number;
  amount_refunded: number;
  currency: string;
  status: string;
  lifecycle_state: LifecycleState;
  settlement_status?: "unsettled" | "pending" | "completed" | "failed";
  origin?: { source_module: SourceModule; interaction_type: InteractionType; merchant_reference: string; outlet_reference?: string; order_reference: string; customer_reference?: string; payment_instrument?: string };
  livemode: boolean;
  payment_method?: string;
  reference?: string;
  customer?: { phone?: string; email?: string };
  fee?: number;
  last_error?: { code: string; message: string };
  next_action?: { type: "mobile_money_prompt" | "redirect"; message?: string; url?: string };
  expires_at?: number;
  succeeded_at?: number;
  created?: number;
}

export interface CreatePaymentIntent {
  amount: number;
  currency: "TZS";
  source_module: SourceModule;
  interaction_type: InteractionType;
  merchant_reference: string;
  order_reference: string;
  outlet_reference?: string;
  customer_reference?: string;
  description?: string;
  metadata?: Record<string, string | number | boolean | null>;
  expires_in?: number;
}

export type ConfirmPayment =
  | { payment_method: string; phone: string; authorisation_reference?: string }
  | { payment_instrument_token: string; authorisation_reference?: string };

export interface ProviderDetection {
  object: "provider_detection";
  phone: string;
  provider: { id: string; name: string } | null;
  detection_source: "number_prefix";
  confidence: "none" | "low";
  definitive: false;
  requires_confirmation: boolean;
  alternatives: { id: string; name: string }[];
}

export interface PaymentInstrument {
  id: string;
  object: "payment_instrument";
  customer_reference: string;
  type: "mobile_money" | "card" | "bank_account";
  provider: string;
  provider_name?: string;
  masked: string;
  brand?: string;
  exp_month?: number;
  exp_year?: number;
  status: "active" | "unlinked";
  verification: "sandbox_verified" | "provider_verified";
  livemode: boolean;
}

export interface Settlement { id: string; object: "settlement"; merchant?: string; currency: string; gross_amount: number; fee_amount: number; net_amount: number; payment_count: number; status: "pending" | "completed" | "failed"; partner_reference?: string }
export interface Refund { id: string; object: "refund"; payment_intent: string; amount: number; currency: string; status: "pending" | "succeeded" | "failed"; reason?: string }
export interface List<T> { object: "list"; data: T[]; has_more?: boolean }
export interface TwoKEvent<T = Record<string, unknown>> { id: string; object: "event"; type: string; livemode: boolean; created: number; data: { object: T } }

export class TwoKPayError extends Error {
  readonly status: number;
  readonly code: string;
  readonly param?: string;
  readonly requestId?: string;

  constructor(status: number, code: string, message: string, param?: string, requestId?: string) {
    super(message);
    this.name = "TwoKPayError";
    this.status = status;
    this.code = code;
    this.param = param;
    this.requestId = requestId;
  }
  /** The outcome is unknown (network failure or 5xx). Never retry on another rail; query the intent instead. */
  get uncertain() {
    return this.status === 0 || this.status >= 500;
  }
}

export interface ClientOptions {
  secretKey: string;
  baseUrl?: string;
  timeoutMs?: number;
}

export class TwoKPay {
  private readonly base: string;
  private readonly timeout: number;
  private readonly opts: ClientOptions;

  constructor(opts: ClientOptions) {
    this.opts = opts;
    if (!opts.secretKey?.startsWith("sk_")) throw new Error("A 2kPay secret key (sk_test_ / sk_live_) is required. Keep it server-side.");
    if (typeof window !== "undefined") throw new Error("Never use the 2kPay secret key in a browser or app. Call it from TAIFA's backend.");
    this.base = (opts.baseUrl ?? "https://api.2kpay.co.tz").replace(/\/$/, "");
    this.timeout = opts.timeoutMs ?? 20_000;
  }

  /** Low-level request. POSTs always carry an Idempotency-Key (pass your own to make retries safe across restarts). */
  async request<T>(method: "GET" | "POST", path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
    const headers: Record<string, string> = { Authorization: `Bearer ${this.opts.secretKey}`, Accept: "application/json" };
    if (method === "POST") {
      headers["Content-Type"] = "application/json";
      headers["Idempotency-Key"] = idempotencyKey ?? randomUUID();
    }
    let res: Response;
    try {
      res = await fetch(this.base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(this.timeout) });
    } catch (e) {
      throw new TwoKPayError(0, "network_error", `Could not reach 2kPay: ${(e as Error).message}`);
    }
    const json = (await res.json().catch(() => ({}))) as { error?: { code: string; message: string; param?: string; request_id?: string } };
    if (!res.ok) {
      const err = json.error ?? { code: "unknown", message: `HTTP ${res.status}` };
      throw new TwoKPayError(res.status, err.code, err.message, err.param, err.request_id);
    }
    return json as T;
  }

  /* ---------- payments ---------- */

  /**
   * 2kPay returns the existing open intent for the same merchant + order + amount (QR rescans, double taps),
   * so a fresh idempotency key per attempt is safe and lets a customer retry after an expired payment.
   */
  createPaymentIntent(p: CreatePaymentIntent, idempotencyKey?: string) {
    return this.request<PaymentIntent>("POST", "/v1/payment-intents", p, idempotencyKey);
  }
  getPaymentIntent(id: string) {
    return this.request<PaymentIntent>("GET", `/v1/payment-intents/${encodeURIComponent(id)}`);
  }
  confirmPaymentIntent(id: string, p: ConfirmPayment, idempotencyKey: string) {
    return this.request<PaymentIntent>("POST", `/v1/payment-intents/${encodeURIComponent(id)}/confirm`, p, idempotencyKey);
  }
  cancelPaymentIntent(id: string) {
    return this.request<PaymentIntent>("POST", `/v1/payment-intents/${encodeURIComponent(id)}/cancel`, {});
  }
  detectProvider(phone: string) {
    return this.request<ProviderDetection>("POST", "/v1/payment-methods/detect-provider", { phone });
  }

  /* ---------- linked instruments (Wallet carousel) ---------- */

  linkMobileMoney(customer_reference: string, phone: string, provider?: string) {
    return this.request<PaymentInstrument>("POST", "/v1/payment-instruments/link", { customer_reference, type: "mobile_money", phone, provider });
  }
  /** card_token must come from the acquirer's tokenisation (sandbox: tok_sandbox_visa / tok_sandbox_mastercard). Never a card number. */
  linkCard(customer_reference: string, card_token: string) {
    return this.request<PaymentInstrument>("POST", "/v1/payment-instruments/link", { customer_reference, type: "card", card_token });
  }
  unlinkInstrument(customer_reference: string, payment_instrument_token: string) {
    return this.request<PaymentInstrument>("POST", "/v1/payment-instruments/unlink", { customer_reference, payment_instrument_token });
  }
  listInstruments(customerReference: string) {
    return this.request<List<PaymentInstrument>>("GET", `/v1/customers/${encodeURIComponent(customerReference)}/payment-instruments`);
  }

  /* ---------- money after the payment ---------- */

  refund(payment_intent: string, opts: { amount?: number; reason?: Refund["reason"] } = {}, idempotencyKey?: string) {
    return this.request<Refund>("POST", "/v1/refunds", { payment_intent, ...opts }, idempotencyKey);
  }
  listSettlements(status?: Settlement["status"]) {
    return this.request<List<Settlement>>("GET", `/v1/settlements${status ? `?status=${status}` : ""}`);
  }
  getSettlement(id: string) {
    return this.request<Settlement>("GET", `/v1/settlements/${encodeURIComponent(id)}`);
  }
  listTransactions(limit = 20, startingAfter?: string) {
    return this.request<List<unknown>>("GET", `/v1/transactions?limit=${limit}${startingAfter ? `&starting_after=${startingAfter}` : ""}`);
  }

  /** Cash confirmed by the cashier. Informational only: never becomes an electronic payment. */
  reportCash(p: { merchant_reference: string; order_reference: string; amount: number; currency: "TZS"; confirmed_by: string; received_at?: string }) {
    return this.request<{ id: string; electronic: false }>("POST", "/v1/cash-reports", p, `cash:${p.merchant_reference}:${p.order_reference}`);
  }

  upsertMerchant(p: { merchant_reference: string; name: string; outlets?: string[] }) {
    return this.request<{ id: string; merchant_reference: string }>("POST", "/v1/merchants", p);
  }

  /** Re-fetch an event to double-check a webhook (independent status verification). */
  getEvent(id: string) {
    return this.request<TwoKEvent>("GET", `/v1/events/${encodeURIComponent(id)}`);
  }
}

/**
 * Verify a webhook from 2kPay. Pass the RAW request body (not re-serialised JSON).
 * Header: 2K-Signature: t=<unix>,v1=<hex hmac_sha256(secret, "<t>.<body>")>
 * Store processed event ids: delivery is at-least-once and may be out of order.
 */
export function verifyWebhook<T = Record<string, unknown>>(rawBody: string, signatureHeader: string, endpointSecret: string, toleranceSeconds = 300, now = Math.floor(Date.now() / 1000)): TwoKEvent<T> {
  const parts = Object.fromEntries(signatureHeader.split(",").map((kv) => kv.trim().split("=", 2) as [string, string]));
  const t = Number(parts.t);
  if (!t || Math.abs(now - t) > toleranceSeconds) throw new TwoKPayError(400, "webhook_timestamp_invalid", "Webhook timestamp is missing or too old.");
  const expected = createHmac("sha256", endpointSecret).update(`${t}.${rawBody}`).digest("hex");
  const given = Buffer.from(parts.v1 ?? "", "utf8");
  if (given.length !== expected.length || !timingSafeEqual(given, Buffer.from(expected, "utf8"))) {
    throw new TwoKPayError(400, "webhook_signature_invalid", "Webhook signature does not match.");
  }
  return JSON.parse(rawBody) as TwoKEvent<T>;
}

/** Order-safe status handling: never move an order backwards because an older event arrived late. */
export const FINAL_STATES: ReadonlySet<LifecycleState> = new Set(["SUCCEEDED", "FAILED", "CANCELLED", "EXPIRED", "REFUNDED", "REVERSED"]);
