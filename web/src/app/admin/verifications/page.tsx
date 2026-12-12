import { AdminHeader } from "@/components/admin/shell";
import { MerchantList } from "../merchants/list";

export default function VerificationsPage() {
  return (
    <>
      <AdminHeader title="Verifications" description="Businesses waiting for review, oldest first. Open one to check its documents." />
      <MerchantList fixedStatus="pending" />
    </>
  );
}
