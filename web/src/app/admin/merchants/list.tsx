"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/dashboard/shell";
import { Select } from "@/components/select";
import { Pill, cx, inputClass } from "@/components/ui";
import { dateTime } from "@/lib/format";
import { useApi } from "@/lib/use-api";

export type MerchantRow = {
  id: string; name: string; legal_name: string | null; type: string; verification_status: string; region: string | null; industry: string | null;
  submitted_at: string | null; verified_at: string | null; projects: number; documents: number; owner: { name: string; email: string } | null; created_at: string;
};

export const VSTATUS: Record<string, [Parameters<typeof Pill>[0]["tone"], string]> = {
  unverified: ["neutral", "Not submitted"], pending: ["warn", "Waiting for review"], verified: ["good", "Verified"], rejected: ["bad", "Changes requested"],
};

export function MerchantList({ fixedStatus }: { fixedStatus?: string }) {
  const [status, setStatus] = useState(fixedStatus ?? "");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);
  const rows = useApi<{ data: MerchantRow[] }>("/admin/merchants", { status, q: query }).data?.data ?? null;

  return (
    <div className="rounded-[28px] bg-white pt-3">
      <div className="flex flex-col gap-3 px-5 pb-2 pt-3 sm:flex-row sm:items-center">
        <div className="mr-auto px-2 text-[14px] text-ink-3">{rows ? `${rows.length} ${rows.length === 1 ? "business" : "businesses"}` : ""}</div>
        {!fixedStatus && (
          <Select label="Status" value={status} onChange={setStatus} tone="paper" className="w-full sm:w-52"
            options={[{ value: "", label: "All statuses" }, ...Object.entries(VSTATUS).map(([v, [, l]]) => ({ value: v, label: l }))]} />
        )}
        <label className="relative w-full sm:w-80">
          <Search size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-4" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, owner email, TIN or ID" className={cx(inputClass, "bg-paper pl-10")} aria-label="Search merchants" />
        </label>
      </div>
      {rows === null ? (
        <div className="space-y-2 p-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : rows.length === 0 ? (
        <p className="px-6 py-14 text-center text-[15px] text-ink-3">{fixedStatus === "pending" ? "Nothing waiting for review." : "No businesses match."}</p>
      ) : (
        <div className="overflow-x-auto px-3 pb-3">
          <table className="w-full min-w-[860px] border-separate border-spacing-0 text-left text-[14.5px]">
            <thead>
              <tr className="text-[13.5px] text-ink-3">
                <th className="border-b border-line py-3.5 pl-5 font-normal">Business</th>
                <th className="border-b border-line px-3 font-normal">Owner</th>
                <th className="border-b border-line px-3 font-normal">Type</th>
                <th className="border-b border-line px-3 font-normal">Status</th>
                <th className="border-b border-line px-3 font-normal">Documents</th>
                <th className="border-b border-line px-3 font-normal">{fixedStatus === "pending" ? "Submitted" : "Joined"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m, i) => {
                const cell = cx("border-b border-line/60");
                return (
                  <tr key={m.id} className="group">
                    <td className={cx("py-3.5 pl-5 pr-3", cell)}>
                      <Link href={`/admin/merchants/${m.id}`} className="font-medium text-ink hover:underline">{m.legal_name || m.name}</Link>
                      <div className="text-[12.5px] text-ink-3">{[m.industry, m.region].filter(Boolean).join(" · ") || m.id}</div>
                    </td>
                    <td className={cx("px-3 text-ink-2", cell)}>
                      {m.owner?.name}
                      <div className="text-[12.5px] text-ink-3">{m.owner?.email}</div>
                    </td>
                    <td className={cx("px-3 text-ink-2", cell)}>{m.type === "company" ? "Company" : "Individual"}</td>
                    <td className={cx("px-3", cell)}><Pill tone={VSTATUS[m.verification_status]?.[0]} icon>{VSTATUS[m.verification_status]?.[1] ?? m.verification_status}</Pill></td>
                    <td className={cx("px-3 text-ink-2 tnum", cell)}>{m.documents}</td>
                    <td className={cx("px-3 text-ink-2", cell)}>{dateTime(fixedStatus === "pending" ? m.submitted_at : m.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
