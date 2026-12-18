import { Check, Clock3, LoaderCircle, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** The supplied 2K app icon, used exactly as provided, beside the product name. */
export function Logo({ size = 30, tone = "dark", href = "/" }: { size?: number; tone?: "dark" | "light"; href?: string | null }) {
  const inner = (
    <span className="inline-flex items-center gap-2.5">
      <Image src="/brand/2k-icon.png" alt="2K" width={size} height={size} priority />
      <span className={`text-[17px] font-semibold tracking-[-0.01em] ${tone === "light" ? "text-white" : "text-navy-900"}`}>2kPay</span>
    </span>
  );
  return href ? <Link href={href} aria-label="2kPay home">{inner}</Link> : inner;
}

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "ghost" | "danger" | "light";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-navy-900 text-white hover:bg-navy-800 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]",
  secondary: "bg-white text-ink border border-line hover:border-ink-4/60 hover:bg-canvas shadow-card",
  ghost: "text-ink-2 hover:text-ink hover:bg-line-2",
  danger: "bg-white text-bad border border-line hover:bg-bad-soft",
  light: "bg-white text-navy-900 hover:bg-navy-50",
};

export function buttonClass(variant: Variant = "primary", size: "sm" | "md" | "lg" = "md") {
  const s = size === "sm" ? "h-8 px-3 text-[13px]" : size === "lg" ? "h-12 px-5 text-[15px]" : "h-10 px-4 text-sm";
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap",
    s,
    VARIANTS[variant],
  );
}

export function Button({ variant = "primary", size = "md", className, ...props }: ComponentProps<"button"> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  return <button {...props} className={cx(buttonClass(variant, size), className)} />;
}

export function ButtonLink({ variant = "primary", size = "md", className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  return <Link {...props} className={cx(buttonClass(variant, size), className)} />;
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("card-in rounded-2xl bg-white", className)}>{children}</div>;
}

type Tone = "good" | "warn" | "bad" | "neutral" | "info";
const TONES: Record<Tone, string> = {
  good: "bg-[#2fd4a1] text-[#03382a]",
  warn: "bg-[#ffd05d] text-[#3d2c00]",
  bad: "bg-[#e3262b] text-white",
  neutral: "bg-line-2 text-ink-2",
  info: "bg-accent-soft text-accent",
};

const TONE_ICON: Partial<Record<Tone, typeof Check>> = { good: Check, bad: X, warn: Clock3, info: LoaderCircle };

export function Pill({ tone = "neutral", icon, children }: { tone?: Tone; icon?: boolean; children: ReactNode }) {
  const Icon = icon ? TONE_ICON[tone] : undefined;
  return (
    <span className={cx("inline-flex h-[26px] items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[12.5px] font-medium", TONES[tone])}>
      {Icon && <Icon size={13} strokeWidth={2.5} />}
      {children}
    </span>
  );
}

const PAYMENT_STATUS: Record<string, [Tone, string]> = {
  succeeded: ["good", "Succeeded"],
  partially_refunded: ["good", "Partially refunded"],
  refunded: ["neutral", "Refunded"],
  processing: ["info", "Processing"],
  requires_customer_action: ["info", "Awaiting customer"],
  requires_payment_method: ["neutral", "Incomplete"],
  authorized: ["info", "Authorized"],
  unknown_outcome: ["warn", "Checking with provider"],
  failed: ["bad", "Failed"],
  canceled: ["neutral", "Canceled"],
  expired: ["neutral", "Expired"],
};

export function PaymentStatus({ status, failed }: { status: string; failed?: boolean }) {
  const [tone, label] = failed && status === "requires_payment_method" ? (["bad", "Failed"] as [Tone, string]) : (PAYMENT_STATUS[status] ?? ["neutral", status]);
  return (
    <Pill tone={tone} icon>
      {label}
    </Pill>
  );
}

/** Availability vocabulary from the specification. Never shown as more available than it is. */
const SERVICE_STATUS: Record<string, [Tone, string]> = {
  available: ["good", "Available"],
  sandbox_available: ["info", "Sandbox available"],
  pilot_only: ["warn", "Pilot only"],
  restricted: ["warn", "Restricted"],
  coming_soon: ["neutral", "Coming soon"],
  temporarily_unavailable: ["bad", "Temporarily unavailable"],
  deprecated: ["neutral", "Deprecated"],
};

export function ServiceStatus({ status }: { status: string }) {
  const [tone, label] = SERVICE_STATUS[status] ?? ["neutral", status.replace(/_/g, " ")];
  return <Pill tone={tone}>{label}</Pill>;
}

export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-ink">{label}</span>
      {children}
      {error ? <span className="mt-1.5 block text-[13px] text-bad">{error}</span> : hint ? <span className="mt-1.5 block text-[13px] text-ink-3">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  "h-11 w-full rounded-[10px] border border-line bg-white px-4 text-[15px] text-ink placeholder:text-ink-4 outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/10";

/** Accessible on/off switch. */
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cx("relative h-7 w-12 shrink-0 rounded-full transition-colors", on ? "bg-navy-900" : "bg-line")}>
      <span className={cx("absolute left-0 top-1 size-5 rounded-full bg-white shadow transition-transform", on ? "translate-x-6" : "translate-x-1")} />
    </button>
  );
}
