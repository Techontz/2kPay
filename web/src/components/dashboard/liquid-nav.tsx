"use client";

import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { cx } from "@/components/ui";

export type NavItem = { href: string; label: string; icon: LucideIcon };
export type NavSection = { label: string; items: NavItem[] };

const routeArt: Record<string, string> = {
  dashboard: "Business",
  payments: "wallet",
  links: "links",
  profiles: "card",
  developers: "key",
  webhooks: "hooks",
  logs: "logs",
  guides: "book",
  verification: "shield",
  projects: "folder",
  settings: "gear",
};

export function dashboardArt(path: string) {
  return path === "/dashboard/guides/developers"
    ? "code"
    : (routeArt[path.split("/").at(-1) ?? ""] ?? "book");
}

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function LiquidNav({
  sections,
  isActive,
  compact = false,
  onNavigate,
  label = "Dashboard",
}: {
  sections: NavSection[];
  isActive: (href: string) => boolean;
  compact?: boolean;
  onNavigate?: () => void;
  label?: string;
}) {
  const navRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  const activeHref =
    sections.flatMap((s) => s.items).find((n) => isActive(n.href))?.href ??
    null;

  /** Moves the highlight under the current item. Writes styles directly: no re-render, no state of its own. */
  const place = useCallback((animate: boolean) => {
    const nav = navRef.current;
    const pill = pillRef.current;
    if (!nav || !pill) return;
    const el = nav.querySelector<HTMLElement>('[aria-current="page"]');
    if (!el) {
      pill.style.opacity = "0";
      placed.current = false;
      return;
    }
    const navBox = nav.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const glide = animate && placed.current && !reducedMotion();
    pill.style.transition = glide
      ? `transform 220ms ${EASE}, height 220ms ${EASE}`
      : "none";
    pill.style.transform = `translateY(${Math.round(box.top - navBox.top + nav.scrollTop)}px)`;
    pill.style.height = `${Math.round(box.height)}px`;
    pill.style.opacity = "1";
    placed.current = true;
  }, []);

  // Follow the router: direct visits, deep links, refresh, back/forward and programmatic navigation all land here.
  useLayoutEffect(() => {
    const nav = navRef.current;
    const el = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && el) {
      // Keep the current page in view when the list is taller than the screen.
      const below = el.getBoundingClientRect().bottom - nav.getBoundingClientRect().bottom;
      const above = nav.getBoundingClientRect().top - el.getBoundingClientRect().top;
      if (below > 0) nav.scrollTop += below + 12;
      else if (above > 0) nav.scrollTop -= above + 12;
    }
    place(true);
  }, [activeHref, sections, place]);

  // Re-measure without animating when the layout changes (compact toggle, fonts, window size).
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(nav);
    return () => ro.disconnect();
  }, [place]);

  return (
    <nav
      ref={navRef}
      data-compact={compact}
      className="studio-nav relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-3 pt-3"
      aria-label={label}
    >
      <span
        ref={pillRef}
        aria-hidden
        className="studio-current pointer-events-none absolute inset-x-3 top-0 rounded-[14px] opacity-0"
      />

      <div className="studio-list flex flex-col">
        {sections.map((sec) => (
          // Ungrouped items (Home, Payments) sit together; each titled group gets breathing room above it.
          <div
            key={sec.label}
            className={sec.items.length > 1 ? "studio-group" : undefined}
          >
            {sec.items.length > 1 && (
              // Same height in both widths so nothing below shifts when the menu collapses.
              <div className="studio-label relative px-3">
                <span
                  className={cx(
                    "absolute inset-x-3 top-0 truncate text-navy-950/65 transition-opacity duration-150 motion-reduce:transition-none",
                    compact ? "opacity-0" : "opacity-100",
                  )}
                >
                  {sec.label}
                </span>
                <span
                  aria-hidden
                  className={cx(
                    "absolute left-1/2 top-1/2 h-px w-4 -translate-x-1/2 bg-navy-950/25 transition-opacity duration-150 motion-reduce:transition-none",
                    compact ? "opacity-100" : "opacity-0",
                  )}
                />
              </div>
            )}
            <div className="studio-list flex flex-col">
              {sec.items.map((n) => {
                const active = isActive(n.href);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    title={compact ? n.label : undefined}
                    className={cx(
                      "relative flex items-center overflow-hidden whitespace-nowrap rounded-[12px] transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy-950",
                      compact ? "justify-center" : "px-3",
                    )}
                  >
                    <n.icon size={20} strokeWidth={active ? 2 : 1.75} aria-hidden="true" className="shrink-0" />
                    <span className={compact ? "sr-only" : "truncate"}>
                      {n.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
}
