"use client";

import { MoreVertical } from "lucide-react";
import { methodName, money, dateTime, maskPhone } from "@/lib/format";
import { PaymentStatus, cx } from "@/components/ui";
import type { Payment } from "@/lib/api";

/** Brand logos for the networks we have artwork for (public/brands, see SOURCES.txt). */
export const METHOD_LOGOS: Record<string, { src: string; pad: number }> = {
  mpesa_tz: { src: "/brands/mpesa.png", pad: 0.15 },
  mixx_by_yas: { src: "/brands/yas.svg", pad: 0.16 },
  airtel_money_tz: { src: "/brands/airtel.svg", pad: 0.2 },
  halopesa: { src: "/brands/halotel.png", pad: 0.1 },
  card: { src: "/brands/visa.svg", pad: 0.16 },
};

/** Text monogram for methods without artwork yet. */
const MONO: Record<string, [string, string]> = {
  tpesa: ["TP", "bg-[#dff7ee] text-[#05593f]"],
  azampesa: ["AZ", "bg-line-2 text-ink"],
};

export function MethodMark({ method, size = 44 }: { method?: string | null; size?: number }) {
  const logo = method ? METHOD_LOGOS[method] : undefined;
  if (logo) {
    return (
      <span className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-white ring-1 ring-black/[0.06]" style={{ width: size, height: size, padding: size * logo.pad }} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo.src} alt="" className="size-full object-contain" />
      </span>
    );
  }
  const [label, tone] = (method && MONO[method]) || ["··", "bg-line-2 text-ink-3"];
  return (
    <span className={cx("grid shrink-0 place-items-center rounded-full text-[12px] font-semibold tracking-wide", tone)} style={{ width: size, height: size }} aria-hidden>
      {label}
    </span>
  );
}

export function PaymentsTable({ rows, onOpen, compact }: { rows: Payment[]; onOpen?: (p: Payment) => void; compact?: boolean }) {
  return (
    <div className="overflow-x-auto px-4 pb-3">
      <table className="w-full min-w-[760px] border-separate border-spacing-0 text-left text-[15px]">
        <thead>
          <tr className="text-[14px] text-ink-3">
            <th className="border-b border-line py-3.5 pl-4 pr-3 font-normal">Payment</th>
            {!compact && <th className="border-b border-line px-3 py-3.5 font-normal">Customer</th>}
            <th className="border-b border-line px-3 py-3.5 font-normal">Date</th>
            <th className="border-b border-line px-3 py-3.5 font-normal">Amount</th>
            <th className="border-b border-line px-3 py-3.5 font-normal">Status</th>
            <th className="w-12 border-b border-line py-3.5 pr-4" aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {rows.map((p, i) => {
            const bad = p.status === "failed" || (p.status === "requires_payment_method" && !!p.last_error);
            const cell = cx("border-b border-line/60 transition-colors", i === rows.length - 1 && "border-b-0", onOpen && "group-hover:bg-[#f6fde0]");
            return (
              <tr key={p.id} onClick={() => onOpen?.(p)} className={cx("group", onOpen && "cursor-pointer")}>
                <td className={cx("py-3.5 pl-4 pr-3 group-hover:first:rounded-l-[18px]", cell)}>
                  <div className="flex items-center gap-3">
                    <MethodMark method={p.payment_method} />
                    <div className="min-w-0 leading-tight">
                      <div className="font-medium text-ink">{methodName(p.payment_method)}</div>
                      <div className="mt-0.5 truncate font-mono text-[12.5px] text-ink-3">{p.reference ?? p.id}</div>
                    </div>
                  </div>
                </td>
                {!compact && <td className={cx("px-3 py-3.5 text-ink-2 tnum", cell)}>{maskPhone(p.customer?.phone) || "Not provided"}</td>}
                <td className={cx("whitespace-nowrap px-3 py-3.5 text-ink-2 tnum", cell)}>{dateTime(p.created)}</td>
                <td className={cx("whitespace-nowrap px-3 py-3.5 font-medium tnum", bad ? "text-[#e3262b]" : "text-ink", cell)}>{money(p.amount, p.currency)}</td>
                <td className={cx("px-3 py-3.5", cell)}>
                  <PaymentStatus status={p.status} failed={!!p.last_error} />
                </td>
                <td className={cx("py-3.5 pr-4 text-right text-ink-3", cell)}>
                  <MoreVertical size={18} className="ml-auto" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
