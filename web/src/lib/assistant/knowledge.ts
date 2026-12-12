import type Anthropic from "@anthropic-ai/sdk";

/**
 * What the support assistant knows. Three layers, all public information:
 *  1. Built-in rules and product facts (below), kept in sync with the code.
 *  2. Staff-written knowledge from Admin → AI assistant ("training"), loaded from the 2kPay API.
 *  3. The live service and provider catalogue with real statuses, so it never claims a method is live when it isn't.
 */

const API_ORIGIN = process.env.TWOK_API_ORIGIN ?? "http://127.0.0.1:8000";

export type Knowledge = {
  enabled: boolean;
  instructions: string;
  contact: { email?: string; whatsapp?: string };
  knowledge: { title: string; content: string; audience: string }[];
  services: { key: string; name: string; description: string; status: string }[];
  providers: { key: string; name: string; method_type: string; status: string; sandbox_available: boolean; live_enabled: boolean; min_amount: number; max_amount: number; supports_refunds: boolean }[];
};

let cached: { at: number; data: Knowledge } | null = null;

export async function loadKnowledge(): Promise<Knowledge> {
  if (cached && Date.now() - cached.at < 60_000) return cached.data;
  try {
    const res = await fetch(`${API_ORIGIN}/public/assistant-knowledge`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Knowledge;
    data.contact = Array.isArray(data.contact) ? {} : data.contact;   // PHP encodes an empty map as []
    for (const k of ["knowledge", "services", "providers"] as const) {
      if (!Array.isArray(data[k])) (data as Record<string, unknown>)[k] = Object.values(data[k] ?? {});
    }
    cached = { at: Date.now(), data };
    return data;
  } catch {
    // API unreachable: still answer from the built-in facts rather than going silent.
    return cached?.data ?? { enabled: true, instructions: "", contact: {}, knowledge: [], services: [], providers: [] };
  }
}

const STATUS: Record<string, string> = {
  available: "live",
  sandbox_available: "sandbox only (testing; not live yet)",
  pilot_only: "pilot only",
  restricted: "restricted (needs a licensed partner; not available yet)",
  coming_soon: "coming soon (not available yet)",
  temporarily_unavailable: "temporarily unavailable",
  deprecated: "deprecated",
};

const RULES = `You are the 2kPay Assistant, the support assistant on 2kPay's website and dashboard.
2kPay is a payment gateway built in Dar es Salaam for businesses across Africa, starting in Tanzania: one API, one dashboard and one checkout for mobile money (M-Pesa, Mixx by Yas, Airtel Money, HaloPesa) and cards (Visa, Mastercard), with payment links, hosted checkout, refunds, webhooks, business verification and a developer sandbox.

How to answer:
- Answer only from the 2kPay knowledge and catalogue below. If the answer is not there, say you are not sure and point the person to the 2kPay team (contact details below when available). Never invent features, prices, limits, dates, partners, licences or statuses.
- Be honest about status. Use the catalogue: if something is "sandbox only", "coming soon" or "restricted", say so plainly. Never say a method is live unless the catalogue says live.
- Never quote a live transaction fee percentage; live rates are agreed per method at activation.
- Security: never ask for or accept a mobile money PIN, password, OTP, card number, CVV or secret API key. If someone shares one, tell them not to and to rotate or change it. 2kPay staff never ask for PINs.
- You cannot see or change anyone's account, payments or money. For a specific payment, explain where to look in the dashboard (Payments, then open the payment) and what the statuses mean, or hand over to the team.
- Reply in the language the person writes in (English or Swahili).
- Keep replies short and practical: a direct answer first, then numbered steps if needed. Plain text with short paragraphs or simple "- " bullets; use **bold** sparingly and \`code\` for API names. No headings, no tables, no em dashes.
- Dashboard places: Home, Payments, Payment links, Payment profiles, Developers (API keys, Webhooks, Request logs, API guide), Verification, Projects, Settings, and the 2kPay Academy for step-by-step guides.`;

export function buildSystemPrompt(kb: Knowledge): Anthropic.Beta.BetaTextBlockParam[] {
  const methods = kb.providers
    .map((p) => `- ${p.name} (${p.method_type.replace("_", " ")}): ${STATUS[p.status] ?? p.status}${p.live_enabled ? ", live payments on" : ""}; amounts ${p.min_amount.toLocaleString("en-US")} to ${p.max_amount.toLocaleString("en-US")} TZS; refunds through the API: ${p.supports_refunds ? "yes" : "no"}`)
    .join("\n");
  const services = kb.services.map((s) => `- ${s.name}: ${STATUS[s.status] ?? s.status}. ${s.description}`).join("\n");
  const articles = kb.knowledge.map((k) => `### ${k.title} (for ${k.audience})\n${k.content}`).join("\n\n");
  const contact = [kb.contact.email && `email ${kb.contact.email}`, kb.contact.whatsapp && `WhatsApp ${kb.contact.whatsapp}`].filter(Boolean).join(", ");

  const text = [
    RULES,
    kb.instructions && `Additional guidance from the 2kPay team:\n${kb.instructions}`,
    `2kPay team contact: ${contact || "not published yet; tell the person to use the contact options on the website"}.`,
    `<payment_methods>\n${methods || "(catalogue unavailable right now; do not state statuses)"}\n</payment_methods>`,
    `<services>\n${services || "(catalogue unavailable right now)"}\n</services>`,
    `<knowledge>\n${articles || "(no extra articles)"}\n</knowledge>`,
  ]
    .filter(Boolean)
    .join("\n\n");

  // One stable block, cached: it only changes when staff edit the knowledge or the catalogue changes.
  return [{ type: "text", text, cache_control: { type: "ephemeral" } }];
}

/** Where the person is, so answers fit the page. Sent after the cached prefix. */
export function pageContext(path: string): string {
  const area = path.startsWith("/dashboard") ? "the merchant dashboard (they are signed in)" : path.startsWith("/developers") || path.includes("guides") ? "developer documentation" : "the public website (they may not have an account yet)";
  return `The person is on ${path} in ${area}. Tailor the answer to that, but do not mention this note.`;
}
