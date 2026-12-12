"use client";

import { CircleCheck, Copy, ExternalLink, KeyRound, Link2, MessageCircle, Plus, Search, Trash2, Wallet, X } from "lucide-react";
import { StatCards } from "@/components/dashboard/stat-cards";
import { useEffect, useState } from "react";
import { CopyField, Modal, ShownOnce } from "@/components/dashboard/modal";
import { EmptyState, PageHeader, Skeleton, useDashboard } from "@/components/dashboard/shell";
import { Select } from "@/components/select";
import { Button, Card, Field, Pill, Toggle, cx, inputClass } from "@/components/ui";
import { ApiFailure, api, type ApiKey, type CheckoutLink, type CustomField, type PaymentProfile } from "@/lib/api";
import { dateTime, money } from "@/lib/format";
import { useApi } from "@/lib/use-api";

const STATUS: Record<CheckoutLink["status"], [Parameters<typeof Pill>[0]["tone"], string]> = {
  pending: ["info", "Open"],
  active: ["warn", "Paying"],
  completed: ["good", "Paid"],
  expired: ["neutral", "Expired"],
  cancelled: ["neutral", "Cancelled"],
};

const FILTERS = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Open" },
  { value: "active", label: "Paying" },
  { value: "completed", label: "Paid" },
  { value: "expired", label: "Expired" },
  { value: "cancelled", label: "Cancelled" },
];

export default function LinksPage() {
  const { project, env } = useDashboard();
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<CheckoutLink | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);

  const { data, reload } = useApi<{ data: CheckoutLink[] }>(project ? `/dashboard/projects/${project.id}/links` : null, { environment: env, status, q: query, limit: 50 });

  // Summary across all statuses (not the filtered list), from the latest 100 links.
  const all = useApi<{ data: CheckoutLink[] }>(project ? `/dashboard/projects/${project.id}/links` : null, { environment: env, limit: 100 }).data?.data;
  const stats = all
    ? {
        total: all.length,
        capped: all.length >= 100,
        open: all.filter((l) => l.status === "pending" || l.status === "active").length,
        paid: all.filter((l) => (l.amount_paid ?? 0) > 0).length,
        collected: all.reduce((a, l) => a + (l.amount_paid ?? 0), 0),
        currency: all[0]?.currency ?? "TZS",
      }
    : null;

  if (!project) return <EmptyState title="No project selected" body="Create a project to start sharing payment links." />;
  const rows = data?.data ?? null;

  async function cancel(l: CheckoutLink) {
    await api(`/dashboard/projects/${project!.id}/links/${l.id}/cancel`, { method: "POST", query: { environment: env } });
    reload();
  }

  return (
    <>
      <PageHeader
        title="Payment links"
        description="Share a link over WhatsApp or SMS. Your customer pays with mobile money on a hosted page."
        actions={
          <Button size="lg" onClick={() => setCreating(true)}>
            <Plus size={16} /> New link
          </Button>
        }
      />

      <StatCards
        items={[
          { label: "Open links", tone: "lime", icon: Link2, value: stats ? String(stats.open) : null, sub: "Waiting to be paid" },
          { label: "Paid links", tone: "mint", icon: CircleCheck, value: stats ? String(stats.paid) : null, sub: stats ? `of ${stats.total} links${stats.capped ? " (latest 100)" : ""}` : undefined },
          { label: "Collected by link", tone: "blue", icon: Wallet, value: stats ? money(stats.collected, stats.currency) : null, sub: "Successful link payments" },
        ]}
      />

      <Card className="pt-3">
        <div className="flex flex-col gap-3 px-5 pb-2 pt-3 sm:flex-row sm:items-center">
          <h2 className="mr-auto px-2 text-[22px] font-medium tracking-[-0.02em] text-ink">Links</h2>
          <Select label="Status" value={status} onChange={setStatus} options={FILTERS} tone="paper" className="w-full sm:w-44" />
          <label className="relative w-full sm:w-72">
            <Search size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-4" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Code, ID or description" className={cx(inputClass, "bg-paper pl-10")} aria-label="Search links" />
          </label>
        </div>

        {rows === null ? (
          <div className="space-y-2 p-5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : rows.length === 0 ? (
          <div className="px-6 pb-14 pt-8 text-center">
            <span className="mx-auto grid size-16 place-items-center rounded-full bg-ice text-navy-900">
              <Link2 size={26} />
            </span>
            <p className="mt-4 text-[18px] font-medium text-ink">{status || query ? "No links match" : "Create your first payment link"}</p>
            <p className="mx-auto mt-1.5 max-w-[420px] text-[14.5px] text-ink-3">Send a link, your customer approves on their phone, and the money shows up in Payments.</p>
            {!status && !query && (
              <Button className="mt-5" onClick={() => setCreating(true)}>
                <Plus size={16} /> Create a link
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto px-3 pb-3">
            <table className="w-full min-w-[820px] border-separate border-spacing-0 text-left text-[14.5px]">
              <thead>
                <tr className="text-[13.5px] text-ink-3">
                  <th className="border-b border-line py-3.5 pl-5 font-normal">Link</th>
                  <th className="border-b border-line px-3 font-normal">Amount</th>
                  <th className="border-b border-line px-3 font-normal">Profile</th>
                  <th className="border-b border-line px-3 font-normal">Status</th>
                  <th className="border-b border-line px-3 font-normal">Created</th>
                  <th className="border-b border-line pr-4" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => {
                  const cell = cx("border-b border-line/60 transition-colors group-hover:bg-[#f6fde0]");
                  const [tone, label] = STATUS[l.status];
                  return (
                    <tr key={l.id} className="group">
                      <td className={cx("py-3.5 pl-5 pr-3", cell)}>
                        <div className="font-medium text-ink">{l.description || "Payment link"}</div>
                        <div className="mt-0.5 font-mono text-[12.5px] text-ink-3">/pay/{l.short_code}</div>
                      </td>
                      <td className={cx("px-3 tnum", cell)}>
                        {l.allow_custom_amount ? (
                          <span className="text-ink-2">
                            {money(l.min_amount ?? 0, l.currency)} to {money(l.max_amount ?? 0, l.currency)}
                          </span>
                        ) : (
                          <span className="font-medium text-ink">{money(l.amount ?? 0, l.currency)}</span>
                        )}
                        {l.amount_paid !== null && <div className="text-[12.5px] text-good">Paid {money(l.amount_paid, l.currency)}</div>}
                      </td>
                      <td className={cx("px-3 text-ink-2", cell)}>{l.profile?.name ?? "Default"}</td>
                      <td className={cx("px-3", cell)}>
                        <Pill tone={tone} icon>
                          {label}
                        </Pill>
                      </td>
                      <td className={cx("whitespace-nowrap px-3 text-ink-2", cell)}>{dateTime(l.created)}</td>
                      <td className={cx("pr-3", cell)}>
                        <LinkActions link={l} onCancel={() => cancel(l)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <LinkKeyCard />

      {creating && (
        <NewLinkModal
          onClose={() => setCreating(false)}
          onCreated={(l) => {
            setCreating(false);
            setCreated(l);
            reload();
          }}
        />
      )}
      {created && <CreatedModal link={created} onClose={() => setCreated(null)} />}
    </>
  );
}

function shareText(l: CheckoutLink) {
  const amt = l.allow_custom_amount ? "" : ` ${money(l.amount ?? 0, l.currency)}`;
  return `Pay${amt}${l.description ? ` for ${l.description}` : ""}: ${l.url}`;
}

function LinkActions({ link, onCancel }: { link: CheckoutLink; onCancel: () => void }) {
  const [copied, setCopied] = useState(false);
  const open = link.status === "pending" || link.status === "active";
  const btn = "grid size-9 place-items-center rounded-full text-ink-3 transition hover:bg-white hover:text-ink";
  return (
    <div className="flex justify-end gap-0.5">
      <button
        className={btn}
        title={copied ? "Copied" : "Copy link"}
        aria-label="Copy link"
        onClick={() => {
          navigator.clipboard?.writeText(link.url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        <Copy size={16} className={copied ? "text-good" : undefined} />
      </button>
      <a className={btn} href={`https://wa.me/?text=${encodeURIComponent(shareText(link))}`} target="_blank" rel="noreferrer" title="Share on WhatsApp" aria-label="Share on WhatsApp">
        <MessageCircle size={16} />
      </a>
      <a className={btn} href={link.url} target="_blank" rel="noreferrer" title="Open checkout" aria-label="Open checkout">
        <ExternalLink size={16} />
      </a>
      {open && link.status === "pending" && (
        <button className={cx(btn, "hover:text-bad")} onClick={onCancel} title="Cancel link" aria-label="Cancel link">
          <Trash2 size={16} />
        </button>
      )}
    </div>
  );
}

const EXPIRY = [
  { value: 3600, label: "1 hour" },
  { value: 7200, label: "2 hours" },
  { value: 21600, label: "6 hours" },
  { value: 43200, label: "12 hours" },
  { value: 86400, label: "1 day" },
  { value: 259200, label: "3 days" },
  { value: 604800, label: "7 days" },
];

const FIELD_TYPES = [
  { value: "text", label: "Short text" },
  { value: "textarea", label: "Long text" },
  { value: "phone", label: "Phone" },
  { value: "email", label: "Email" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date" },
];

function NewLinkModal({ onClose, onCreated }: { onClose: () => void; onCreated: (l: CheckoutLink) => void }) {
  const { project, env } = useDashboard();
  const profiles = useApi<{ data: PaymentProfile[] }>(`/dashboard/projects/${project!.id}/profiles`).data?.data ?? [];
  const [profileId, setProfileId] = useState("");
  const [custom, setCustom] = useState(false);
  const [amount, setAmount] = useState("");
  const [min, setMin] = useState("1000");
  const [max, setMax] = useState("");
  const [description, setDescription] = useState("");
  const [expires, setExpires] = useState(86400);
  const [fields, setFields] = useState<CustomField[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ link: CheckoutLink }>(`/dashboard/projects/${project!.id}/links`, {
        method: "POST",
        query: { environment: env },
        body: {
          profile_id: profileId || undefined,
          allow_custom_amount: custom,
          amount: amount ? Number(amount) : undefined,
          min_amount: custom ? Number(min) : undefined,
          max_amount: custom ? Number(max) : undefined,
          description: description || undefined,
          expires_in: expires,
          custom_fields: fields.filter((f) => f.label.trim()).map((f, i) => ({ ...f, key: f.key || `field_${i + 1}` })),
        },
      });
      onCreated(r.link);
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : "Could not create the link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title="New payment link"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy || (!custom && !amount) || (custom && !max)}>
            {busy ? "Creating…" : "Create link"}
          </Button>
        </>
      }
    >
      <div className="max-h-[62vh] space-y-4 overflow-y-auto pr-1">
        <Field label="Payment profile" hint="Branding, language and where customers go after paying.">
          <Select
            label="Payment profile"
            value={profileId}
            onChange={setProfileId}
            options={[{ value: "", label: profiles.find((p) => p.is_default)?.name ? `${profiles.find((p) => p.is_default)!.name} (default)` : "Default" }, ...profiles.filter((p) => !p.is_default).map((p) => ({ value: p.id, label: p.name }))]}
          />
        </Field>

        <label className="flex items-center justify-between gap-4 rounded-[18px] bg-paper p-4">
          <span>
            <span className="block text-[14px] font-medium text-ink">Customer chooses the amount</span>
            <span className="text-[13px] text-ink-3">For donations, tips or top-ups.</span>
          </span>
          <Toggle on={custom} onChange={setCustom} label="Customer chooses the amount" />
        </label>

        {custom ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Minimum (TZS)">
              <input className={inputClass} inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} />
            </Field>
            <Field label="Maximum (TZS)">
              <input className={inputClass} inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} placeholder="500000" />
            </Field>
          </div>
        ) : (
          <Field label="Amount (TZS)" hint="At least TZS 500.">
            <input className={inputClass} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="25000" autoFocus />
          </Field>
        )}

        <Field label="Description" hint="Shown to the customer on the checkout page.">
          <textarea className={cx(inputClass, "h-auto rounded-[18px] py-3")} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Payment for…" />
        </Field>

        <Field label="Expires in">
          <Select label="Expires in" value={expires} onChange={setExpires} options={EXPIRY} />
        </Field>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[13px] font-medium text-ink">Extra questions for the customer</span>
            <button
              type="button"
              className="text-[13px] font-medium text-accent hover:underline disabled:opacity-40"
              disabled={fields.length >= 20}
              onClick={() => setFields([...fields, { key: "", label: "", type: "text", required: false }])}
            >
              + Add question
            </button>
          </div>
          <div className="space-y-2">
            {fields.map((f, i) => (
              <div key={i} className="flex items-center gap-2 rounded-[18px] bg-paper p-2">
                <input
                  className={cx(inputClass, "h-10 flex-1")}
                  placeholder="e.g. Delivery address"
                  value={f.label}
                  onChange={(e) => setFields(fields.map((x, j) => (j === i ? { ...x, label: e.target.value, key: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) } : x)))}
                />
                <Select label="Answer type" value={f.type} onChange={(v) => setFields(fields.map((x, j) => (j === i ? { ...x, type: v as CustomField["type"] } : x)))} options={FIELD_TYPES} className="w-36" />
                <label className="flex items-center gap-1.5 px-1 text-[12.5px] text-ink-2">
                  <input type="checkbox" checked={f.required} onChange={(e) => setFields(fields.map((x, j) => (j === i ? { ...x, required: e.target.checked } : x)))} /> Required
                </label>
                <button type="button" className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-white" onClick={() => setFields(fields.filter((_, j) => j !== i))} aria-label="Remove question">
                  <X size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {error && <p className="text-[13.5px] text-bad">{error}</p>}
      </div>
    </Modal>
  );
}


function CreatedModal({ link, onClose }: { link: CheckoutLink; onClose: () => void }) {
  return (
    <Modal
      title="Your link is ready"
      onClose={onClose}
      footer={
        <>
          <a href={`https://wa.me/?text=${encodeURIComponent(shareText(link))}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full bg-[#25d366] px-4 text-sm font-semibold text-white">
            <MessageCircle size={16} /> Share on WhatsApp
          </a>
          <Button onClick={onClose}>Done</Button>
        </>
      }
    >
      <p className="mb-4 text-[14.5px] text-ink-2">
        Send this link to your customer. {link.livemode ? "" : "It's a sandbox link, so no real money moves: you can approve or decline the payment on the page itself."}
      </p>
      <CopyField value={link.url} />
    </Modal>
  );
}

function LinkKeyCard() {
  const { project, env } = useDashboard();
  const { data, reload } = useApi<{ key: ApiKey | null }>(`/dashboard/projects/${project!.id}/link-key`, { environment: env });
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function regenerate() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ key: ApiKey }>(`/dashboard/projects/${project!.id}/link-key`, { method: "POST", query: { environment: env } });
      setFresh(r.key.secret ?? null);
      reload();
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : "Could not create a key.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mt-3 p-6 sm:p-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-[620px]">
          <h2 className="flex items-center gap-2 text-[20px] font-medium tracking-[-0.02em] text-ink">
            <KeyRound size={18} /> Link key
          </h2>
          <p className="mt-1.5 text-[14px] leading-relaxed text-ink-3">
            A low-privilege key that can only create and read payment links through <code className="font-mono text-[12.5px] text-ink">/v1/checkout-sessions</code>. It
            cannot see payments, balances or refunds, so it is safe for chatbots and simple integrations. Keep it on a server.
          </p>
        </div>
        <Button variant="secondary" onClick={regenerate} disabled={busy}>
          {data?.key ? "Generate new key" : "Create link key"}
        </Button>
      </div>
      <div className="mt-4">
        {fresh ? (
          <>
            <ShownOnce />
            <CopyField value={fresh} />
          </>
        ) : data?.key ? (
          <div className="rounded-full bg-paper px-5 py-3 font-mono text-[13px] text-ink-2">{data.key.redacted}</div>
        ) : (
          <p className="text-[13.5px] text-ink-3">No link key for {env === "test" ? "test" : "live"} mode yet.</p>
        )}
        {data?.key && !fresh && <p className="mt-2 text-[12.5px] text-ink-3">Generating a new key revokes this one immediately.</p>}
        {error && <p className="mt-2 text-[13.5px] text-bad">{error}</p>}
      </div>
    </Card>
  );
}
