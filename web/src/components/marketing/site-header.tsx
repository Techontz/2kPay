"use client";

import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type MouseEvent } from "react";

const NAV = [
  { href: "#merchant-tools", label: "Overview" },
  { href: "#features", label: "Features" },
  { href: "#pricing", label: "Pricing" },
  { href: "#why", label: "For business" },
  { href: "#demo", label: "Try it" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  /** On the landing page the logo always takes you back to the very top, even after following a #section link. */
  const goHome = (e: MouseEvent<HTMLAnchorElement>) => {
    setOpen(false);
    if (pathname !== "/") return;
    e.preventDefault();
    if (window.location.hash) history.replaceState(null, "", "/");
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <header
      className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-black/5"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between px-5 text-sm font-medium">
        <Link
          href="/"
          onClick={goHome}
          className="flex items-center gap-2 text-xl font-bold tracking-tight"
        >
          <Image
            src="/brand/2k-icon.png"
            alt=""
            width={32}
            height={32}
            priority
          />
          2kPay
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-9 md:flex">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="hover:text-purple-700">
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-3 md:gap-6">
          <Link className="hidden md:block" href="/login">
            Sign in
          </Link>
          <Link
            className="rounded-full bg-ice px-4 py-2 font-semibold hover:brightness-95"
            href="/register"
          >
            Create account
          </Link>
          <button
            className="md:hidden"
            aria-label="Menu"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {open && (
        <nav
          aria-label="Mobile"
          className="absolute w-full bg-white p-6 shadow-lg md:hidden"
        >
          {[...NAV, { href: "/login", label: "Sign in" }].map((n) => (
            <Link
              className="block py-3 text-xl"
              key={n.href}
              href={n.href}
              onClick={() => setOpen(false)}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
