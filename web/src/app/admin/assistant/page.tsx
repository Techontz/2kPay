"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { AdminHeader } from "@/components/admin/shell";
import { Skeleton } from "@/components/dashboard/shell";
import { Button, Card, Field, Pill, Toggle, inputClass } from "@/components/ui";
import { ApiFailure, api } from "@/lib/api";
import { useApi } from "@/lib/use-api";

type Entry = { id: number; title: string; content: string; audience: "everyone" | "merchants" | "developers"; is_active: boolean; sort: number; updated_at: string };
type Settings = { assistant_enabled: boolean; assistant_instructions: string; support_email: string; support_whatsapp: string };

const errMsg = (e: unknown) => (e instanceof ApiFailure ? e.message : "Could not save. Try again.");
const AUDIENCES = [
  ["everyone", "Everyone"],
  ["merchants", "Merchants"],
  ["developers", "Developers"],
] as const;

/**
 * Staff "train" the support assistant here: every active entry is given to the assistant as 2kPay's own
 * knowledge, alongside the live catalogue of methods and statuses. Changes apply within about a minute.
 */
export default function AssistantAdminPage() {
  const { data, reload } = useApi<{ data: Entry[] }>("/admin/assistant/knowledge");
  const [adding, setAdding] = useState(false);

  return (
    <>
      <AdminHeader
        title="AI assistant"
        description="What the floating Ask AI assistant knows. It answers only from these entries and the live list of payment methods and their real status."
        actions={<Button onClick={() => setAdding(true)}><Plus size={16} /> Add knowledge</Button>}
      />
      <div className="grid items-start gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          {adding && <EntryEditor onDone={() => { setAdding(false); reload(); }} onCancel={() => setAdding(false)} />}
          {!data ? (
            <Skeleton className="h-40 w-full rounded-[28px]" />
          ) : data.data.length === 0 && !adding ? (
            <Card className="px-6 py-14 text-center text-[15px] text-ink-3">No knowledge yet. Add the answers your customers ask for most.</Card>
          ) : (
            data.data.map((e) => <EntryCard key={e.id} entry={e} onChange={reload} />)
          )}
        </div>
        <SettingsCard />
      </div>
    </>
  );
}

function EntryCard({ entry, onChange }: { entry: Entry; onChange: () => void }) {
  const [editing, setEditing] = useState(false);
  if (editing) return <EntryEditor entry={entry} onDone={() => { setEditing(false); onChange(); }} onCancel={() => setEditing(false)} />;

  const toggle = async (v: boolean) => {
    await api(`/admin/assistant/knowledge/${entry.id}`, { method: "PATCH", body: { is_active: v } });
    onChange();
  };
  const remove = async () => {
    if (!confirm(`Delete "${entry.title}"? The assistant will stop using it.`)) return;
    await api(`/admin/assistant/knowledge/${entry.id}`, { method: "DELETE" });
    onChange();
  };

  return (
    <Card className={`p-5 ${entry.is_active ? "" : "opacity-60"}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[16.5px] font-medium text-ink">{entry.title}</h3>
            <Pill tone="neutral">{AUDIENCES.find((a) => a[0] === entry.audience)?.[1]}</Pill>
            {!entry.is_active && <Pill tone="warn">Not used</Pill>}
          </div>
          <p className="mt-2 line-clamp-3 whitespace-pre-line text-[14px] leading-relaxed text-ink-2">{entry.content}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Toggle on={entry.is_active} onChange={toggle} label={entry.is_active ? "Used by the assistant" : "Not used"} />
          <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>Edit</Button>
          <button type="button" onClick={remove} aria-label="Delete" className="grid size-9 place-items-center rounded-full text-bad hover:bg-bad-soft"><Trash2 size={16} /></button>
        </div>
      </div>
    </Card>
  );
}

function EntryEditor({ entry, onDone, onCancel }: { entry?: Entry; onDone: () => void; onCancel: () => void }) {
  const [title, setTitle] = useState(entry?.title ?? "");
  const [content, setContent] = useState(entry?.content ?? "");
  const [audience, setAudience] = useState<Entry["audience"]>(entry?.audience ?? "everyone");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(entry ? `/admin/assistant/knowledge/${entry.id}` : "/admin/assistant/knowledge", {
        method: entry ? "PATCH" : "POST",
        body: { title: title.trim(), content: content.trim(), audience },
      });
      onDone();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5 ring-2 ring-navy-950/10">
      <form onSubmit={save} className="space-y-4">
        <Field label="Topic">
          <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={160} placeholder="e.g. How long does verification take?" />
        </Field>
        <Field label="What the assistant should know" hint="Write it as facts and steps. Only include what is true today. The assistant will not go beyond it.">
          <textarea className={`${inputClass} min-h-[160px] rounded-[20px] py-3`} value={content} onChange={(e) => setContent(e.target.value)} required maxLength={6000} />
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13.5px] text-ink-2">For</span>
          {AUDIENCES.map(([v, l]) => (
            <button key={v} type="button" onClick={() => setAudience(v)} className={`h-9 rounded-full px-4 text-[13.5px] font-medium ${audience === v ? "bg-navy-950 text-white" : "bg-paper text-ink-2"}`}>
              {l}
            </button>
          ))}
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
            <Button type="submit" disabled={busy}>{entry ? "Save changes" : "Add to assistant"}</Button>
          </div>
        </div>
        {error && <p className="text-[13.5px] text-bad">{error}</p>}
      </form>
    </Card>
  );
}

function SettingsCard() {
  const { data, reload } = useApi<Settings>("/admin/site-settings");
  return (
    <Card className="p-6">
      <h2 className="text-[20px] font-medium tracking-[-0.02em] text-ink">Assistant settings</h2>
      {!data ? <Skeleton className="mt-5 h-60 w-full rounded-[22px]" /> : <SettingsForm initial={data} onSaved={reload} />}
    </Card>
  );
}

function SettingsForm({ initial, onSaved }: { initial: Settings; onSaved: () => void }) {
  const [enabled, setEnabled] = useState(initial.assistant_enabled);
  const [instructions, setInstructions] = useState(initial.assistant_instructions ?? "");
  const [email, setEmail] = useState(initial.support_email ?? "");
  const [whatsapp, setWhatsapp] = useState(initial.support_whatsapp ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await api("/admin/site-settings", {
        method: "PATCH",
        body: { assistant_enabled: enabled, assistant_instructions: instructions, support_email: email || null, support_whatsapp: whatsapp || null },
      });
      setMsg({ ok: true, text: "Saved. The assistant uses it within a minute." });
      onSaved();
    } catch (err) {
      setMsg({ ok: false, text: errMsg(err) });
    }
  }

  return (
    <form onSubmit={save} className="mt-5 space-y-4">
      <div className="flex items-center justify-between rounded-[18px] bg-paper px-4 py-3">
        <span className="text-[14.5px] text-ink">Show Ask AI on the site and dashboard</span>
        <Toggle on={enabled} onChange={setEnabled} label="Assistant enabled" />
      </div>
      <Field label="Extra guidance" hint="Tone, policies or things to always mention. Applied on top of the built-in safety rules.">
        <textarea className={`${inputClass} min-h-[110px] rounded-[20px] py-3`} value={instructions} onChange={(e) => setInstructions(e.target.value)} maxLength={4000} placeholder="e.g. Mention that support replies within one working day." />
      </Field>
      <Field label="Support email" hint="Shown as “Email us”. Leave empty to hide.">
        <input className={inputClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Support WhatsApp" hint="International format, e.g. +255 7XX XXX XXX. Leave empty to hide.">
        <input className={inputClass} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
      </Field>
      <Button type="submit" className="w-full">Save settings</Button>
      {msg && <p className={`text-[13.5px] ${msg.ok ? "text-ink-2" : "text-bad"}`}>{msg.text}</p>}
    </form>
  );
}
