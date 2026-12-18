import { Sculpture } from "./sculpture";
import { ArrowRight, ArrowUpRight, Check, CornerDownRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { cx } from "@/components/ui";
import businessPhone from "../../../public/images/business-phone.jpg";
import market from "../../../public/images/market.jpg";
import shopkeeper from "../../../public/images/shopkeeper.jpg";
import { CodeSample } from "./code-sample";
import { EmailStart } from "./email-start";
import { SandboxDemo } from "./sandbox-demo";

const WRAP = "mx-auto max-w-[1280px] px-5 md:px-10";

/* ------------------------------------------------------------------ shared */

const STATUS: Record<string, [string, string]> = {
  sandbox_available: ["Sandbox available", "bg-accent"],
  coming_soon: ["Coming soon", "bg-ink-4"],
  restricted: ["Restricted", "bg-warn"],
  pilot_only: ["Pilot only", "bg-warn"],
};

function Status({ s, light }: { s: string; light?: boolean }) {
  const [label, dot] = STATUS[s] ?? [s, "bg-ink-4"];
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-medium", light ? "text-white/70" : "text-ink-3")}>
      <span className={cx("size-1.5 rounded-full", light && s === "coming_soon" ? "bg-white/40" : dot)} />
      {label}
    </span>
  );
}

function H2({ children, light, className }: { children: React.ReactNode; light?: boolean; className?: string }) {
  return <h2 className={cx("headline text-[40px] sm:text-[56px] lg:text-[60px]", light ? "text-white" : "text-navy-950", className)}>{children}</h2>;
}

/* ----------------------------------------------------------- Methods strip */

const STRIP = [
  ["M-Pesa", true],
  ["Mixx by Yas", true],
  ["Airtel Money", true],
  ["HaloPesa", true],
  ["Visa", true],
  ["Mastercard", true],
  ["AzamPesa", false],
  ["T-Pesa", false],
  ["TIPS", false],
  ["GePG", false],
] as const;

export function MethodStrip() {
  return (
    <section className="pb-6 pt-16 sm:pt-20">
      <div className={WRAP}>
        <p className="text-center text-[14px] text-ink-3">Built for the networks your customers already use</p>
        <ul className="mx-auto mt-7 flex max-w-[1080px] flex-wrap items-center justify-center gap-x-10 gap-y-5">
          {STRIP.map(([name, live]) => (
            <li key={name} className={cx("flex items-start gap-1 text-[22px] font-bold tracking-[-0.03em] sm:text-[26px]", live ? "text-navy-900" : "text-ink-4/70")}>
              {name}
              {!live && <span className="mt-1 text-[10px] font-semibold text-ink-4">Soon</span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- Statement */

export function Statement() {
  return (
    <section className="py-24 sm:py-32">
      <div className={WRAP}>
        <p className="max-w-[1080px] text-[30px] font-semibold leading-[1.18] tracking-[-0.03em] sm:text-[44px]">
          <span className="text-navy-900">One API for mobile money, cards and national payment rails. </span>
          <span className="text-ink-4">
            Integrate once, test every method in the sandbox today, and go live method by method as each provider agreement is signed. No method is
            ever shown as live before it is.
          </span>
        </p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------- Bento */

function Tile({ className, children, dark }: { className?: string; children: React.ReactNode; dark?: boolean }) {
  return <div className={cx("relative overflow-hidden rounded-[20px] p-7 sm:p-9", dark ? "bg-navy-900 text-white" : "bg-mist", className)}>{children}</div>;
}

function TileHead({ title, body, status, light }: { title: string; body: string; status: string; light?: boolean }) {
  return (
    <div className="relative">
      <Status s={status} light={light} />
      <h3 className={cx("mt-3 text-[24px] font-bold leading-[1.15] tracking-[-0.03em] sm:text-[28px]", light ? "text-white" : "text-navy-900")}>{title}</h3>
      <p className={cx("mt-2.5 max-w-[440px] text-[15.5px] leading-[1.55]", light ? "text-white/65" : "text-ink-2")}>{body}</p>
    </div>
  );
}

export function Products() {
  return (
    <section id="products" className="scroll-mt-20 pb-24 sm:pb-32">
      <div className={WRAP}>
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <H2 className="max-w-[860px]">Everything you need to get&nbsp;paid.</H2>
          <p className="max-w-[420px] text-[17px] leading-[1.55] text-ink-2">
            Start with collections. Refunds, reporting and a ledger come with it, on the same account and the same API.
          </p>
        </div>

        <div className="mt-14 grid gap-4 lg:grid-cols-6">
          {/* Collect */}
          <Tile className="flex min-h-[560px] flex-col lg:col-span-4">
            <TileHead
              status="sandbox_available"
              title="Accept the ways Africa pays"
              body="Push a payment prompt to the customer's phone or take a card. One payment intent, whichever method they choose."
            />
            <div className="relative mt-10 flex flex-1 items-end justify-center gap-5 sm:justify-start sm:pl-4">
              <CheckoutMini />
              <PromptMini />
            </div>
          </Tile>

          {/* Photo */}
          <div className="relative min-h-[560px] overflow-hidden rounded-[20px] lg:col-span-2">
            <Image src={shopkeeper} alt="A shopkeeper standing in his general store" placeholder="blur" fill sizes="(min-width: 1024px) 420px, 100vw" className="object-cover object-[50%_30%]" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,rgb(18_18_18/0.85))]" aria-hidden />
            <div className="absolute left-5 right-5 top-5 flex items-center gap-3 rounded-2xl bg-white/90 p-3 shadow-lift backdrop-blur-xl">
              <span className="grid size-9 place-items-center rounded-full bg-good-soft text-good">
                <Check size={16} strokeWidth={2.75} />
              </span>
              <div className="text-[13px] leading-tight">
                <div className="font-semibold text-ink">TZS 3,500 received</div>
                <div className="text-ink-3">HaloPesa · just now</div>
              </div>
            </div>
            <div className="absolute inset-x-7 bottom-7 text-white">
              <h3 className="text-[26px] font-bold leading-[1.12] tracking-[-0.03em]">From the duka on the corner to platforms at national scale.</h3>
            </div>
          </div>

          {/* Refunds */}
          <Tile className="lg:col-span-2">
            <TileHead status="sandbox_available" title="Refunds, full or partial" body="Reserved against the original payment, so you can never refund more than you took." />
            <RefundMini />
          </Tile>

          {/* Webhooks */}
          <Tile className="lg:col-span-2">
            <TileHead status="sandbox_available" title="Webhooks you can trust" body="Signed with HMAC-SHA256 and retried with backoff until your server says 200." />
            <WebhookMini />
          </Tile>

          {/* Ledger */}
          <Tile className="lg:col-span-2">
            <TileHead status="sandbox_available" title="A ledger, not a running total" body="Every payment, fee and refund is a balanced double-entry record. The database rejects anything that doesn't add up." />
            <LedgerMini />
          </Tile>

          {/* Coming next */}
          <Tile dark className="lg:col-span-3">
            <TileHead light status="coming_soon" title="Coming next" body="Designed and on the roadmap. We'll mark each one available only when you can actually use it." />
            <ul className="mt-8 divide-y divide-white/10 border-y border-white/10">
              {[
                ["Hosted checkout", "In English and Swahili, showing only the methods you enable"],
                ["Payment links", "Share on WhatsApp or SMS and get paid without code"],
                ["Reconciliation", "Provider statements matched to your ledger automatically"],
              ].map(([n, d]) => (
                <li key={n} className="flex items-start justify-between gap-6 py-4">
                  <div>
                    <div className="text-[16px] font-semibold">{n}</div>
                    <div className="mt-0.5 text-[14px] text-white/55">{d}</div>
                  </div>
                  <Status s="coming_soon" light />
                </li>
              ))}
            </ul>
          </Tile>

          {/* Payouts */}
          <Tile className="lg:col-span-3">
            <TileHead
              status="restricted"
              title="Payouts and settlement"
              body="Bulk disbursements with maker-checker approval. Restricted until we operate through a licensed settlement partner with the required Bank of Tanzania approvals."
            />
            <div className="mt-8 rounded-2xl bg-white p-5 shadow-card">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-semibold text-ink">Payout batch · 48 recipients</span>
                <span className="rounded-full bg-warn-soft px-2.5 py-0.5 text-[11.5px] font-semibold text-warn">Needs approval</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-[12px]">
                {[
                  ["Prepared by", "Finance"],
                  ["Approver", "Owner"],
                  ["Total", "TZS 2.4M"],
                ].map(([k, v]) => (
                  <div key={k}>
                    <div className="text-ink-3">{k}</div>
                    <div className="mt-0.5 text-[14px] font-semibold text-ink tnum">{v}</div>
                  </div>
                ))}
              </div>
            </div>
          </Tile>
        </div>
      </div>
    </section>
  );
}

function CheckoutMini() {
  const methods = ["M-Pesa", "Mixx by Yas", "Airtel Money", "Card"];
  return (
    <div className="w-full max-w-[300px] rounded-[22px] bg-white p-5 shadow-lift">
      <div className="text-[12px] text-ink-3">Pay Kahawa Café</div>
      <div className="mt-0.5 text-[26px] font-bold tracking-[-0.03em] text-navy-900 tnum">TZS 45,000</div>
      <div className="mt-4 space-y-2">
        {methods.map((m, i) => (
          <div key={m} className={cx("flex items-center justify-between rounded-xl px-3.5 py-2.5", i === 0 ? "ring-[1.5px] ring-navy-900" : "ring-1 ring-line")}>
            <span className="text-[13.5px] font-medium text-ink">{m}</span>
            <span className={cx("size-3.5 rounded-full", i === 0 ? "border-[4px] border-navy-900" : "border border-line")} />
          </div>
        ))}
      </div>
      <div className="mt-4 flex h-10 items-center justify-center rounded-full bg-navy-900 text-[13.5px] font-semibold text-white">Pay TZS 45,000</div>
    </div>
  );
}

function PromptMini() {
  return (
    <div className="hidden w-[230px] self-center rounded-[34px] bg-navy-950 p-2 shadow-lift sm:block">
      <div className="flex h-[300px] flex-col justify-center rounded-[27px] bg-[linear-gradient(180deg,#2b2b2b,#1c1c1c)] p-4">
        <div className="rounded-2xl bg-white p-4 text-center">
          <div className="text-[10.5px] font-semibold text-ink-3">M-Pesa</div>
          <p className="mt-2 text-[12.5px] leading-snug text-ink">
            Pay <b>TZS 45,000</b> to KAHAWA CAFE?
          </p>
          <div className="mt-3 rounded-lg bg-mist py-1.5 font-mono text-[14px] tracking-[0.5em] text-navy-900">••••</div>
          <div className="mt-2.5 text-[10.5px] text-ink-3">Enter PIN to approve</div>
        </div>
      </div>
    </div>
  );
}

function RefundMini() {
  return (
    <div className="mt-8 rounded-2xl bg-white p-5 shadow-card">
      <div className="flex items-baseline justify-between">
        <span className="font-mono text-[12px] text-ink-3">ORDER-10482</span>
        <span className="text-[15px] font-bold text-navy-900 tnum">TZS 45,000</span>
      </div>
      <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-line-2">
        <span className="w-[22%] bg-navy-900" />
      </div>
      <div className="mt-3 flex justify-between text-[12px]">
        <span className="text-ink-2">
          Refunded <b className="text-ink tnum">TZS 10,000</b>
        </span>
        <span className="text-ink-3 tnum">TZS 35,000 left</span>
      </div>
    </div>
  );
}

function WebhookMini() {
  const rows = [
    ["payment.succeeded", "200", "38 ms"],
    ["refund.created", "200", "41 ms"],
    ["payment.failed", "200", "35 ms"],
  ];
  return (
    <div className="mt-8 overflow-hidden rounded-2xl bg-white shadow-card">
      {rows.map(([e, c, t]) => (
        <div key={e} className="flex items-center justify-between border-b border-line-2 px-4 py-3 last:border-0">
          <span className="font-mono text-[12px] text-ink">{e}</span>
          <span className="flex items-center gap-2.5 text-[12px]">
            <span className="text-ink-4 tnum">{t}</span>
            <span className="rounded-full bg-good-soft px-2 py-0.5 font-semibold text-good tnum">{c}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function LedgerMini() {
  const rows = [
    ["Customer funds", "45,000", ""],
    ["Merchant balance", "", "44,325"],
    ["2kPay fees", "", "675"],
  ];
  return (
    <div className="mt-8 rounded-2xl bg-white p-4 shadow-card">
      <table className="w-full text-[12.5px]">
        <thead>
          <tr className="text-ink-3">
            <th className="pb-2 text-left font-medium">Account</th>
            <th className="pb-2 text-right font-medium">Debit</th>
            <th className="pb-2 text-right font-medium">Credit</th>
          </tr>
        </thead>
        <tbody className="tnum">
          {rows.map(([a, d, c]) => (
            <tr key={a} className="border-t border-line-2">
              <td className="py-2 text-ink">{a}</td>
              <td className="py-2 text-right text-ink">{d}</td>
              <td className="py-2 text-right text-ink">{c}</td>
            </tr>
          ))}
          <tr className="border-t border-ink/80 font-semibold">
            <td className="pt-2 text-ink">
              <span className="inline-flex items-center gap-1.5">
                <Check size={13} className="text-good" strokeWidth={3} /> Balanced
              </span>
            </td>
            <td className="pt-2 text-right text-ink">45,000</td>
            <td className="pt-2 text-right text-ink">45,000</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/* -------------------------------------------------------------------- Demo */

export function Demo() {
  return (
    <section id="demo" className="scroll-mt-24 bg-white pb-24 sm:pb-32">
      <div className={WRAP}>
        <div data-reveal="stagger" className="mb-12 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <H2 className="max-w-[820px]">Try a payment in the sandbox</H2>
          <p className="max-w-[420px] text-[17px] leading-[1.55] text-ink-2">
            Pick a method and an outcome, then watch the same requests, states and events your integration will see.
          </p>
        </div>
        <div data-reveal>
          <SandboxDemo />
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- Coverage */

const COUNTRIES = [
  ["tz", "Tanzania", "TZS", "sandbox_available"],
  ["ke", "Kenya", "KES", "coming_soon"],
  ["ug", "Uganda", "UGX", "coming_soon"],
  ["rw", "Rwanda", "RWF", "coming_soon"],
] as const;

const METHOD_GROUPS = [
  { title: "Mobile money", items: [["M-Pesa", "sandbox_available"], ["Mixx by Yas", "sandbox_available"], ["Airtel Money", "sandbox_available"], ["HaloPesa", "sandbox_available"], ["T-Pesa", "coming_soon"], ["AzamPesa", "coming_soon"]] },
  { title: "Cards", items: [["Visa", "sandbox_available"], ["Mastercard", "sandbox_available"]] },
  { title: "Banks", items: [["NMB Bank", "coming_soon"], ["CRDB Bank", "coming_soon"], ["NBC Bank", "coming_soon"]] },
  { title: "National and regional rails", items: [["TIPS", "coming_soon"], ["GePG", "coming_soon"], ["PAPSS", "coming_soon"]] },
] as const;

export function Coverage() {
  return (
    <section id="methods" className="scroll-mt-20 bg-mist py-24 sm:py-32">
      <div className={WRAP}>
        <div className="text-center">
          <H2>
            Tanzania first.
            <br />
            <span className="text-ink-4">East Africa next.</span>
          </H2>
          <p className="mx-auto mt-6 max-w-[560px] text-[17px] leading-[1.55] text-ink-2">
            Every method carries its real status. Live means a signed provider agreement, certification and testing, and nothing less.
          </p>
        </div>

        <ul className="mx-auto mt-12 flex max-w-[1200px] flex-wrap justify-center gap-3">
          {COUNTRIES.map(([code, name, cur, status]) => (
            <li key={code} className={cx("flex items-center gap-2.5 rounded-full bg-white py-1.5 pl-1.5 pr-4 ring-1", status === "sandbox_available" ? "ring-navy-900/25 shadow-card" : "ring-line")}>
              <Image src={`/flags/${code}.svg`} alt="" width={32} height={32} className="size-8 rounded-full object-cover ring-1 ring-black/5" />
              <span className="text-[15px] font-semibold text-ink">{name}</span>
              <span className="font-mono text-[12px] text-ink-3">{cur}</span>
              <span className="h-4 w-px bg-line" />
              <Status s={status} />
            </li>
          ))}
        </ul>

        <div className="mt-16 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {METHOD_GROUPS.map((g) => (
            <div key={g.title} className="border-t-2 border-navy-900 pt-5">
              <h3 className="text-[15px] font-bold text-navy-900">{g.title}</h3>
              <ul className="mt-4">
                {g.items.map(([name, status]) => (
                  <li key={name} className="flex items-center justify-between border-b border-line py-3">
                    <span className={cx("text-[15px]", status === "coming_soon" ? "text-ink-3" : "font-medium text-ink")}>{name}</span>
                    <Status s={status} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- Developers */

const DEV_POINTS = [
  ["Idempotency-Key", "Retry any request safely. A repeated key can never charge a customer twice."],
  ["2K-Signature", "Every webhook is signed with HMAC-SHA256 over a timestamp and the raw body, so old deliveries can't be replayed."],
  ["sk_test_…", "Secret keys are hashed at rest, shown once, and rotate with a grace period."],
  ["…0002 · …0003", "Magic test numbers for insufficient funds and provider timeouts, so failure paths get tested too."],
];

export function Developers() {
  return (
    <section id="developers" className="scroll-mt-20 bg-navy-950 py-24 text-white sm:py-32">
      <div className={WRAP}>
        <div className="grid gap-14 lg:grid-cols-[0.95fr_1.05fr] lg:gap-20">
          <div>
            <p className="text-[14px] font-semibold text-ice">For developers</p>
            <H2 light className="mt-4">
              Integrate once. Every method comes with it.
            </H2>
            <p className="mt-6 max-w-[520px] text-[17px] leading-[1.6] text-white/65">
              A predictable REST API with consistent errors, cursor pagination and a request ID on every response. Amounts are integers in the smallest
              unit, always.
            </p>
            <dl className="mt-12 divide-y divide-white/10 border-y border-white/10">
              {DEV_POINTS.map(([k, v]) => (
                <div key={k} className="grid gap-2 py-5 sm:grid-cols-[180px_1fr] sm:gap-6">
                  <dt className="font-mono text-[13px] text-ice">{k}</dt>
                  <dd className="text-[15px] leading-[1.55] text-white/70">{v}</dd>
                </div>
              ))}
            </dl>
            <Link href="/register" className="mt-10 inline-flex h-12 items-center gap-2 rounded-full bg-ice px-6 text-[15px] font-semibold text-navy-900 transition-colors hover:bg-white">
              Get your test keys <ArrowRight size={16} />
            </Link>
          </div>
          <div className="lg:pt-24">
            <CodeSample />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Dashboard */

export function DashboardPreview() {
  const rows = [
    ["ORDER-10482", "M-Pesa", "45,000", "Succeeded", "good"],
    ["ORDER-10481", "Airtel Money", "12,500", "Succeeded", "good"],
    ["RIDE-88213", "Mixx by Yas", "8,000", "Awaiting customer", "info"],
    ["ORDER-10479", "Visa", "230,000", "Succeeded", "good"],
    ["ORDER-10478", "HaloPesa", "3,500", "Failed", "bad"],
  ];
  const tone: Record<string, string> = { good: "bg-good-soft text-good", info: "bg-accent-soft text-accent", bad: "bg-bad-soft text-bad" };
  const bars = [34, 42, 38, 51, 47, 58, 55, 63, 60, 72, 66, 78, 74, 85];
  return (
    <section className="py-24 sm:py-32">
      <div className={WRAP}>
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <H2 className="max-w-[780px]">See every shilling, from request to ledger.</H2>
          <p className="max-w-[420px] text-[17px] leading-[1.55] text-ink-2">
            Volume, success rate by method, refunds and fees on one screen. Switch between test and live with one toggle once you&apos;re approved.
          </p>
        </div>

        <div className="relative mt-14 overflow-hidden rounded-[20px]">
          <Image src={businessPhone} alt="A business owner checking payments on her phone at her desk" placeholder="blur" sizes="(min-width: 1280px) 1200px, 100vw" className="h-[340px] w-full object-cover object-[50%_35%] sm:h-[420px] lg:h-[620px]" />
          <div className="absolute inset-0 bg-navy-950/20" aria-hidden />
          <div className="relative -mt-24 px-3 pb-3 sm:-mt-40 sm:px-8 sm:pb-8 lg:absolute lg:inset-x-16 lg:bottom-0 lg:mt-0 lg:px-0 lg:pb-0">
            <div className="overflow-hidden rounded-[20px] bg-white shadow-lift lg:rounded-b-none">
              <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
                <Image src="/brand/2k-icon.png" alt="" width={24} height={24} />
                <span className="text-[13px] font-semibold text-ink">Kahawa Café</span>
                <span className="text-[13px] text-ink-4">/</span>
                <span className="text-[13px] text-ink-2">Overview</span>
                <span className="ml-auto rounded-full bg-warn-soft px-2.5 py-0.5 text-[11px] font-semibold text-warn">Test data</span>
              </div>
              <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
                {[
                  ["Gross volume", "TZS 4.82M"],
                  ["Net after fees", "TZS 4.71M"],
                  ["Successful payments", "118"],
                  ["Success rate", "91.5%"],
                ].map(([k, v]) => (
                  <div key={k} className="bg-white px-5 py-4">
                    <div className="text-[12px] text-ink-3">{k}</div>
                    <div className="mt-1 text-[22px] font-bold tracking-[-0.03em] text-navy-900 tnum">{v}</div>
                  </div>
                ))}
              </div>
              <div className="grid border-t border-line md:grid-cols-[1fr_1.5fr]">
                <div className="border-line p-5 md:border-r">
                  <div className="text-[12px] text-ink-3">Volume, last 14 days</div>
                  <div className="mt-4 flex h-[140px] items-end gap-[5px]">
                    {bars.map((h, i) => (
                      <div key={i} className="flex-1 rounded-t-[4px] bg-navy-900" style={{ height: `${h}%`, opacity: i === bars.length - 1 ? 1 : 0.8 }} />
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[460px] text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-line text-[12px] text-ink-3">
                        <th className="px-5 py-3 font-medium">Reference</th>
                        <th className="py-3 font-medium">Method</th>
                        <th className="py-3 text-right font-medium">Amount (TZS)</th>
                        <th className="px-5 py-3 text-right font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(([ref, m, a, s, t]) => (
                        <tr key={ref} className="border-b border-line-2 last:border-0">
                          <td className="px-5 py-3 font-mono text-[12px] text-ink">{ref}</td>
                          <td className="py-3 text-ink-2">{m}</td>
                          <td className="py-3 text-right text-ink tnum">{a}</td>
                          <td className="px-5 py-3 text-right">
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${tone[t]}`}>{s}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------- Trust */

const TRUST = [
  ["01", "No guessing on status", "If a provider doesn't answer in time, the payment is marked as being checked, never as failed, and is confirmed before anyone retries."],
  ["02", "Least-privilege access", "Roles for owners, admins, developers, finance and viewers. Live keys can be locked to a list of IP addresses."],
  ["03", "Safe by default", "Every project starts in test mode. Live keys need an approved business, and webhook endpoints that point at private networks are refused."],
];

export function Trust() {
  return (
    <section className="border-t border-line py-24 sm:py-32">
      <div className={WRAP}>
        <H2 className="max-w-[860px]">Built like money is on the line. Because it is.</H2>
        <div className="mt-16 grid gap-10 md:grid-cols-3">
          {TRUST.map(([n, t, b]) => (
            <div key={n} className="border-t border-line pt-6">
              <h3 className="text-[22px] font-bold tracking-[-0.025em] text-navy-900">{t}</h3>
              <p className="mt-3 text-[15.5px] leading-[1.6] text-ink-2">{b}</p>
            </div>
          ))}
        </div>
        <div className="mt-16 flex flex-col gap-4 rounded-[24px] bg-mist p-7 sm:flex-row sm:items-start sm:gap-6 sm:p-9">
          <CornerDownRight size={20} className="shrink-0 text-navy-900" />
          <div>
            <h3 className="text-[17px] font-bold text-navy-900">Where we are today</h3>
            <p className="mt-2 max-w-[820px] text-[15.5px] leading-[1.6] text-ink-2">
              2kPay is in its sandbox phase. Live processing starts only after the required Bank of Tanzania authorisations and provider agreements are in
              place. We&apos;ll publish each approval as it happens, and nothing on this site claims otherwise.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Pricing */

const PLANS = [
  {
    name: "Sandbox",
    price: "Free",
    note: "Available now",
    body: "Everything you need to build and test your integration.",
    features: ["Test API keys", "Mobile money and card simulators", "Signed webhooks and request logs", "Unlimited test projects"],
    cta: ["Create account", "/register"],
    primary: false,
  },
  {
    name: "Business",
    price: "Per transaction",
    note: "Agreed at activation",
    body: "For businesses ready to accept real payments once methods go live.",
    features: ["Live keys after verification", "Pricing per method, no setup fee", "Refunds and reporting", "Email and WhatsApp support"],
    cta: ["Request early access", "/register"],
    primary: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    note: "Volume pricing",
    body: "For banks, platforms and high-volume merchants.",
    features: ["Dedicated routing rules", "Custom settlement schedules", "White-label checkout", "Named account manager"],
    cta: ["Talk to us", "/register"],
    primary: false,
  },
];

export function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-24 bg-white pb-24 sm:pb-32">
      <div className={WRAP}>
        <div data-reveal="stagger" className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <H2 className="max-w-[760px]">Pay per transaction.</H2>
          <p className="max-w-[440px] text-[17px] leading-[1.55] text-ink-2">
            Test for free. We agree on rates for each payment method at activation. No setup or monthly fees.
          </p>
        </div>
        <div data-reveal="stagger" className="pay-plans mt-14 grid gap-4 lg:grid-cols-3">
          {PLANS.map((p) => (
            <div key={p.name} className={cx("group flex flex-col rounded-[28px] p-8 sm:p-10", p.primary ? "bg-[#f5f0ff] text-navy-900" : "bg-paper")}>
              <Sculpture name={p.name} className="mb-5 w-24"/>
              <div className="flex items-center justify-between">
                <h3 className="text-[18px] font-bold">{p.name}</h3>
                <span className={cx("text-[13px]", p.primary ? "text-ink-2" : "text-ink-3")}>{p.note}</span>
              </div>
              <div className={cx("mt-8 text-[40px] font-bold leading-none tracking-[-0.04em]", !p.primary && "text-navy-900")}>{p.price}</div>
              <p className={cx("mt-4 text-[15px] leading-[1.55]", p.primary ? "text-ink-2" : "text-ink-2")}>{p.body}</p>
              <ul className={cx("mt-8 space-y-3 border-t pt-8 text-[15px]", p.primary ? "border-line text-ink-2" : "border-line text-ink-2")}>
                {p.features.map((f) => (
                  <li key={f} className="flex gap-3">
                    <Check size={17} strokeWidth={2.5} className={cx("mt-0.5 shrink-0", p.primary ? "text-purple-700" : "text-navy-900")} />
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href={p.cta[1]}
                className={cx(
                  "mt-10 inline-flex h-12 items-center justify-center rounded-full text-[15px] font-semibold transition-colors",
                  p.primary ? "bg-ice text-navy-900 hover:brightness-95" : "bg-white ring-1 ring-line hover:ring-purple-700",
                )}
              >
                {p.cta[0]}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------------- FAQ */

const FAQ = [
  ["Can I accept real payments today?", "Not yet. The sandbox is open so you can build and test your integration now. Each payment method goes live once its provider agreement and certification are complete, and your business has been verified."],
  ["Which payment methods can I test?", "M-Pesa, Mixx by Yas, Airtel Money, HaloPesa, Visa and Mastercard are available in the sandbox. T-Pesa, AzamPesa, bank payments and national rails such as TIPS and GePG are planned."],
  ["How do I know a payment really succeeded?", "Trust the signed webhook or a status lookup from our API, never the browser redirect. If a provider times out, the payment is marked as being checked until the provider confirms the result."],
  ["Will you store card numbers?", "No. Live card payments will use hosted fields from our acquiring partner, so raw card numbers never touch your servers or ours."],
  ["What do I need to go live?", "A registered business, verification documents for your directors, a settlement account in your business name, and a completed test integration. The dashboard shows a checklist."],
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 py-24 sm:py-32">
      <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20")}>
        <H2>Questions, answered.</H2>
        <div className="divide-y divide-line border-y border-line">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-6 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[18px] font-semibold tracking-[-0.015em] text-navy-900">
                {q}
                <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-mist text-navy-900 transition-colors group-open:bg-navy-900 group-open:text-white">
                  <span className="absolute h-[1.5px] w-3 bg-current" />
                  <span className="absolute h-3 w-[1.5px] bg-current transition-transform group-open:scale-y-0" />
                </span>
              </summary>
              <p className="mt-4 max-w-[640px] text-[16px] leading-[1.65] text-ink-2">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------------- CTA */

export function Cta() {
  return (
    <section className="px-3 pb-3 md:px-6 md:pb-6">
      <div className="relative overflow-hidden rounded-[20px]">
        <Image src={market} alt="" placeholder="blur" fill sizes="100vw" className="object-cover object-[50%_40%]" />
        <div className="absolute inset-0 bg-navy-950/80" aria-hidden />
        <div className="relative mx-auto flex max-w-[900px] flex-col items-center px-6 py-28 text-center text-white sm:py-40">
          <h2 className="display text-[44px] sm:text-[72px] lg:text-[88px]">Your first test payment is minutes away.</h2>
          <p className="mt-6 max-w-[540px] text-[18px] leading-[1.55] text-white/70">Create an account, get test keys instantly and take a sandbox M-Pesa payment before lunch.</p>
          <div className="mt-10 flex w-full justify-center">
            <EmailStart />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------- Footer */

export function Footer() {
  const cols = [
    ["Products", [["Payments API", "#products"], ["Refunds", "#products"], ["Hosted checkout", "#products"], ["Payment links", "#products"]]],
    ["Developers", [["Try the sandbox", "#demo"], ["Test keys", "/register"], ["Webhooks", "#developers"], ["Payment methods", "#methods"]]],
    ["Account", [["Create account", "/register"], ["Sign in", "/login"], ["Pricing", "#pricing"], ["FAQ", "#faq"]]],
  ] as const;
  return (
    <footer className="bg-white">
      <div className={cx(WRAP, "grid gap-12 py-20 lg:grid-cols-[1.3fr_2fr]")}>
        <div>
          <Link href="/" aria-label="2kPay home" className="inline-flex items-center gap-2.5">
            <Image src="/brand/2k-icon.png" alt="2K" width={36} height={36} />
            <span className="text-[20px] font-bold tracking-[-0.02em] text-navy-900">2kPay</span>
          </Link>
          <p className="mt-5 max-w-[320px] text-[15px] leading-[1.6] text-ink-3">One API for payments across Africa, in Tanzania, Kenya and Uganda. Built in Dar es Salaam.</p>
        </div>
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
          {cols.map(([h, items]) => (
            <div key={h}>
              <h4 className="text-[14px] font-bold text-navy-900">{h}</h4>
              <ul className="mt-5 space-y-3">
                {items.map(([label, href]) => (
                  <li key={label}>
                    <a href={href} className="group inline-flex items-center gap-1 text-[15px] text-ink-3 transition-colors hover:text-navy-900">
                      {label}
                      <ArrowUpRight size={13} className="opacity-0 transition-opacity group-hover:opacity-100" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-line">
        <div className={cx(WRAP, "flex flex-col justify-between gap-2 py-7 text-[13px] text-ink-3 md:flex-row")}>
          <span>© 2026 2kPay. Sandbox environment; no live payments are processed.</span>
          <span>Payment method names are trademarks of their owners. Photography from Unsplash.</span>
        </div>
      </div>
    </footer>
  );
}
