"use client";

import { Building2, Check, Clock3, Eye, FileUp, Loader2, ShieldCheck, Trash2, TriangleAlert, User, X } from "lucide-react";
import { useRef, useState } from "react";
import { PageHeader, Skeleton, useDashboard } from "@/components/dashboard/shell";
import { Select } from "@/components/select";
import { Button, Card, Field, Pill, cx, inputClass } from "@/components/ui";
import { ApiFailure, api, session, upload } from "@/lib/api";
import { money } from "@/lib/format";
import { useApi } from "@/lib/use-api";

type Doc = { id: string; type: string; label: string; document_number: string | null; status: "submitted" | "approved" | "rejected"; file_name: string; size: number; note: string | null; uploaded_at: string };
type Requirement = { key: string; label: string; accepts: string[]; done: boolean; document: Doc | null };
type Limits = { collection_min: number; collection_max: number; collection_daily: number; payout_min: number; payout_max: number; payout_daily: number };
type State = {
  organization: Record<string, string | null> & { id: string; type: "individual" | "company" };
  status: "unverified" | "pending" | "verified" | "rejected";
  editable: boolean;
  note: string | null;
  submitted_at: string | null;
  verified_at: string | null;
  required_fields: string[];
  checklist: Requirement[];
  missing: { fields: string[]; documents: string[] };
  document_types: Record<string, string>;
  limits: Limits | null;
  default_limits: Limits;
};

const INDUSTRIES = ["Retail", "Food and beverage", "Education", "Health", "Transport and logistics", "Hospitality and travel", "Professional services", "Technology", "Entertainment and media", "Agriculture", "Religious or non-profit", "Other"];
const REGIONS = ["Dar es Salaam", "Arusha", "Dodoma", "Geita", "Iringa", "Kagera", "Katavi", "Kigoma", "Kilimanjaro", "Lindi", "Manyara", "Mara", "Mbeya", "Morogoro", "Mtwara", "Mwanza", "Njombe", "Pemba", "Pwani", "Rukwa", "Ruvuma", "Shinyanga", "Simiyu", "Singida", "Songwe", "Tabora", "Tanga", "Zanzibar"];

const FIELD_LABELS: Record<string, string> = {
  legal_name: "Legal name", registration_number: "BRELA registration number", tin: "TIN", industry: "Industry",
  phone: "Business phone", address: "Physical address", region: "Region", business_description: "What you sell", website: "Website",
};

export default function VerificationPage() {
  const { user, project } = useDashboard();
  const org = user.organizations.find((o) => o.id === project?.organization_id) ?? user.organizations[0];
  const { data, reload } = useApi<State>(org ? `/dashboard/organizations/${org.id}/verification` : null);
  const [override, setOverride] = useState<State | null>(null);
  const state = override && data && override.organization.id === data.organization.id ? override : data;

  if (!org) return null;
  if (!state) {
    return (
      <>
        <PageHeader title="Verification" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </>
    );
  }

  const set = (s: State) => {
    setOverride(s);
    reload();
  };
  const canManage = ["owner", "admin"].includes(org.role);

  return (
    <>
      <PageHeader title="Verification" description="Tell us who you are and send your documents. Our team reviews every business by hand before live payments are switched on." />
      <StatusBanner state={state} />

      <div className="mt-3 grid grid-cols-1 items-start gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-3">
          <Step n={1} title="Account type" done={!!state.organization.type}>
            <div className="grid gap-2 sm:grid-cols-2">
              {(["individual", "company"] as const).map((t) => (
                <button
                  key={t}
                  disabled={!state.editable || !canManage}
                  onClick={() => api<State>(`/dashboard/organizations/${org.id}/verification`, { method: "PATCH", body: { type: t } }).then(set)}
                  aria-pressed={state.organization.type === t}
                  className={cx(
                    "flex items-start gap-3 rounded-[20px] p-4 text-left transition disabled:cursor-not-allowed",
                    state.organization.type === t ? "bg-ice ring-2 ring-navy-900" : "bg-paper hover:bg-line-2",
                  )}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-navy-900">{t === "company" ? <Building2 size={18} /> : <User size={18} />}</span>
                  <span>
                    <span className="block text-[15px] font-medium text-ink">{t === "company" ? "Registered company" : "Individual or sole trader"}</span>
                    <span className={cx("text-[13px]", state.organization.type === t ? "text-navy-900/70" : "text-ink-3")}>{t === "company" ? "BRELA certificate, business licence, company TIN, director ID." : "Government ID, a selfie and your TIN."}</span>
                  </span>
                </button>
              ))}
            </div>
          </Step>

          <Step n={2} title="Business details" done={state.missing.fields.length === 0}>
            <DetailsForm key={`${state.organization.type}-${state.status}`} orgId={org.id} state={state} disabled={!state.editable || !canManage} onSaved={set} />
          </Step>

          <Step n={3} title="Documents" done={state.missing.documents.length === 0}>
            <p className="mb-3 text-[13.5px] text-ink-3">PDF, JPG, PNG or WebP, up to 10 MB each. Make sure every corner is visible and the text is readable. Files are stored privately and only our review team can open them.</p>
            <div className="space-y-2">
              {state.checklist.map((r) => (
                <DocumentRow key={r.key} orgId={org.id} req={r} types={state.document_types} disabled={!state.editable || !canManage} onChange={set} />
              ))}
            </div>
          </Step>

          <Step n={4} title="Submit for review" done={state.status === "pending" || state.status === "verified"}>
            <SubmitBox orgId={org.id} state={state} disabled={!canManage} onSubmitted={set} />
          </Step>
        </div>

        <LimitsCard state={state} />
      </div>
    </>
  );
}

function StatusBanner({ state }: { state: State }) {
  const map = {
    unverified: { icon: ShieldCheck, tone: "bg-white", title: "Not verified yet", body: "You can use the sandbox now. Complete the four steps below to unlock live payments." },
    pending: { icon: Clock3, tone: "bg-[#fff4d1]", title: "Under review", body: "Our team is checking your details. Nothing more is needed from you unless we ask. Your details are locked while we review them." },
    verified: { icon: Check, tone: "bg-ice", title: "Verified", body: "Your business is verified. You can request production access for your projects." },
    rejected: { icon: X, tone: "bg-[#fdecea]", title: "Changes needed", body: state.note ?? "Some details could not be verified." },
  }[state.status];
  const Icon = map.icon;
  return (
    <div className={cx("flex items-start gap-4 rounded-2xl p-6", map.tone)}>
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-navy-900 text-ice">
        <Icon size={22} />
      </span>
      <div>
        <div className="text-[20px] font-medium tracking-[-0.02em] text-ink">{map.title}</div>
        <p className="mt-1 max-w-[720px] text-[14.5px] leading-relaxed text-ink-2">{map.body}</p>
        {state.status === "rejected" && <p className="mt-2 text-[13.5px] text-ink-3">Fix what&apos;s mentioned above, replace any rejected documents, then submit again.</p>}
      </div>
    </div>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <Card className="p-4 sm:p-7">
      <div className="mb-4 flex items-center gap-3">
        <span className={cx("grid size-8 place-items-center rounded-full text-[13px] font-semibold", done ? "bg-ice text-navy-900" : "bg-paper text-ink-2")}>{done ? <Check size={15} strokeWidth={3} /> : n}</span>
        <h2 className="text-[20px] font-medium tracking-[-0.02em] text-ink">{title}</h2>
      </div>
      {children}
    </Card>
  );
}

function DetailsForm({ orgId, state, disabled, onSaved }: { orgId: string; state: State; disabled: boolean; onSaved: (s: State) => void }) {
  const fields = state.organization.type === "company"
    ? ["legal_name", "registration_number", "tin", "industry", "phone", "website", "region", "address", "business_description"]
    : ["legal_name", "tin", "industry", "phone", "website", "region", "address"];
  const [form, setForm] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f, state.organization[f] ?? ""])));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const body = Object.fromEntries(fields.map((f) => [f, form[f] || null]));
      onSaved(await api<State>(`/dashboard/organizations/${orgId}/verification`, { method: "PATCH", body }));
      setMsg({ ok: true, text: "Saved." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiFailure ? e.message : "Could not save." });
    } finally {
      setBusy(false);
    }
  }

  const input = (f: string) => {
    const required = state.required_fields.includes(f);
    const label = `${f === "legal_name" && state.organization.type === "individual" ? "Full name (as on your ID)" : FIELD_LABELS[f]}${required ? "" : " (optional)"}`;
    if (f === "industry" || f === "region") {
      const list = f === "industry" ? INDUSTRIES : REGIONS;
      return (
        <Field key={f} label={label}>
          <Select label={label} value={form[f]} onChange={(v) => setForm({ ...form, [f]: v })} options={[{ value: "", label: "Choose…" }, ...list.map((x) => ({ value: x, label: x }))]} />
        </Field>
      );
    }
    if (f === "business_description") {
      return (
        <div key={f} className="sm:col-span-2">
          <Field label={label}>
            <textarea disabled={disabled} rows={3} className={cx(inputClass, "h-auto rounded-[18px] py-3")} value={form[f]} onChange={(e) => setForm({ ...form, [f]: e.target.value })} placeholder="We sell coffee and pastries from two cafés in Dar es Salaam." />
          </Field>
        </div>
      );
    }
    return (
      <Field key={f} label={label}>
        <input disabled={disabled} className={inputClass} value={form[f]} onChange={(e) => setForm({ ...form, [f]: e.target.value })} placeholder={{ tin: "123-456-789", phone: "0754 123 456", website: "https://", registration_number: "e.g. 156837091" }[f]} />
      </Field>
    );
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{fields.map(input)}</div>
      {!disabled && (
        <div className="mt-5 flex items-center gap-3">
          <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save details"}</Button>
          {msg && <span className={cx("text-[13.5px]", msg.ok ? "text-good" : "text-bad")}>{msg.text}</span>}
        </div>
      )}
    </>
  );
}

const DOC_TONE: Record<Doc["status"], [Parameters<typeof Pill>[0]["tone"], string]> = {
  submitted: ["info", "Uploaded"],
  approved: ["good", "Approved"],
  rejected: ["bad", "Rejected"],
};

async function openDocument(orgId: string, docId: string) {
  const res = await fetch(`/api/dashboard/organizations/${orgId}/verification/documents/${docId}/file`, { headers: { Authorization: `Bearer ${session.get()}` } });
  if (res.ok) window.open(URL.createObjectURL(await res.blob()), "_blank", "noopener");
}

function DocumentRow({ orgId, req, types, disabled, onChange }: { orgId: string; req: Requirement; types: Record<string, string>; disabled: boolean; onChange: (s: State) => void }) {
  const [type, setType] = useState(req.accepts[0]);
  const [number, setNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const doc = req.document;
  const needsNumber = ["national_id", "passport", "drivers_licence", "voter_id", "brela_certificate", "tin_certificate"].includes(type);
  const replace = !doc || doc.status === "rejected";

  async function send(f: File) {
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("type", type);
      fd.append("file", f);
      if (number) fd.append("document_number", number);
      onChange(await upload<State>(`/dashboard/organizations/${orgId}/verification/documents`, fd));
      setNumber("");
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  }

  return (
    <div className="rounded-[20px] bg-paper p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className={cx("grid size-9 shrink-0 place-items-center rounded-full", req.done ? "bg-ice text-navy-900" : "bg-white text-ink-3")}>{req.done ? <Check size={16} strokeWidth={3} /> : <FileUp size={16} />}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-medium text-ink">{req.label}</div>
          {doc ? (
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
              <span className="truncate">{doc.label} · {doc.file_name}</span>
              <Pill tone={DOC_TONE[doc.status][0]} icon>{DOC_TONE[doc.status][1]}</Pill>
            </div>
          ) : (
            <div className="mt-0.5 text-[13px] text-ink-3">{req.accepts.length > 1 ? `Any one of: ${req.accepts.map((a) => types[a]).join(", ")}` : "Not uploaded yet"}</div>
          )}
          {doc?.status === "rejected" && doc.note && <div className="mt-1 text-[13px] text-bad">{doc.note}</div>}
        </div>
        {doc && (
          <div className="flex gap-1">
            <button className="grid size-9 place-items-center rounded-full text-ink-3 hover:bg-white hover:text-ink" onClick={() => openDocument(orgId, doc.id)} aria-label="View document" title="View">
              <Eye size={16} />
            </button>
            {!disabled && doc.status !== "approved" && (
              <button
                className="grid size-9 place-items-center rounded-full text-ink-3 hover:bg-white hover:text-bad"
                onClick={() => api<State>(`/dashboard/organizations/${orgId}/verification/documents/${doc.id}`, { method: "DELETE" }).then(onChange)}
                aria-label="Remove document"
                title="Remove"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        )}
      </div>

      {!disabled && replace && (
        <div className="mt-3 flex flex-col flex-wrap gap-2 sm:flex-row sm:items-center">
          {req.accepts.length > 1 && (
            <Select label="Document type" value={type} onChange={setType} options={req.accepts.map((a) => ({ value: a, label: types[a] }))} className="sm:w-52" />
          )}
          {needsNumber && <input className={cx(inputClass, "sm:w-52")} placeholder="Document number" value={number} onChange={(e) => setNumber(e.target.value)} aria-label="Document number" />}
          <Button variant="secondary" onClick={() => file.current?.click()} disabled={busy}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <FileUp size={15} />} {doc ? "Upload a new file" : "Upload file"}
          </Button>
          <input ref={file} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" hidden onChange={(e) => e.target.files?.[0] && send(e.target.files[0])} />
        </div>
      )}
      {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}
    </div>
  );
}

function SubmitBox({ orgId, state, disabled, onSubmitted }: { orgId: string; state: State; disabled: boolean; onSubmitted: (s: State) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const missing = [...state.missing.fields.map((f) => FIELD_LABELS[f] ?? f), ...state.missing.documents];

  if (state.status === "pending") return <p className="text-[14.5px] text-ink-2">Submitted. We&apos;ll update this page once the review is done.</p>;
  if (state.status === "verified") return <p className="text-[14.5px] text-ink-2">Verified. To change your details, contact support.</p>;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      onSubmitted(await api<State>(`/dashboard/organizations/${orgId}/verification/submit`, { method: "POST" }));
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : "Could not submit.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {missing.length > 0 ? (
        <div className="mb-4 flex gap-3 rounded-[18px] bg-paper p-4 text-[14px] text-ink-2">
          <TriangleAlert size={17} className="mt-0.5 shrink-0 text-warn" />
          <div>
            Still needed: <span className="text-ink">{missing.join(", ")}</span>.
          </div>
        </div>
      ) : (
        <p className="mb-4 text-[14.5px] text-ink-2">Everything is ready. By submitting, you confirm the details and documents are true and belong to your business.</p>
      )}
      <Button size="lg" onClick={submit} disabled={busy || disabled || missing.length > 0}>
        {busy ? "Submitting…" : "Submit for review"}
      </Button>
      {error && <p className="mt-2 text-[13.5px] text-bad">{error}</p>}
    </>
  );
}

function LimitsCard({ state }: { state: State }) {
  const l = state.limits ?? state.default_limits;
  const row = (k: string, v: string) => (
    <div className="flex items-center justify-between border-b border-line-2 py-3 text-[14px] last:border-0">
      <span className="text-ink-3">{k}</span>
      <span className="font-medium text-ink tnum">{v}</span>
    </div>
  );
  return (
    <Card className="p-6 xl:sticky xl:top-[88px]">
      <h2 className="text-[20px] font-medium tracking-[-0.02em] text-ink">Transaction limits</h2>
      <p className="mt-1 text-[13px] text-ink-3">
        {state.limits ? "Your live limits." : `Default limits for ${state.organization.type === "company" ? "registered companies" : "individuals"} once verified.`} Need more? Contact support.
      </p>
      <div className="mt-4">
        {row("Payment size", `${money(l.collection_min)} to ${money(l.collection_max)}`)}
        {row("Daily collections", money(l.collection_daily))}
        {row("Payout size", `${money(l.payout_min)} to ${money(l.payout_max)}`)}
        {row("Daily payouts", money(l.payout_daily))}
      </div>
      {!state.limits && <p className="mt-3 rounded-[16px] bg-paper p-3 text-[12.5px] text-ink-3">Sandbox payments have no limits and move no money.</p>}
    </Card>
  );
}
