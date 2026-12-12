"use client";

import { LogsTab } from "@/components/dashboard/developer-tools";
import { EmptyState, PageHeader, useDashboard } from "@/components/dashboard/shell";

export default function LogsPage() {
  const { project } = useDashboard();
  if (!project) return <EmptyState title="No project selected" body="Create a project to get API keys." />;
  return (
    <>
      <PageHeader title="Request logs" description="Every API request to this project, with its status and request ID." />
      <LogsTab />
    </>
  );
}
