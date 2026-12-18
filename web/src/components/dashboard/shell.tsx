"use client";

import { ChevronRight, BookOpen, Code2, Inbox, FolderKanban, KeyRound, LayoutGrid, Link2, List, LogOut, Menu as MenuIcon, Palette, PanelLeftClose, PanelLeftOpen, ScrollText, Search, Settings, ShieldCheck, Webhook, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Logo, cx } from "@/components/ui";
import { api, session, type Project, type User } from "@/lib/api";
import { Select } from "@/components/select";
import { useHideOnScroll } from "@/lib/use-hide-on-scroll";
import { dashboardArt, LiquidNav } from "@/components/dashboard/liquid-nav";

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
  const [compact, setCompact] = useState(() => typeof window !== "undefined" && window.localStorage.getItem(COMPACT_KEY) === "1");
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
      tone="frame"
      value={project?.id ?? ""}
      onChange={(v) => v && setProjectIdState(v)}
      options={projects.length ? projects.map((p) => ({ value: p.id, label: p.name })) : [{ value: "", label: "No projects yet" }]}
      icon={<FolderKanban size={16} />}
    />
  );

  const modeToggle = (
    <div className="flex h-11 items-center gap-3 rounded-full bg-white pl-4 pr-2" title={liveAllowed ? "Switch between test and live data" : "Live mode needs approval"}>
      <span className="text-[13.5px] font-medium text-navy-950">{env === "test" ? "Test mode" : "Live"}</span>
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

  const currentSection = SECTIONS.find((s) => s.items.some((i) => isActive(i.href)));

  const accountMenu = (
    <div className="relative">
      <button
        onClick={() => setMenuOpen((v) => !v)}
        className="grid size-11 place-items-center rounded-full bg-navy-950 text-[14px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-950"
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
      <div className="workspace merchant min-h-dvh bg-(--page)">
        {navOpen && (
          <div className="fixed inset-0 z-[70] lg:hidden">
            <div className="fade-in absolute inset-0 bg-navy-950/45" onClick={() => setNavOpen(false)} />
            <aside className="studio-drawer slide-in-left absolute inset-y-0 left-0 flex w-[min(320px,calc(100vw-48px))] flex-col">
              <div className="flex h-[68px] items-center justify-between pl-5 pr-3">
                <span className="flex [&>a]:flex"><Logo size={34} href="/dashboard" /></span>
                <button className="grid size-11 place-items-center rounded-full text-navy-950 hover:bg-navy-950/[0.07]" onClick={() => setNavOpen(false)} aria-label="Close menu">
                  <X size={20} />
                </button>
              </div>
              <div className="px-3 pb-1">{projectSelect}</div>
              <Menu isActive={isActive} academyActive={academyActive} onNavigate={() => setNavOpen(false)} />
              <div className="flex items-center gap-2 p-3 pt-1">
                {modeToggle}
                <button onClick={signOut} className="flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-white text-[14px] font-medium text-navy-950">
                  <LogOut size={16} /> Sign out
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* The menu and the header share one colour and one 68px top row, so they read as a single frame. */}
        <aside className="studio-rail fixed inset-y-0 left-0 z-30 hidden flex-col lg:flex" data-compact={compact}>
          <Link href="/dashboard" aria-label="2kPay home" className="studio-brand">
            <Image src="/brand/2k-icon.png" alt="" width={36} height={36} priority />
            {!compact && <span>2kPay</span>}
          </Link>
          <Menu compact={compact} onExpand={toggleCompact} isActive={isActive} academyActive={academyActive} />
        </aside>

        <div className={cx("px-3 pb-8 transition-[padding] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:px-6", compact ? "lg:pl-[108px]" : "lg:pl-[296px]")}>
          <header
            className={cx(
              "studio-header sticky top-0 z-20 -mx-3 mb-5 flex h-[68px] items-center gap-2 px-3 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:-mx-6 sm:px-6 lg:translate-y-0 lg:pl-4",
              headerHidden ? "-translate-y-[calc(100%+24px)]" : "translate-y-0",
            )}
          >
            <div className="hidden items-center gap-1.5 text-[15px] tracking-[-0.01em] lg:flex">
              <button type="button" onClick={toggleCompact} aria-label={compact ? "Expand menu" : "Collapse menu"} aria-expanded={!compact} className="grid size-11 place-items-center rounded-full text-navy-950 transition-colors hover:bg-navy-950/[0.07]">
                {compact ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
              </button>
              {currentSection && currentSection.items.length > 1 && (
                <>
                  <span className="text-navy-950/70">{currentSection.label}</span>
                  <ChevronRight size={14} className="text-navy-950/50" aria-hidden />
                </>
              )}
              <span className="font-semibold text-navy-950">{academyActive ? "2kPay Academy" : currentSection?.items.find((i) => isActive(i.href))?.label}</span>
            </div>
            <button className="grid size-11 place-items-center rounded-full text-navy-950 hover:bg-navy-950/[0.07] lg:hidden" onClick={() => setNavOpen(true)} aria-label="Open menu">
              <MenuIcon size={21} />
            </button>
            <span className="flex lg:hidden [&>a]:flex">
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
  const path = usePathname();
  const art = dashboardArt(path);
  return (
    <div className="merchant-title mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-center gap-3 sm:gap-5">
        <Image unoptimized src={`/sculptures/${art}.webp`} alt="" width={90} height={90} className="merchant-art size-16 shrink-0 sm:size-[90px]" />
        <div>
        <h1 className="text-[26px] font-bold tracking-[-0.04em] text-navy-950 sm:text-[32px]">{title}</h1>
        {description && <p className="mt-1 text-[14.5px] text-ink-3">{description}</p>}
      </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, body, action, icon: Icon = Inbox }: { title: string; body: string; action?: ReactNode; icon?: typeof Inbox }) {
  return (
    <div className="rounded-2xl bg-white px-6 py-14 text-center">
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

/** Search, pages and the Academy link. Shared by the desktop menu and the phone drawer. */
function Menu({ isActive, academyActive, compact = false, onNavigate, onExpand }: { isActive: (href: string) => boolean; academyActive: boolean; compact?: boolean; onNavigate?: () => void; onExpand?: () => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const q = compact ? "" : query.trim().toLowerCase();
  const sections = useMemo(
    () =>
      q
        ? SECTIONS.map((s) => ({ ...s, items: s.label.toLowerCase().includes(q) ? s.items : s.items.filter((i) => i.label.toLowerCase().includes(q)) })).filter((s) => s.items.length)
        : SECTIONS,
    [q],
  );

  return (
    <>
      {compact ? (
        // Same size and place as the search box, so nothing below moves when the menu collapses.
        <button
          type="button"
          className="studio-search justify-center"
          aria-label="Find a page"
          title="Find a page"
          onClick={() => {
            if (onExpand) flushSync(onExpand);
            input.current?.focus();
          }}
        >
          <Search size={20} strokeWidth={1.75} aria-hidden />
        </button>
      ) : (
        <form
          role="search"
          className="studio-search"
          onSubmit={(e) => {
            e.preventDefault();
            const first = q && sections[0]?.items[0];
            if (!first) return;
            router.push(first.href);
            setQuery("");
            onNavigate?.();
          }}
        >
          <Search size={20} strokeWidth={1.75} aria-hidden />
          <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setQuery("")} placeholder="Find a page" aria-label="Find a page" autoComplete="off" />
        </form>
      )}
      {sections.length === 0 && <p className="px-6 pt-3 text-[14px] text-navy-950/75">No page with that name.</p>}
      <LiquidNav sections={sections} isActive={isActive} compact={compact} onNavigate={onNavigate} />
      <AcademyLink active={academyActive} compact={compact} onNavigate={onNavigate} />
    </>
  );
}

function AcademyLink({active,compact=false,onNavigate}:{active:boolean;compact?:boolean;onNavigate?:()=>void}) {
  return (
    <Link href="/dashboard/guides" onClick={onNavigate} className="studio-academy" aria-current={active?"page":undefined} aria-label="2kPay Academy" title={compact?"2kPay Academy":undefined}>
      <BookOpen size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
      {!compact && <><span>2kPay Academy</span><ChevronRight size={16}/></>}
    </Link>
  );
}
