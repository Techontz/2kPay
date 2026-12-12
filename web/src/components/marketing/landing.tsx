import {
  ArrowRight, ArrowUp, ChartColumn, ChevronsRight, Gauge, Grid2x2, MoreVertical, Receipt, Send,
  ShieldCheck, Store, User, Wallet,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { cx } from "@/components/ui";
import { Face } from "./bits";
import { AppleLogo, GooglePlayLogo } from "./store-icons";

const WRAP = "mx-auto max-w-[1180px] px-5 md:px-6";

function Heading({ children, sub, className }: { children: React.ReactNode; sub?: string; className?: string }) {
  return (
    <div data-reveal="stagger" className={cx("text-center", className)}>
      <h2 className="headline mx-auto text-[40px] text-navy-950 sm:text-[60px]">{children}</h2>
      {sub && <p className="mx-auto mt-5 max-w-[600px] text-[17px] leading-[1.5] text-ink-3 sm:text-[18px]">{sub}</p>}
    </div>
  );
}

/* ---------- Collect from every local wallet ---------- */

export function ZeroFriction() {
  return (
    <section id="features" className="scroll-mt-24 bg-white py-24 sm:py-32">
      <div className={WRAP}>
        <Heading sub="Take payments from every major mobile money wallet without juggling provider contracts, formats and callbacks. 2kPay handles the plumbing.">
          Collect from every
          <br />
          local wallet
        </Heading>

        <div data-reveal="stagger" className="mt-16 grid gap-3 lg:grid-cols-2">
          <FeatureCard
            title={<>Instant mobile money<br />collections</>}
            body="Send a payment prompt to your customer’s phone. They approve with their PIN, and you get a signed webhook the moment it succeeds."
          >
            <div className="relative mx-auto w-full max-w-[400px]">
              <div aria-hidden className="absolute inset-x-6 -bottom-3 top-6 -rotate-[4deg] rounded-[20px] bg-white/70 shadow-sm ring-1 ring-black/[0.03]" />
              <div aria-hidden className="absolute inset-x-3 -bottom-1.5 top-3 rotate-[2deg] rounded-[20px] bg-white/80 shadow-sm ring-1 ring-black/[0.03]" />
              <CollectCard />
            </div>
          </FeatureCard>

          <FeatureCard
            title={<>Built for small<br />businesses</>}
            body="Sign up with an email, test everything in the sandbox and invite your team with the right roles. No setup or monthly fees."
          >
            <div className="relative mx-auto w-full max-w-[420px]">
              <div className="rounded-[20px] bg-white px-7 pb-2 pt-6 shadow-[0_30px_60px_-30px_rgb(20_20_20/0.3)]">
                <div className="flex items-center justify-between text-[17px] text-navy-950">
                  Dashboard <MoreVertical size={18} className="text-ink-3" />
                </div>
                <div className="mt-24 space-y-3 pb-6">
                  <div className="h-7 w-2/3 rounded-full bg-paper" />
                  <div className="h-7 rounded-full bg-paper" />
                  <div className="h-7 w-1/2 rounded-full bg-paper" />
                </div>
              </div>
              <div className="absolute inset-x-[-18px] top-[68px] flex items-center justify-between rounded-full bg-white p-2 shadow-[0_20px_40px_-14px_rgb(20_20_20/0.35)] ring-1 ring-black/[0.04] sm:inset-x-[-36px]">
                <Face name="baraka" size={64} ring />
                <span className="h-px flex-1 bg-line" />
                <span className="grid size-16 place-items-center rounded-full bg-ice text-navy-900 ring-[3px] ring-ice-2">
                  <Store size={26} />
                </span>
                <span className="h-px flex-1 bg-line" />
                <span className="grid size-16 place-items-center rounded-full bg-navy-900 text-ice ring-[3px] ring-navy-100">
                  <Wallet size={26} />
                </span>
              </div>
            </div>
          </FeatureCard>
        </div>
      </div>
    </section>
  );
}

function FeatureCard({ title, body, children }: { title: React.ReactNode; body: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[20px] bg-paper px-6 pb-14 pt-12 text-center sm:px-14">
      <div className="flex min-h-[340px] w-full items-center">{children}</div>
      <h3 className="mt-14 text-[30px] font-medium leading-[1.1] tracking-[-0.035em] text-navy-950 sm:text-[36px]">{title}</h3>
      <p className="mt-4 max-w-[460px] text-[16px] leading-[1.5] text-ink-3 sm:text-[17px]">{body}</p>
    </div>
  );
}

export function CollectCard({ compact }: { compact?: boolean }) {
  return (
    <div className={cx("relative rounded-[20px] bg-white shadow-[0_30px_60px_-28px_rgb(20_20_20/0.35)] ring-1 ring-black/[0.03]", compact ? "p-3.5" : "p-5")}>
      <div className={cx("flex items-center gap-2 text-ink-3", compact ? "text-[10px]" : "text-[15px]")}>
        <span className={cx("grid place-items-center rounded-full bg-ice text-navy-900", compact ? "size-4" : "size-7")}>
          <User size={compact ? 9 : 14} />
        </span>
        From <span className="text-navy-950">Daudi Mushi</span>
      </div>
      <div className={cx("mt-2 font-medium tracking-[-0.03em] text-navy-950 tnum", compact ? "text-[16px]" : "text-[30px]")}>TZS 12,500</div>

      <div className="my-4 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className={cx("rounded-full bg-paper text-ink-3", compact ? "px-2 py-0.5 text-[8.5px]" : "px-3 py-1 text-[13px]")}>M-Pesa · PIN prompt</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <div className={cx("flex items-center gap-2 text-ink-3", compact ? "text-[10px]" : "text-[15px]")}>
        <Face name="amina" size={compact ? 16 : 28} />
        To <span className="text-navy-950">Kahawa Café</span>
      </div>
      <div className={cx("mt-2 font-medium tracking-[-0.03em] text-navy-950 tnum", compact ? "text-[16px]" : "text-[30px]")}>TZS 12,500</div>

      <div className={cx("flex items-center gap-3 rounded-full bg-paper", compact ? "mt-3 p-1" : "mt-5 p-1.5")}>
        <span className={cx("grid place-items-center rounded-full bg-navy-900 text-white", compact ? "size-6" : "size-12")}>
          <ChevronsRight size={compact ? 12 : 22} />
        </span>
        <span className={cx("text-ink-3", compact ? "text-[9px]" : "text-[15px]")}>Customer approves with PIN</span>
      </div>
    </div>
  );
}

/* ---------- Why businesses choose 2kPay ---------- */

const WHY = [
  { title: "Speed", body: "PIN prompts in seconds and real-time payment status", icon: Gauge },
  { title: "Security", body: "Signed webhooks, scoped API keys and IP allowlists", icon: ShieldCheck },
  { title: "Transparency", body: "The fee on every payment, recorded in your ledger", icon: Receipt },
  { title: "Ease of use", body: "A simple dashboard for non-technical teams", icon: ChartColumn },
];

export function WhyChoose() {
  return (
    <section id="why" className="scroll-mt-24 overflow-hidden bg-white pb-24 pt-8 sm:pb-32">
      <div className="mx-auto max-w-[1280px] px-5 md:px-6">
        <div className="grid gap-3 lg:grid-cols-[1fr_1.55fr_1fr] lg:items-start">
          <div data-reveal="stagger" className="order-2 grid gap-3 sm:grid-cols-2 lg:order-1 lg:grid-cols-1 lg:pt-[260px]">
            <WhyTile {...WHY[0]} />
            <WhyTile {...WHY[1]} />
          </div>

          <div className="order-1 lg:order-2">
            <Heading className="mb-12 lg:mb-24">
              What you get
              <br />
              with 2kPay
            </Heading>
            <PhonesPanel />
          </div>

          <div data-reveal="stagger" className="order-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 lg:pt-[90px]">
            <WhyTile {...WHY[2]} />
            <WhyTile {...WHY[3]} />
          </div>
        </div>
      </div>
    </section>
  );
}

function WhyTile({ title, body, icon: Icon }: (typeof WHY)[number]) {
  return (
    <div className="rounded-[20px] bg-paper p-7 sm:p-8">
      <Icon size={22} strokeWidth={1.8} className="text-navy-950" />
      <h3 className="mt-10 text-[22px] font-medium tracking-[-0.025em] text-navy-950">{title}</h3>
      <p className="mt-1.5 text-[15.5px] leading-[1.5] text-ink-3">{body}</p>
    </div>
  );
}

function PhoneFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cx("rounded-[48px] bg-[#1b1d21] p-[9px] shadow-[0_40px_80px_-30px_rgb(20_20_20/0.6),inset_0_0_0_1.5px_#5b6069]", className)}>
      <div className="relative h-full overflow-hidden rounded-[40px]">
        <span className="absolute left-1/2 top-2.5 z-10 h-[26px] w-[92px] -translate-x-1/2 rounded-full bg-black" />
        {children}
      </div>
    </div>
  );
}

function PhonesPanel() {
  const people = [
    ["neema", "Neema"],
    ["juma", "Juma"],
    ["rehema", "Rehema"],
    ["daudi", "Daudi"],
    ["baraka", "Baraka"],
  ] as const;
  return (
    <div className="relative h-[520px] overflow-hidden rounded-[20px] bg-[linear-gradient(180deg,#c9f713_0%,#dcfb5a_40%,#f7fde6_100%)] sm:h-[600px]">
      {/* Splash phone */}
      <PhoneFrame className="absolute left-[6%] top-[12%] hidden h-[600px] w-[270px] sm:block">
        <div className="flex h-full flex-col items-center justify-center bg-[repeating-linear-gradient(90deg,#141414_0_22px,#1f1f1f_22px_44px)]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgb(211_255_0/0.45),transparent_65%)]" />
          <Image src="/brand/2k-icon.png" alt="2K" width={112} height={112} className="relative" />
          <span className="relative mt-5 text-[40px] font-semibold tracking-[-0.03em] text-white">2kPay</span>
        </div>
      </PhoneFrame>

      {/* App phone */}
      <PhoneFrame className="absolute left-1/2 top-[24%] z-10 h-[600px] w-[280px] -translate-x-1/2 sm:left-auto sm:right-[5%] sm:translate-x-0">
        <div className="h-full bg-[#f4f5f7] px-4 pt-3 text-left">
          <div className="flex items-center justify-between px-3 text-[13px] font-semibold text-navy-950">
            9:41
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-4 rounded-[3px] border border-navy-950" />
            </span>
          </div>
          <div className="mt-5 rounded-[22px] bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Face name="amina" size={34} ring />
                <div className="leading-tight">
                  <div className="text-[13px] font-semibold text-navy-950">Amina Juma</div>
                  <div className="text-[11px] text-ink-3">Kahawa Café</div>
                </div>
              </div>
              <div className="flex gap-1.5">
                <span className="grid size-8 place-items-center rounded-full bg-ice text-navy-900">
                  <Grid2x2 size={14} />
                </span>
                <span className="grid size-8 place-items-center rounded-full bg-ice text-navy-900">
                  <Send size={13} />
                </span>
              </div>
            </div>
            <div className="mt-9 text-[12px] text-ink-2">Available balance</div>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-[27px] font-medium tracking-[-0.04em] text-navy-950 tnum">TZS 4,812,500</span>
            </div>
            <span className="mt-1 inline-block rounded-full bg-warn-soft px-2 py-0.5 text-[10px] font-semibold text-warn">Sandbox</span>
          </div>
          <div className="mt-5 grid grid-cols-4 text-center text-[11px] text-ink-2">
            {[
              ["Collect", ArrowUp],
              ["Refund", ChevronsRight],
              ["Payments", Receipt],
              ["Share", Send],
            ].map(([label, I]) => {
              const Ico = I as typeof ArrowUp;
              return (
                <div key={label as string} className="flex flex-col items-center gap-1.5">
                  <span className="grid size-12 place-items-center rounded-full bg-navy-900 text-white">
                    <Ico size={17} />
                  </span>
                  {label as string}
                </div>
              );
            })}
          </div>
          <div className="mt-6 flex items-center justify-between text-[13px]">
            <span className="font-medium text-navy-950">Recent customers</span>
            <span className="font-medium text-accent">See all</span>
          </div>
          <div className="mt-3 flex justify-between">
            {people.map(([f, n]) => (
              <div key={f} className="flex flex-col items-center gap-1 text-[10.5px] text-ink-2">
                <Face name={f} size={44} ring />
                {n}
              </div>
            ))}
          </div>
        </div>
      </PhoneFrame>
    </div>
  );
}

/* ---------- Call to action ---------- */

export function CtaPanel() {
  return (
    <section className="relative bg-white pb-0 pt-8">
      <div aria-hidden className="absolute inset-x-0 bottom-0 top-1/2 rounded-t-[48px] bg-paper" />
      <div className={cx(WRAP, "relative")}>
        <div data-reveal className="relative overflow-hidden rounded-[20px] bg-ice px-6 pb-20 pt-16 text-center sm:pb-24">
          <Image src="/brand/2k-icon.png" alt="2K" width={64} height={64} className="mx-auto" />
          <h2 className="headline relative mx-auto mt-8 max-w-[760px] text-[44px] text-navy-950 sm:text-[80px]">Start with a free sandbox account</h2>
          <p className="relative mt-6 text-[17px] text-navy-950/70 sm:text-[19px]">Run your first test payment today. Live payments come after your business is verified.</p>
          <div className="relative mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/register" className="inline-flex h-14 items-center rounded-full bg-navy-900 px-10 text-[16px] text-white transition-colors hover:bg-navy-800">
              Create account
            </Link>
            <a href="#features" className="inline-flex h-14 items-center rounded-full px-10 text-[16px] text-navy-950 ring-1 ring-inset ring-navy-900/80 transition-colors hover:bg-white/40">
              Learn more
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Footer ---------- */

const COLUMNS = [
  { title: "Product", links: [["Features", "#features"], ["Pricing", "#pricing"], ["Try a payment", "#demo"]] },
  { title: "Developers", links: [["Sandbox", "/register"], ["API keys", "/dashboard/developers"], ["Webhooks", "/dashboard/developers"]] },
  { title: "Account", links: [["Sign in", "/login"], ["Create account", "/register"], ["Dashboard", "/dashboard"]] },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-paper">
      <div className={cx(WRAP, "relative pt-20 sm:pt-24")}>
        <div className="flex flex-col gap-4 border-b border-line pb-14 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="headline text-[44px] text-navy-950 sm:text-[60px]">Contact us</h2>
          <Link href="/register" className="headline group inline-flex items-center gap-4 text-[30px] text-navy-950 sm:text-[60px]">
            Start in sandbox
            <ArrowRight className="size-8 transition-transform group-hover:translate-x-1 sm:size-12" />
          </Link>
        </div>

        <div className="grid gap-12 pt-14 lg:grid-cols-[1fr_520px]">
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            {COLUMNS.map((c) => (
              <div key={c.title}>
                <div className="text-[24px] font-medium tracking-[-0.03em] text-navy-950 sm:text-[28px]">{c.title}</div>
                <ul className="mt-6 space-y-4 text-[17px] text-ink-2">
                  {c.links.map(([label, href]) => (
                    <li key={label}>
                      <Link href={href} className="transition-colors hover:text-navy-950">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="relative flex h-[310px] overflow-hidden rounded-[20px] bg-white/80 p-8 shadow-[0_30px_60px_-30px_rgb(20_20_20/0.3)] ring-1 ring-black/[0.03]">
            <div className="flex flex-col justify-between">
              <div className="text-[26px] font-medium leading-[1.15] tracking-[-0.03em] text-navy-950">
                2kPay app,
                <br />
                coming soon:
              </div>
              <div className="flex gap-5 text-center text-[14px] text-ink-2">
                <div className="flex flex-col items-center gap-2" title="Coming soon to the App Store">
                  <span className="grid size-16 place-items-center rounded-full bg-navy-900 pb-0.5 text-white">
                    <AppleLogo size={27} />
                  </span>
                  App Store
                </div>
                <div className="flex flex-col items-center gap-2" title="Coming soon to Google Play">
                  <span className="grid size-16 place-items-center rounded-full bg-navy-900 pl-1">
                    <GooglePlayLogo size={25} />
                  </span>
                  Google Play
                </div>
              </div>
            </div>
            <PhoneFrame className="absolute -bottom-24 right-6 hidden h-[330px] sm:block w-[210px] !rounded-[38px] !p-[7px] sm:right-10">
              <div className="h-full bg-[#f4f5f7] px-3 pt-10">
                <div className="mb-3 text-center text-[11px] font-semibold text-navy-950">Collect</div>
                <CollectCard compact />
              </div>
            </PhoneFrame>
          </div>
        </div>

        <div className="mt-20 flex flex-col gap-8 pb-12 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-center gap-5 sm:gap-8">
            <Image src="/brand/2k-mark.png" alt="2K" width={197} height={150} className="h-[56px] w-auto sm:h-[118px]" />
            <span className="text-[72px] font-semibold leading-[0.8] tracking-[-0.05em] text-navy-950 sm:text-[150px]">2kPay</span>
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-2 pb-2 text-[15px] text-ink-2 lg:flex-nowrap lg:whitespace-nowrap">
            <span>Sandbox data only. No money moves.</span>
            <span>Photos: Unsplash</span>
            <span>© 2026 2kPay</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
