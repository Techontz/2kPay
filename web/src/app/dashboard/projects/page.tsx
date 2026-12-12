"use client";

import { Check, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { CopyField, Modal, ShownOnce } from "@/components/dashboard/modal";
import { PageHeader, useDashboard } from "@/components/dashboard/shell";
import { Button, Field, Pill, cx, inputClass } from "@/components/ui";
import { ApiFailure, api, type PaymentMethod, type Project } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { Select } from "@/components/select";

const LIVE: Record<Project["live_status"], [string, "neutral" | "warn" | "good" | "bad"]> = {
  sandbox: ["Sandbox", "neutral"],
  requested: ["Production requested", "warn"],
  approved: ["Live approved", "good"],
  suspended: ["Suspended", "bad"],
};

const PROJECT_TONES = ["bg-white", "bg-[#c4e9ee]", "bg-[#dcf6e4]", "bg-[#ffe9d6]"];

export default function ProjectsPage() {
  const { projects, project, setProjectId, reload } = useDashboard();
  const [creating, setCreating] = useState(() => new URLSearchParams(window.location.search).has("new"));
  const [keys, setKeys] = useState<{ secret: string; publishable: string } | null>(null);

  return (
    <>
      <PageHeader
        title="Projects"
        description="Each app, website or till you take payments in gets its own project, keys and settings."
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus size={15} /> New project
          </Button>
        }
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {projects.map((p, i) => {
          const [label, tone] = LIVE[p.live_status];
          const current = p.id === project?.id;
          return (
            <button key={p.id} onClick={() => setProjectId(p.id)} className="text-left">
              {/* Selected project is the lime card; the others cycle through the dashboard palette */}
              <div className={cx("flex h-full min-h-[210px] flex-col rounded-[28px] p-6 transition-[filter] hover:brightness-[0.98]", current ? "bg-ice" : PROJECT_TONES[i % PROJECT_TONES.length])}>
                <div className="flex items-start justify-between gap-3">
                  <span className="grid size-12 place-items-center rounded-full bg-white text-[15px] font-semibold text-navy-950">
                    {p.name.split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase()}
                  </span>
                  {current ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-navy-950 px-3 py-1.5 text-[12px] font-medium text-ice">
                      <Check size={13} /> Selected
                    </span>
                  ) : (
                    <span className="rounded-full bg-white/70 px-3 py-1.5 text-[12px] text-navy-950/70">Switch to this</span>
                  )}
                </div>
                <h3 className="mt-5 text-[20px] font-semibold tracking-[-0.02em] text-navy-950">{p.name}</h3>
                <p className="mt-1 line-clamp-2 text-[13.5px] text-navy-950/60">{p.description ?? "No description"}</p>
                <div className="mt-auto flex items-center justify-between pt-5 text-[12.5px] text-navy-950/60">
                  <Pill tone={tone}>{label}</Pill>
                  <span className="capitalize">
                    {p.platform} · {dateTime(p.created_at)}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {creating && (
        <CreateProjectModal
          onClose={() => setCreating(false)}
          onCreated={async (p, k) => {
            setCreating(false);
            setKeys(k);
            await reload();
            setProjectId(p.id);
          }}
        />
      )}
      {keys && (
        <Modal title="Project created" onClose={() => setKeys(null)} footer={<Button onClick={() => setKeys(null)}>I have saved my keys</Button>}>
          <ShownOnce />
          <div className="space-y-4">
            <CopyField value={keys.secret} label="Test secret key (server only)" />
            <CopyField value={keys.publishable} label="Test publishable key" />
          </div>
        </Modal>
      )}
    </>
  );
}

function CreateProjectModal({ onClose, onCreated }: { onClose: () => void; onCreated: (p: Project, keys: { secret: string; publishable: string }) => void }) {
  const { user } = useDashboard();
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [form, setForm] = useState({ name: "", description: "", platform: "web", payment_methods: [] as string[] });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ payment_methods: PaymentMethod[] }>("/dashboard/catalogue").then((c) => {
      const sandbox = c.payment_methods.filter((m) => m.sandbox_available);
      setMethods(c.payment_methods);
      setForm((f) => ({ ...f, payment_methods: sandbox.map((m) => m.key) }));
    });
  }, []);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ project: Project; test_keys: { secret: string; publishable: string } }>("/dashboard/projects", {
        method: "POST",
        body: { organization_id: user.organizations[0]?.id, name: form.name, description: form.description || undefined, platform: form.platform, payment_methods: form.payment_methods },
      });
      onCreated(r.project, r.test_keys);
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : "Could not create the project.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title="New project"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !form.name.trim()}>{busy ? "Creating…" : "Create project"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Project name">
          <input className={inputClass} placeholder="My online shop" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
        </Field>
        <Field label="Where will you take payments?">
          <Select
            label="Where will you take payments?"
            value={form.platform}
            onChange={(v) => setForm({ ...form, platform: v })}
            options={[
              { value: "web", label: "Website" },
              { value: "mobile", label: "Mobile app" },
              { value: "pos", label: "In store" },
              { value: "erp", label: "ERP or accounting system" },
              { value: "other", label: "Something else" },
            ]}
          />
        </Field>
        <div>
          <div className="mb-2 text-[13px] font-medium text-ink">Payment methods</div>
          <div className="max-h-48 divide-y divide-line-2 overflow-y-auto rounded-[10px] border border-line">
            {methods.map((m) => (
              <label key={m.key} className={cx("flex items-center justify-between px-3 py-2.5 text-[13px]", !m.sandbox_available && "opacity-60")}>
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    disabled={!m.sandbox_available}
                    checked={form.payment_methods.includes(m.key)}
                    onChange={(e) =>
                      setForm({ ...form, payment_methods: e.target.checked ? [...form.payment_methods, m.key] : form.payment_methods.filter((k) => k !== m.key) })
                    }
                    className="size-4 accent-navy-900"
                  />
                  {m.name}
                </span>
                <Pill tone={m.sandbox_available ? "info" : "neutral"}>{m.sandbox_available ? "Sandbox" : "Coming soon"}</Pill>
              </label>
            ))}
          </div>
        </div>
        {error && <p className="text-[13px] text-bad">{error}</p>}
      </div>
    </Modal>
  );
}
