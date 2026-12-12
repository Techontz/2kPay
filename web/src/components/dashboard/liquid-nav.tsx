"use client";

/**
 * Dashboard menu (`liquid_glass_navigation_v1`), restrained: a flat white panel, quiet labels, and one soft
 * highlight that glides to the current page. Presentation only: it renders the shell's menu list and asks the
 * shell's `isActive` which page is current, so the router stays the single source of truth.
 */

import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { cx } from "@/components/ui";

/** On by default. Build with NEXT_PUBLIC_LIQUID_GLASS_NAVIGATION_V1=off to restore the previous menu. */
export const LIQUID_GLASS_NAV = process.env.NEXT_PUBLIC_LIQUID_GLASS_NAVIGATION_V1 !== "off";

export type NavItem = { href: string; label: string; icon: LucideIcon };
export type NavSection = { label: string; items: NavItem[] };

/** Flat white surface with a hairline edge. No shadow, no sheen. */
export const GLASS_PANEL = "bg-white ring-1 ring-black/[0.05]";

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function LiquidNav({
  sections,
  isActive,
  compact = false,
  roomy = false,
  onNavigate,
  label = "Dashboard",
}: {
  sections: NavSection[];
  isActive: (href: string) => boolean;
  compact?: boolean;
  /** Larger touch targets for the phone drawer. */
  roomy?: boolean;
  onNavigate?: () => void;
  label?: string;
}) {
  const navRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  const activeHref = sections.flatMap((s) => s.items).find((n) => isActive(n.href))?.href ?? null;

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
    pill.style.transition = glide ? `transform 220ms ${EASE}, height 220ms ${EASE}` : "none";
    pill.style.transform = `translateY(${Math.round(box.top - navBox.top + nav.scrollTop)}px)`;
    pill.style.height = `${Math.round(box.height)}px`;
    pill.style.opacity = "1";
    placed.current = true;
  }, []);

  // Follow the router: direct visits, deep links, refresh, back/forward and programmatic navigation all land here.
  useLayoutEffect(() => {
    place(true);
  }, [activeHref, place]);

  // Re-measure without animating when the layout changes (compact toggle, fonts, window size).
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(nav);
    return () => ro.disconnect();
  }, [place]);

  const rowH = roomy ? "h-11 text-[14.5px]" : "h-9 text-[14px]";

  return (
    <nav ref={navRef} className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-3 pt-3" aria-label={label}>
      {/* The one highlight: a soft neutral fill under the current item */}
      <span ref={pillRef} aria-hidden className="pointer-events-none absolute inset-x-3 top-0 rounded-[12px] bg-[#f1f1ed] opacity-0" />

      <div className="flex flex-col gap-px">
        {sections.map((sec) => (
          // Ungrouped items (Home, Payments) sit together; each titled group gets breathing room above it.
          <div key={sec.label} className={sec.items.length > 1 ? "pt-5" : undefined}>
            {sec.items.length > 1 && (
              // Same height in both widths so nothing below shifts when the menu collapses.
              <div className="relative mb-1 h-[18px] px-3">
                <span className={cx("absolute inset-x-3 top-0 truncate text-[12px] font-medium text-ink-4 transition-opacity duration-150 motion-reduce:transition-none", compact ? "opacity-0" : "opacity-100")}>
                  {sec.label}
                </span>
                <span aria-hidden className={cx("absolute left-1/2 top-2 h-px w-4 -translate-x-1/2 bg-line transition-opacity duration-150 motion-reduce:transition-none", compact ? "opacity-100" : "opacity-0")} />
              </div>
            )}
            <div className="flex flex-col gap-px">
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
                      "relative flex items-center gap-3 overflow-hidden whitespace-nowrap rounded-[12px] transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-950/25",
                      rowH,
                      compact ? "pl-[21px] pr-0" : "px-3",
                      active ? "font-medium text-navy-950" : "text-ink-3 hover:bg-[#f7f7f4] hover:text-navy-950",
                    )}
                  >
                    <n.icon size={18} strokeWidth={active ? 2 : 1.7} className="shrink-0" />
                    <span className={cx("truncate transition-opacity duration-150 motion-reduce:transition-none", compact ? "opacity-0" : "opacity-100")}>{n.label}</span>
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
