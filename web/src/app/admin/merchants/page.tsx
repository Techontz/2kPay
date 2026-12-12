import { AdminHeader } from "@/components/admin/shell";
import { MerchantList } from "./list";

export default function MerchantsPage() {
  return (
    <>
      <AdminHeader title="Merchants" description="Every business on 2kPay, with its verification status." />
      <MerchantList />
    </>
  );
}
