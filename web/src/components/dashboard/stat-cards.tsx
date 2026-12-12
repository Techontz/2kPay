"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/dashboard/shell";
import { cx } from "@/components/ui";

/** The dashboard palette, shared by every page so the system reads as one product. */
export const TONES = {
  lime: { card: "bg-ice", icon: "bg-white text-navy-950", sub: "text-navy-950/60" },
  blue: { card: "bg-[#c4e9ee]", icon: "bg-white text-navy-950", sub: "text-navy-950/60" },
  mint: { card: "bg-[#dcf6e4]", icon: "bg-white text-[#0f7b4b]", sub: "text-navy-950/60" },
  peach: { card: "bg-[#ffe9d6]", icon: "bg-white text-[#a24b06]", sub: "text-navy-950/60" },
  rose: { card: "bg-[#ffe1df]", icon: "bg-white text-[#c0322a]", sub: "text-navy-950/60" },
  white: { card: "bg-white", icon: "bg-[#f1f5ee] text-navy-950", sub: "text-ink-3" },
  dark: { card: "bg-navy-950 text-white", icon: "bg-white/10 text-ice", sub: "text-white/60" },
} as const;
export type Tone = keyof typeof TONES;

export type StatItem = { label: string; value: string | null; sub?: ReactNode; tone: Tone; icon: LucideIcon };

/** Dot colour that carries each tone on a white card. */
const DOT: Record<Tone, string> = {
  lime: "bg-[#b8de00]",
  blue: "bg-[#5fb8c4]",
  mint: "bg-[#2fa36b]",
  peach: "bg-[#e8893a]",
  rose: "bg-[#e0524a]",
  white: "bg-ink-4",
  dark: "bg-navy-950",
};

/**
 * Summary figures for the top of a page. The first figure leads in its own colour; the rest sit on white with a
 * small dot for their tone, so the row reads as one calm strip instead of a rainbow. `value: null` shows a shimmer.
 */
export function StatCards({ items }: { items: StatItem[] }) {
  return (
    <div className={cx("mb-4 grid gap-3 sm:grid-cols-2", items.length >= 4 ? "xl:grid-cols-4" : "xl:grid-cols-3")}>
      {items.map((s, i) => {
        const lead = i === 0 && s.tone !== "white";
        const t = TONES[lead ? s.tone : "white"];
        const dark = lead && s.tone === "dark";
        return (
          <div key={s.label} className={cx("flex min-h-[132px] flex-col rounded-[24px] p-5", t.card, !lead && "ring-1 ring-black/[0.05]")}>
            <div className={cx("flex items-center gap-2 text-[14px]", dark ? "text-white/70" : lead ? "text-navy-950/70" : "text-ink-3")}>
              {!lead && <span aria-hidden className={cx("size-2 shrink-0 rounded-full", DOT[s.tone])} />}
              {s.label}
            </div>
            <div className="mt-auto pt-4">
              {s.value === null ? (
                <Skeleton className="h-8 w-32" />
              ) : (
                <div className={cx("truncate text-[28px] font-semibold leading-tight tracking-[-0.035em] tnum", dark ? "text-white" : "text-navy-950")}>{s.value}</div>
              )}
              {s.sub && <div className={cx("mt-0.5 truncate text-[13px] tnum", t.sub)}>{s.sub}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
