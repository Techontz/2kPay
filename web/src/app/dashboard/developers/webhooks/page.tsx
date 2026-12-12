"use client";

import { WebhooksTab } from "@/components/dashboard/developer-tools";
import { EmptyState, PageHeader, useDashboard } from "@/components/dashboard/shell";

export default function WebhooksPage() {
  const { project } = useDashboard();
  if (!project) return <EmptyState title="No project selected" body="Create a project to get API keys." />;
  return (
    <>
      <PageHeader title="Webhooks" description="Real-time events for payments, refunds and checkouts, signed with your endpoint secret." />
      <WebhooksTab />
    </>
  );
}
