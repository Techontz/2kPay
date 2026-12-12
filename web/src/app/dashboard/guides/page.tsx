import { PageHeader } from "@/components/dashboard/shell";
import { Academy } from "@/components/guides/academy";

export default function GuidesPage() {
  return (
    <>
      <PageHeader title="2kPay Academy" description="Short, step-by-step lessons with examples of how each part of 2kPay works." />
      <Academy track="business" />
    </>
  );
}
