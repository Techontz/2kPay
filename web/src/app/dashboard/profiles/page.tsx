"use client";

import { ImagePlus, Pencil, Plus, Star } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import { Modal } from "@/components/dashboard/modal";
import { EmptyState, PageHeader, Skeleton, useDashboard } from "@/components/dashboard/shell";
import { Select } from "@/components/select";
import { Button, Card, Field, Toggle, cx, inputClass } from "@/components/ui";
import { ApiFailure, api, upload, type PaymentProfile } from "@/lib/api";
import { useApi } from "@/lib/use-api";

export default function ProfilesPage() {
  const { project } = useDashboard();
  const { data, reload } = useApi<{ data: PaymentProfile[] }>(project ? `/dashboard/projects/${project.id}/profiles` : null);
  const [editing, setEditing] = useState<PaymentProfile | "new" | null>(null);

  if (!project) return <EmptyState title="No project selected" body="Create a project first." />;

  return (
    <>
      <PageHeader
        title="Payment profiles"
        description="Your brand on the checkout: logo, colour, language, payment methods and where customers go after paying."
        actions={
          <Button size="lg" onClick={() => setEditing("new")}>
            <Plus size={16} /> New profile
          </Button>
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {data === null && [0, 1].map((i) => <Skeleton key={i} className="h-56 rounded-[28px]" />)}
        {data?.data.map((p) => (
          <Card key={p.id} className="flex flex-col p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {p.logo_url ? (
                  <Image src={p.logo_url} alt="" width={52} height={52} unoptimized className="size-[52px] rounded-2xl object-cover ring-1 ring-line" />
                ) : (
                  <span className="grid size-[52px] place-items-center rounded-2xl text-[20px] font-semibold text-white" style={{ background: p.brand_color }}>
                    {p.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div>
                  <div className="text-[17px] font-medium text-ink">{p.name}</div>
                  <div className="text-[13px] text-ink-3">{p.website?.replace(/^https?:\/\//, "") ?? "No website"}</div>
                </div>
              </div>
              {p.is_default && (
                <span className="inline-flex items-center gap-1 rounded-full bg-ice px-2.5 py-1 text-[12px] font-medium text-navy-900">
                  <Star size={12} /> Default
                </span>
              )}
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-3 text-[13.5px]">
              <div className="rounded-[16px] bg-paper p-3">
                <dt className="text-ink-3">Brand colour</dt>
                <dd className="mt-1 flex items-center gap-2 font-mono text-ink">
                  <span className="size-4 rounded-full ring-1 ring-black/10" style={{ background: p.brand_color }} />
                  {p.brand_color}
                </dd>
              </div>
              <div className="rounded-[16px] bg-paper p-3">
                <dt className="text-ink-3">Language</dt>
                <dd className="mt-1 text-ink">{p.locale === "sw" ? "Kiswahili" : "English"}</dd>
              </div>
              <div className="rounded-[16px] bg-paper p-3">
                <dt className="text-ink-3">Methods</dt>
                <dd className="mt-1 text-ink">{p.methods.map((m) => (m === "card" ? "Card" : "Mobile money")).join(", ")}</dd>
              </div>
              <div className="rounded-[16px] bg-paper p-3">
                <dt className="text-ink-3">Email</dt>
                <dd className="mt-1 text-ink">{p.collect_email ? "Required" : "Optional"}</dd>
              </div>
            </dl>
            <div className="mt-auto pt-5">
              <Button variant="secondary" size="sm" onClick={() => setEditing(p)}>
                <Pencil size={14} /> Edit
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {editing && (
        <ProfileModal
          profile={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </>
  );
}

function ProfileModal({ profile, onClose, onSaved }: { profile: PaymentProfile | null; onClose: () => void; onSaved: () => void }) {
  const { project } = useDashboard();
  const [form, setForm] = useState({
    name: profile?.name ?? "",
    website: profile?.website ?? "",
    brand_color: profile?.brand_color ?? "#1c1c1c",
    locale: profile?.locale ?? "en",
    methods: profile?.methods ?? ["mobile_money"],
    redirect_url: profile?.redirect_url ?? "",
    collect_email: profile?.collect_email ?? false,
    is_default: profile?.is_default ?? false,
  });
  const [logo, setLogo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(profile?.logo_url ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const body = { ...form, website: form.website || null, redirect_url: form.redirect_url || null };
      const r = profile
        ? await api<{ profile: PaymentProfile }>(`/dashboard/projects/${project!.id}/profiles/${profile.id}`, { method: "PATCH", body })
        : await api<{ profile: PaymentProfile }>(`/dashboard/projects/${project!.id}/profiles`, { method: "POST", body });
      if (logo) {
        const fd = new FormData();
        fd.append("logo", logo);
        await upload(`/dashboard/projects/${project!.id}/profiles/${r.profile.id}/logo`, fd);
      }
      onSaved();
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : "Could not save the profile.");
    } finally {
      setBusy(false);
    }
  }

  const toggleMethod = (m: "mobile_money" | "card") =>
    set("methods", form.methods.includes(m) ? form.methods.filter((x) => x !== m) : [...form.methods, m]);

  return (
    <Modal
      title={profile ? "Edit profile" : "New payment profile"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy || !form.name || form.methods.length === 0}>
            {busy ? "Saving…" : profile ? "Save changes" : "Create profile"}
          </Button>
        </>
      }
    >
      <div className="max-h-[62vh] space-y-4 overflow-y-auto pr-1">
        <button type="button" onClick={() => file.current?.click()} className="flex w-full items-center gap-4 rounded-[18px] border border-dashed border-line p-4 text-left hover:bg-paper">
          {preview ? (
            <Image src={preview} alt="" width={56} height={56} unoptimized className="size-14 rounded-2xl object-cover" />
          ) : (
            <span className="grid size-14 place-items-center rounded-2xl bg-paper text-ink-3">
              <ImagePlus size={22} />
            </span>
          )}
          <span>
            <span className="block text-[14px] font-medium text-ink">{preview ? "Change logo" : "Upload logo"}</span>
            <span className="text-[12.5px] text-ink-3">PNG, JPG or WebP, up to 5 MB</span>
          </span>
        </button>
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              setLogo(f);
              setPreview(URL.createObjectURL(f));
            }
          }}
        />

        <Field label="Business name shown to customers">
          <input className={inputClass} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Kahawa Café" autoFocus />
        </Field>
        <Field label="Website" hint="Optional.">
          <input className={inputClass} value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="https://kahawa.co.tz" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Brand colour">
            <div className="flex h-11 items-center gap-2 rounded-full border border-line bg-white px-2">
              <input type="color" value={form.brand_color} onChange={(e) => set("brand_color", e.target.value)} className="size-8 cursor-pointer rounded-full border-0 bg-transparent" aria-label="Pick brand colour" />
              <input className="min-w-0 flex-1 bg-transparent font-mono text-[14px] outline-none" value={form.brand_color} onChange={(e) => set("brand_color", e.target.value)} maxLength={7} />
            </div>
          </Field>
          <Field label="Checkout language">
            <Select label="Checkout language" value={form.locale} onChange={(v) => set("locale", v as "en" | "sw")} options={[{ value: "en", label: "English" }, { value: "sw", label: "Kiswahili" }]} />
          </Field>
        </div>
        <Field label="Payment methods">
          <div className="flex gap-2">
            {(["mobile_money", "card"] as const).map((m) => (
              <button
                type="button"
                key={m}
                onClick={() => toggleMethod(m)}
                aria-pressed={form.methods.includes(m)}
                className={cx("rounded-full px-4 py-2.5 text-[14px] font-medium", form.methods.includes(m) ? "bg-navy-900 text-white" : "bg-paper text-ink-2")}
              >
                {m === "card" ? "Card" : "Mobile money"}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Redirect after payment" hint="Optional. Customers are sent here a few seconds after paying.">
          <input className={inputClass} value={form.redirect_url} onChange={(e) => set("redirect_url", e.target.value)} placeholder="https://kahawa.co.tz/thank-you" />
        </Field>
        <label className="flex items-center justify-between gap-4 rounded-[18px] bg-paper p-4">
          <span>
            <span className="block text-[14px] font-medium text-ink">Require email</span>
            <span className="text-[13px] text-ink-3">Ask every customer for an email address.</span>
          </span>
          <Toggle on={form.collect_email} onChange={(v) => set("collect_email", v)} label="Require email" />
        </label>
        {!profile?.is_default && (
          <label className="flex items-center justify-between gap-4 rounded-[18px] bg-paper p-4">
            <span>
              <span className="block text-[14px] font-medium text-ink">Make default</span>
              <span className="text-[13px] text-ink-3">Used when a link or checkout doesn&apos;t name a profile.</span>
            </span>
            <Toggle on={form.is_default} onChange={(v) => set("is_default", v)} label="Make default" />
          </label>
        )}
        {error && <p className="text-[13.5px] text-bad">{error}</p>}
      </div>
    </Modal>
  );
}
