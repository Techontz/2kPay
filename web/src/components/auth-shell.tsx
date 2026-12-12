import Link from "next/link";
import type { ReactNode } from "react";
import { Logo, cx } from "@/components/ui";

/** Sign in / create account: one centred card on the dashboard's warm grey, nothing else competing for attention. */
export function AuthShell({ title, subtitle, children, footer, mode }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode; mode: "login" | "register" }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#efeee9] px-4 py-10">
      <Logo size={40} />

      <main className="mt-8 w-full max-w-[440px] rounded-[32px] bg-white p-7 shadow-[0_30px_80px_-40px_rgb(20_20_20/0.25)] sm:p-9">
        <nav className="grid grid-cols-2 rounded-full bg-[#f3f3ef] p-1 text-[14px] font-medium" aria-label="Account">
          {(
            [
              ["login", "/login", "Sign in"],
              ["register", "/register", "Create account"],
            ] as const
          ).map(([key, href, label]) => (
            <Link
              key={key}
              href={href}
              aria-current={mode === key ? "page" : undefined}
              className={cx("grid h-11 place-items-center rounded-full transition-colors", mode === key ? "bg-navy-950 text-white" : "text-ink-2 hover:text-ink")}
            >
              {label}
            </Link>
          ))}
        </nav>

        <h1 className="mt-8 text-[28px] font-semibold leading-tight tracking-[-0.035em] text-navy-950">{title}</h1>
        <p className="mt-1.5 text-[14.5px] text-ink-3">{subtitle}</p>
        <div className="mt-7">{children}</div>
        {footer && <div className="mt-6 text-center text-[13.5px] text-ink-3">{footer}</div>}
      </main>

      <p className="mt-6 text-[12.5px] text-ink-4">Sandbox environment. No real money moves.</p>
    </div>
  );
}
