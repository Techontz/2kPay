"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cx } from "@/components/ui";

/** Email capture that hands off to registration with the address prefilled. */
export function EmailStart({ tone = "dark", className }: { tone?: "dark" | "light"; className?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const dark = tone === "dark";

  return (
    <form
      className={cx("flex w-full max-w-[520px] flex-col gap-2 sm:flex-row sm:gap-0 sm:rounded-full sm:p-1.5", dark ? "sm:bg-white/[0.08] sm:ring-1 sm:ring-white/15" : "sm:bg-white sm:ring-1 sm:ring-line sm:shadow-card", className)}
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/register${email ? `?email=${encodeURIComponent(email)}` : ""}`);
      }}
    >
      <label htmlFor={`start-email-${tone}`} className="sr-only">
        Work email
      </label>
      <input
        id={`start-email-${tone}`}
        type="email"
        autoComplete="email"
        placeholder="What's your work email?"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className={cx(
          "h-12 min-w-0 rounded-full sm:flex-1 bg-transparent px-5 text-[16px] outline-none max-sm:ring-1",
          dark ? "text-white placeholder:text-white/45 max-sm:bg-white/[0.08] max-sm:ring-white/15" : "text-ink placeholder:text-ink-4 max-sm:bg-white max-sm:ring-line",
        )}
      />
      <button
        type="submit"
        className={cx(
          "inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold transition-colors",
          dark ? "bg-ice text-navy-900 hover:bg-white" : "bg-navy-900 text-white hover:bg-navy-800",
        )}
      >
        Start in sandbox <ArrowRight size={16} />
      </button>
    </form>
  );
}
