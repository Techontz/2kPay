"use client";

import { Banknote, CircleX, Hourglass, Plus, Search, Wallet } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { NewPaymentModal } from "@/components/dashboard/new-payment";
import { PaymentDrawer } from "@/components/dashboard/payment-drawer";
import { PaymentsTable } from "@/components/dashboard/payments-table";
import { EmptyState, PageHeader, Skeleton, useDashboard } from "@/components/dashboard/shell";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { api, type Payment } from "@/lib/api";
import { METHOD_NAMES, money, number } from "@/lib/format";
import { StatCards } from "@/components/dashboard/stat-cards";
import { useApi } from "@/lib/use-api";
import type { Summary } from "@/lib/api";
import { Select } from "@/components/select";

const TABS = [
  { key: "all", label: "All", status: undefined },
  { key: "succeeded", label: "Succeeded", status: "succeeded,partially_refunded" },
  { key: "progress", label: "In progress", status: "processing,requires_customer_action,authorized,unknown_outcome" },
  { key: "unsuccessful", label: "Unsuccessful", status: "requires_payment_method,failed,canceled,expired" },
  { key: "refunded", label: "Refunded", status: "refunded,partially_refunded" },
];

export default function PaymentsPage() {
  const { project, env } = useDashboard();
  const [tab, setTab] = useState("all");
  const [method, setMethod] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [list, setList] = useState<{ key: string; rows: Payment[]; hasMore: boolean } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [open, setOpen] = useState<Payment | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const { data: summary } = useApi<Summary>(project ? `/dashboard/projects/${project.id}/summary` : null, { days: 30, environment: env, refresh: refreshKey });

  useEffect(() => {
    const id = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);

  const fetchPage = useCallback(
    (after?: string) =>
      api<{ data: Payment[]; has_more: boolean }>(`/dashboard/projects/${project!.id}/payments`, {
        query: { environment: env, status: TABS.find((t) => t.key === tab)?.status, payment_method: method, q: query, limit: 25, starting_after: after },
      }),
    [project, env, tab, method, query],
  );

  const listKey = JSON.stringify([project?.id, env, tab, method, query, refreshKey]);
  const rows = list?.key === listKey ? list.rows : null;
  const hasMore = list?.key === listKey && list.hasMore;

  useEffect(() => {
    if (!project) return;
    let live = true;
    fetchPage().then((r) => {
      if (live) setList({ key: listKey, rows: r.data, hasMore: r.has_more });
    });
    return () => {
      live = false;
    };
  }, [project, fetchPage, listKey]);

  async function more() {
    if (!rows?.length) return;
    setLoadingMore(true);
    const r = await fetchPage(rows[rows.length - 1].id);
    setList({ key: listKey, rows: [...rows, ...r.data], hasMore: r.has_more });
    setLoadingMore(false);
  }

  if (!project) return <EmptyState title="No project selected" body="Create a project to start taking test payments." />;

  return (
    <>
      <PageHeader
        title="Payments"
        description="Every payment intent for this project, newest first."
        actions={
          <Button size="lg" onClick={() => setRequesting(true)}>
            <Plus size={16} /> New payment
          </Button>
        }
      />

      <StatCards
        items={[
          { label: "Collected, 30 days", tone: "lime", icon: Wallet, value: summary ? money(summary.totals.volume, summary.currency) : null, sub: summary ? `${number(summary.totals.succeeded)} successful payments` : undefined },
          { label: "Net after fees", tone: "white", icon: Banknote, value: summary ? money(summary.totals.net, summary.currency) : null, sub: summary ? `${money(summary.totals.fees, summary.currency)} fees · ${money(summary.totals.refunded, summary.currency)} refunded` : undefined },
          { label: "In progress", tone: "blue", icon: Hourglass, value: summary ? number(summary.totals.pending) : null, sub: "Waiting for the customer or network" },
          { label: "Unsuccessful", tone: "rose", icon: CircleX, value: summary ? number(summary.totals.failed) : null, sub: "Declined, timed out or cancelled" },
        ]}
      />

      <Card className="pt-3">
        <div className="flex items-center justify-between px-7 pb-2 pt-3">
          <h2 className="text-[22px] font-medium tracking-[-0.02em] text-ink">History</h2>
        </div>

      <div className="mb-2 flex flex-col gap-3 px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-1 flex overflow-x-auto px-1">
          <div className="flex gap-1 rounded-full bg-[#f3f3ef] p-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={cx("h-10 whitespace-nowrap rounded-full px-4 text-[13.5px] font-medium transition", tab === t.key ? "bg-navy-950 text-white" : "text-ink-3 hover:text-ink")}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <Select
            label="Payment method"
            value={method}
            onChange={setMethod}
            tone="paper"
            className="w-full lg:w-52"
            options={[{ value: "", label: "All methods" }, ...Object.entries(METHOD_NAMES).map(([k, v]) => ({ value: k, label: v }))]}
          />
          <label className="relative w-full lg:w-72">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-4" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Reference, ID or phone" className={cx(inputClass, "pl-9")} aria-label="Search payments" />
          </label>
        </div>
      </div>

      <div>
        {rows === null ? (
          <div className="space-y-2 p-5">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-9 w-full" />)}</div>
        ) : rows.length === 0 ? (
          <p className="px-5 py-16 text-center text-[14px] text-ink-3">No payments match these filters.</p>
        ) : (
          <PaymentsTable rows={rows} onOpen={setOpen} />
        )}
      </div>
      </Card>
      {hasMore && (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" onClick={more} disabled={loadingMore}>
            {loadingMore ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}

      {requesting && <NewPaymentModal onClose={() => setRequesting(false)} onDone={() => setRefreshKey((k) => k + 1)} />}
      {open && <PaymentDrawer projectId={project.id} payment={open} onClose={() => setOpen(null)} />}
    </>
  );
}
