"use client";

import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { AdminHeader } from "@/components/admin/shell";
import { Skeleton } from "@/components/dashboard/shell";
import { Button, Card, Field, Toggle, inputClass } from "@/components/ui";
import { ApiFailure, api, upload } from "@/lib/api";
import { useApi } from "@/lib/use-api";

type Partner = { id: number; name: string; url: string | null; logo_url: string | null; sort: number; is_active: boolean };
type Settings = { stats_base_businesses: number; stats_base_payments: number };

const errMsg = (e: unknown) => (e instanceof ApiFailure ? e.message : "Could not save. Try again.");

/** Staff-only: what the homepage "we work with" strip and stats line show. */
export default function SitePage() {
  return (
    <>
      <AdminHeader title="Homepage" description="Partners in the scrolling strip and the starting numbers for the stats line. Changes show on the site within a few minutes." />
      <div className="grid items-start gap-4 xl:grid-cols-[1fr_380px]">
        <Partners />
        <StatsSettings />
      </div>
    </>
  );
}

function Partners() {
  const { data, reload } = useApi<{ data: Partner[] }>("/admin/partners");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/admin/partners", { method: "POST", body: { name: name.trim(), url: url.trim() || null } });
      setName("");
      setUrl("");
      reload();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const rows = data?.data ?? [];

  async function move(i: number, dir: -1 | 1) {
    const a = rows[i];
    const b = rows[i + dir];
    if (!a || !b) return;
    // Give every row a distinct position, then swap the two.
    const order = rows.map((r) => r.id);
    [order[i], order[i + dir]] = [order[i + dir], order[i]];
    await Promise.all(order.map((id, n) => api(`/admin/partners/${id}`, { method: "PATCH", body: { sort: n + 1 } })));
    reload();
  }

  return (
    <Card className="p-6">
      <h2 className="text-[20px] font-medium tracking-[-0.02em] text-ink">Partners</h2>
      <p className="mt-1 text-[14px] text-ink-3">Only list businesses that have agreed to appear. Upload a square or wide logo (PNG, JPG or WebP, up to 2 MB). Without a logo the name is shown.</p>

      <form onSubmit={add} className="mt-5 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input className={inputClass} placeholder="Business name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
        <input className={inputClass} placeholder="Website (optional), https://..." value={url} onChange={(e) => setUrl(e.target.value)} type="url" />
        <Button type="submit" disabled={busy || !name.trim()}><Plus size={16} /> Add partner</Button>
      </form>
      {error && <p className="mt-2 text-[13.5px] text-bad">{error}</p>}

      <div className="mt-6 space-y-2">
        {!data ? (
          <Skeleton className="h-24 w-full rounded-[22px]" />
        ) : rows.length === 0 ? (
          <p className="rounded-[22px] bg-paper px-5 py-10 text-center text-[14.5px] text-ink-3">No partners yet. The strip shows the payment networks until you add one.</p>
        ) : (
          rows.map((p, i) => <PartnerRow key={p.id} p={p} first={i === 0} last={i === rows.length - 1} onMove={(d) => move(i, d)} onChange={reload} />)
        )}
      </div>
    </Card>
  );
}

function PartnerRow({ p, first, last, onMove, onChange }: { p: Partner; first: boolean; last: boolean; onMove: (d: -1 | 1) => void; onChange: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(p.name);
  const [url, setUrl] = useState(p.url ?? "");
  const [error, setError] = useState<string | null>(null);
  const dirty = name !== p.name || url !== (p.url ?? "");

  async function run(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
      onChange();
    } catch (e) {
      setError(errMsg(e));
    }
  }

  const save = () => run(() => api(`/admin/partners/${p.id}`, { method: "PATCH", body: { name: name.trim(), url: url.trim() || null } }));
  const toggle = (v: boolean) => run(() => api(`/admin/partners/${p.id}`, { method: "PATCH", body: { is_active: v } }));
  const remove = () => confirm(`Remove ${p.name} from the homepage? This deletes it and its logo.`) && run(() => api(`/admin/partners/${p.id}`, { method: "DELETE" }));
  const pick = (f: File | undefined) => {
    if (!f) return;
    const fd = new FormData();
    fd.append("logo", f);
    run(() => upload(`/admin/partners/${p.id}/logo`, fd));
  };

  return (
    <div className="rounded-[22px] bg-paper p-3">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => file.current?.click()} title="Upload logo" className="group relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-white">
          {p.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.logo_url} alt="" className="h-[60%] w-[72%] object-contain" />
          ) : (
            <ImagePlus size={20} className="text-ink-4" />
          )}
          <span className="absolute inset-0 grid place-items-center bg-navy-950/60 text-[11px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">Logo</span>
        </button>
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />

        <div className="grid min-w-[200px] flex-1 gap-2 sm:grid-cols-2">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" maxLength={80} />
          <input className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Website" placeholder="https://..." type="url" />
        </div>

        <div className="flex items-center gap-1.5">
          {dirty && <Button size="sm" onClick={save}>Save</Button>}
          <Toggle on={p.is_active} onChange={toggle} label={p.is_active ? "Shown on homepage" : "Hidden"} />
          <button type="button" onClick={() => onMove(-1)} disabled={first} aria-label="Move up" className="grid size-9 place-items-center rounded-full text-ink-3 hover:bg-white disabled:opacity-30"><ArrowUp size={16} /></button>
          <button type="button" onClick={() => onMove(1)} disabled={last} aria-label="Move down" className="grid size-9 place-items-center rounded-full text-ink-3 hover:bg-white disabled:opacity-30"><ArrowDown size={16} /></button>
          <button type="button" onClick={remove} aria-label="Remove" className="grid size-9 place-items-center rounded-full text-bad hover:bg-bad-soft"><Trash2 size={16} /></button>
        </div>
      </div>
      {!p.is_active && <p className="mt-2 pl-[76px] text-[12.5px] text-ink-4">Hidden from the homepage</p>}
      {error && <p className="mt-2 pl-[76px] text-[13px] text-bad">{error}</p>}
    </div>
  );
}

function StatsSettings() {
  const { data, reload } = useApi<Settings>("/admin/site-settings");
  const { data: live, reload: reloadLive } = useApi<{ businesses: number; payments: number }>("/public/stats");

  return (
    <Card className="p-6">
      <h2 className="text-[20px] font-medium tracking-[-0.02em] text-ink">Stats line</h2>
      <p className="mt-1 text-[14px] text-ink-3">The homepage shows these starting numbers plus every real sign-up and successful payment.</p>
      {!data ? (
        <Skeleton className="mt-5 h-40 w-full rounded-[22px]" />
      ) : (
        <StatsForm
          initial={data}
          onSaved={() => {
            reload();
            reloadLive();
          }}
        />
      )}
      {live && (
        <div className="mt-5 rounded-[18px] bg-paper p-4 text-[13.5px] text-ink-2">
          Showing now: <b className="text-ink">{live.businesses.toLocaleString("en-US")}+</b> businesses and <b className="text-ink">{live.payments.toLocaleString("en-US")}</b> payments.
        </div>
      )}
    </Card>
  );
}

function StatsForm({ initial, onSaved }: { initial: Settings; onSaved: () => void }) {
  const [biz, setBiz] = useState(String(initial.stats_base_businesses));
  const [pay, setPay] = useState(String(initial.stats_base_payments));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await api("/admin/site-settings", { method: "PATCH", body: { stats_base_businesses: Number(biz), stats_base_payments: Number(pay) } });
      setMsg({ ok: true, text: "Saved. The homepage shows the new numbers now." });
      onSaved();
    } catch (e) {
      setMsg({ ok: false, text: errMsg(e) });
    }
  }

  return (
    <form onSubmit={save} className="mt-5 space-y-4">
      <Field label="Businesses start at">
        <input className={inputClass} type="number" min={0} value={biz} onChange={(e) => setBiz(e.target.value)} required />
      </Field>
      <Field label="Payments start at">
        <input className={inputClass} type="number" min={0} value={pay} onChange={(e) => setPay(e.target.value)} required />
      </Field>
      <Button type="submit" className="w-full">Save numbers</Button>
      {msg && <p className={`text-[13.5px] ${msg.ok ? "text-ink-2" : "text-bad"}`}>{msg.text}</p>}
    </form>
  );
}
