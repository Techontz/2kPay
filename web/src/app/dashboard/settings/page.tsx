"use client";

import { useEffect, useState } from "react";
import { PageHeader, Skeleton, useDashboard } from "@/components/dashboard/shell";
import { Button, Card, Pill, ServiceStatus } from "@/components/ui";
import { ApiFailure, api } from "@/lib/api";

type Service = { key: string; name: string; description: string; status: string; regulatory_requirements: string[] };

export default function SettingsPage() {
  const { user, project, reload } = useDashboard();
  const [services, setServices] = useState<Service[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ services: Service[] }>("/dashboard/catalogue").then((c) => setServices(c.services));
  }, []);

  const org = user.organizations.find((o) => o.id === project?.organization_id) ?? user.organizations[0];
  const checklist = project?.go_live_checklist ?? [];
  const ready = checklist.filter((c) => c.key !== "go_live" && c.key !== "verification").every((c) => c.done);

  async function requestLive() {
    setBusy(true);
    setError(null);
    try {
      await api(`/dashboard/projects/${project!.id}/live-request`, { method: "POST" });
      await reload();
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : "Could not send the request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Settings" description="Your profile, business and production access." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-[15px] font-semibold text-ink">Profile</h2>
          <dl className="mt-4 divide-y divide-line-2 text-[14px]">
            <Row k="Name" v={user.name} />
            <Row k="Email" v={user.email} />
          </dl>
        </Card>

        {org && (
          <Card className="p-6">
            <h2 className="text-[15px] font-semibold text-ink">Business</h2>
            <dl className="mt-4 divide-y divide-line-2 text-[14px]">
              <Row k="Name" v={org.name} />
              <Row k="Account type" v={org.type === "company" ? "Business" : "Individual"} />
              <Row k="Your role" v={<span className="capitalize">{org.role}</span>} />
              <Row
                k="Verification"
                v={<Pill tone={org.verification_status === "verified" ? "good" : org.verification_status === "unverified" ? "neutral" : "warn"}>{org.verification_status.replace(/_/g, " ")}</Pill>}
              />
            </dl>
          </Card>
        )}
      </div>

      {project && (
        <Card className="mt-6 p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Production access for {project.name}</h2>
              <p className="mt-1 max-w-[620px] text-[14px] leading-relaxed text-ink-2">
                Live payments need a verified business and a completed sandbox integration. Our compliance team reviews every request by hand; approval is never automatic.
                Methods are enabled one by one as each provider agreement is in place.
              </p>
            </div>
            {project.live_status === "sandbox" ? (
              <Button onClick={requestLive} disabled={busy || !ready} title={ready ? undefined : "Finish the sandbox checklist first"}>
                {busy ? "Sending…" : "Request production access"}
              </Button>
            ) : (
              <Pill tone={project.live_status === "approved" ? "good" : project.live_status === "suspended" ? "bad" : "warn"}>
                {project.live_status === "requested" ? "Under review" : project.live_status}
              </Pill>
            )}
          </div>
          {error && <p className="mt-3 text-[13px] text-bad">{error}</p>}
          {!ready && project.live_status === "sandbox" && <p className="mt-3 text-[13px] text-ink-3">Complete the sandbox steps on the Home checklist to unlock this.</p>}
        </Card>
      )}

      <h2 className="mb-3 mt-10 text-[15px] font-semibold text-ink">Services</h2>
      <p className="mb-4 max-w-[640px] text-[14px] text-ink-2">What 2kPay offers today and what is on the way. Requirements are listed so you know what each service depends on.</p>
      <Card>
        {services === null ? (
          <div className="space-y-2 p-5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : (
          <ul className="divide-y divide-line-2">
            {services.map((s) => (
              <li key={s.key} className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center">
                <div>
                  <div className="text-[14px] font-medium text-ink">{s.name}</div>
                  <div className="mt-0.5 text-[13px] text-ink-2">{s.description}</div>
                  {s.regulatory_requirements.length > 0 && <div className="mt-1 text-[12px] text-ink-3">Requires: {s.regulatory_requirements.join(", ")}</div>}
                </div>
                <div className="shrink-0">
                  <ServiceStatus status={s.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-6 py-3">
      <dt className="text-ink-3">{k}</dt>
      <dd className="text-right text-ink">{v}</dd>
    </div>
  );
}
