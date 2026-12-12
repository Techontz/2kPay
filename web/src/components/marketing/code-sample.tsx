"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cx } from "@/components/ui";

const SAMPLES = {
  "Node.js": `const res = await fetch(\`\${API_BASE}/v1/payment-intents\`, {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.TWOK_SECRET_KEY}\`,
    "Idempotency-Key": order.id,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    amount: 45000,
    currency: "TZS",
    reference: "ORDER-10482",
    payment_methods: ["mpesa_tz", "mixx_by_yas", "airtel_money_tz"],
  }),
});

const intent = await res.json();
// intent.status === "requires_payment_method"`,
  PHP: `$intent = Http::withToken(env('TWOK_SECRET_KEY'))
    ->withHeaders(['Idempotency-Key' => $order->id])
    ->post(API_BASE.'/v1/payment-intents', [
        'amount'          => 45000,
        'currency'        => 'TZS',
        'reference'       => 'ORDER-10482',
        'payment_methods' => ['mpesa_tz', 'mixx_by_yas'],
    ])
    ->json();

// Then confirm with the customer's choice:
Http::withToken(env('TWOK_SECRET_KEY'))
    ->withHeaders(['Idempotency-Key' => $order->id.'-confirm'])
    ->post(API_BASE."/v1/payment-intents/{$intent['id']}/confirm", [
        'payment_method' => 'mpesa_tz',
        'phone'          => '0754123456',
    ]);`,
  cURL: `curl $API_BASE/v1/payment-intents \\
  -u "$TWOK_SECRET_KEY:" \\
  -H "Idempotency-Key: ORDER-10482" \\
  -d amount=45000 \\
  -d currency=TZS \\
  -d reference=ORDER-10482

{
  "id": "pi_01jef3x8m2v0k7c9…",
  "object": "payment_intent",
  "amount": 45000,
  "currency": "TZS",
  "status": "requires_payment_method",
  "livemode": false
}`,
} as const;

type Lang = keyof typeof SAMPLES;

export function CodeSample() {
  const [lang, setLang] = useState<Lang>("Node.js");
  const [copied, setCopied] = useState(false);

  return (
    <div className="self-start overflow-hidden rounded-[24px] bg-navy-900 ring-1 ring-white/10 shadow-[0_40px_80px_-24px_rgb(0_0_0/0.6)]">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-3">
        <div className="flex gap-1" role="tablist">
          {(Object.keys(SAMPLES) as Lang[]).map((l) => (
            <button
              key={l}
              role="tab"
              aria-selected={lang === l}
              onClick={() => setLang(l)}
              className={cx("h-8 rounded-full px-3.5 text-[13px] font-medium transition-colors", lang === l ? "bg-white/10 text-white" : "text-white/50 hover:text-white/80")}
            >
              {l}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            navigator.clipboard?.writeText(SAMPLES[lang]);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="grid size-8 place-items-center rounded-full text-white/50 hover:bg-white/5 hover:text-white"
          aria-label="Copy code"
        >
          {copied ? <Check size={15} /> : <Copy size={15} />}
        </button>
      </div>
      <pre className="overflow-x-auto p-6 font-mono text-[12.5px] leading-[1.8] text-[#e4e4e7]">
        <code>{SAMPLES[lang]}</code>
      </pre>
      <div className="flex items-center justify-between border-t border-white/10 px-5 py-3 text-[12px] text-white/45">
        <span>POST /v1/payment-intents</span>
        <span>Test mode</span>
      </div>
    </div>
  );
}
