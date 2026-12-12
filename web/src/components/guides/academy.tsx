"use client";

import { ArrowRight, BookOpen, Briefcase, Check, Code2, Target } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cx } from "@/components/ui";
import { CodeTabs, DocsChecklist, PhonePrompt, type Sample, StatusFlow, TestNumbers, WhatsAppShare } from "./visuals";

type Lesson = {
  id: string;
  title: string;
  minutes: number;
  goal: string;
  intro: string;
  steps: { title: string; body: string }[];
  visual?: React.ReactNode;
  code?: Sample[];
  cta?: { href: string; label: string };
};

const API = "export API_URL=http://localhost:8000   # your 2kPay API (sandbox)\nexport SK=sk_test_...                    # Developers → API keys\n\n";

const BUSINESS: Lesson[] = [
  {
    id: "start", title: "Set up your account and first project", minutes: 3, goal: "A project with sandbox keys",
    intro: "A project is one shop, app or website. It has its own payment methods, keys and payments, and starts in the sandbox so nothing you do moves real money.",
    steps: [
      { title: "Create your account", body: "Sign up with your work email. You land in the dashboard straight away." },
      { title: "Create a project", body: "Go to Projects → New project. Choose where you take payments (website, app, in store) and which mobile money networks to offer." },
      { title: "Stay in test mode", body: "The yellow Test mode switch at the top means every payment is simulated. Live mode unlocks after verification and approval." },
    ],
    cta: { href: "/dashboard/projects", label: "Open Projects" },
  },
  {
    id: "verify", title: "Verify your business", minutes: 4, goal: "Verification submitted for review",
    intro: "Before you take real money we need to know who you are. Our team checks every submission by hand; approval is never automatic.",
    steps: [
      { title: "Choose your account type", body: "Individual or sole trader, or a registered company. The documents you need depend on this." },
      { title: "Fill in your business details", body: "Your legal name as it appears on your documents, your TIN, phone, region and address." },
      { title: "Upload your documents", body: "Clear photos or PDFs with all four corners visible. Files are private and only the review team can open them." },
      { title: "Submit for review", body: "Your details are locked while we review them. If something needs fixing we tell you exactly what, and you can submit again." },
    ],
    visual: <DocsChecklist />,
    cta: { href: "/dashboard/verification", label: "Start verification" },
  },
  {
    id: "link", title: "Get paid with a payment link", minutes: 2, goal: "Your first link shared",
    intro: "No website needed. Create a link, send it on WhatsApp or SMS, and your customer pays with mobile money on a page branded with your logo.",
    steps: [
      { title: "Create the link", body: "Payment links → New link. Enter the amount (or let the customer choose), a short description and when it expires." },
      { title: "Add questions if you need them", body: "Ask for a delivery address or a pickup option. Answers show up next to the payment." },
      { title: "Share it", body: "Copy the link or tap Share on WhatsApp. When the customer pays, the link turns Paid and the money appears in Payments." },
    ],
    visual: <WhatsAppShare />,
    cta: { href: "/dashboard/links", label: "Create a payment link" },
  },
  {
    id: "brand", title: "Brand your checkout", minutes: 2, goal: "A payment profile with your logo",
    intro: "Payment profiles control how the checkout looks: your logo, colour and language, which methods to offer and where to send customers after they pay.",
    steps: [
      { title: "Create a profile", body: "Payment profiles → New profile. Upload your logo and pick your brand colour." },
      { title: "Choose a language", body: "English or Kiswahili. Every word on the checkout page follows this setting." },
      { title: "Set it as default", body: "Links and checkouts use the default profile unless you choose another one." },
    ],
    cta: { href: "/dashboard/profiles", label: "Open Payment profiles" },
  },
  {
    id: "request", title: "Request a payment at the counter", minutes: 1, goal: "A prompt sent to a customer's phone",
    intro: "Serving someone in person? Send a mobile money prompt straight to their phone from the dashboard. They type their PIN and you're paid.",
    steps: [
      { title: "Open Payments → New payment", body: "Choose the network, enter the customer's phone number and the amount." },
      { title: "The customer approves", body: "They see a prompt on their phone and enter their PIN. In the sandbox you approve or decline it yourself." },
      { title: "Check the result", body: "The payment turns Succeeded within seconds. Failed attempts show the reason, for example not enough balance." },
    ],
    visual: <PhonePrompt />,
    cta: { href: "/dashboard/payments", label: "Open Payments" },
  },
  {
    id: "refund", title: "Refund a customer", minutes: 1, goal: "A full or partial refund",
    intro: "Refunds go back to the customer's wallet. You can refund all of a payment or part of it, as many times as you like up to the amount paid.",
    steps: [
      { title: "Find the payment", body: "Payments → search by reference, phone or ID, and open it." },
      { title: "Refund", body: "Choose the amount and a reason. The ledger records the refund against your balance." },
    ],
    cta: { href: "/dashboard/payments", label: "Open Payments" },
  },
  {
    id: "live", title: "Go live", minutes: 2, goal: "Production access requested",
    intro: "Once your business is verified and your integration works in the sandbox, ask for production access. Each payment method goes live once its provider agreement is in place.",
    steps: [
      { title: "Finish the checklist on Home", body: "Create keys, make a successful test payment, add a webhook endpoint and get verified." },
      { title: "Request production access", body: "Settings → Request production access. Our team reviews it; live keys appear once approved." },
      { title: "Switch to live", body: "Turn off Test mode to see live payments. Your test data stays separate." },
    ],
    cta: { href: "/dashboard/settings", label: "Open Settings" },
  },
];

const DEVELOPERS: Lesson[] = [
  {
    id: "keys", title: "Authenticate with your API key", minutes: 2, goal: "Your first authenticated request",
    intro: "Every request carries a secret key in the Authorization header. Test keys (sk_test_) only touch the sandbox. Never put a secret key in an app or browser.",
    steps: [
      { title: "Create a secret key", body: "Developers → API keys → Create key. Copy it once; we only store a hash." },
      { title: "Send it as a Bearer token", body: "Every response carries a Request-Id header. Quote it if you contact support." },
      { title: "Restrict it", body: "Optionally allow only your server's IP addresses. Rotate keys with a grace period so nothing breaks." },
    ],
    code: [
      { lang: "curl", code: API + 'curl "$API_URL/v1/payment-methods" \\\n  -H "Authorization: Bearer $SK"' },
      { lang: "Node", code: 'const res = await fetch(`${process.env.API_URL}/v1/payment-methods`, {\n  headers: { Authorization: `Bearer ${process.env.TWOK_SECRET_KEY}` },\n});\nconsole.log(res.headers.get("request-id"), await res.json());' },
    ],
    cta: { href: "/dashboard/developers", label: "Open API keys" },
  },
  {
    id: "collect", title: "Collect a mobile money payment", minutes: 5, goal: "A succeeded sandbox payment",
    intro: "Create a payment intent, then confirm it with the customer's network and phone. The customer approves a prompt on their phone, and you hear the result by webhook.",
    steps: [
      { title: "Create the intent", body: "Amounts are integers in the smallest unit (TZS has none, so 25000 means TZS 25,000). Always send an Idempotency-Key." },
      { title: "Confirm with a method", body: "The response has next_action.type = mobile_money_prompt while the customer approves." },
      { title: "Wait for the outcome", body: "Listen for payment.succeeded or payment.failed. If the status is unknown_outcome, never charge again: wait for the provider." },
    ],
    visual: <StatusFlow />,
    code: [
      {
        lang: "curl",
        code: API + '# 1. Create\ncurl "$API_URL/v1/payment-intents" \\\n  -H "Authorization: Bearer $SK" \\\n  -H "Idempotency-Key: order-2041" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"amount": 25000, "currency": "TZS", "reference": "ORDER-2041",\n       "customer": {"phone": "0754123456"}}\'\n\n# 2. Confirm (send a NEW idempotency key)\ncurl "$API_URL/v1/payment-intents/pi_.../confirm" \\\n  -H "Authorization: Bearer $SK" \\\n  -H "Idempotency-Key: order-2041-confirm" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"payment_method": "mpesa_tz", "phone": "0754123456"}\'',
      },
      {
        lang: "Node",
        code: 'const headers = (key) => ({\n  Authorization: `Bearer ${process.env.TWOK_SECRET_KEY}`,\n  "Content-Type": "application/json",\n  "Idempotency-Key": key,\n});\n\nconst intent = await fetch(`${API_URL}/v1/payment-intents`, {\n  method: "POST", headers: headers(`order-${order.id}`),\n  body: JSON.stringify({ amount: 25000, currency: "TZS", reference: `ORDER-${order.id}` }),\n}).then((r) => r.json());\n\nconst confirmed = await fetch(`${API_URL}/v1/payment-intents/${intent.id}/confirm`, {\n  method: "POST", headers: headers(`order-${order.id}-confirm`),\n  body: JSON.stringify({ payment_method: "mpesa_tz", phone: customer.phone }),\n}).then((r) => r.json());\n// confirmed.status === "requires_customer_action"',
      },
    ],
  },
  {
    id: "test", title: "Test every outcome in the sandbox", minutes: 3, goal: "Success, failure and timeout handled",
    intro: "Special phone numbers make the sandbox fail on purpose, and the simulate endpoint plays the customer's phone, so you can test every branch without real money.",
    steps: [
      { title: "Use a test number", body: "The last four digits decide what happens. Any other number sends a prompt that waits for you." },
      { title: "Approve or decline", body: "Call simulate with succeeded, failed, insufficient_funds or timeout. It goes through the same signed callback path as a real provider." },
    ],
    visual: <TestNumbers />,
    code: [{ lang: "curl", code: API + 'curl "$API_URL/v1/sandbox/payment-intents/pi_.../simulate" \\\n  -H "Authorization: Bearer $SK" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"outcome": "succeeded"}\'' }],
  },
  {
    id: "checkout", title: "Use hosted checkout", minutes: 3, goal: "A checkout URL for your customer",
    intro: "Don't want to build a payment form? Create a checkout session and redirect the customer to its URL. 2kPay shows your items, asks your questions and collects the payment.",
    steps: [
      { title: "Create a session", body: "Line items must add up to the amount. Add custom_fields to ask questions, and redirect_url to bring the customer back." },
      { title: "Send the customer to url", body: "It works on any phone. The page uses your payment profile's logo, colour and language." },
      { title: "Fulfil on the webhook", body: "checkout.session.completed and payment.succeeded arrive with your metadata, so you can match the order." },
    ],
    code: [
      {
        lang: "curl",
        code: API + 'curl "$API_URL/v1/checkout-sessions" \\\n  -H "Authorization: Bearer $SK" \\\n  -H "Content-Type: application/json" \\\n  -d \'{\n    "amount": 33000,\n    "description": "Order 2041",\n    "line_items": [\n      {"name": "Coffee beans 1kg", "quantity": 1, "unit_price": 28000},\n      {"name": "Delivery", "quantity": 1, "unit_price": 5000}\n    ],\n    "custom_fields": [\n      {"key": "address", "label": "Delivery address", "type": "textarea", "required": true}\n    ],\n    "redirect_url": "https://yourshop.co.tz/thanks",\n    "metadata": {"order_id": "2041"}\n  }\'\n\n# → { "id": "chk_...", "url": "http://localhost:3100/pay/Ax7kM2Pq", "status": "pending", ... }',
      },
    ],
    cta: { href: "/dashboard/links", label: "See checkouts in Payment links" },
  },
  {
    id: "links-api", title: "Create payment links with a link key", minutes: 2, goal: "Links from a chatbot or script",
    intro: "A link key (plk_) can only create and read payment links. Give it to a WhatsApp bot or an internal tool without exposing payments, balances or refunds.",
    steps: [
      { title: "Create a link key", body: "Payment links → Link key → Create. Generating a new key revokes the old one at once." },
      { title: "Create links with it", body: "Use the same checkout-sessions endpoint. Sessions made with a link key are always payment links." },
    ],
    code: [{ lang: "curl", code: 'curl "$API_URL/v1/checkout-sessions" \\\n  -H "Authorization: Bearer plk_test_..." \\\n  -H "Content-Type: application/json" \\\n  -d \'{"amount": 15000, "description": "Tuition, March", "expires_in": 86400}\'' }],
    cta: { href: "/dashboard/links", label: "Open Payment links" },
  },
  {
    id: "webhooks", title: "Receive and verify webhooks", minutes: 5, goal: "Signed events handled once",
    intro: "2kPay POSTs events to your HTTPS endpoint and signs each one. Verify the signature against the raw body, reject old timestamps, and ignore events you've already processed.",
    steps: [
      { title: "Add an endpoint", body: "Developers → Webhooks → Add endpoint. Copy the signing secret (whsec_)." },
      { title: "Verify 2K-Signature", body: "The header looks like t=1733400000,v1=<hex>. Compute HMAC-SHA256 of \"{t}.{raw body}\" with your secret and compare in constant time." },
      { title: "Answer 2xx quickly", body: "Failed deliveries are retried with backoff. Use the event id to skip duplicates." },
    ],
    code: [
      {
        lang: "Node",
        code: 'import crypto from "node:crypto";\n\nexport function verify(rawBody, header, secret, toleranceSec = 300) {\n  const parts = Object.fromEntries(header.split(",").map((p) => p.trim().split("=")));\n  const t = Number(parts.t);\n  if (!t || Math.abs(Date.now() / 1000 - t) > toleranceSec) return false;\n  const expected = crypto.createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");\n  const a = Buffer.from(expected), b = Buffer.from(parts.v1 ?? "");\n  return a.length === b.length && crypto.timingSafeEqual(a, b);\n}\n\n// Express: app.post("/webhooks/2kpay", express.raw({ type: "application/json" }), (req, res) => {\n//   if (!verify(req.body.toString(), req.get("2K-Signature"), process.env.TWOK_WEBHOOK_SECRET)) return res.sendStatus(400);\n//   res.sendStatus(200); // then process the event\n// });',
      },
      {
        lang: "PHP",
        code: '<?php\nfunction verify2k(string $raw, string $header, string $secret, int $tolerance = 300): bool {\n    parse_str(str_replace(\',\', \'&\', $header), $p);\n    $t = (int) ($p[\'t\'] ?? 0);\n    if ($t === 0 || abs(time() - $t) > $tolerance) return false;\n    $expected = hash_hmac(\'sha256\', "{$t}.{$raw}", $secret);\n    return hash_equals($expected, (string) ($p[\'v1\'] ?? \'\'));\n}\n\n$raw = file_get_contents(\'php://input\');\nif (!verify2k($raw, $_SERVER[\'HTTP_2K_SIGNATURE\'] ?? \'\', getenv(\'TWOK_WEBHOOK_SECRET\'))) {\n    http_response_code(400); exit;\n}\n$event = json_decode($raw, true);',
      },
      {
        lang: "Python",
        code: 'import hmac, hashlib, time\n\ndef verify(raw: bytes, header: str, secret: str, tolerance: int = 300) -> bool:\n    parts = dict(p.strip().split("=", 1) for p in header.split(","))\n    t = int(parts.get("t", 0))\n    if not t or abs(time.time() - t) > tolerance:\n        return False\n    expected = hmac.new(secret.encode(), f"{t}.".encode() + raw, hashlib.sha256).hexdigest()\n    return hmac.compare_digest(expected, parts.get("v1", ""))',
      },
    ],
    cta: { href: "/dashboard/developers/webhooks", label: "Open Webhooks" },
  },
  {
    id: "refunds", title: "Refund through the API", minutes: 2, goal: "A refund created safely",
    intro: "Refund all or part of a succeeded payment. 2kPay never lets refunds add up to more than was paid, even if you send two at once.",
    steps: [
      { title: "Create the refund", body: "Leave out amount to refund everything that's left. reason is optional." },
      { title: "Listen for the result", body: "refund.completed or refund.failed arrives by webhook." },
    ],
    code: [{ lang: "curl", code: API + 'curl "$API_URL/v1/refunds" \\\n  -H "Authorization: Bearer $SK" \\\n  -H "Idempotency-Key: refund-2041-1" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"payment_intent": "pi_...", "amount": 5000, "reason": "requested_by_customer"}\'' }],
  },
  {
    id: "errors", title: "Handle errors and retries", minutes: 3, goal: "Safe retries in your code",
    intro: "Every error has the same shape. Retry network failures and 5xx responses with the same Idempotency-Key: you get the original result instead of a second charge.",
    steps: [
      { title: "Read error.code", body: "Codes are stable; messages may change. param tells you which field was wrong." },
      { title: "Retry safely", body: "Same key + same body returns the stored response. Same key + a different body is refused." },
      { title: "Respect rate limits", body: "429 means slow down; back off and try again." },
    ],
    code: [{ lang: "JSON", code: '{\n  "error": {\n    "type": "invalid_request_error",\n    "code": "amount_out_of_range",\n    "message": "M-Pesa accepts amounts between 100 and 5000000 TZS.",\n    "param": "amount",\n    "request_id": "req_01jf..."\n  }\n}' }],
  },
];

export const TRACKS = { business: BUSINESS, developers: DEVELOPERS };

export function Academy({ track }: { track: "business" | "developers" }) {
  const lessons = TRACKS[track];
  const [i, setI] = useState(0);
  const lesson = lessons[i];
  const total = lessons.reduce((s, l) => s + l.minutes, 0);

  return (
    <>
      <div className="mb-3 flex gap-1 rounded-full bg-white p-1 sm:w-fit">
        {(
          [
            ["business", "/dashboard/guides", "Business owners", Briefcase],
            ["developers", "/dashboard/guides/developers", "Developers", Code2],
          ] as const
        ).map(([key, href, label, Icon]) => (
          <Link key={key} href={href} className={cx("flex h-11 flex-1 items-center justify-center gap-2 rounded-full px-5 text-[14px] font-medium sm:flex-none", track === key ? "bg-navy-900 text-white" : "text-ink-2 hover:text-ink")}>
            <Icon size={16} /> {label}
          </Link>
        ))}
      </div>

      <div className="grid items-start gap-3 xl:grid-cols-[360px_1fr]">
        <div className="rounded-[28px] bg-white p-3 xl:sticky xl:top-4">
          <div className="px-3 pb-2 pt-3 text-[13px] text-ink-3">
            {lessons.length} lessons · about {total} minutes
          </div>
          <ol className="space-y-1">
            {lessons.map((l, j) => (
              <li key={l.id}>
                <button onClick={() => setI(j)} className={cx("flex w-full items-start gap-3 rounded-[20px] p-3 text-left transition", i === j ? "bg-ice" : "hover:bg-paper")}>
                  <span className={cx("grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold", i === j ? "bg-navy-900 text-ice" : "bg-paper text-ink-2")}>{j + 1}</span>
                  <span className="min-w-0">
                    <span className="block text-[14.5px] font-medium leading-snug text-ink">{l.title}</span>
                    <span className="text-[12.5px] text-ink-3">{l.minutes} min · {l.goal}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        <article className="rounded-[28px] bg-white p-6 sm:p-9">
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1"><BookOpen size={13} /> Lesson {i + 1} of {lessons.length}</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1"><Target size={13} /> Goal: {lesson.goal}</span>
          </div>
          <h2 className="headline mt-4 text-[34px] text-ink sm:text-[42px]">{lesson.title}</h2>
          <p className="mt-3 max-w-[720px] text-[16px] leading-relaxed text-ink-2">{lesson.intro}</p>

          <div className={cx("mt-8 grid gap-8", !!lesson.visual && "lg:grid-cols-[1fr_minmax(0,360px)]")}>
            <ol className="space-y-5">
              {lesson.steps.map((s, j) => (
                <li key={s.title} className="flex gap-4">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ice text-[13px] font-semibold text-navy-900">{j + 1}</span>
                  <div>
                    <div className="text-[16px] font-medium text-ink">{s.title}</div>
                    <p className="mt-1 text-[14.5px] leading-relaxed text-ink-3">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            {lesson.visual && <div>{lesson.visual}</div>}
          </div>

          {lesson.code && (
            <div className="mt-8">
              <div className="mb-2 text-[13px] font-medium text-ink-3">Example</div>
              <CodeTabs key={lesson.id} samples={lesson.code} />
            </div>
          )}

          <div className="mt-9 flex flex-wrap items-center gap-3 border-t border-line pt-6">
            {lesson.cta && (
              <Link href={lesson.cta.href} className="inline-flex h-11 items-center gap-2 rounded-full bg-navy-900 px-5 text-[14px] font-medium text-white hover:bg-navy-800">
                {lesson.cta.label} <ArrowRight size={15} />
              </Link>
            )}
            {i < lessons.length - 1 ? (
              <button onClick={() => setI(i + 1)} className="inline-flex h-11 items-center gap-2 rounded-full px-5 text-[14px] font-medium text-ink ring-1 ring-inset ring-line hover:bg-paper">
                Next: {lessons[i + 1].title} <ArrowRight size={15} />
              </button>
            ) : (
              <span className="inline-flex items-center gap-2 text-[14px] text-good"><Check size={16} /> You&apos;ve finished this track.</span>
            )}
          </div>
        </article>
      </div>
    </>
  );
}
