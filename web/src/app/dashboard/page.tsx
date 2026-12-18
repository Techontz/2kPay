"use client";

import { ArrowDownRight, ArrowUpDown, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Skeleton, useDashboard } from "@/components/dashboard/shell";
import { MethodMark } from "@/components/dashboard/payments-table";
import { Card, CardTitle, Chips, DayPayments, GreetingCard, MoneyCard, WelcomeCard, PlusLink, Tick, WeekStrip, localKey } from "@/components/dashboard/today";
import { cx } from "@/components/ui";
import type { Payment, Summary } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { methodName, money, number, percent } from "@/lib/format";

const PERIODS = [
  { days: 7, text: "7 days" },
  { days: 30, text: "30 days" },
  { days: 90, text: "90 days" },
] as const;

export default function OverviewPage() {
  const { user, project, env } = useDashboard();
  const [days, setDays] = useState<number>(7);
  const [picked, setPicked] = useState<string | null>(null);
  const { data: summary } = useApi<Summary>(project ? `/dashboard/projects/${project.id}/summary` : null, { days, environment: env });
  // The day checklist reads the latest 100 payments and keeps the chosen day's.
  const recent = useApi<{ data: Payment[] }>(project ? `/dashboard/projects/${project.id}/payments` : null, { limit: 100, environment: env }).data?.data ?? null;

  if (!project) {
    return <WelcomeCard name={user.name.split(" ")[0]} env={env} />;
  }

  const currency = summary?.currency ?? project.currencies[0] ?? "TZS";
  const t = summary?.totals;
  const week = summary?.series.slice(-7) ?? null;
  const day = picked ?? week?.[week.length - 1]?.date ?? localKey(new Date());
  const rate = summary?.success.period.rate ?? null;
  const verdict = rate === null ? null : rate >= 0.9 ? "healthy" : rate >= 0.7 ? "fair" : "attention";
  const enabled = project.payment_methods?.filter((m) => m.enabled !== false).map((m) => m.key) ?? [];
  const byMethod = new Map((summary?.methods ?? []).map((m) => [m.payment_method, m]));
  const methodKeys = [...new Set([...(summary?.methods ?? []).map((m) => m.payment_method), ...enabled])];
  const active = methodKeys.filter((k) => (byMethod.get(k)?.payments ?? 0) > 0).length;
  const waiting = t?.pending ?? 0;
  const failed = t?.failed ?? 0;
  const checklist = project.go_live_checklist && project.live_status !== "approved" ? project.go_live_checklist : null;

  return (
    <div className="space-y-4">
      <GreetingCard name={user.name.split(" ")[0]} project={project.name} env={env} summary={summary}>
        <div role="group" aria-label="Reporting period" className="flex w-fit rounded-xl border border-line bg-white p-1">
          {PERIODS.map((period) => (
            <button
              key={period.days}
              aria-pressed={days === period.days}
              onClick={() => {
                setDays(period.days);
                setPicked(null);
              }}
              className="rounded-lg px-3 py-2 text-[13px] font-semibold text-ink-2 transition-colors hover:bg-canvas aria-pressed:bg-navy-950 aria-pressed:text-white"
            >
              {period.text}
            </button>
          ))}
        </div>
      </GreetingCard>

      <WeekStrip series={week} selected={day} onSelect={setPicked} currency={currency} />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 2xl:grid-cols-[1.25fr_1fr_0.9fr]">
        <DayPayments date={day} payments={recent} currency={currency} />

        <Card i={3} className="space-y-6">
          <div>
            <CardTitle count={summary ? `${active}/${methodKeys.length} active` : undefined} action={<PlusLink href="/dashboard/projects" label="Manage payment methods" />}>
              Payment methods
            </CardTitle>
            <ul className="mt-3 divide-y divide-line/70">
              {summary === undefined || summary === null
                ? [0, 1, 2].map((i) => <li key={i} className="py-2.5"><Skeleton className="h-9 w-full" /></li>)
                : methodKeys.map((k) => {
                    const m = byMethod.get(k);
                    return (
                      <li key={k} className="flex items-center gap-3 py-2.5">
                        <Tick state={(m?.payments ?? 0) > 0 ? "done" : "open"} />
                        <MethodMark method={k} size={28} />
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="block truncate text-[14.5px] text-ink">{methodName(k)}</span>
                          <span className="text-[12px] text-ink-4 tnum">{number(m?.payments ?? 0)} paid</span>
                        </span>
                        <span className="text-[14px] font-medium text-navy-950 tnum">{money(m?.volume ?? 0, currency)}</span>
                      </li>
                    );
                  })}
            </ul>
          </div>
          <Chips
            label="Health"
            note={rate === null ? "No attempts yet" : `${Math.round(rate * 100)}% of attempts paid`}
            value={verdict}
            options={[
              { value: "attention", label: "Needs attention" },
              { value: "fair", label: "Fair" },
              { value: "healthy", label: "Healthy" },
            ]}
          />
        </Card>

        <div className="grid grid-cols-1 items-start gap-4 lg:col-span-2 lg:grid-cols-2 2xl:col-span-1 2xl:grid-cols-1">
          <Card i={4}>
            <CardTitle count={checklist ? `${checklist.filter((c) => c.done).length}/${checklist.length}` : undefined}>{checklist ? "Coming up" : "You are live"}</CardTitle>
            {checklist ? (
              <ul className="mt-3 space-y-1">
                {checklist.map((c) => (
                  <li key={c.key} className="flex items-center gap-3 py-1.5 text-[14px]">
                    <Tick state={c.done ? "done" : "open"} />
                    <span className={c.done ? "text-ink-3 line-through decoration-ink-4/50" : "text-ink"}>{c.label}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[14px] text-ink-3">This project is approved for live payments.</p>
            )}
          </Card>
          <Card i={5}>
            <CardTitle>Reminders</CardTitle>
            <ul className="mt-3 space-y-1">
              {summary && waiting === 0 && failed === 0 && <li className="py-1.5 text-[14px] text-ink-3">Nothing needs you right now.</li>}
              {waiting > 0 && (
                <li className="flex items-center gap-3 py-1.5 text-[14px]">
                  <Tick state="open" />
                  <Link href="/dashboard/payments" className="text-ink hover:underline">
                    {number(waiting)} {waiting === 1 ? "payment is" : "payments are"} waiting for the customer
                  </Link>
                </li>
              )}
              {failed > 0 && (
                <li className="flex items-center gap-3 py-1.5 text-[14px]">
                  <Tick state="failed" />
                  <Link href="/dashboard/payments" className="text-ink hover:underline">
                    {number(failed)} failed in the last {summary?.period_days} days
                  </Link>
                </li>
              )}
              {!summary && <Skeleton className="h-9 w-full" />}
            </ul>
          </Card>
        </div>
      </div>

      <MoneyCard summary={summary} currency={currency} />

      <Card i={5}>
        <CardTitle>Collected by day</CardTitle>
        <div className="mt-5">{summary ? <BarChart series={summary.series} currency={currency} /> : <Skeleton className="h-[300px] w-full rounded-[24px]" />}</div>
      </Card>

      <MethodsTable summary={summary} currency={currency} />
    </div>
  );
}


function Change({ value, dark }: { value: number | null; dark?: boolean }) {
  if (value === null) return <span className={cx("text-[13px]", dark ? "text-navy-950/55" : "text-ink-4")}>no earlier data</span>;
  const up = value >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cx("inline-flex items-center gap-0.5 text-[13.5px] font-medium tnum", up ? (dark ? "text-navy-950/70" : "text-[#0f8a4b]") : "text-[#d6342c]")}>
      {percent(Math.abs(value))} <Icon size={15} />
    </span>
  );
}

/** Smooth single-colour trend line for cards and table rows. */
function Line({ points, className, color = "#121212" }: { points: number[]; className?: string; color?: string }) {
  const d = useMemo(() => {
    if (points.length < 2 || points.every((p) => p === 0)) return null;
    const max = Math.max(...points), min = Math.min(...points);
    const xy = points.map((p, i) => [(i / (points.length - 1)) * 100, 34 - ((p - min) / (max - min || 1)) * 30] as const);
    return xy.reduce((acc, [x, y], i) => {
      if (i === 0) return `M${x},${y}`;
      const [px, py] = xy[i - 1];
      const cx1 = px + (x - px) / 2;
      return `${acc} C${cx1},${py} ${cx1},${y} ${x},${y}`;
    }, "");
  }, [points]);
  return (
    <svg viewBox="0 0 100 36" preserveAspectRatio="none" className={className} aria-hidden>
      {d ? (
        <path d={d} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      ) : (
        <path d="M0,30 L100,30" stroke={color} strokeOpacity="0.15" strokeWidth="1.4" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
      )}
    </svg>
  );
}

/** Volume bars with a lime cap, soft lime fill, dashed axis and a dark tooltip (hover a bar). */
function BarChart({ series, currency }: { series: Summary["series"]; currency: string }) {
  // Many days → group into weeks so bars stay readable.
  const bars = useMemo(() => {
    if (series.length <= 14) return series.map((d) => ({ key: d.date, label: dayLabel(d.date, series.length), volume: d.volume, count: d.count }));
    const out: { key: string; label: string; volume: number; count: number }[] = [];
    for (let i = 0; i < series.length; i += 7) {
      const chunk = series.slice(i, i + 7);
      out.push({ key: chunk[0].date, label: shortDate(chunk[0].date), volume: chunk.reduce((a, d) => a + d.volume, 0), count: chunk.reduce((a, d) => a + d.count, 0) });
    }
    return out;
  }, [series]);
  const peak = bars.reduce((b, x, i) => (x.volume > bars[b].volume ? i : b), 0);
  const [hover, setHover] = useState<number | null>(null);
  const active = hover ?? peak;
  const max = niceMax(Math.max(...bars.map((b) => b.volume), 1));
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((f) => max * f);

  const selected = bars[active];
  return (
    <>
      {selected && (
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 text-sm text-ink-3">
          <span>{selected.label} · {number(selected.count)} payments</span>
          <strong className="text-base text-ink tnum">{money(selected.volume, currency)}</strong>
        </div>
      )}
      <div className="flex gap-3">
        <div className="flex h-[300px] flex-col justify-between pb-7 text-right text-[12px] text-ink-4 tnum">
          {ticks.map((v) => <span key={v}>{compact(v)}</span>)}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="absolute inset-x-0 top-[9px] h-[264px] border-l border-dashed border-line" aria-hidden>
            {ticks.map((v, i) => <div key={v} className="absolute inset-x-0 border-t border-dashed border-line/80" style={{ top: `${(i / 4) * 100}%` }} />)}
          </div>
          <div className="relative flex h-[300px] items-stretch" onMouseLeave={() => setHover(null)}>
            {bars.map((b, i) => {
              const h = (b.volume / max) * 264;
              return (
                <button type="button" key={b.key} className="relative flex min-w-0 flex-1 flex-col justify-end" aria-label={b.label + ", " + money(b.volume, currency)} onClick={() => setHover(i)} onFocus={() => setHover(i)} onMouseEnter={() => setHover(i)}>
                  <span className="relative mx-[1px] border-x border-dashed border-line/60" style={{ height: 264 + 9, paddingTop: 9 }}>
                    <span
                      className={cx("absolute inset-x-0 bottom-0 border-t-[3px] transition-colors", i === active ? "border-[#9fd400] bg-[linear-gradient(180deg,#ecfba6,rgb(240_252_200/0.25))]" : "border-[#c6ea3c] bg-[linear-gradient(180deg,#f4fdd0,rgb(248_253_230/0.2))]")}
                      style={{ height: Math.max(h, b.volume ? 3 : 0) }}
                    />
                  </span>
                  <span className="mt-2 h-5 truncate text-center text-[12px] text-ink-3">{bars.length > 10 && i % 2 ? "" : b.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}

function MethodsTable({ summary, currency }: { summary: Summary | null | undefined; currency: string }) {
  const [sort, setSort] = useState<"volume" | "rate">("volume");
  const rows = useMemo(() => {
    if (!summary) return null;
    const rate = new Map(summary.by_payment_method.map((m) => [m.payment_method, m]));
    return summary.methods
      .map((m) => ({ ...m, attempts: rate.get(m.payment_method)?.attempts ?? 0, rate: rate.get(m.payment_method)?.success_rate ?? null }))
      .sort((a, b) => (sort === "volume" ? b.volume - a.volume : (b.rate ?? -1) - (a.rate ?? -1)));
  }, [summary, sort]);

  return (
    <section className="rise-in rounded-2xl bg-white p-6 ring-1 ring-black/[0.04] sm:p-7" style={{ ["--i" as string]: 6 }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[20px] font-semibold tracking-[-0.03em] text-navy-950">By payment method</h2>
        <div className="flex gap-1.5">
          {(["volume", "rate"] as const).map((k) => (
            <button key={k} onClick={() => setSort(k)} className={cx("inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] transition-colors", sort === k ? "bg-navy-950 text-white" : "bg-mist text-ink-2 hover:text-ink")}>
              {k === "volume" ? "Volume" : "Success rate"} <ArrowUpDown size={13} />
            </button>
          ))}
        </div>
      </div>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[14.5px]">
          <thead>
            <tr className="border-b border-line text-[13.5px] text-ink-2">
              <th className="pb-4 font-normal">Method</th>
              <th className="pb-4 text-right font-normal">Volume</th>
              <th className="pb-4 text-right font-normal">Change</th>
              <th className="pb-4 text-right font-normal">Payments</th>
              <th className="pb-4 text-right font-normal">Success rate</th>
              <th className="pb-4 pl-6 font-normal">Trend</th>
            </tr>
          </thead>
          <tbody>
            {rows === null &&
              [0, 1, 2].map((i) => (
                <tr key={i}>
                  <td colSpan={6} className="py-3"><Skeleton className="h-10 w-full" /></td>
                </tr>
              ))}
            {rows?.length === 0 && (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[14px] text-ink-3">No payments in this period.</td>
              </tr>
            )}
            {rows?.map((m) => {
              const down = m.change !== null && m.change < 0;
              return (
                <tr key={m.payment_method} className="border-b border-line/60 last:border-0">
                  <td className="py-3.5">
                    <span className="flex items-center gap-3">
                      <MethodMark method={m.payment_method} size={40} />
                      <span className="font-medium text-ink">{methodName(m.payment_method)}</span>
                    </span>
                  </td>
                  <td className="py-3.5 text-right font-medium text-ink tnum">{money(m.volume, currency)}</td>
                  <td className="py-3.5 text-right"><Change value={m.change} /></td>
                  <td className="py-3.5 text-right text-ink-2 tnum">{number(m.payments)}</td>
                  <td className="py-3.5 text-right text-ink-2 tnum">{m.rate === null ? "n/a" : percent(m.rate)}</td>
                  <td className="py-3.5 pl-6">
                    <Line points={m.series} className="h-9 w-[120px]" color={down ? "#d6342c" : "#0f8a4b"} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function dayLabel(date: string, n: number) {
  const d = new Date(`${date}T00:00:00`);
  return n <= 7 ? d.toLocaleDateString("en-GB", { weekday: "short" }) : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
function shortDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
function niceMax(v: number) {
  const p = 10 ** Math.floor(Math.log10(v));
  return Math.ceil(v / p / 0.5) * 0.5 * p || 1;
}
function compact(v: number) {
  return v >= 1e9 ? `${+(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${+(v / 1e3).toFixed(0)}K` : `${Math.round(v)}`;
}
