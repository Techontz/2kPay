import type { Metadata } from "next";
import { Suspense } from "react";
import { Hanken_Grotesk, JetBrains_Mono } from "next/font/google";
import { MotionObserver } from "@/components/motion";
import { SupportAssistant } from "@/components/support-assistant";
import "./globals.css";

const body = Hanken_Grotesk({ variable: "--font-body", subsets: ["latin"] });
const code = JetBrains_Mono({ variable: "--font-code", subsets: ["latin"] });
// Handwritten accent for a few marketing headlines only.

export const metadata: Metadata = {
  title: { default: "2kPay: one API for payments across Africa", template: "%s · 2kPay" },
  description:
    "Accept mobile money, cards and bank payments across Africa through one API, in Tanzania, Kenya and Uganda. Sandbox available today; live methods are activated per business.",
  icons: { icon: "/brand/2k-icon.png", apple: "/brand/2k-icon.png" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${code.variable}`} suppressHydrationWarning>
      <head>
        {/* Turn on reveal animations before first paint, unless the visitor prefers reduced motion. */}
        <script dangerouslySetInnerHTML={{ __html: `if(!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("motion")` }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <Suspense fallback={null}>
          <MotionObserver />
          <SupportAssistant />
        </Suspense>
      </body>
    </html>
  );
}
