"use client";

import { FastForward, Plus, Puzzle } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/** A partner added by staff in the admin panel (Admin > Homepage). */
type Partner = { id: number; name: string; url: string | null; logo_url: string | null };

/** Networks 2kPay connects to, with their own artwork (public/brands, sources in SOURCES.txt). */
const NETWORKS: { name: string; logo: string; fit: number; bg?: string }[] = [
  { name: "M-Pesa", logo: "/brands/mpesa.png", fit: 68 },
  { name: "Mixx by Yas", logo: "/brands/yas.svg", fit: 66 },
  { name: "Airtel Money", logo: "/brands/airtel.svg", fit: 56 },
  { name: "HaloPesa", logo: "/brands/halotel.png", fit: 80 },
  { name: "M-PESA Kenya", logo: "/brands/mpesa-ke.svg", fit: 80 },
  { name: "MTN MoMo", logo: "/brands/mtn-mark.svg", fit: 82, bg: "#ffcb05" },
  { name: "Visa", logo: "/brands/visa.svg", fit: 58 },
  { name: "Mastercard", logo: "/brands/mastercard.svg", fit: 56 },
];

/** Starting numbers set by staff plus real sign-ups and payments (GET /api/public/stats). */
type Stats = { businesses: number; payments: number };

function useJson<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    let off = false;
    fetch(`/api${path}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => !off && d && setData(d))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [path]);
  return data;
}

/** Under the hero: two short promises, then the stats line and the brands we work with, scrolling (Quickpay-style). */
export function TrustStrip() {
  return (
    <>
      <section className="bg-white px-5 pb-16 pt-32 sm:pb-20 sm:pt-44">
        <div data-reveal="stagger" className="mx-auto grid max-w-[1100px] gap-8 sm:grid-cols-2 sm:gap-10">
          <Promise icon={<FastForward size={52} strokeWidth={1.4} />} text="Get started in a few minutes" />
          <Promise icon={<Puzzle size={50} strokeWidth={1.4} />} text="Accept all major payment methods" />
        </div>
      </section>

      <section className="overflow-hidden bg-[#eeefef] py-20 sm:py-24">
        <StatsLine />
        <LogoMarquee />
      </section>
    </>
  );
}

/** "1,000+ businesses use 2kPay and more than 10,000 payments processed", counting up into view. */
function StatsLine() {
  const s = useJson<Stats>("/public/stats");
  const big = "mx-1.5 inline-block align-baseline text-[34px] font-semibold tracking-[-0.035em] text-navy-950 tnum sm:text-[46px]";

  return (
    <p data-reveal className="mx-auto max-w-[1040px] px-5 text-center text-[19px] leading-[1.5] text-ink-2 sm:text-[24px]">
      {s ? (
        <>
          <span className={big}><CountUp to={s.businesses} />+</span>
          businesses use 2kPay and more than
          <span className={big}><CountUp to={s.payments} /></span>
          payments processed
        </>
      ) : (
        <>
          <span className={big}>8</span>payment networks through<span className={big}>1</span>integration, built for Africa
        </>
      )}
    </p>
  );
}

/** Counts up from 0 when the number scrolls into view. */
function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  // Only rendered after the stats load in the browser, so reading matchMedia here is safe.
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [n, setN] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el || still) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / 1400);
        setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to, still]);

  return <span ref={ref}>{(still ? to : n).toLocaleString("en-US")}</span>;
}

const circle = "grid size-[88px] shrink-0 place-items-center overflow-hidden rounded-full bg-white sm:size-[116px]";

function PartnerMark({ p }: { p: Partner }) {
  return p.logo_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={p.logo_url} alt={p.name} className="h-[46%] w-[70%] object-contain" />
  ) : (
    <span className="px-3 text-center text-[15px] font-bold leading-tight tracking-[-0.03em] text-navy-950 sm:text-[18px]">{p.name}</span>
  );
}

function LogoMarquee() {
  const partners = useJson<{ data: Partner[] }>("/public/partners")?.data ?? [];
  const items = [
    ...partners.map((p) =>
      p.url ? (
        <a key={`p-${p.id}`} href={p.url} target="_blank" rel="noreferrer" title={p.name} className={circle}>
          <PartnerMark p={p} />
        </a>
      ) : (
        <span key={`p-${p.id}`} title={p.name} className={circle}>
          <PartnerMark p={p} />
        </span>
      ),
    ),
    ...NETWORKS.map((n) => (
      <span key={`n-${n.name}`} title={n.name} className={circle} style={{ background: n.bg }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={n.logo} alt={n.name} className="max-w-none object-contain" style={{ width: `${n.fit}%`, height: `${n.fit}%` }} />
      </span>
    )),
    <Link
      key="join"
      href="/register"
      className="group grid size-[88px] shrink-0 place-items-center rounded-full border-2 border-dashed border-ink-4/60 text-center transition-colors hover:border-navy-950 sm:size-[116px]"
    >
      <span className="flex flex-col items-center gap-1.5 px-3 text-[12px] font-medium leading-tight text-ink-3 group-hover:text-navy-950 sm:text-[13px]">
        <Plus size={20} />
        Your business here
      </span>
    </Link>,
  ];

  // Repeat the set so one copy is always wider than the screen, then render it twice for the seamless loop.
  const set = [0, 1].flatMap((r) => items.map((el) => ({ el, k: `${r}-${el.key}` })));

  return (
    // Narrower strip with long fades at both ends (Quickpay-style); the mask fades the logos themselves.
    <div
      data-reveal
      className="marquee relative mx-auto mt-12 max-w-[1100px] overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_22%,black_78%,transparent)] sm:mt-16"
      style={{ ["--marquee-duration" as string]: "45s" }}
    >
      <div className="marquee-track flex w-max">
        {[0, 1].map((copy) => (
          <ul key={copy} className="flex shrink-0 items-center gap-4 pr-4 sm:gap-6 sm:pr-6" inert={copy === 1} aria-hidden={copy === 1} aria-label={copy === 0 ? "Partners and payment networks" : undefined}>
            {set.map(({ el, k }) => (
              <li key={k} className="shrink-0">
                {el}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

function Promise({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-6 sm:justify-center">
      <span className="shrink-0 text-navy-950">{icon}</span>
      <span className="text-[22px] font-semibold leading-snug tracking-[-0.02em] text-navy-950 sm:text-[26px]">{text}</span>
    </div>
  );
}
