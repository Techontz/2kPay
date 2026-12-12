"use client";

import { ArrowLeft, Check, Eye, Flag, X } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { AdminHeader, openPrivateFile } from "@/components/admin/shell";
import { Skeleton } from "@/components/dashboard/shell";
import { Button, Card, Pill, cx, inputClass } from "@/components/ui";
import { ApiFailure, api } from "@/lib/api";
import { dateTime, money } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { VSTATUS, type MerchantRow } from "../list";

type Doc = { id: string; type: string; label: string; document_number: string | null; status: string; file_name: string; size: number; note: string | null; uploaded_at: string };
type Detail = {
  organization: Record<string, string | null> & { id: string; type: string };
  status: string; note: string | null; submitted_at: string | null; verified_at: string | null;
  checklist: { key: string; label: string; done: boolean; document: Doc | null }[];
  missing: { fields: string[]; documents: string[] };
  limits: Record<string, number> | null; default_limits: Record<string, number>;
  summary: MerchantRow;
  members: { name: string; email: string; role: string }[];
  projects: { id: string; name: string; platform: string; live_status: string; live_requested_at: string | null; live_note: string | null; test_payments: number; live_payments: number }[];
};

const FIELDS: [string, string][] = [
  ["legal_name", "Legal name"], ["registration_number", "BRELA number"], ["tin", "TIN"], ["industry", "Industry"], ["phone", "Phone"],
  ["website", "Website"], ["region", "Region"], ["address", "Address"], ["business_description", "What they sell"],
];

export default function MerchantDetail() {
  const { id } = useParams<{ id: string }>();
  const { data, reload } = useApi<Detail>(`/admin/merchants/${id}`);
  const [flags, setFlags] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!data) return <Skeleton className="h-96 w-full rounded-[28px]" />;
  const org = data.organization;
  const pending = data.status === "pending";
  const flagged = Object.entries(flags).filter(([, n]) => n !== undefined);

  async function decide(decision: "approve" | "reject") {
    setBusy(true);
    setError(null);
    try {
      await api(`/admin/merchants/${id}/verification`, {
        method: "POST",
        body: { decision, note: note || undefined, documents: decision === "reject" ? flagged.map(([docId, n]) => ({ id: docId, note: n || "Please upload a clearer copy." })) : undefined },
      });
      setFlags({});
      setNote("");
      reload();
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : "Could not save the decision.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Link href={pending ? "/admin/verifications" : "/admin/merchants"} className="mb-3 inline-flex items-center gap-1.5 text-[14px] text-ink-3 hover:text-ink">
        <ArrowLeft size={15} /> Back
      </Link>
      <AdminHeader
        title={org.legal_name || org.name || "Business"}
        description={<>{org.type === "company" ? "Registered company" : "Individual"} · {org.id} · joined {dateTime(data.summary.created_at)}</>}
        actions={<Pill tone={VSTATUS[data.status]?.[0]} icon>{VSTATUS[data.status]?.[1] ?? data.status}</Pill>}
      />

      <div className="grid items-start gap-3 xl:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          <Card className="p-6">
            <h2 className="text-[20px] font-medium tracking-[-0.02em] text-ink">Business details</h2>
            <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {FIELDS.filter(([k]) => org.type === "company" || k !== "registration_number").map(([k, label]) => (
                <div key={k} className={cx(k === "business_description" && "sm:col-span-2")}>
                  <dt className="text-[12.5px] text-ink-3">{label}</dt>
                  <dd className={cx("mt-0.5 text-[14.5px]", org[k] ? "text-ink" : "text-ink-4")}>{org[k] || "Not provided"}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card className="p-6">
            <h2 className="text-[20px] font-medium tracking-[-0.02em] text-ink">Documents</h2>
            <p className="mt-1 text-[13.5px] text-ink-3">Open each file and compare names and numbers with the details above. Flag any document that needs replacing.</p>
            <div className="mt-4 space-y-2">
              {data.checklist.map((r) => {
                const d = r.document;
                const isFlagged = d ? flags[d.id] !== undefined : false;
                return (
                  <div key={r.key} className={cx("rounded-[20px] p-4", isFlagged ? "bg-[#fdecea]" : "bg-paper")}>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-medium text-ink">{r.label}</div>
                        {d ? (
                          <div className="text-[13px] text-ink-3">
                            {d.label}{d.document_number ? ` · No. ${d.document_number}` : ""} · {d.file_name} · {(d.size / 1024).toFixed(0)} KB · {dateTime(d.uploaded_at)}
                          </div>
                        ) : (
                          <div className="text-[13px] text-bad">Missing</div>
                        )}
                        {d?.status === "rejected" && d.note && <div className="mt-1 text-[13px] text-bad">Rejected: {d.note}</div>}
                      </div>
                      {d && <Pill tone={d.status === "approved" ? "good" : d.status === "rejected" ? "bad" : "info"} icon>{d.status}</Pill>}
                      {d && (
                        <Button size="sm" variant="secondary" onClick={() => openPrivateFile(`/admin/merchants/${org.id}/documents/${d.id}/file`)}>
                          <Eye size={14} /> View
                        </Button>
                      )}
                      {d && pending && d.status === "submitted" && (
                        <Button size="sm" variant={isFlagged ? "danger" : "ghost"} onClick={() => setFlags((f) => {
                          const n = { ...f };
                          if (isFlagged) delete n[d.id]; else n[d.id] = "";
                          return n;
                        })}>
                          <Flag size={14} /> {isFlagged ? "Flagged" : "Flag"}
                        </Button>
                      )}
                    </div>
                    {isFlagged && d && (
                      <input className={cx(inputClass, "mt-3")} placeholder="What's wrong with this document? The business will see this." value={flags[d.id]} onChange={(e) => setFlags({ ...flags, [d.id]: e.target.value })} />
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-[20px] font-medium tracking-[-0.02em] text-ink">Projects</h2>
            <div className="mt-3 divide-y divide-line-2">
              {data.projects.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center gap-3 py-3 text-[14px]">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-ink">{p.name}</div>
                    <div className="text-[12.5px] text-ink-3">{p.id} · {p.platform} · {p.test_payments} test / {p.live_payments} live payments</div>
                  </div>
                  <Pill tone={p.live_status === "approved" ? "good" : p.live_status === "requested" ? "warn" : "neutral"}>{p.live_status}</Pill>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-3 xl:sticky xl:top-4">
          <Card className="p-6">
            <h2 className="text-[20px] font-medium tracking-[-0.02em] text-ink">Decision</h2>
            {pending ? (
              <>
                <p className="mt-1 text-[13.5px] text-ink-3">Submitted {dateTime(data.submitted_at)}.{data.missing.documents.length > 0 && ` Missing: ${data.missing.documents.join(", ")}.`}</p>
                <textarea className={cx(inputClass, "mt-4 h-auto rounded-[18px] py-3")} rows={3} placeholder="Message to the business (required when requesting changes)" value={note} onChange={(e) => setNote(e.target.value)} />
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button onClick={() => decide("approve")} disabled={busy || flagged.length > 0}>
                    <Check size={15} /> Approve
                  </Button>
                  <Button variant="danger" onClick={() => decide("reject")} disabled={busy || !note}>
                    <X size={15} /> Request changes
                  </Button>
                </div>
                {flagged.length > 0 && <p className="mt-2 text-[12.5px] text-ink-3">{flagged.length} document(s) flagged. Unflag them to approve.</p>}
                {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}
              </>
            ) : (
              <p className="mt-2 text-[14px] text-ink-2">
                {data.status === "verified" ? `Verified ${dateTime(data.verified_at)}.` : data.status === "rejected" ? `Changes requested: ${data.note}` : "The business hasn't submitted for review yet."}
              </p>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="text-[17px] font-medium text-ink">Team</h2>
            <ul className="mt-3 space-y-2 text-[14px]">
              {data.members.map((m) => (
                <li key={m.email} className="flex items-center justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block truncate text-ink">{m.name}</span>
                    <span className="block truncate text-[12.5px] text-ink-3">{m.email}</span>
                  </span>
                  <span className="text-[12.5px] capitalize text-ink-3">{m.role}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-6">
            <h2 className="text-[17px] font-medium text-ink">Limits</h2>
            <p className="mt-2 text-[13.5px] text-ink-2">
              {data.limits ? `Up to ${money(data.limits.collection_max)} per payment, ${money(data.limits.collection_daily)} a day.` : `Default once verified: up to ${money(data.default_limits.collection_max)} per payment.`}
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
