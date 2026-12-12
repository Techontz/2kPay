import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { HeroPhones } from "./hero-phones";

/** Payment networks with their own artwork (public/brands, sources in SOURCES.txt). `bg` fills the circle when a logo has its own background. */
const NETWORKS: { name: string; src: string; fit: number; bg?: string }[] = [
  { name: "M-Pesa", src: "/brands/mpesa.png", fit: 72 },
  { name: "Mixx by Yas", src: "/brands/yas.svg", fit: 66 },
  { name: "Airtel Money", src: "/brands/airtel.svg", fit: 58 },
  { name: "HaloPesa", src: "/brands/halotel.png", fit: 86 },
  { name: "Visa", src: "/brands/visa.svg", fit: 62 },
  { name: "Mastercard", src: "/brands/mastercard.svg", fit: 60 },
  { name: "M-PESA Kenya", src: "/brands/mpesa-ke.svg", fit: 84 },
  { name: "MTN MoMo", src: "/brands/mtn-mark.svg", fit: 80, bg: "#ffcb05" },
];
const SHOWN = 6;

const COUNTRIES = [
  ["tz", "Tanzania"],
  ["ke", "Kenya"],
  ["ug", "Uganda"],
] as const;

/** One fixed size for every circle, so they stay perfect circles at every width. */
const circle = "grid size-[42px] shrink-0 place-items-center overflow-hidden rounded-full bg-white min-[400px]:size-[46px] sm:size-[64px] lg:size-[66px]";

export function Hero() {
  return (
    <section className="relative -mt-20 bg-ice pt-20">
      <div className="mx-auto grid max-w-[1180px] items-center px-5 pt-10 sm:pt-14 lg:min-h-[calc(100svh-170px)] lg:grid-cols-[1fr_1.15fr] lg:gap-2 lg:pt-6">
        <div className="relative z-10">
          <h1 className="text-[52px] leading-[0.95] tracking-[-0.045em] text-navy-950 min-[400px]:text-[56px] sm:text-[80px] lg:text-[96px]">
            <span className="rise block font-bold">Mobile</span>
            <span className="rise block font-bold" style={{ ["--rise-delay" as string]: 90 }}>Payments,</span>
            <span className="rise block font-light" style={{ ["--rise-delay" as string]: 180 }}>
              Made{" "}
              <span className="relative inline-block">
                Easy.
                {/* Hand-drawn underline, draws in on load (sasacompliance-style) */}
                <svg className="draw-line pointer-events-none absolute -bottom-[0.1em] left-[-2%] h-[0.22em] w-[104%] overflow-visible" viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden>
                  <defs>
                    <linearGradient id="hero-underline" x1="0" x2="1" y1="0" y2="0">
                      <stop offset="0" stopColor="#5b0aa0" />
                      <stop offset="1" stopColor="#8a12ec" />
                    </linearGradient>
                  </defs>
                  <path d="M4 13 C 70 5, 150 4, 220 7 S 290 11, 296 8" pathLength={1} fill="none" stroke="url(#hero-underline)" strokeLinecap="round" className="[stroke-width:5px] sm:[stroke-width:7px] lg:[stroke-width:8px]" vectorEffect="non-scaling-stroke" />
                </svg>
              </span>
            </span>
          </h1>
          <p className="rise mt-5 max-w-[460px] text-[17px] leading-relaxed text-navy-950/70 sm:text-[19px] lg:hidden">
            Mobile money and cards through one API, one dashboard and one checkout.
          </p>

          <ul style={{ ["--rise-delay" as string]: 300 }} className="rise mt-6 flex items-center gap-1.5 sm:mt-8 sm:gap-2.5" aria-label="Supported payment methods">
            {NETWORKS.slice(0, SHOWN).map((n) => (
              <li key={n.name} title={n.name} className={circle} style={{ background: n.bg }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={n.src} alt={n.name} className="max-w-none object-contain" style={{ width: `${n.fit}%`, height: `${n.fit}%` }} />
              </li>
            ))}
            <li className="group relative">
              <button type="button" className={`${circle} text-[14px] font-semibold text-navy-950 sm:text-[17px]`} aria-label={`${NETWORKS.length - SHOWN} more: ${NETWORKS.slice(SHOWN).map((n) => n.name).join(", ")}`}>
                +{NETWORKS.length - SHOWN}
              </button>
              {/* The rest, on hover or tap */}
              <div className="pointer-events-none absolute right-0 top-full z-20 mt-2 w-max rounded-[16px] sm:left-1/2 sm:right-auto sm:-translate-x-1/2 bg-white p-2.5 opacity-0 shadow-[0_16px_40px_-16px_rgb(0_0_0/0.35)] transition-opacity group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100">
                <ul className="space-y-1.5">
                  {NETWORKS.slice(SHOWN).map((n) => (
                    <li key={n.name} className="flex items-center gap-2.5 pr-2 text-[14px] font-medium text-navy-950">
                      <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-white ring-1 ring-black/[0.06]" style={{ background: n.bg }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={n.src} alt="" className="max-w-none object-contain" style={{ width: `${n.fit}%`, height: `${n.fit}%` }} />
                      </span>
                      {n.name}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          </ul>

          <ul style={{ ["--rise-delay" as string]: 380 }} className="rise mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] font-medium text-navy-950/70 sm:mt-4 sm:text-[14.5px]" aria-label="Countries">
            {COUNTRIES.map(([code, name]) => (
              <li key={code} className="flex items-center gap-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/flags/${code}.svg`} alt="" className="size-[18px] rounded-full object-cover ring-1 ring-black/10" />
                {name}
              </li>
            ))}
          </ul>

          <div style={{ ["--rise-delay" as string]: 460 }} className="rise mt-6 flex flex-wrap items-center gap-3 sm:mt-8">
            <Link
              href="/register"
              className="inline-flex h-12 items-center gap-2 rounded-full border-[1.5px] border-navy-950 px-7 text-[17px] font-medium text-navy-950 transition-colors hover:bg-navy-950 hover:text-ice"
            >
              Get started <ArrowRight size={18} className="sm:hidden" />
            </Link>
            <a href="#demo" className="px-3 text-[17px] font-medium text-navy-950 underline decoration-navy-950/30 underline-offset-4 hover:decoration-navy-950 sm:hidden">
              Try a payment
            </a>
          </div>
        </div>

        <div className="float-in relative mx-auto -mb-20 mt-6 w-full max-w-[420px] sm:-mb-24 sm:mt-8 sm:w-full sm:max-w-[540px] lg:-mb-20 lg:mt-0 lg:max-w-[min(660px,calc((100svh-170px)*0.833))] lg:self-end">
          {/* Floor shadow falling onto the next section, drawn before the phones so they sit on top */}
          <div className="pointer-events-none absolute -bottom-10 left-[12%] right-[6%] h-16 rounded-[50%] bg-black/30 blur-2xl" />
          <div className="bob">
            <HeroPhones />
          </div>
        </div>
      </div>
    </section>
  );
}
