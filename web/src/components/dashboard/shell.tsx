"use client";

import { BookOpen, Code2, Inbox, FolderKanban, KeyRound, LayoutGrid, Link2, List, LogOut, Menu, Palette, PanelLeftClose, PanelLeftOpen, ScrollText, Settings, ShieldCheck, Webhook, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Logo, cx } from "@/components/ui";
import { api, session, type Project, type User } from "@/lib/api";
import { Select } from "@/components/select";
import { useHideOnScroll } from "@/lib/use-hide-on-scroll";
import { GLASS_PANEL, LIQUID_GLASS_NAV, LiquidNav } from "@/components/dashboard/liquid-nav";

type Env = "test" | "live";
type Ctx = {
  user: User;
  projects: Project[];
  project: Project | null;
  setProjectId: (id: string) => void;
  env: Env;
  setEnv: (e: Env) => void;
  reload: () => Promise<void>;
};

const DashboardContext = createContext<Ctx | null>(null);

export function useDashboard() {
  const c = useContext(DashboardContext);
  if (!c) throw new Error("useDashboard must be used inside the dashboard shell");
  return c;
}

/** Top-level sections (pill nav) and the pages inside each (second row). */
const SECTIONS = [
  { label: "Home", icon: LayoutGrid, items: [{ href: "/dashboard", label: "Home", icon: LayoutGrid }] },
  { label: "Payments", icon: List, items: [{ href: "/dashboard/payments", label: "Payments", icon: List }] },
  {
    label: "Collect",
    icon: Link2,
    items: [
      { href: "/dashboard/links", label: "Payment links", icon: Link2 },
      { href: "/dashboard/profiles", label: "Payment profiles", icon: Palette },
    ],
  },
  {
    label: "Developers",
    icon: Code2,
    items: [
      { href: "/dashboard/developers", label: "API keys", icon: KeyRound },
      { href: "/dashboard/developers/webhooks", label: "Webhooks", icon: Webhook },
      { href: "/dashboard/developers/logs", label: "Request logs", icon: ScrollText },
      { href: "/dashboard/guides/developers", label: "API guide", icon: Code2 },
    ],
  },
  {
    label: "Business",
    icon: ShieldCheck,
    items: [
      { href: "/dashboard/verification", label: "Verification", icon: ShieldCheck },
      { href: "/dashboard/projects", label: "Projects", icon: FolderKanban },
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ],
  },
];
/** Routes with children of their own in the nav match exactly. */
const EXACT = new Set(["/dashboard", "/dashboard/developers"]);

const PROJECT_KEY = "2kpay.project";
/** Remembers the compact (icons only) menu. Presentation preference only. */
const COMPACT_KEY = "2kpay.nav.compact";

export function DashboardShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadedProject, setProject] = useState<Project | null>(null);
  const [projectId, setProjectIdState] = useState<string | null>(null);
  const [env, setEnv] = useState<Env>("test");
  const [navOpen, setNavOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const headerHidden = useHideOnScroll();
  const [compactPref, setCompact] = useState(() => typeof window !== "undefined" && window.localStorage.getItem(COMPACT_KEY) === "1");
  const compact = LIQUID_GLASS_NAV && compactPref;
  const toggleCompact = () =>
    setCompact((v) => {
      window.localStorage.setItem(COMPACT_KEY, v ? "0" : "1");
      return !v;
    });

  const loadProjects = useCallback(
    () =>
      Promise.all([api<{ user: User }>("/dashboard/me"), api<{ data: Project[] }>("/dashboard/projects")]).then(([me, list]) => {
        setUser(me.user);
        setProjects(list.data);
        setProjectIdState((current) => {
          const stored = current ?? window.localStorage.getItem(PROJECT_KEY);
          return list.data.find((p) => p.id === stored)?.id ?? list.data[0]?.id ?? null;
        });
      }),
    [],
  );

  useEffect(() => {
    if (!session.get()) {
      router.replace("/login");
      return;
    }
    loadProjects().catch(() => undefined);
  }, [loadProjects, router]);

  // Only show the loaded project if it is the one currently selected.
  const project = loadedProject && loadedProject.id === projectId ? loadedProject : null;

  useEffect(() => {
    if (!projectId) return;
    window.localStorage.setItem(PROJECT_KEY, projectId);
    api<{ project: Project }>(`/dashboard/projects/${projectId}`).then((r) => {
      setProject(r.project);
      if (r.project.live_status !== "approved") setEnv("test");
    });
  }, [projectId]);

  const reload = useCallback(async () => {
    await loadProjects();
    if (projectId) {
      const r = await api<{ project: Project }>(`/dashboard/projects/${projectId}`);
      setProject(r.project);
    }
  }, [loadProjects, projectId]);

  const ctx = useMemo<Ctx | null>(
    () => (user ? { user, projects, project, setProjectId: setProjectIdState, env, setEnv, reload } : null),
    [user, projects, project, env, reload],
  );

  async function signOut() {
    await api("/dashboard/logout", { method: "POST" }).catch(() => undefined);
    session.clear();
    window.localStorage.removeItem(PROJECT_KEY);
    router.replace("/login");
  }

  if (!ctx) {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas">
        <div className="size-6 animate-spin rounded-full border-2 border-line border-t-navy-900" aria-label="Loading" />
      </div>
    );
  }

  const liveAllowed = project?.live_status === "approved";
  const initials = ctx.user.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const role = ctx.user.organizations[0]?.role ?? "member";
  const isActive = (href: string) => (EXACT.has(href) ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

  const projectSelect = (
    <Select
      label="Project"
      size="lg"
      value={project?.id ?? ""}
      onChange={(v) => v && setProjectIdState(v)}
      options={projects.length ? projects.map((p) => ({ value: p.id, label: p.name })) : [{ value: "", label: "No projects yet" }]}
      icon={<FolderKanban size={16} />}
    />
  );

  const modeToggle = (
    <div className="flex h-12 items-center gap-3 rounded-full bg-white pl-5 pr-2 ring-1 ring-line" title={liveAllowed ? "Switch between test and live data" : "Live mode needs approval"}>
      <span className="text-[13.5px] font-medium text-ink">{env === "test" ? "Test mode" : "Live"}</span>
      <button
        role="switch"
        aria-checked={env === "test"}
        aria-label="Test mode"
        disabled={!liveAllowed}
        onClick={() => setEnv(env === "test" ? "live" : "test")}
        className={cx("relative h-8 w-14 rounded-full transition-colors disabled:cursor-not-allowed", env === "test" ? "bg-[#ffd05d]" : "bg-ice")}
      >
        <span className={cx("absolute left-0 top-1 size-6 rounded-full bg-white shadow transition-transform", env === "test" ? "translate-x-7" : "translate-x-1")} />
      </button>
    </div>
  );

  const academyActive = isActive("/dashboard/guides") && !pathname.startsWith("/dashboard/guides/developers");

  const accountMenu = (
    <div className="relative">
      <button
        onClick={() => setMenuOpen((v) => !v)}
        className="grid size-12 place-items-center rounded-full bg-ice text-[14px] font-semibold text-navy-950 ring-4 ring-white"
        aria-label="Account"
        aria-expanded={menuOpen}
      >
        {initials}
      </button>
      {menuOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
          <div className="pop-in absolute right-0 top-[calc(100%+10px)] z-40 w-[260px] rounded-[22px] bg-white p-2 shadow-[0_24px_48px_-16px_rgb(20_20_20/0.28)] ring-1 ring-black/5">
            <div className="px-3 py-2.5 leading-tight">
              <div className="truncate text-[14.5px] font-semibold text-ink">{ctx.user.name}</div>
              <div className="truncate text-[12.5px] text-ink-3">{ctx.user.email}</div>
              <div className="mt-1 text-[12px] capitalize text-ink-4">{role}</div>
            </div>
            <Link href="/dashboard/settings" onClick={() => setMenuOpen(false)} className="flex h-10 items-center gap-2.5 rounded-full px-3 text-[14px] text-ink-2 hover:bg-paper hover:text-ink">
              <Settings size={16} /> Settings
            </Link>
            <button onClick={signOut} className="flex h-10 w-full items-center gap-2.5 rounded-full px-3 text-[14px] text-ink-2 hover:bg-paper hover:text-ink">
              <LogOut size={16} /> Sign out
            </button>
          </div>
        </>
      )}
    </div>
  );

  return (
    <DashboardContext.Provider value={ctx}>
      <div className="min-h-dvh bg-[#efeee9]">
        {navOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className={cx("fade-in absolute inset-0 bg-ink/30", LIQUID_GLASS_NAV && "bg-ink/20")} onClick={() => setNavOpen(false)} />
            <aside className={cx("slide-in-left absolute inset-y-3 left-3 flex w-[300px] flex-col rounded-[24px] p-4", LIQUID_GLASS_NAV ? "bg-white shadow-[0_24px_60px_-24px_rgb(20_20_20/0.3)]" : "bg-white shadow-float")}>
              <div className="flex items-center justify-between px-1">
                <Logo size={32} href="/dashboard" />
                <button className="grid size-10 place-items-center rounded-full text-ink-3" onClick={() => setNavOpen(false)} aria-label="Close menu">
                  <X size={18} />
                </button>
              </div>
              <div className="mt-4">{projectSelect}</div>
              {LIQUID_GLASS_NAV ? (
                <div className="-mx-3 mt-2 flex min-h-0 flex-1 flex-col">
                  <LiquidNav sections={SECTIONS} isActive={isActive} roomy onNavigate={() => setNavOpen(false)} />
                  <div className="px-3">
                    <Link href="/dashboard/guides" onClick={() => setNavOpen(false)} aria-current={academyActive ? "page" : undefined} className={cx("flex h-11 items-center gap-3 rounded-[12px] px-3 text-[14.5px] transition-colors", academyActive ? "bg-[#f1f1ed] font-medium text-navy-950" : "text-ink-3 hover:bg-[#f7f7f4] hover:text-navy-950")}>
                      <BookOpen size={18} strokeWidth={1.7} /> 2kPay Academy
                    </Link>
                  </div>
                </div>
              ) : (
                <nav className="mt-5 min-h-0 flex-1 space-y-4 overflow-y-auto" aria-label="Dashboard">
                  {SECTIONS.map((sec) => (
                    <div key={sec.label}>
                      {sec.items.length > 1 && <div className="mb-1 px-4 text-[11.5px] font-semibold text-ink-4">{sec.label}</div>}
                      {sec.items.map((n) => (
                        <Link
                          key={n.href}
                          href={n.href}
                          onClick={() => setNavOpen(false)}
                          className={cx("flex h-11 items-center gap-3 rounded-full px-4 text-[14.5px]", isActive(n.href) ? "bg-navy-950 font-medium text-white" : "text-ink-2 hover:bg-paper")}
                        >
                          <n.icon size={17} /> {n.label}
                        </Link>
                      ))}
                    </div>
                  ))}
                  <Link href="/dashboard/guides" onClick={() => setNavOpen(false)} className={cx("flex h-11 items-center gap-3 rounded-full px-4 text-[14.5px]", academyActive ? "bg-navy-950 text-white" : "text-ink-2 hover:bg-paper")}>
                    <BookOpen size={17} /> 2kPay Academy
                  </Link>
                </nav>
              )}
              <div className="mt-3 space-y-2">
                {modeToggle}
                <button onClick={signOut} className={cx("flex h-11 w-full items-center justify-center gap-2 rounded-full text-[14px] text-ink-2", LIQUID_GLASS_NAV ? "bg-[#f4f4f0] hover:bg-[#edede8]" : "bg-paper")}>
                  <LogOut size={16} /> Sign out
                </button>
              </div>
            </aside>
          </div>
        )}

        {LIQUID_GLASS_NAV ? (
          <>
            {/* Logo card: same width and surface as the menu below; a square badge when the menu is compact */}
            <Link
              href="/dashboard"
              aria-label="2kPay home"
              title={compact ? "2kPay" : undefined}
              className={cx(
                "fixed left-4 top-4 z-30 hidden h-[60px] items-center gap-3 overflow-hidden whitespace-nowrap rounded-[20px] pl-3 transition-[width,transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#fbfbf9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-950/25 motion-reduce:transition-none lg:flex",
                GLASS_PANEL,
                compact ? "w-[60px] translate-x-3" : "w-[264px] translate-x-0",
              )}
            >
              {/* The supplied icon, unaltered */}
              <Image src="/brand/2k-icon.png" alt="" width={36} height={36} priority className="shrink-0" />
              <span className={cx("leading-tight transition-opacity duration-150 motion-reduce:transition-none", compact ? "opacity-0" : "opacity-100")}>
                <span className="block text-[16px] font-semibold tracking-[-0.02em] text-navy-950">2kPay</span>
                <span className="block text-[12px] text-ink-4">Merchant dashboard</span>
              </span>
            </Link>
            {/* Menu: flat white panel, quiet labels, one soft highlight that glides to the current page */}
            <aside
              className={cx(
                "fixed bottom-4 left-4 top-[92px] z-30 hidden flex-col rounded-[24px] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:flex",
                GLASS_PANEL,
                compact ? "w-[84px]" : "w-[264px]",
              )}
            >
              <LiquidNav sections={SECTIONS} isActive={isActive} compact={compact} />
              <div className="space-y-px border-t border-line/70 p-3">
                <Link
                  href="/dashboard/guides"
                  aria-current={academyActive ? "page" : undefined}
                  title={compact ? "2kPay Academy" : undefined}
                  className={cx(
                    "flex h-9 items-center gap-3 overflow-hidden whitespace-nowrap rounded-[12px] text-[14px] transition-colors duration-150 motion-reduce:transition-none",
                    compact ? "pl-[21px]" : "px-3",
                    academyActive ? "bg-[#f1f1ed] font-medium text-navy-950" : "text-ink-3 hover:bg-[#f7f7f4] hover:text-navy-950",
                  )}
                >
                  <BookOpen size={18} strokeWidth={academyActive ? 2 : 1.7} className="shrink-0" />
                  <span className={cx("transition-opacity duration-150 motion-reduce:transition-none", compact ? "opacity-0" : "opacity-100")}>2kPay Academy</span>
                </Link>
                <button
                  onClick={toggleCompact}
                  aria-label={compact ? "Expand menu" : "Collapse menu"}
                  aria-expanded={!compact}
                  title={compact ? "Expand menu" : "Collapse menu"}
                  className={cx(
                    "flex h-9 w-full items-center gap-3 overflow-hidden whitespace-nowrap rounded-[12px] text-[14px] text-ink-4 transition-colors duration-150 hover:bg-[#f7f7f4] hover:text-navy-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-950/25 motion-reduce:transition-none",
                    compact ? "pl-[21px]" : "px-3",
                  )}
                >
                  {compact ? <PanelLeftOpen size={18} strokeWidth={1.7} className="shrink-0" /> : <PanelLeftClose size={18} strokeWidth={1.7} className="shrink-0" />}
                  <span className={cx("transition-opacity duration-150 motion-reduce:transition-none", compact ? "opacity-0" : "opacity-100")}>Collapse</span>
                </button>
              </div>
            </aside>
          </>
        ) : (
          <>
        {/* Left menu: white floating panel, grouped, black pill for the current page */}
        {/* Logo sits on its own, on the page background, level with the top bar */}
        <div className="fixed left-4 top-4 z-30 hidden h-[60px] w-[264px] items-center px-4 lg:flex">
          <Logo size={40} href="/dashboard" />
        </div>
        <aside className="fixed bottom-4 left-4 top-[92px] z-30 hidden w-[264px] flex-col rounded-[32px] bg-white lg:flex">
          <nav className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-3 pb-3 pt-3" aria-label="Dashboard">
            {SECTIONS.map((sec) => (
              <div key={sec.label}>
                {sec.items.length > 1 && <div className="mb-1 px-4 text-[11px] font-semibold text-ink-4">{sec.label}</div>}
                <div className="flex flex-col gap-0.5">
                  {sec.items.map((n) => {
                    const active = isActive(n.href);
                    return (
                      <Link
                        key={n.href}
                        href={n.href}
                        aria-current={active ? "page" : undefined}
                        className={cx("flex h-10 items-center gap-3 rounded-full px-4 text-[14px] transition-colors", active ? "bg-navy-950 font-medium text-white" : "text-ink-2 hover:bg-[#f3f3ef] hover:text-ink")}
                      >
                        <n.icon size={18} strokeWidth={active ? 2.2 : 1.8} /> {n.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
          <div className="p-3 pt-0">
            <Link
              href="/dashboard/guides"
              className={cx("flex items-center gap-3 rounded-[22px] p-2.5 transition-colors", academyActive ? "bg-ice" : "bg-[#f3f3ef] hover:bg-[#ebebe5]")}
            >
              <span className="grid size-10 place-items-center rounded-full bg-navy-950 text-ice">
                <BookOpen size={18} />
              </span>
              <span className="leading-tight">
                <span className="block text-[14px] font-medium text-ink">2kPay Academy</span>
                <span className="text-[12.5px] text-ink-3">Step-by-step guides</span>
              </span>
            </Link>
          </div>
        </aside>
          </>
        )}

        <div className={cx("px-3 pb-8 transition-[padding] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:px-6 lg:pr-6", compact ? "lg:pl-[120px]" : "lg:pl-[300px]")}>
          <header className={cx("sticky top-0 z-20 -mx-3 flex items-center gap-2 bg-[#efeee9]/90 px-3 py-4 backdrop-blur transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:-mx-6 sm:px-6 lg:-mr-6 lg:ml-0 lg:pl-0", headerHidden ? "-translate-y-full" : "translate-y-0")}>
            <button className="grid size-11 place-items-center rounded-full bg-white text-ink lg:hidden" onClick={() => setNavOpen(true)} aria-label="Open menu">
              <Menu size={19} />
            </button>
            <span className="lg:hidden">
              <Logo size={30} href="/dashboard" />
            </span>
            <div className="ml-auto flex items-center gap-2">
              <div className="hidden w-[220px] md:block">{projectSelect}</div>
              <div className="hidden sm:block">{modeToggle}</div>
              {accountMenu}
            </div>
          </header>

          {env === "test" && (
            <div className="mb-3 sm:hidden">
              <span className="rounded-full bg-[#ffd05d] px-3 py-1 text-[12px] font-medium text-[#3d2c00]">Test mode</span>
            </div>
          )}

          <main key={pathname} className="page-in">{children}</main>
        </div>
      </div>
    </DashboardContext.Provider>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-[30px] font-semibold tracking-[-0.035em] text-navy-950 sm:text-[38px]">{title}</h1>
        {description && <p className="mt-1 text-[14.5px] text-ink-3">{description}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, body, action, icon: Icon = Inbox }: { title: string; body: string; action?: ReactNode; icon?: typeof Inbox }) {
  return (
    <div className="rounded-[32px] bg-white px-6 py-14 text-center">
      <span className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-ice text-navy-950">
        <Icon size={26} />
      </span>
      <p className="text-[17px] font-semibold tracking-[-0.02em] text-navy-950">{title}</p>
      <p className="mx-auto mt-1.5 max-w-[420px] text-[14px] text-ink-2">{body}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-full bg-line-2", className)} />;
}
