"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/dashboard/shell";
import { PaymentStatus, Pill } from "@/components/ui";
import { api, type ApiEvent, type Payment } from "@/lib/api";
import { dateTime, maskPhone, methodName, money } from "@/lib/format";

type Detail = {
  payment: Payment;
  attempts: { id: string; payment_method: string; status: string; provider_reference: string | null; failure_code: string | null; created_at: string }[];
  refunds: { id: string; amount: number; currency: string; status: string; reason: string | null; created: number }[];
  events: ApiEvent[];
};

export function PaymentDrawer({ projectId, payment, onClose }: { projectId: string; payment: Payment; onClose: () => void }) {
  const [detail, setDetail] = useState<Detail | null>(null);

  useEffect(() => {
    api<Detail>(`/dashboard/projects/${projectId}/payments/${payment.id}`).then(setDetail);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [projectId, payment.id, onClose]);

  const p = detail?.payment ?? payment;
  const fee = p.fee ?? 0;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Payment details">
      <div className="fade-in absolute inset-0 bg-ink/25" onClick={onClose} />
      <aside className="slide-in-right absolute inset-y-0 right-0 flex w-full max-w-[520px] flex-col bg-white shadow-float">
        <div className="flex items-start justify-between border-b border-line px-6 py-5">
          <div>
            <div className="text-[12px] text-ink-3">Payment</div>
            <div className="mt-1 text-[26px] font-semibold tracking-[-0.02em] text-navy-900 tnum">{money(p.amount, p.currency)}</div>
            <div className="mt-2 flex items-center gap-2">
              <PaymentStatus status={p.status} failed={!!p.last_error} />
              {!p.livemode && <Pill tone="warn">Test</Pill>}
            </div>
          </div>
          <button onClick={onClose} className="grid size-9 place-items-center rounded-lg text-ink-3 hover:bg-line-2 hover:text-ink" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {p.last_error && (
            <div className="mb-6 rounded-[10px] bg-bad-soft px-4 py-3 text-[13px] text-bad">
              <span className="font-medium">{p.last_error.code.replace(/_/g, " ")}</span>: {p.last_error.message}
            </div>
          )}

          <Section title="Details">
            <Dl
              rows={[
                ["Payment ID", <span key="id" className="font-mono text-[12.5px]">{p.id}</span>],
                ["Reference", p.reference ?? "None"],
                ["Method", methodName(p.payment_method)],
                ["Customer phone", maskPhone(p.customer?.phone) || "None"],
                ["Created", dateTime(p.created)],
                ...(p.succeeded_at ? [["Succeeded", dateTime(p.succeeded_at)] as [string, string]] : []),
              ]}
            />
          </Section>

          {(p.status === "succeeded" || p.succeeded_at) && (
            <Section title="Funds">
              <Dl
                rows={[
                  ["Amount", money(p.amount, p.currency)],
                  ["Fee", `−${money(fee, p.currency)}`],
                  ...(p.amount_refunded ? [["Refunded", `−${money(p.amount_refunded, p.currency)}`] as [string, string]] : []),
                  ["Net", <strong key="n" className="text-ink">{money(p.amount - fee - p.amount_refunded, p.currency)}</strong>],
                ]}
              />
            </Section>
          )}

          <Section title="Timeline">
            {!detail ? (
              <Skeleton className="h-20 w-full" />
            ) : detail.events.length === 0 ? (
              <p className="text-[13px] text-ink-3">No events yet.</p>
            ) : (
              <ol className="relative ml-1.5 border-l border-line pl-5">
                {detail.events.map((e) => (
                  <li key={e.id} className="relative pb-4 last:pb-0">
                    <span className="absolute -left-[25px] top-1.5 size-2 rounded-full bg-navy-900 ring-4 ring-white" />
                    <div className="font-mono text-[12.5px] text-ink">{e.type}</div>
                    <div className="text-[12px] text-ink-3">{dateTime(e.created)}</div>
                  </li>
                ))}
              </ol>
            )}
          </Section>

          {detail && detail.attempts.length > 0 && (
            <Section title="Provider attempts">
              <ul className="divide-y divide-line-2 rounded-[10px] border border-line">
                {detail.attempts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between px-4 py-3 text-[13px]">
                    <div>
                      <div className="text-ink">{methodName(a.payment_method)}</div>
                      <div className="font-mono text-[11.5px] text-ink-3">{a.provider_reference ?? a.id}</div>
                    </div>
                    <div className="text-right">
                      <Pill tone={a.status === "succeeded" ? "good" : a.status === "failed" ? "bad" : a.status === "unknown" ? "warn" : "neutral"}>{a.status}</Pill>
                      {a.failure_code && <div className="mt-1 text-[11.5px] text-ink-3">{a.failure_code}</div>}
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {detail && detail.refunds.length > 0 && (
            <Section title="Refunds">
              <ul className="divide-y divide-line-2 rounded-[10px] border border-line">
                {detail.refunds.map((r) => (
                  <li key={r.id} className="flex items-center justify-between px-4 py-3 text-[13px]">
                    <div>
                      <div className="text-ink tnum">{money(r.amount, r.currency)}</div>
                      <div className="text-[12px] text-ink-3">{r.reason ?? "No reason given"}</div>
                    </div>
                    <Pill tone={r.status === "succeeded" ? "good" : r.status === "failed" ? "bad" : "neutral"}>{r.status}</Pill>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </aside>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8 last:mb-0">
      <h3 className="mb-3 text-[13px] font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}

function Dl({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-line-2 text-[13px]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-6 py-2.5">
          <dt className="text-ink-3">{k}</dt>
          <dd className="text-right text-ink-2 tnum">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
