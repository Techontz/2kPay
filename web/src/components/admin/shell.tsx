"use client";

import { Building2, Globe, Landmark, LayoutGrid, LogOut, MessageSquareText, Rocket, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { cx } from "@/components/ui";
import { api, session, type User } from "@/lib/api";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutGrid },
  { href: "/admin/verifications", label: "Verifications", icon: ShieldCheck },
  { href: "/admin/live-requests", label: "Production access", icon: Rocket },
  { href: "/admin/merchants", label: "Merchants", icon: Building2 },
  { href: "/admin/institutions", label: "Institutions", icon: Landmark },
  { href: "/admin/site", label: "Homepage", icon: Globe },
  { href: "/admin/assistant", label: "AI assistant", icon: MessageSquareText },
];

/** 2kPay staff back office. Dark chrome so it is never mistaken for a merchant's dashboard. */
export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null | false>(null);

  useEffect(() => {
    if (!session.get()) {
      router.replace("/login");
      return;
    }
    api<{ user: User }>("/dashboard/me").then((r) => setUser(r.user.is_staff ? r.user : false)).catch(() => setUser(false));
  }, [router]);

  if (user === null) return <div className="grid min-h-dvh place-items-center bg-[#f3f3f5]"><div className="size-6 animate-spin rounded-full border-2 border-line border-t-navy-900" /></div>;
  if (user === false) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#f3f3f5] p-6 text-center">
        <div>
          <h1 className="headline text-[34px] text-ink">Page not found</h1>
          <Link href="/dashboard" className="mt-4 inline-block text-[15px] font-medium text-accent">Go to your dashboard</Link>
        </div>
      </div>
    );
  }

  const active = (href: string) => (href === "/admin" ? pathname === href : pathname.startsWith(href));

  return (
    <div className="workspace min-h-dvh bg-[#f3f3f5]">
      <aside className="fixed bottom-4 left-4 top-4 z-30 hidden w-[248px] flex-col rounded-2xl bg-[#141414] p-3 text-white lg:flex">
        <div className="flex items-center gap-2.5 px-3 pb-6 pt-3">
          <Image src="/brand/2k-icon.png" alt="2K" width={38} height={38} priority />
          <span className="text-[17px] font-semibold">2kPay</span>
          <span className="ml-auto rounded-full bg-ice px-2 py-0.5 text-[11px] font-semibold text-navy-900">ADMIN</span>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Admin">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={cx("flex h-11 items-center gap-3 rounded-full px-4 text-[14.5px] transition", active(n.href) ? "bg-ice font-medium text-navy-900" : "text-white/70 hover:bg-white/10 hover:text-white")}>
              <n.icon size={18} /> {n.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto rounded-[22px] bg-white/[0.06] p-3">
          <div className="truncate text-[13.5px] font-medium">{user.name}</div>
          <div className="truncate text-[12px] text-white/50">{user.email}</div>
          <button
            onClick={async () => {
              await api("/dashboard/logout", { method: "POST" }).catch(() => undefined);
              session.clear();
              router.replace("/login");
            }}
            className="mt-3 inline-flex items-center gap-2 text-[13px] text-white/70 hover:text-white"
          >
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </aside>

      <header className="flex items-center gap-2 overflow-x-auto bg-[#141414] px-4 py-3 lg:hidden">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={cx("whitespace-nowrap rounded-full px-3 py-1.5 text-[13px]", active(n.href) ? "bg-ice text-navy-900" : "text-white/70")}>
            {n.label}
          </Link>
        ))}
      </header>

      <main key={pathname} className="page-in px-4 pb-8 pt-6 sm:px-6 lg:pl-[288px] lg:pr-4">{children}</main>
    </div>
  );
}

export function AdminHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1 className="headline text-[38px] text-navy-950 sm:text-[48px]">{title}</h1>
        {description && <p className="mt-2 text-[15px] text-ink-3">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export async function openPrivateFile(path: string) {
  const res = await fetch(`/api${path}`, { headers: { Authorization: `Bearer ${session.get()}` } });
  if (res.ok) window.open(URL.createObjectURL(await res.blob()), "_blank", "noopener");
}
