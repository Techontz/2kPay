"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AdminHeader } from "@/components/admin/shell";
import { Skeleton } from "@/components/dashboard/shell";
import { Button, Card, Pill, inputClass } from "@/components/ui";
import { ApiFailure, api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { useApi } from "@/lib/use-api";

type Req = {
  id: string; name: string; platform: string; requested_at: string | null;
  organization: { id: string; name: string; verification_status: string };
  test_payments: number; test_succeeded: number; webhooks: number;
};

export default function LiveRequestsPage() {
  const { data, reload } = useApi<{ data: Req[] }>("/admin/live-requests");
  return (
    <>
      <AdminHeader title="Production access" description="Projects asking to take real payments. The business must be verified first." />
      {!data ? (
        <Skeleton className="h-40 w-full rounded-[28px]" />
      ) : data.data.length === 0 ? (
        <Card className="px-6 py-14 text-center text-[15px] text-ink-3">No requests waiting.</Card>
      ) : (
        <div className="space-y-3">{data.data.map((r) => <RequestCard key={r.id} r={r} onDone={reload} />)}</div>
      )}
    </>
  );
}

function RequestCard({ r, onDone }: { r: Req; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const verified = r.organization.verification_status === "verified";

  async function decide(decision: "approve" | "reject") {
    setBusy(true);
    setError(null);
    try {
      await api(`/admin/live-requests/${r.id}`, { method: "POST", body: { decision, note: note || undefined } });
      onDone();
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  const check = (ok: boolean, text: string) => (
    <li className="flex items-center gap-2 text-[14px]">
      <span className={`grid size-5 place-items-center rounded-full ${ok ? "bg-ice text-navy-900" : "bg-bad-soft text-bad"}`}>{ok ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}</span>
      <span className={ok ? "text-ink" : "text-ink-2"}>{text}</span>
    </li>
  );

  return (
    <Card className="grid gap-6 p-6 lg:grid-cols-[1fr_360px]">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[20px] font-medium tracking-[-0.02em] text-ink">{r.name}</h2>
          <Pill tone="warn">requested {dateTime(r.requested_at)}</Pill>
        </div>
        <p className="mt-1 text-[13.5px] text-ink-3">
          <Link href={`/admin/merchants/${r.organization.id}`} className="font-medium text-ink hover:underline">{r.organization.name}</Link> · {r.platform} · {r.id}
        </p>
        <ul className="mt-4 space-y-2">
          {check(verified, verified ? "Business verified" : `Business not verified (${r.organization.verification_status})`)}
          {check(r.test_succeeded > 0, `${r.test_succeeded} successful sandbox payments (${r.test_payments} total)`)}
          {check(r.webhooks > 0, r.webhooks ? `${r.webhooks} webhook endpoint(s)` : "No webhook endpoint")}
        </ul>
      </div>
      <div>
        <input className={inputClass} placeholder="Reason (required to send back)" value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button onClick={() => decide("approve")} disabled={busy || !verified}><Check size={15} /> Approve</Button>
          <Button variant="danger" onClick={() => decide("reject")} disabled={busy || !note}><X size={15} /> Send back</Button>
        </div>
        {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}
      </div>
    </Card>
  );
}
