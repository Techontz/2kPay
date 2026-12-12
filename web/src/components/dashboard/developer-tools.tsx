"use client";

import { Activity, AlertTriangle, Ban, CircleCheck, Gauge, KeyRound, Lock, Plus, RotateCw, Send, Smartphone, Trash2, Webhook as WebhookIcon } from "lucide-react";
import { StatCards } from "@/components/dashboard/stat-cards";
import { useCallback, useEffect, useState } from "react";
import { CopyField, Modal, ShownOnce } from "@/components/dashboard/modal";
import { EmptyState, Skeleton, useDashboard } from "@/components/dashboard/shell";
import { Button, Card, Field, Pill, cx, inputClass } from "@/components/ui";
import { ApiFailure, api, type ApiKey, type Delivery, type RequestLog, type Webhook } from "@/lib/api";
import { dateTime, relative } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { Select } from "@/components/select";

/* ------------------------------------------------------------------ API keys */

export function KeysTab() {
  const { project } = useDashboard();
  const [keys, setKeys] = useState<(ApiKey & { expired: boolean })[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [revealed, setRevealed] = useState<ApiKey | null>(null);
  const [rotating, setRotating] = useState<ApiKey | null>(null);
  const [revoking, setRevoking] = useState<ApiKey | null>(null);

  const load = useCallback(
    () =>
      api<{ data: ApiKey[] }>(`/dashboard/projects/${project!.id}/keys`).then((r) => {
        const now = Date.now();
        setKeys(r.data.map((k) => ({ ...k, expired: !!k.expires_at && Date.parse(k.expires_at) < now })));
      }),
    [project],
  );
  useEffect(() => {
    load();
  }, [load]);

  const activeKeys = keys?.filter((k) => !k.revoked_at && !k.expired) ?? null;
  return (
    <>
      <StatCards
        items={[
          { label: "Active keys", tone: "lime", icon: KeyRound, value: activeKeys ? String(activeKeys.length) : null, sub: "Usable right now" },
          { label: "Secret keys", tone: "dark", icon: Lock, value: activeKeys ? String(activeKeys.filter((k) => k.type === "secret").length) : null, sub: "Server only, never in apps" },
          { label: "Publishable keys", tone: "blue", icon: Smartphone, value: activeKeys ? String(activeKeys.filter((k) => k.type === "publishable").length) : null, sub: "Safe in apps and browsers" },
          { label: "Revoked or expired", tone: "white", icon: Ban, value: keys && activeKeys ? String(keys.length - activeKeys.length) : null, sub: "No longer accepted" },
        ]}
      />
      <div className="mb-4 flex items-center justify-between gap-4">
        <p className="max-w-[560px] text-[14px] text-ink-2">
          Use secret keys on your server only. Publishable keys are safe in apps and browsers and cannot move money on their own.
        </p>
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus size={15} /> Create key
        </Button>
      </div>
      <Card>
        {keys === null ? (
          <div className="space-y-2 p-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[14px]">
              <thead>
                <tr className="border-b border-line text-[12px] text-ink-3">
                  <th className="py-3 pl-5 pr-3 font-medium">Name</th>
                  <th className="px-3 py-3 font-medium">Key</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Last used</th>
                  <th className="px-3 py-3 font-medium">Created</th>
                  <th className="py-3 pl-3 pr-5" />
                </tr>
              </thead>
              <tbody>
                {keys.map((k) => {
                  const expired = k.expired;
                  return (
                    <tr key={k.id} className={cx("border-b border-line-2 last:border-0", (k.revoked_at || expired) && "text-ink-4")}>
                      <td className="py-3 pl-5 pr-3">
                        <div className="font-medium text-ink">{k.name ?? (k.type === "secret" ? "Secret key" : "Publishable key")}</div>
                        <div className="text-[12px] text-ink-3">
                          {k.type === "secret" ? "Secret" : "Publishable"} · {k.environment === "test" ? "Test" : "Live"}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[12.5px] text-ink-2">{k.redacted}</td>
                      <td className="px-3 py-3">
                        {k.revoked_at ? (
                          <Pill>Revoked</Pill>
                        ) : expired ? (
                          <Pill>Expired</Pill>
                        ) : k.expires_at ? (
                          <Pill tone="warn">Expires {dateTime(k.expires_at)}</Pill>
                        ) : (
                          <Pill tone="good">Active</Pill>
                        )}
                      </td>
                      <td className="px-3 py-3 text-ink-3">{relative(k.last_used_at)}</td>
                      <td className="px-3 py-3 text-ink-3 tnum">{dateTime(k.created_at)}</td>
                      <td className="py-3 pl-3 pr-5 text-right">
                        {!k.revoked_at && !expired && (
                          <div className="flex justify-end gap-1">
                            {!k.expires_at && (
                              <Button size="sm" variant="ghost" onClick={() => setRotating(k)}>
                                <RotateCw size={14} /> Rotate
                              </Button>
                            )}
                            <Button size="sm" variant="ghost" onClick={() => setRevoking(k)} className="hover:text-bad">
                              <Ban size={14} /> Revoke
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {creating && (
        <CreateKeyModal
          onClose={() => setCreating(false)}
          onCreated={(k) => {
            setCreating(false);
            setRevealed(k);
            load();
          }}
        />
      )}
      {rotating && (
        <RotateModal
          apiKey={rotating}
          onClose={() => setRotating(null)}
          onRotated={(k) => {
            setRotating(null);
            setRevealed(k);
            load();
          }}
        />
      )}
      {revoking && (
        <ConfirmModal
          title="Revoke key"
          body={`Requests using ${revoking.redacted} will be rejected immediately. This cannot be undone.`}
          action="Revoke key"
          onClose={() => setRevoking(null)}
          onConfirm={async () => {
            await api(`/dashboard/projects/${project!.id}/keys/${revoking.id}/revoke`, { method: "POST" });
            setRevoking(null);
            load();
          }}
        />
      )}
      {revealed?.secret && (
        <Modal title="Your new key" onClose={() => setRevealed(null)} footer={<Button onClick={() => setRevealed(null)}>Done</Button>}>
          {revealed.type === "secret" && <ShownOnce />}
          <CopyField value={revealed.secret} label={revealed.type === "secret" ? "Secret key" : "Publishable key"} />
        </Modal>
      )}
    </>
  );
}

function CreateKeyModal({ onClose, onCreated }: { onClose: () => void; onCreated: (k: ApiKey) => void }) {
  const { project } = useDashboard();
  const [type, setType] = useState<"secret" | "publishable">("secret");
  const [environment, setEnvironment] = useState<"test" | "live">("test");
  const [name, setName] = useState("");
  const [ips, setIps] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const liveAllowed = project?.live_status === "approved";

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const ip_allowlist = ips.split(/[\s,]+/).filter(Boolean);
      const r = await api<{ key: ApiKey }>(`/dashboard/projects/${project!.id}/keys`, {
        method: "POST",
        body: { type, environment, name: name || undefined, ...(ip_allowlist.length ? { ip_allowlist } : {}) },
      });
      onCreated(r.key);
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : "Could not create the key.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Create API key"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>{busy ? "Creating…" : "Create key"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name" hint="So you can tell keys apart, for example Production server.">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            <Select
              label="Type"
              value={type}
              onChange={setType}
              options={[
                { value: "secret", label: "Secret" },
                { value: "publishable", label: "Publishable" },
              ]}
            />
          </Field>
          <Field label="Mode">
            <Select
              label="Mode"
              value={environment}
              onChange={setEnvironment}
              options={[
                { value: "test", label: "Test" },
                { value: "live", label: "Live", hint: liveAllowed ? undefined : "needs approval", disabled: !liveAllowed },
              ]}
            />
          </Field>
        </div>
        {type === "secret" && (
          <Field label="Allowed IP addresses" hint="Optional. Leave empty to allow any address.">
            <input className={inputClass} placeholder="203.0.113.10, 203.0.113.11" value={ips} onChange={(e) => setIps(e.target.value)} />
          </Field>
        )}
        {error && <p className="text-[13px] text-bad">{error}</p>}
      </div>
    </Modal>
  );
}

function RotateModal({ apiKey, onClose, onRotated }: { apiKey: ApiKey; onClose: () => void; onRotated: (k: ApiKey) => void }) {
  const { project } = useDashboard();
  const [grace, setGrace] = useState(24);
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title="Rotate key"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const r = await api<{ key: ApiKey }>(`/dashboard/projects/${project!.id}/keys/${apiKey.id}/rotate`, { method: "POST", body: { grace_hours: grace } });
              onRotated(r.key);
            }}
          >
            {busy ? "Rotating…" : "Rotate key"}
          </Button>
        </>
      }
    >
      <p className="text-[14px] leading-relaxed text-ink-2">
        A new key replaces <span className="font-mono text-[12.5px] text-ink">{apiKey.redacted}</span>. Keep the old key working long enough to deploy the new one.
      </p>
      <div className="mt-4">
        <Field label="Old key keeps working for">
          <Select
            label="Old key keeps working for"
            value={grace}
            onChange={setGrace}
            options={[
              { value: 0, label: "Expire now" },
              { value: 1, label: "1 hour" },
              { value: 24, label: "24 hours" },
              { value: 72, label: "3 days" },
              { value: 168, label: "7 days" },
            ]}
          />
        </Field>
      </div>
    </Modal>
  );
}

function ConfirmModal({ title, body, action, onClose, onConfirm }: { title: string; body: string; action: string; onClose: () => void; onConfirm: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            className="bg-bad hover:bg-bad/90"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onConfirm().finally(() => setBusy(false));
            }}
          >
            {action}
          </Button>
        </>
      }
    >
      <p className="text-[14px] leading-relaxed text-ink-2">{body}</p>
    </Modal>
  );
}

/* ------------------------------------------------------------------ Webhooks */

const EVENT_TYPES = [
  "payment.created", "payment.succeeded", "payment.failed", "payment.canceled", "payment.expired",
  "payment.reconciliation_required", "refund.created", "refund.completed", "refund.failed",
];

export function WebhooksTab() {
  const { project, env } = useDashboard();
  const [hooks, setHooks] = useState<Webhook[] | null>(null);
  const [deliveries, setDeliveries] = useState<Delivery[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [created, setCreated] = useState<Webhook | null>(null);
  const [deleting, setDeleting] = useState<Webhook | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(
    () =>
      Promise.all([
        api<{ data: Webhook[] }>(`/dashboard/projects/${project!.id}/webhooks`),
        api<{ data: Delivery[] }>(`/dashboard/projects/${project!.id}/webhook-deliveries`),
      ]).then(([h, d]) => {
        setHooks(h.data);
        setDeliveries(d.data);
      }),
    [project],
  );
  useEffect(() => {
    load();
  }, [load]);

  const delivered = deliveries?.filter((d) => d.status === "succeeded").length ?? 0;
  const failing = deliveries?.filter((d) => d.status === "failed" || d.status === "dead").length ?? 0;
  return (
    <>
      <StatCards
        items={[
          { label: "Endpoints", tone: "lime", icon: WebhookIcon, value: hooks ? String(hooks.filter((h) => h.enabled).length) : null, sub: hooks ? `${hooks.length} in total` : undefined },
          { label: "Delivered", tone: "mint", icon: CircleCheck, value: deliveries ? String(delivered) : null, sub: "Recent deliveries answered 2xx" },
          { label: "Failing", tone: failing ? "rose" : "white", icon: AlertTriangle, value: deliveries ? String(failing) : null, sub: "Retrying or given up" },
        ]}
      />
      <div className="mb-4 flex items-center justify-between gap-4">
        <p className="max-w-[560px] text-[14px] text-ink-2">
          We send signed events to your HTTPS endpoint and retry with backoff for up to 8 attempts. Verify the <code className="font-mono text-[12.5px]">2K-Signature</code> header before trusting an event.
        </p>
        <Button size="sm" onClick={() => setAdding(true)}>
          <Plus size={15} /> Add endpoint
        </Button>
      </div>

      {notice && <p className="mb-4 rounded-[10px] bg-good-soft px-3.5 py-2.5 text-[13px] text-good">{notice}</p>}

      {hooks === null ? (
        <Skeleton className="h-24 w-full" />
      ) : hooks.length === 0 ? (
        <EmptyState icon={WebhookIcon} title="No endpoints yet" body="Add an HTTPS endpoint to be told when payments succeed, fail or are refunded." action={<Button onClick={() => setAdding(true)}><Plus size={15} /> Add endpoint</Button>} />
      ) : (
        <div className="space-y-3">
          {hooks.map((h) => (
            <Card key={h.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <div className="truncate font-mono text-[13px] text-ink">{h.url}</div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-ink-3">
                  <Pill tone={h.environment === "test" ? "warn" : "info"}>{h.environment === "test" ? "Test" : "Live"}</Pill>
                  <span>{h.events.includes("*") ? "All events" : `${h.events.length} events`}</span>
                  <span>· Added {dateTime(h.created_at)}</span>
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    await api(`/dashboard/projects/${project!.id}/webhooks/${h.id}/test`, { method: "POST" });
                    setNotice("Test event queued. Its delivery appears below.");
                    setTimeout(load, 800);
                  }}
                >
                  <Send size={14} /> Send test
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setDeleting(h)} aria-label="Delete endpoint">
                  <Trash2 size={14} />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <h2 className="mb-3 mt-10 text-[15px] font-semibold text-ink">Recent deliveries</h2>
      <Card>
        {deliveries === null ? (
          <Skeleton className="m-5 h-20" />
        ) : deliveries.length === 0 ? (
          <p className="px-5 py-10 text-center text-[14px] text-ink-3">No deliveries yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-line text-[12px] text-ink-3">
                  <th className="py-3 pl-5 pr-3 font-medium">Event</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Response</th>
                  <th className="px-3 py-3 font-medium">Attempts</th>
                  <th className="py-3 pl-3 pr-5 text-right font-medium">Time</th>
                </tr>
              </thead>
              <tbody>
                {deliveries.map((d) => (
                  <tr key={d.id} className="border-b border-line-2 last:border-0">
                    <td className="py-3 pl-5 pr-3 font-mono text-[12.5px] text-ink">{d.event_type}</td>
                    <td className="px-3 py-3">
                      <Pill tone={d.status === "succeeded" ? "good" : d.status === "dead" ? "bad" : d.status === "failed" ? "warn" : "neutral"}>
                        {d.status === "dead" ? "Gave up" : d.status === "failed" ? "Retrying" : d.status}
                      </Pill>
                    </td>
                    <td className="max-w-[240px] truncate px-3 py-3 text-ink-3" title={d.last_error ?? undefined}>
                      {d.last_response_code ?? d.last_error ?? "Pending"}
                    </td>
                    <td className="px-3 py-3 text-ink-2 tnum">{d.attempts}</td>
                    <td className="py-3 pl-3 pr-5 text-right text-ink-3 tnum">{dateTime(d.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {adding && (
        <AddWebhookModal
          defaultEnv={env}
          onClose={() => setAdding(false)}
          onCreated={(w) => {
            setAdding(false);
            setCreated(w);
            load();
          }}
        />
      )}
      {created?.secret && (
        <Modal title="Endpoint added" onClose={() => setCreated(null)} footer={<Button onClick={() => setCreated(null)}>Done</Button>}>
          <ShownOnce />
          <CopyField value={created.secret} label="Signing secret" />
        </Modal>
      )}
      {deleting && (
        <ConfirmModal
          title="Delete endpoint"
          body={`Events will no longer be sent to ${deleting.url}.`}
          action="Delete endpoint"
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await api(`/dashboard/projects/${project!.id}/webhooks/${deleting.id}`, { method: "DELETE" });
            setDeleting(null);
            load();
          }}
        />
      )}
    </>
  );
}

function AddWebhookModal({ defaultEnv, onClose, onCreated }: { defaultEnv: "test" | "live"; onClose: () => void; onCreated: (w: Webhook) => void }) {
  const { project } = useDashboard();
  const [url, setUrl] = useState("https://");
  const [all, setAll] = useState(true);
  const [events, setEvents] = useState<string[]>(["payment.succeeded", "payment.failed"]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ webhook: Webhook }>(`/dashboard/projects/${project!.id}/webhooks`, {
        method: "POST",
        body: { url, environment: defaultEnv, events: all ? ["*"] : events },
      });
      onCreated(r.webhook);
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : "Could not add the endpoint.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Add webhook endpoint"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={busy || (!all && events.length === 0)}>{busy ? "Adding…" : "Add endpoint"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Endpoint URL" hint="Must be HTTPS and publicly reachable." error={error ?? undefined}>
          <input className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} />
        </Field>
        <div>
          <div className="mb-2 text-[13px] font-medium text-ink">Events</div>
          <label className="flex items-center gap-2.5 text-[14px] text-ink">
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="size-4 accent-navy-900" /> All events, including future ones
          </label>
          {!all && (
            <div className="mt-3 grid grid-cols-1 gap-2 rounded-[10px] border border-line p-3 sm:grid-cols-2">
              {EVENT_TYPES.map((t) => (
                <label key={t} className="flex items-center gap-2 font-mono text-[12px] text-ink-2">
                  <input
                    type="checkbox"
                    className="size-3.5 accent-navy-900"
                    checked={events.includes(t)}
                    onChange={(e) => setEvents(e.target.checked ? [...events, t] : events.filter((x) => x !== t))}
                  />
                  {t}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

/* ---------------------------------------------------------------------- Logs */

export function LogsTab() {
  const { project, env } = useDashboard();
  const [errorsOnly, setErrorsOnly] = useState(false);
  const logs = useApi<{ data: RequestLog[] }>(`/dashboard/projects/${project!.id}/logs`, { environment: env, errors_only: errorsOnly ? 1 : undefined }).data?.data ?? null;

  const errors = logs?.filter((l) => l.status >= 400).length ?? 0;
  const p50 = logs?.length ? [...logs].sort((a, b) => a.duration_ms - b.duration_ms)[Math.floor(logs.length / 2)].duration_ms : null;
  return (
    <>
      <StatCards
        items={[
          { label: "Requests", tone: "lime", icon: Activity, value: logs ? String(logs.length) : null, sub: "Latest 100 shown" },
          { label: "Errors", tone: errors ? "rose" : "mint", icon: AlertTriangle, value: logs ? String(errors) : null, sub: "Responses 400 and above" },
          { label: "Typical response", tone: "blue", icon: Gauge, value: logs ? (p50 === null ? "–" : `${p50} ms`) : null, sub: "Median time to answer" },
        ]}
      />
      <div className="mb-4 flex items-center justify-between">
        <p className="text-[14px] text-ink-2">The last 100 API requests made with this project&apos;s keys.</p>
        <label className="flex items-center gap-2 text-[13px] text-ink-2">
          <input type="checkbox" checked={errorsOnly} onChange={(e) => setErrorsOnly(e.target.checked)} className="size-4 accent-navy-900" /> Errors only
        </label>
      </div>
      <Card>
        {logs === null ? (
          <div className="space-y-2 p-5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
        ) : logs.length === 0 ? (
          <p className="px-5 py-12 text-center text-[14px] text-ink-3">No requests yet. Make your first call with a test secret key.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-line text-[12px] text-ink-3">
                  <th className="py-3 pl-5 pr-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Request</th>
                  <th className="px-3 py-3 font-medium">Error</th>
                  <th className="px-3 py-3 text-right font-medium">Duration</th>
                  <th className="px-3 py-3 font-medium">Request ID</th>
                  <th className="py-3 pl-3 pr-5 text-right font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="font-mono text-[12px]">
                {logs.map((l) => (
                  <tr key={l.request_id} className="border-b border-line-2 last:border-0">
                    <td className="py-2.5 pl-5 pr-3">
                      <Pill tone={l.status >= 500 ? "bad" : l.status >= 400 ? "warn" : "good"}>{l.status}</Pill>
                    </td>
                    <td className="px-3 py-2.5 text-ink">
                      <span className="text-ink-3">{l.method}</span> /{l.path}
                    </td>
                    <td className="px-3 py-2.5 text-ink-3">{l.error_code ?? ""}</td>
                    <td className="px-3 py-2.5 text-right text-ink-3">{l.duration_ms} ms</td>
                    <td className="px-3 py-2.5 text-ink-3">{l.request_id}</td>
                    <td className="py-2.5 pl-3 pr-5 text-right font-sans text-ink-3">{dateTime(l.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
