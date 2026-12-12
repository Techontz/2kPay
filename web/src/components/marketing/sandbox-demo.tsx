"use client";

import { Check, Clock3, Loader2, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/components/ui";

const METHODS = [
  { id: "mpesa_tz", name: "M-Pesa" },
  { id: "mixx_by_yas", name: "Mixx by Yas" },
  { id: "airtel_money_tz", name: "Airtel Money" },
  { id: "halopesa", name: "HaloPesa" },
] as const;

const AMOUNTS = [5000, 12500, 45000];

/** Each outcome maps to the sandbox's documented magic phone numbers. */
const OUTCOMES = [
  { id: "success", label: "Customer approves", phone: "0754 123 456" },
  { id: "insufficient", label: "Insufficient funds", phone: "0754 120 002" },
  { id: "timeout", label: "Provider times out", phone: "0754 120 003" },
] as const;

type Outcome = (typeof OUTCOMES)[number]["id"];
type Stage = "idle" | "created" | "prompt" | "succeeded" | "failed" | "unknown";
type Line = { t: string; text: string; tone?: "good" | "bad" | "warn" };

const fmt = (n: number) => n.toLocaleString("en-US");

export function SandboxDemo() {
  const [method, setMethod] = useState<(typeof METHODS)[number]["id"]>("mpesa_tz");
  const [amount, setAmount] = useState(12500);
  const [outcome, setOutcome] = useState<Outcome>("success");
  const [stage, setStage] = useState<Stage>("idle");
  const [log, setLog] = useState<Line[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const methodName = METHODS.find((m) => m.id === method)!.name;
  const phone = OUTCOMES.find((o) => o.id === outcome)!.phone;
  const running = stage === "created" || stage === "prompt";

  function run() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    const start = performance.now();
    const stamp = () => `+${((performance.now() - start) / 1000).toFixed(2)}s`;
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
    const push = (text: string, tone?: Line["tone"]) => setLog((l) => [...l, { t: stamp(), text, tone }]);

    setLog([{ t: "+0.00s", text: `POST /v1/payment-intents  amount=${amount} currency=TZS` }]);
    setStage("created");
    at(450, () => push("201  pi_…7c9  status=requires_payment_method"));
    at(900, () => push(`POST /v1/payment-intents/pi_…7c9/confirm  method=${method}`));

    if (outcome === "insufficient") {
      at(1500, () => {
        push("200  attempt failed  code=insufficient_funds", "bad");
        push("event  payment.failed", "bad");
        setStage("failed");
      });
      return;
    }

    at(1500, () => {
      push("200  status=requires_customer_action");
      setStage("prompt");
    });

    if (outcome === "timeout") {
      at(3600, () => {
        push("provider did not answer in time  status=unknown_outcome", "warn");
        push("queued for status check before any retry", "warn");
        setStage("unknown");
      });
      return;
    }

    at(3400, () => {
      push("callback  provider confirmed  signature=valid");
      push("event  payment.succeeded", "good");
      setStage("succeeded");
    });
    at(3900, () => push("webhook  POST https://your-app/webhooks  200 OK", "good"));
  }

  function reset() {
    timers.current.forEach(clearTimeout);
    setStage("idle");
    setLog([]);
  }

  return (
    <div className="grid overflow-hidden rounded-[20px] bg-mist lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      {/* Controls */}
      <div className="flex flex-col gap-7 p-6 sm:p-10">
        <Control label="Payment method">
          <div className="flex flex-wrap gap-2">
            {METHODS.map((m) => (
              <Chip key={m.id} active={method === m.id} disabled={running} onClick={() => setMethod(m.id)}>
                {m.name}
              </Chip>
            ))}
          </div>
        </Control>
        <Control label="Amount">
          <div className="flex flex-wrap gap-2">
            {AMOUNTS.map((a) => (
              <Chip key={a} active={amount === a} disabled={running} onClick={() => setAmount(a)}>
                <span className="tnum">TZS {fmt(a)}</span>
              </Chip>
            ))}
          </div>
        </Control>
        <Control label="What happens next">
          <div className="grid gap-2">
            {OUTCOMES.map((o) => (
              <button
                key={o.id}
                type="button"
                disabled={running}
                onClick={() => setOutcome(o.id)}
                className={cx(
                  "flex items-center justify-between rounded-2xl px-4 py-3 text-left transition-colors disabled:opacity-60",
                  outcome === o.id ? "bg-white shadow-card ring-1 ring-navy-900" : "bg-white/60 ring-1 ring-line hover:bg-white",
                )}
              >
                <span className="text-[15px] font-medium text-ink">{o.label}</span>
                <span className="font-mono text-[12px] text-ink-3">{o.phone}</span>
              </button>
            ))}
          </div>
        </Control>
        <div className="mt-auto flex items-center gap-3">
          <button
            type="button"
            onClick={run}
            disabled={running}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-navy-900 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-70"
          >
            {running ? <Loader2 size={16} className="animate-spin" /> : null}
            {running ? "Running in sandbox" : `Charge TZS ${fmt(amount)}`}
          </button>
          {stage !== "idle" && !running && (
            <button type="button" onClick={reset} aria-label="Reset demo" className="grid size-12 place-items-center rounded-full bg-white text-ink-2 ring-1 ring-line hover:text-ink">
              <RotateCcw size={16} />
            </button>
          )}
        </div>
        <p className="text-[12.5px] leading-relaxed text-ink-3">
          Simulated in your browser with the same states, test numbers and events as the 2kPay sandbox API. No money moves.
        </p>
      </div>

      {/* Phone and event stream */}
      <div className="relative grid gap-6 bg-navy-900 p-6 sm:p-10 md:grid-cols-[260px_1fr] lg:grid-cols-1 xl:grid-cols-[260px_1fr]">
        <Phone stage={stage} amount={amount} methodName={methodName} phone={phone} />
        <div className="flex min-h-[260px] flex-col rounded-2xl bg-navy-950 ring-1 ring-white/10">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <span className="font-mono text-[12px] text-white/50">sandbox · request log</span>
            <span className="flex items-center gap-1.5 text-[11px] text-white/40">
              <span className={cx("size-1.5 rounded-full", running ? "animate-pulse bg-ice" : "bg-white/30")} />
              {running ? "live" : "idle"}
            </span>
          </div>
          <ol className="flex-1 space-y-1.5 overflow-hidden px-4 py-3 font-mono text-[12px] leading-[1.55]" aria-live="polite">
            {log.length === 0 && <li className="text-white/35">Choose a method and press charge to watch the flow.</li>}
            {log.map((l, i) => (
              <li key={i} className="flex gap-3">
                <span className="w-[46px] shrink-0 text-white/30 tnum">{l.t}</span>
                <span className={cx("[overflow-wrap:anywhere]", l.tone === "good" ? "text-[#7ee2b0]" : l.tone === "bad" ? "text-[#ff9b93]" : l.tone === "warn" ? "text-[#f5c76b]" : "text-white/80")}>{l.text}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

function Control({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-3 text-[13px] font-semibold text-ink-3">{label}</div>
      {children}
    </div>
  );
}

function Chip({ active, disabled, onClick, children }: { active: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cx(
        "h-10 rounded-full px-4 text-[14px] font-medium transition-colors disabled:opacity-60",
        active ? "bg-navy-900 text-white" : "bg-white text-ink-2 ring-1 ring-line hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

function Phone({ stage, amount, methodName, phone }: { stage: Stage; amount: number; methodName: string; phone: string }) {
  return (
    <div className="mx-auto h-fit w-[240px] self-center rounded-[38px] bg-navy-950 p-[9px] shadow-lift ring-1 ring-white/10">
      <div className="relative flex h-[440px] flex-col overflow-hidden rounded-[30px] bg-white">
        <div className="mx-auto mt-2 h-[22px] w-[84px] rounded-full bg-navy-950" />
        <div className="flex flex-1 flex-col px-5 pb-5 pt-4">
          <div className="text-center">
            <div className="mx-auto grid size-10 place-items-center rounded-xl bg-mist text-[13px] font-bold text-navy-900">KC</div>
            <div className="mt-2 text-[13px] font-semibold text-ink">Kahawa Café</div>
            <div className="text-[11px] text-ink-3">Order 2041</div>
          </div>
          <div className="mt-5 text-center">
            <div className="text-[11px] text-ink-3">Amount</div>
            <div className="text-[26px] font-bold tracking-[-0.03em] text-navy-900 tnum">TZS {fmt(amount)}</div>
          </div>
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between rounded-xl px-3 py-2.5 ring-1 ring-navy-900">
              <span className="text-[12.5px] font-medium text-ink">{methodName}</span>
              <span className="size-3.5 rounded-full border-[4px] border-navy-900" />
            </div>
            <div className="rounded-xl px-3 py-2 ring-1 ring-line">
              <div className="text-[10px] text-ink-3">Phone number</div>
              <div className="text-[12.5px] text-ink tnum">{phone}</div>
            </div>
          </div>
          <div className="mt-auto">
            <StatusPanel stage={stage} methodName={methodName} />
          </div>
        </div>

        {stage === "prompt" && (
          <div className="absolute inset-0 flex items-center justify-center bg-navy-950/45 p-4 backdrop-blur-[2px]">
            <div className="w-full rounded-2xl bg-white p-4 text-center shadow-lift">
              <div className="text-[11px] font-semibold text-ink-3">{methodName}</div>
              <p className="mt-2 text-[13px] leading-snug text-ink">
                Pay <b className="tnum">TZS {fmt(amount)}</b> to KAHAWA CAFE?
              </p>
              <div className="mt-3 rounded-lg bg-mist py-2 font-mono text-[15px] tracking-[0.5em] text-navy-900">••••</div>
              <div className="mt-3 text-[11px] text-ink-3">Enter PIN to approve</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatusPanel({ stage, methodName }: { stage: Stage; methodName: string }) {
  if (stage === "succeeded")
    return (
      <div className="flex items-center gap-2.5 rounded-xl bg-good-soft px-3 py-3 text-good">
        <span className="grid size-6 place-items-center rounded-full bg-good text-white">
          <Check size={14} strokeWidth={3} />
        </span>
        <span className="text-[13px] font-semibold">Paid. Receipt sent.</span>
      </div>
    );
  if (stage === "failed")
    return (
      <div className="flex items-center gap-2.5 rounded-xl bg-bad-soft px-3 py-3 text-bad">
        <span className="grid size-6 place-items-center rounded-full bg-bad text-white">
          <X size={14} strokeWidth={3} />
        </span>
        <span className="text-[12.5px] font-semibold leading-tight">Not enough balance. Try another method.</span>
      </div>
    );
  if (stage === "unknown")
    return (
      <div className="flex items-center gap-2.5 rounded-xl bg-warn-soft px-3 py-3 text-warn">
        <Clock3 size={18} className="shrink-0" />
        <span className="text-[12.5px] font-semibold leading-tight">Checking with {methodName}. You won&apos;t be charged twice.</span>
      </div>
    );
  if (stage === "created" || stage === "prompt")
    return (
      <div className="flex h-11 items-center justify-center gap-2 rounded-xl bg-navy-900 text-[13px] font-semibold text-white">
        <Loader2 size={14} className="animate-spin" /> Waiting for approval
      </div>
    );
  return <div className="flex h-11 items-center justify-center rounded-xl bg-navy-900 text-[13px] font-semibold text-white">Pay now</div>;
}
