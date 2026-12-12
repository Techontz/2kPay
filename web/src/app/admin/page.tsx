"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { AdminHeader } from "@/components/admin/shell";
import { Skeleton } from "@/components/dashboard/shell";
import { money, number } from "@/lib/format";
import { useApi } from "@/lib/use-api";

type Overview = { merchants: number; verified: number; pending_verifications: number; pending_live_requests: number; live_volume_today: number; live_payments_today: number; test_payments_today: number };

export default function AdminOverview() {
  const { data } = useApi<Overview>("/admin/overview");
  const tile = (label: string, value: string | null, href?: string, urgent?: boolean) => (
    <div className={`flex flex-col rounded-[24px] p-6 ${urgent ? "bg-ice" : "bg-white"}`}>
      <div className="text-[14px] text-ink-2">{label}</div>
      {value === null ? <Skeleton className="mt-3 h-9 w-24" /> : <div className="mt-2 text-[34px] font-medium tracking-[-0.04em] text-navy-950 tnum">{value}</div>}
      {href && (
        <Link href={href} className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-navy-900 hover:underline">
          Review <ArrowRight size={14} />
        </Link>
      )}
    </div>
  );
  return (
    <>
      <AdminHeader title="Overview" description="What needs a decision from the 2kPay team today." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tile("Verifications waiting", data ? number(data.pending_verifications) : null, "/admin/verifications", !!data?.pending_verifications)}
        {tile("Production access requests", data ? number(data.pending_live_requests) : null, "/admin/live-requests", !!data?.pending_live_requests)}
        {tile("Merchants", data ? `${number(data.verified)} / ${number(data.merchants)}` : null, "/admin/merchants")}
        {tile("Live volume today", data ? money(data.live_volume_today) : null)}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {tile("Live payments today", data ? number(data.live_payments_today) : null)}
        {tile("Sandbox payments today", data ? number(data.test_payments_today) : null)}
      </div>
    </>
  );
}
