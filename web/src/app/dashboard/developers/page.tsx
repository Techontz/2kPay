"use client";

import { KeysTab } from "@/components/dashboard/developer-tools";
import { EmptyState, PageHeader, useDashboard } from "@/components/dashboard/shell";

export default function ApiKeysPage() {
  const { project } = useDashboard();
  if (!project) return <EmptyState title="No project selected" body="Create a project to get API keys." />;
  return (
    <>
      <PageHeader title="API keys" description="Secret keys for your server, publishable keys for apps, and link keys for payment links." />
      <KeysTab />
    </>
  );
}
