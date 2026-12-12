import { PageHeader } from "@/components/dashboard/shell";
import { Academy } from "@/components/guides/academy";

export default function DeveloperGuidesPage() {
  return (
    <>
      <PageHeader title="2kPay Academy" description="Integrate the 2kPay API: keys, payments, sandbox testing, hosted checkout, webhooks and errors." />
      <Academy track="developers" />
    </>
  );
}
