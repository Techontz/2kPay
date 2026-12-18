import "./merchant.css";
import { Hanken_Grotesk } from "next/font/google";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard/shell";

const font = Hanken_Grotesk({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false },
};

export default function DashboardLayout({
  children,
}: LayoutProps<"/dashboard">) {
  return (
    <div className={font.className}>
      <DashboardShell>{children}</DashboardShell>
    </div>
  );
}
