"use client";

import { useState } from "react";
import { AdminHeader } from "@/components/admin/shell";
import { Skeleton } from "@/components/dashboard/shell";
import { MethodMark } from "@/components/dashboard/payments-table";
import { Card, Pill, cx } from "@/components/ui";
import { methodName, money, number, percent } from "@/lib/format";
import { useApi } from "@/lib/use-api";

type Client = { id: string; code: string; name: string; organization: string; live_status: string; status: string; merchants: number; rate_limit_per_minute: number; limits: Record<string, number> };
type Row = { key: string; count: number; paid: number; volume: number };
type Overview = {
  client: Client;
  totals: { volume: number; payments: number; succeeded: number; failed: number; pending: number; pending_confirmation: number; refunded: number; cash_reported: number };
  by_module: Row[];
  by_interaction: Row[];
  by_provider: Row[];
  settlement: { unsettled_net: number; pending: { count: number; net: number }; completed: { count: number; net: number }; failed: { count: number } };
  merchants: { id: string; merchant_reference: string; name: string; status: string; outlets: string[]; settlement_configured: boolean }[];
  api: { requests_24h: number; errors_24h: number; client_errors_24h: number; p95_ms: number };
  risk: { reconciliation_required: number; unknown_outcome: number; dead_webhooks: number; limit_rejections_24h: number };
  providers: { key: string; name: string; status: string; sandbox: boolean; live: boolean }[];
};

const KEEP = new Set(["TAIFA", "QR", "WINGA"]);
const label = (k: string) =>
  k.split("_").map((w, i) => (KEEP.has(w) ? (w === "WINGA" ? "WINGA" : w) : i === 0 ? w[0] + w.slice(1).toLowerCase() : w.toLowerCase())).join(" ");

/** TAIFA (and future institutional clients) workspace: volume by module, journey, provider; settlement; API and risk. */
export default function InstitutionsPage() {
  const { data: list } = useApi<{ data: Client[] }>("/admin/institutions");
  const [picked, setPicked] = useState<string | null>(null);
  const [env, setEnv] = useState<"test" | "live">("test");
  const [days, setDays] = useState(30);
  const id = picked ?? list?.data[0]?.id ?? null;
  const { data } = useApi<Overview>(id ? `/admin/institutions/${id}` : null, { env, days });

  return (
    <>
      <AdminHeader
        title="Institutions"
        description="First-party platforms that run their payments through 2kPay. TAIFA Super App is the first."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {list && list.data.length > 1 && (
              <select className="h-10 rounded-full border border-line bg-white px-4 text-[14px]" value={id ?? ""} onChange={(e) => setPicked(e.target.value)}>
                {list.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            )}
            <div className="flex rounded-full bg-white p-1 ring-1 ring-line">
              {(["test", "live"] as const).map((e) => (
                <button key={e} onClick={() => setEnv(e)} className={cx("h-8 rounded-full px-4 text-[13.5px] font-medium", env === e ? "bg-navy-950 text-white" : "text-ink-2")}>
                  {e === "test" ? "Sandbox" : "Live"}
                </button>
              ))}
            </div>
            <div className="flex rounded-full bg-white p-1 ring-1 ring-line">
              {[7, 30, 90].map((d) => (
                <button key={d} onClick={() => setDays(d)} className={cx("h-8 rounded-full px-3 text-[13.5px] font-medium", days === d ? "bg-ice text-navy-950" : "text-ink-2")}>
                  {d}d
                </button>
              ))}
            </div>
          </div>
        }
      />

      {list && list.data.length === 0 ? (
        <Card className="px-6 py-14 text-center text-[15px] text-ink-3">
          No institutional clients yet. Register TAIFA with <code className="rounded bg-paper px-1.5 py-0.5 font-mono text-[13px]">php artisan twok:institution register</code>.
        </Card>
      ) : !data ? (
        <Skeleton className="h-64 w-full rounded-[28px]" />
      ) : (
        <div className="space-y-3">
          <Card className="flex flex-wrap items-center gap-x-6 gap-y-2 p-6">
            <div>
              <div className="text-[22px] font-medium tracking-[-0.02em] text-ink">{data.client.name}</div>
              <div className="text-[13.5px] text-ink-3">{data.client.organization} · client code {data.client.code} · {data.client.id}</div>
            </div>
            <div className="ml-auto flex flex-wrap gap-2">
              <Pill tone={data.client.live_status === "approved" ? "good" : "warn"}>{data.client.live_status === "approved" ? "Live approved" : "Sandbox only"}</Pill>
              <Pill tone="neutral">{number(data.client.rate_limit_per_minute)} req/min</Pill>
              <Pill tone="neutral">Max {money(data.client.limits.per_transaction_max ?? 0, "TZS", { compact: true })} per payment</Pill>
            </div>
          </Card>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Tile label="Payment volume" value={money(data.totals.volume)} sub={`${number(data.totals.succeeded)} paid of ${number(data.totals.payments)}`} />
            <Tile label="Failed or expired" value={number(data.totals.failed)} />
            <Tile label="In progress" value={number(data.totals.pending)} sub={`${number(data.totals.pending_confirmation)} awaiting confirmation`} warn={data.totals.pending_confirmation > 0} />
            <Tile label="Refunded" value={money(data.totals.refunded)} sub={`Cash reported ${money(data.totals.cash_reported)} (not processed by 2kPay)`} />
          </div>

          <div className="grid gap-3 xl:grid-cols-2">
            <Breakdown title="By TAIFA module" rows={data.by_module} />
            <Breakdown title="By customer journey" rows={data.by_interaction} />
          </div>

          <div className="grid gap-3 xl:grid-cols-[1.3fr_1fr]">
            <Card className="p-6">
              <h2 className="text-[18px] font-medium text-ink">Provider performance</h2>
              {data.by_provider.length === 0 ? (
                <p className="mt-4 text-[14px] text-ink-3">No payments in this period.</p>
              ) : (
                <table className="mt-4 w-full text-left text-[14px]">
                  <thead className="text-[12.5px] text-ink-3">
                    <tr><th className="pb-2 font-normal">Provider</th><th className="pb-2 font-normal">Attempts</th><th className="pb-2 font-normal">Success rate</th><th className="pb-2 text-right font-normal">Volume</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.by_provider.map((r) => (
                      <tr key={r.key}>
                        <td className="py-2.5"><span className="flex items-center gap-2.5"><MethodMark method={r.key} size={28} />{methodName(r.key)}</span></td>
                        <td className="py-2.5 tnum">{number(r.count)}</td>
                        <td className="py-2.5 tnum">{percent(r.count ? r.paid / r.count : null)}</td>
                        <td className="py-2.5 text-right tnum">{money(r.volume)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>

            <Card className="p-6">
              <h2 className="text-[18px] font-medium text-ink">Settlement</h2>
              <p className="mt-1 text-[13.5px] text-ink-3">Separate from payment status. Money moves only through the licensed settlement partner.</p>
              <dl className="mt-4 space-y-3 text-[14px]">
                <Line k="Paid, not yet batched" v={money(data.settlement.unsettled_net)} />
                <Line k={`Pending with partner (${data.settlement.pending.count})`} v={money(data.settlement.pending.net)} />
                <Line k={`Completed (${data.settlement.completed.count})`} v={money(data.settlement.completed.net)} />
                <Line k="Failed batches" v={number(data.settlement.failed.count)} warn={data.settlement.failed.count > 0} />
              </dl>
            </Card>
          </div>

          <div className="grid gap-3 xl:grid-cols-3">
            <Card className="p-6">
              <h2 className="text-[18px] font-medium text-ink">API (last 24 hours)</h2>
              <dl className="mt-4 space-y-3 text-[14px]">
                <Line k="Requests" v={number(data.api.requests_24h)} />
                <Line k="Server errors" v={number(data.api.errors_24h)} warn={data.api.errors_24h > 0} />
                <Line k="Rejected requests (4xx)" v={number(data.api.client_errors_24h)} />
                <Line k="p95 latency" v={`${number(data.api.p95_ms)} ms`} />
              </dl>
            </Card>
            <Card className="p-6">
              <h2 className="text-[18px] font-medium text-ink">Risk and reconciliation</h2>
              <dl className="mt-4 space-y-3 text-[14px]">
                <Line k="Needs reconciliation" v={number(data.risk.reconciliation_required)} warn={data.risk.reconciliation_required > 0} />
                <Line k="Unknown provider outcome" v={number(data.risk.unknown_outcome)} warn={data.risk.unknown_outcome > 0} />
                <Line k="Undeliverable webhooks" v={number(data.risk.dead_webhooks)} warn={data.risk.dead_webhooks > 0} />
                <Line k="Limit rejections (24h)" v={number(data.risk.limit_rejections_24h)} />
              </dl>
            </Card>
            <Card className="p-6">
              <h2 className="text-[18px] font-medium text-ink">Provider integrations</h2>
              <ul className="mt-4 space-y-2.5 text-[14px]">
                {data.providers.map((p) => (
                  <li key={p.key} className="flex items-center justify-between gap-3">
                    <span>{p.name}</span>
                    <Pill tone={p.live ? "good" : p.sandbox ? "info" : "neutral"}>{p.live ? "Live" : p.sandbox ? "Sandbox" : "Not contracted"}</Pill>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <Card className="p-6">
            <h2 className="text-[18px] font-medium text-ink">Merchants ({data.merchants.length})</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[14px]">
                <thead className="text-[12.5px] text-ink-3">
                  <tr><th className="pb-2 font-normal">Reference</th><th className="pb-2 font-normal">Name</th><th className="pb-2 font-normal">Outlets</th><th className="pb-2 font-normal">Settlement</th><th className="pb-2 font-normal">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.merchants.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 font-mono text-[13px]">{m.merchant_reference}</td>
                      <td className="py-2.5">{m.name}</td>
                      <td className="py-2.5 text-ink-3">{m.outlets.length ? m.outlets.join(", ") : "Any"}</td>
                      <td className="py-2.5">{m.settlement_configured ? <Pill tone="good">Configured</Pill> : <Pill tone="warn">Not set</Pill>}</td>
                      <td className="py-2.5"><Pill tone={m.status === "active" ? "good" : "bad"}>{m.status}</Pill></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}

function Tile({ label: l, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div className={cx("rounded-[24px] p-6", warn ? "bg-ice" : "bg-white")}>
      <div className="text-[14px] text-ink-2">{l}</div>
      <div className="mt-2 text-[30px] font-medium tracking-[-0.04em] text-navy-950 tnum">{value}</div>
      {sub && <div className="mt-1 text-[13px] text-ink-3">{sub}</div>}
    </div>
  );
}

function Line({ k, v, warn }: { k: string; v: string; warn?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-ink-2">{k}</dt>
      <dd className={cx("font-medium tnum", warn ? "text-bad" : "text-ink")}>{v}</dd>
    </div>
  );
}

/** Horizontal bars, one series (volume). Labels in text ink; the bar carries magnitude only. */
function Breakdown({ title, rows }: { title: string; rows: Row[] }) {
  const max = Math.max(1, ...rows.map((r) => r.volume));
  return (
    <Card className="p-6">
      <h2 className="text-[18px] font-medium text-ink">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-4 text-[14px] text-ink-3">No payments in this period.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li key={r.key} title={`${label(r.key)}: ${money(r.volume)} from ${number(r.paid)} paid of ${number(r.count)}`}>
              <div className="flex items-baseline justify-between gap-3 text-[14px]">
                <span className="text-ink">{label(r.key)}</span>
                <span className="text-ink-2 tnum">{money(r.volume)} <span className="text-ink-4">· {number(r.paid)}/{number(r.count)}</span></span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-paper">
                <div className="h-2 rounded-full bg-navy-900" style={{ width: `${Math.max(2, (r.volume / max) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
