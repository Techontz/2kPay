"use client";

import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type MouseEvent } from "react";
import { useHideOnScroll } from "@/lib/use-hide-on-scroll";

const NAV = [
  { href: "#features", label: "Features" },
  { href: "#pricing", label: "Pricing" },
  { href: "#why", label: "For business" },
  { href: "#demo", label: "Try it" },
];

/** Floating pill navigation. The supplied app icon is used unaltered; a hairline keeps it legible on navy. */
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const hidden = useHideOnScroll();
  const pathname = usePathname();

  /** On the landing page the logo always takes you back to the very top, even after following a #section link. */
  const goHome = (e: MouseEvent<HTMLAnchorElement>) => {
    setOpen(false);
    if (pathname !== "/") return;
    e.preventDefault();
    if (window.location.hash) history.replaceState(null, "", "/");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <header className={`sticky top-0 z-40 px-3 pt-3 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:pt-4 md:px-6 ${hidden ? "-translate-y-[130%]" : "translate-y-0"}`}>
      <div className="relative lg:contents">
      {/* Phones and tablets: logo and menu button float as two separate pieces */}
      <div className="flex items-center justify-between lg:hidden">
        <Link href="/" onClick={goHome} aria-label="2kPay home" className="inline-flex h-[52px] items-center gap-2.5 rounded-full bg-navy-900 py-1.5 pl-1.5 pr-5 shadow-[0_10px_30px_-10px_rgb(20_20_20/0.45)] ring-1 ring-black/40">
          <Image src="/brand/2k-icon.png" alt="2K" width={40} height={40} priority />
          <span className="text-[18px] font-semibold tracking-[-0.02em] text-white">2kPay</span>
        </Link>
        <button
          className="grid size-[52px] place-items-center rounded-full bg-navy-900 text-white shadow-[0_10px_30px_-10px_rgb(20_20_20/0.45)] ring-1 ring-black/40"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open && !hidden && (
        <div className="pop-in absolute inset-x-0 top-[calc(100%+8px)] rounded-[28px] bg-navy-900 p-4 shadow-[0_20px_40px_-16px_rgb(20_20_20/0.5)] ring-1 ring-black/40 lg:hidden" style={{ transformOrigin: "top right" }}>
          <nav className="flex flex-col" aria-label="Mobile">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="border-b border-white/10 px-1 py-3.5 text-[16px] text-white">
                {n.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link href="/login" className="inline-flex h-12 items-center justify-center rounded-full text-[15px] text-white ring-1 ring-inset ring-ice/60">
              Sign in
            </Link>
            <Link href="/register" className="inline-flex h-12 items-center justify-center rounded-full bg-ice text-[15px] font-medium text-navy-900">
              Create account
            </Link>
          </div>
        </div>
      )}

      </div>

      {/* Desktop: one floating pill */}
      <div className="mx-auto hidden max-w-[1180px] rounded-full bg-navy-900 p-1.5 shadow-[0_10px_30px_-10px_rgb(20_20_20/0.45)] ring-1 ring-black/40 lg:block">
        <div className="flex h-[52px] items-center justify-between">
          <Link href="/" onClick={goHome} aria-label="2kPay home" className="inline-flex items-center gap-2.5 pl-1.5">
            <Image src="/brand/2k-icon.png" alt="2K" width={40} height={40} priority />
            <span className="text-[19px] font-semibold tracking-[-0.02em] text-white">2kPay</span>
          </Link>

          <nav className="flex items-center gap-9" aria-label="Main">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="text-[15px] text-white/85 transition-colors hover:text-white">
                {n.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            <Link href="/login" className="inline-flex h-[52px] items-center rounded-full px-7 text-[15px] text-white ring-1 ring-inset ring-ice/60 transition-colors hover:bg-white/5">
              Sign in
            </Link>
            <Link href="/register" className="inline-flex h-[52px] items-center rounded-full bg-ice px-8 text-[15px] font-medium text-navy-900 transition-colors hover:bg-white">
              Create account
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
