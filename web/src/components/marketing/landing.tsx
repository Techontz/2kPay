import "./business.css";
import { ArrowUp, ChevronsRight, Grid2x2, Receipt, Send } from "lucide-react";
import { Sculpture } from "./sculpture";
import Image from "next/image";
import Link from "next/link";
import { cx } from "@/components/ui";
import { Face } from "./bits";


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
        <Heading sub="Connect once to accept mobile money from customers across East Africa.">
          One API for mobile money.
        </Heading>

        <div data-reveal="stagger" className="mt-12 grid gap-5 md:grid-cols-2">
          {[
            ["wallet","Collect by phone","Send a payment prompt to your customer’s phone. When they approve with their PIN, you get a signed webhook."],
            ["shop","Bring your team","Invite your team and choose what each person can access. Test together in the sandbox before going live."],
          ].map(([icon,title,body])=>(
            <article key={icon} className="group rounded-[32px] bg-[#f5f5f7] px-6 pb-12 pt-6 text-center first:bg-[#f5f1ff] sm:px-10">
              <Sculpture name={icon} className="mx-auto w-52 sm:w-64"/>
              <h3 className="mt-5 text-[32px] tracking-tight sm:text-[38px]">{title}</h3>
              <p className="mx-auto mt-3 max-w-[380px] text-[17px] leading-relaxed text-ink-2">{body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const WHY = [
  ["bolt","Real-time updates","Send PIN prompts in seconds and follow each payment as it happens."],
  ["shield","Secure access","Protect your integration with signed webhooks, scoped API keys and IP allowlists."],
  ["paid","Clear fees","See the fee for each payment alongside the amount in your ledger."],
  ["chart","Simple reporting","Check sales and find customer payments from one dashboard."],
];

export function WhyChoose() {
  return (
    <section id="why" className="scroll-mt-24 overflow-hidden bg-white pb-24 sm:pb-32">
      <div className={WRAP}>
        <Heading>Built for business.</Heading>
        <div className="mt-12 grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
          <PhonesPanel/>
          <div data-reveal="stagger" className="divide-y divide-black/10">
            {WHY.map(([icon,title,body])=>(
              <article key={icon} className="group flex items-center gap-4 py-5 sm:gap-7 sm:py-6">
                <Sculpture name={icon} className="w-20 shrink-0 sm:w-24"/>
                <div>
                  <h3 className="text-[23px] tracking-tight sm:text-[27px]">{title}</h3>
                  <p className="mt-1 max-w-[370px] text-[16px] leading-relaxed text-ink-2">{body}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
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
    <div className="business-stage group relative isolate h-[510px] overflow-hidden rounded-[32px] sm:h-[620px]">
      <div aria-hidden className="business-orbit"/>
      <PhoneFrame className="business-phone absolute left-1/2 top-14 h-[600px] w-[280px] -translate-x-1/2 sm:top-20">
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
      <div aria-hidden className="business-alert absolute bottom-10 left-3 flex items-center gap-3 rounded-3xl border border-white bg-white/95 py-3 pl-2 pr-6 shadow-xl backdrop-blur-lg sm:bottom-16 sm:left-8">
        <Image src="/brand/2k-icon.png" alt="" width={42} height={42} className="ml-2"/>
        <div className="leading-tight"><span className="text-sm text-ink-2">Payment received</span><div className="text-xl font-bold tracking-tight">+ TZS 18,000</div></div>
      </div>
    </div>
  );
}

/* ---------- Call to action ---------- */

export function CtaPanel() {
  return (
    <section className="relative bg-white pb-0 pt-8">
      <div aria-hidden className="absolute inset-x-0 bottom-0 top-1/2 rounded-t-[48px] bg-paper" />
      <div className={cx(WRAP, "relative")}>
        <div data-reveal className="pay-signup group relative overflow-hidden rounded-[20px] bg-ice px-6 pb-20 pt-16 text-center sm:pb-24">
          <Sculpture name="send" className="relative mx-auto w-36"/>
          <h2 className="headline relative mx-auto mt-2 max-w-[760px] text-[44px] text-navy-950 sm:text-[80px]">Build with 2kPay.</h2>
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
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
          <div>
            <div className="flex items-center gap-2 text-2xl font-bold tracking-tight">
              <Image src="/brand/2k-icon.png" alt="" width={36} height={36} />2kPay
            </div>
            <p className="mt-4 text-sm text-ink-2">Coming soon to iOS and Android.</p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {COLUMNS.map((c) => (
              <div key={c.title}>
                <div className="text-base font-semibold">{c.title}</div>
                <ul className="mt-4 space-y-3 text-sm text-ink-2">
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

        </div>
        <div className="mt-14 border-t border-line py-6">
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
