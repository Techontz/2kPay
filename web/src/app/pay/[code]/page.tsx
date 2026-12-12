import type { Metadata } from "next";
import { Suspense } from "react";
import { HostedCheckout } from "@/components/checkout/hosted-checkout";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function PayPage({ params }: PageProps<"/pay/[code]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-paper" />}>
      <HostedCheckout params={params} />
    </Suspense>
  );
}
