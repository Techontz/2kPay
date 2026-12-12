"use client";

/**
 * Home page building blocks in a calm "planner" style: a greeting with a pebble stack, a week strip with
 * progress rings, a checklist of the day's payments, chip rows and a money card with a stacked bar.
 * Everything shown comes from the dashboard API; nothing is invented.
 */

import { Check, Plus, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { MethodMark } from "@/components/dashboard/payments-table";
import { Skeleton } from "@/components/dashboard/shell";
import { cx } from "@/components/ui";
import type { Payment, Summary } from "@/lib/api";
import { maskPhone, methodName, money, number } from "@/lib/format";

/** Pebble and segment colours: deeper steps of the dashboard palette (lime, blue, peach, rose, mint). */
export const STONES = ["#d3ff00", "#9fd8e0", "#ffc79a", "#ffb1ab", "#a8e6bd"];

export const PAID = new Set(["succeeded", "partially_refunded", "refunded"]);
const WAITING = new Set(["processing", "requires_action", "requires_payment_method", "requires_confirmation", "pending"]);

/** A white planner card. `i` staggers its entrance. */
export function Card({ children, className, i = 0 }: { children: ReactNode; className?: string; i?: number }) {
  return (
    <section className={cx("rise-in rounded-[28px] bg-white p-6 ring-1 ring-black/[0.04] sm:p-7", className)} style={{ ["--i" as string]: i }}>
      {children}
    </section>
  );
}

export function CardTitle({ children, count, action }: { children: ReactNode; count?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[20px] font-semibold tracking-[-0.03em] text-navy-950">{children}</h2>
      <div className="flex items-center gap-2.5">
        {count !== undefined && <span className="text-[13px] text-ink-3 tnum">{count}</span>}
        {action}
      </div>
    </div>
  );
}

export function PlusLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label} title={label} className="grid size-9 place-items-center rounded-full bg-navy-950 text-white transition-colors duration-150 hover:bg-navy-800">
      <Plus size={17} strokeWidth={2.4} />
    </Link>
  );
}

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** Greeting card: who and where on the left; a pebble stack and the share of payments paid on the right. */
export function GreetingCard({ name, project, env, summary }: { name: string; project: string; env: string; summary: Summary | null | undefined }) {
  const t = summary?.totals;
  const share = t && t.payments > 0 ? t.succeeded / t.payments : null;
  const methods = (summary?.methods ?? []).filter((m) => m.volume > 0).slice(0, 4);
  const today = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

  return (
    <Card className="grid items-center gap-8 overflow-hidden !p-7 sm:!p-9 lg:grid-cols-[1fr_auto]">
      <div>
        <h1 className="text-[34px] font-semibold leading-[1.05] tracking-[-0.04em] text-navy-950 sm:text-[46px]">
          {greeting()},
          <br />
          {name}
        </h1>
        <p className="mt-3 text-[15px] text-ink-3">
          {today} · {project} · {env === "test" ? "Test data, nothing here is real money" : "Live data"}
        </p>
      </div>

      <div className="flex items-center gap-7 sm:gap-10">
        <Pebbles colors={methods.length ? methods.map((_, i) => STONES[i]) : ["#ecece6", "#f1f1ec", "#f5f5f1"]} />
        <div className="min-w-[150px]">
          {summary ? (
            <>
              <div className="text-[56px] font-semibold leading-none tracking-[-0.05em] text-navy-950 tnum sm:text-[64px]">{share === null ? "–" : `${Math.round(share * 100)}%`}</div>
              <div className="mt-1.5 text-[13.5px] text-ink-3 tnum">
                {t ? `${number(t.succeeded)} of ${number(t.payments)} paid` : ""} · {summary.period_days} days
              </div>
              <ul className="mt-3 space-y-1">
                {methods.length ? (
                  methods.map((m, i) => (
                    <li key={m.payment_method} className="flex items-center gap-2 text-[13px] text-ink-2">
                      <span className="size-2.5 rounded-full" style={{ background: STONES[i] }} />
                      {methodName(m.payment_method)}
                    </li>
                  ))
                ) : (
                  <li className="text-[13px] text-ink-4">No paid payments yet</li>
                )}
              </ul>
            </>
          ) : (
            <Skeleton className="h-28 w-40 rounded-[20px]" />
          )}
        </div>
      </div>
    </Card>
  );
}

/** Stacked pebbles, the largest at the bottom; they drop in one by one. */
function Pebbles({ colors }: { colors: string[] }) {
  const n = colors.length;
  return (
    <svg viewBox="0 0 140 150" className="h-[118px] w-[110px] shrink-0 sm:h-[150px] sm:w-[140px]" aria-hidden>
      <defs>
        <linearGradient id="pebble-sheen" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.06" />
        </linearGradient>
      </defs>
      <ellipse cx="70" cy="142" rx="54" ry="5" fill="#121212" opacity="0.06" />
      {colors.map((c, i) => {
        const w = 118 - i * 18;
        const h = 30 - i * 2;
        const y = 138 - (i + 1) * 30 + i * 2;
        return (
          <g key={i} className="pebble" style={{ ["--i" as string]: i, transformOrigin: `70px ${y + h}px` }}>
            <rect x={70 - w / 2} y={y} width={w} height={h} rx={h / 2} fill={c} />
            <rect x={70 - w / 2} y={y} width={w} height={h} rx={h / 2} fill="url(#pebble-sheen)" />
          </g>
        );
      })}
      {n === 0 && null}
    </svg>
  );
}

/** Seven day cards; each ring shows that day's takings against the best day of the week. */
export function WeekStrip({ series, selected, onSelect, currency }: { series: Summary["series"] | null; selected: string | null; onSelect: (date: string) => void; currency: string }) {
  if (!series) return <Skeleton className="h-[112px] w-full rounded-[28px]" />;
  const week = series.slice(-7);
  const max = Math.max(...week.map((d) => d.volume), 1);
  const todayKey = localKey(new Date());
  const first = new Date(`${week[0].date}T00:00:00`), last = new Date(`${week[week.length - 1].date}T00:00:00`);
  const total = week.reduce((a, d) => a + d.volume, 0);

  return (
    <div className="rise-in" style={{ ["--i" as string]: 1 }}>
      <div className="mb-3 flex items-center justify-between px-1">
        <span className="text-[14px] font-medium text-ink-2">
          {first.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – {last.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
        </span>
        <span className="text-[13px] text-ink-3 tnum">{money(total, currency)} this week</span>
      </div>
      <div className="grid grid-cols-7 gap-2 sm:gap-3" role="radiogroup" aria-label="Day">
        {week.map((d, i) => {
          const on = d.date === selected;
          const date = new Date(`${d.date}T00:00:00`);
          return (
            <button
              key={d.date}
              role="radio"
              aria-checked={on}
              aria-label={`${date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}: ${money(d.volume, currency)}, ${d.count} payments`}
              onClick={() => onSelect(d.date)}
              className={cx(
                "flex flex-col items-center gap-2 rounded-[22px] py-3 transition-colors duration-200 sm:rounded-[24px] sm:py-4",
                on ? "bg-navy-950 text-white" : "bg-white text-ink-2 ring-1 ring-black/[0.04] hover:bg-[#fbfbf9]",
              )}
            >
              <span className="text-[11.5px] sm:text-[13px]">
                {date.toLocaleDateString("en-GB", { weekday: "short" })}
                {d.date === todayKey && <span className={cx("ml-1 inline-block size-1.5 rounded-full align-middle", on ? "bg-ice" : "bg-navy-950")} />}
              </span>
              <Ring value={d.volume / max} label={String(date.getDate())} dark={on} i={i} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Ring({ value, label, dark, i }: { value: number; label: string; dark: boolean; i: number }) {
  const r = 15, c = 2 * Math.PI * r;
  return (
    <span className="relative grid size-10 place-items-center sm:size-11">
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r={r} fill="none" stroke={dark ? "rgb(255 255 255/0.18)" : "#ecece6"} strokeWidth="2.6" />
        {value > 0 && (
          <circle
            className="ring-progress"
            cx="18"
            cy="18"
            r={r}
            fill="none"
            stroke={dark ? "#d3ff00" : "#9fd400"}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - Math.min(1, value))}
            style={{ ["--c" as string]: c, ["--i" as string]: i }}
          />
        )}
      </svg>
      <span className={cx("text-[13px] font-semibold tnum sm:text-[14px]", dark ? "text-white" : "text-navy-950")}>{label}</span>
    </span>
  );
}

/** The chosen day's payments as a checklist: a sage tick when paid, an empty circle while waiting, a cross when it failed. */
export function DayPayments({ date, payments, currency }: { date: string | null; payments: Payment[] | null; currency: string }) {
  const rows = payments && date ? payments.filter((p) => localKey(new Date(p.created * 1000)) === date).sort((a, b) => a.created - b.created) : null;
  const paid = rows?.filter((p) => PAID.has(p.status)).length ?? 0;
  const d = date ? new Date(`${date}T00:00:00`) : null;
  const title = !d ? "Payments" : date === localKey(new Date()) ? "Today's payments" : `${d.toLocaleDateString("en-GB", { weekday: "long" })} payments`;

  return (
    <Card i={2} className="min-w-0">
      <CardTitle count={rows ? `${paid}/${rows.length} paid` : undefined} action={<PlusLink href="/dashboard/links" label="New payment link" />}>
        {title}
      </CardTitle>
      <div className="mt-4">
        {rows === null ? (
          <div className="space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-11 w-full" />)}</div>
        ) : rows.length === 0 ? (
          <p className="rounded-[20px] bg-[#f6f6f2] px-5 py-8 text-center text-[14px] text-ink-3">No payments on this day.</p>
        ) : (
          <ul key={date} className="divide-y divide-line/70">
            {rows.map((p) => {
              const ok = PAID.has(p.status);
              const waiting = WAITING.has(p.status);
              return (
                <li key={p.id}>
                  <Link href="/dashboard/payments" className="-mx-2 flex items-center gap-3 rounded-[16px] px-2 py-2.5 transition-colors hover:bg-[#f6f6f2]">
                    <Tick state={ok ? "done" : waiting ? "open" : "failed"} />
                    <span className="w-[68px] shrink-0 text-[13px] text-ink-3 tnum">{new Date(p.created * 1000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase()}</span>
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className={cx("block truncate text-[14.5px]", ok ? "text-ink-3" : "text-ink")}>{p.description || p.reference || methodName(p.payment_method)}</span>
                      <span className="mt-0.5 block truncate text-[12px] text-ink-4">
                        {methodName(p.payment_method)}
                        {p.customer?.phone ? ` · ${maskPhone(p.customer.phone)}` : ""}
                      </span>
                    </span>
                    <span className={cx("shrink-0 text-[14px] font-medium tnum", p.status === "failed" ? "text-[#d6342c]" : "text-navy-950")}>{money(p.amount, p.currency || currency)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <Link href="/dashboard/payments" className="mt-3 inline-block text-[13px] font-medium text-ink-2 underline decoration-line underline-offset-4 hover:text-ink">
        All payments
      </Link>
    </Card>
  );
}

export function Tick({ state }: { state: "done" | "open" | "failed" }) {
  if (state === "open") return <span className="size-[26px] shrink-0 rounded-full ring-[1.5px] ring-inset ring-[#d9d9d3]" aria-label="Waiting" />;
  return (
    <span className={cx("grid size-[26px] shrink-0 place-items-center rounded-full text-white", state === "done" ? "bg-[#8bbf95]" : "bg-[#f28b82]")} aria-label={state === "done" ? "Paid" : "Failed"}>
      {state === "done" ? <Check size={14} strokeWidth={3} /> : <X size={13} strokeWidth={3} />}
    </span>
  );
}

/** A row of pill chips; the current one is solid black. Without `onChange` it is read-only (a status, not a control). */
export function Chips<T extends string | number>({ label, value, options, onChange, note }: { label: string; value: T | null; options: { value: T; label: string }[]; onChange?: (v: T) => void; note?: ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-[13.5px]">
        <span className="font-medium text-ink">{label}</span>
        {note && <span className="text-ink-3">{note}</span>}
      </div>
      <div className="flex flex-wrap gap-1.5" role={onChange ? "radiogroup" : undefined} aria-label={label}>
        {options.map((o) => {
          const on = o.value === value;
          const cls = cx(
            "h-9 rounded-[12px] px-3.5 text-[13px] transition-colors duration-150",
            on ? "bg-navy-950 font-medium text-white" : "bg-[#f3f3ef] text-ink-2",
          );
          return onChange ? (
            <button key={o.value} role="radio" aria-checked={on} onClick={() => onChange(o.value)} className={cx(cls, !on && "hover:bg-[#ebebe5] hover:text-ink")}>
              {o.label}
            </button>
          ) : (
            <span key={o.value} className={cls} aria-current={on ? "true" : undefined}>
              <span className="flex h-full items-center">{o.label}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Money card: what came in, with fees and net, and a stacked bar of where it came from. */
export function MoneyCard({ summary, currency }: { summary: Summary | null | undefined; currency: string }) {
  const t = summary?.totals;
  const methods = (summary?.methods ?? []).filter((m) => m.volume > 0);
  const total = methods.reduce((a, m) => a + m.volume, 0);
  const top = methods.slice(0, 4);
  const rest = methods.slice(4).reduce((a, m) => a + m.volume, 0);

  return (
    <Card i={4} className="grid gap-7 lg:grid-cols-[minmax(240px,0.8fr)_1.6fr]">
      <div>
        <div className="text-[14px] text-ink-3">Collected · last {summary?.period_days ?? "…"} days</div>
        {t ? (
          <>
            <div className="mt-1 text-[44px] font-semibold leading-none tracking-[-0.045em] text-navy-950 tnum sm:text-[52px]">{money(t.volume, currency)}</div>
            <div className="mt-3 text-[13.5px] text-ink-3 tnum">
              Fees {money(t.fees, currency)} · Net {money(t.net, currency)}
              {t.refunded > 0 && ` · Refunded ${money(t.refunded, currency)}`}
            </div>
          </>
        ) : (
          <Skeleton className="mt-2 h-12 w-56" />
        )}
      </div>

      <div className="min-w-0">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {(top.length ? top : [null, null, null, null]).map((m, i) =>
            m ? (
              <div key={m.payment_method} className="rounded-[20px] bg-[#f6f6f2] px-4 py-3">
                <div className="flex items-center gap-2 text-[12.5px] text-ink-3">
                  <MethodMark method={m.payment_method} size={20} />
                  <span className="truncate">{methodName(m.payment_method)}</span>
                </div>
                <div className="mt-1 truncate text-[17px] font-semibold tracking-[-0.02em] text-navy-950 tnum">{money(m.volume, currency)}</div>
              </div>
            ) : (
              <div key={i} className="h-[70px] rounded-[20px] bg-[#f6f6f2]" />
            ),
          )}
        </div>
        <div className="mt-4 flex h-4 gap-1 overflow-hidden rounded-full bg-[#f3f3ef]" role="img" aria-label={top.map((m) => `${methodName(m.payment_method)} ${Math.round((m.volume / (total || 1)) * 100)}%`).join(", ") || "No payments yet"}>
          {top.map((m, i) => (
            <span key={m.payment_method} className="bar-grow h-full rounded-full" style={{ width: `${(m.volume / total) * 100}%`, background: STONES[i], ["--i" as string]: i }} />
          ))}
          {rest > 0 && <span className="bar-grow h-full rounded-full bg-[#d9d9d3]" style={{ width: `${(rest / total) * 100}%`, ["--i" as string]: 4 }} />}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-ink-3">
          {top.map((m, i) => (
            <span key={m.payment_method} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ background: STONES[i] }} />
              {methodName(m.payment_method)} {money(m.volume, currency)}
            </span>
          ))}
          {rest > 0 && <span>Others {money(rest, currency)}</span>}
          {!top.length && summary && <span>No paid payments in this period yet.</span>}
        </div>
      </div>
    </Card>
  );
}

/** YYYY-MM-DD in the viewer's own time zone. */
export function localKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** First visit, before any project exists: the same planner look, with the three first steps as a checklist. */
export function WelcomeCard({ name, env }: { name: string; env: string }) {
  const today = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const steps = ["Create your first project", "Get your sandbox API keys", "Make a test payment"];
  return (
    <div className="space-y-4">
      <Card className="grid items-center gap-8 overflow-hidden !p-7 sm:!p-9 lg:grid-cols-[1fr_auto]">
        <div>
          <h1 className="text-[34px] font-semibold leading-[1.05] tracking-[-0.04em] text-navy-950 sm:text-[46px]">
            {greeting()},
            <br />
            {name}
          </h1>
          <p className="mt-3 text-[15px] text-ink-3">
            {today} · {env === "test" ? "Sandbox, nothing here is real money" : "Live"} · Let&apos;s set up your first project
          </p>
          <Link href="/dashboard/projects?new=1" className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-navy-950 px-6 text-[14px] font-medium text-white transition-colors hover:bg-navy-800">
            <Plus size={17} /> Create project
          </Link>
        </div>
        <div className="flex items-center gap-7 sm:gap-10">
          <Pebbles colors={STONES.slice(0, 3)} />
          <div className="min-w-[150px]">
            <div className="text-[56px] font-semibold leading-none tracking-[-0.05em] text-navy-950 tnum sm:text-[64px]">0/3</div>
            <div className="mt-1.5 text-[13.5px] text-ink-3">first steps done</div>
          </div>
        </div>
      </Card>
      <Card i={1}>
        <CardTitle count="0/3" action={<PlusLink href="/dashboard/projects?new=1" label="Create project" />}>
          Get started
        </CardTitle>
        <ul className="mt-3 divide-y divide-line/70">
          {steps.map((s) => (
            <li key={s} className="flex items-center gap-3 py-3 text-[14.5px] text-ink">
              <Tick state="open" />
              {s}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[13px] text-ink-3">A project holds your API keys, payment methods and payments. You get sandbox keys straight away.</p>
      </Card>
    </div>
  );
}
