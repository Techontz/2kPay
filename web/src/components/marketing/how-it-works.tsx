"use client";

import { LinkSculpture } from "./link-sculpture";
import { Check, Link2, Pause, Play, Send } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { MethodMark } from "@/components/dashboard/payments-table";
import { cx } from "@/components/ui";

/*
 * "See how 2kPay works": a coded product film (odoo.com-style player). Everything is drawn from
 * one clock `t`, so it is deterministic, scrubbable by chapter, crisp at any size and pauses
 * when off screen. Content is a sandbox example, not a real customer.
 */

/** Design sizes: landscape on desktop, a taller frame on phones so the text stays readable. */
const WIDE = { w: 960, h: 540 };
const TALL = { w: 520, h: 700 };

const SCENES = [
  { id: "intro", label: "Welcome", dur: 3600 },
  { id: "create", label: "Create a link", dur: 6400 },
  { id: "share", label: "Share it", dur: 4800 },
  { id: "pay", label: "Customer pays", dur: 7200 },
  { id: "paid", label: "You get paid", dur: 6000 },
  { id: "outro", label: "Go live", dur: 4200 },
] as const;
const TOTAL = SCENES.reduce((a, s) => a + s.dur, 0);
const STARTS = SCENES.map((_, i) => SCENES.slice(0, i).reduce((a, s) => a + s.dur, 0));

/* ---------- timing helpers ---------- */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** 0..1 progress of t between a and b (ms), eased out. */
const p = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a));
  return 1 - Math.pow(1 - x, 3);
};
/** Fade + rise in at `a`, optionally out at `out`. */
const enter = (t: number, a: number, dur = 600, dist = 18, out?: number): CSSProperties => {
  const i = p(t, a, a + dur);
  const o = out ? 1 - p(t, out, out + 400) : 1;
  return { opacity: i * o, transform: `translate3d(0, ${(1 - i) * dist}px, 0)` };
};
const typed = (t: number, a: number, text: string, perChar = 70) => text.slice(0, clamp(Math.floor((t - a) / perChar), 0, text.length));

/** Reduced motion: the film does not play; each chapter shows its finished frame and people step through. */
const RM = "(prefers-reduced-motion: reduce)";
function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(RM);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(RM).matches,
    () => false,
  );
}

export function HowItWorks() {
  const root = useRef<HTMLElement>(null);
  const stageBox = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState(960);
  const c = box < 640; // compact (phones)
  const { w: W, h: H } = c ? TALL : WIDE;
  const scale = box / W;
  const [time, setTime] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const still = useReducedMotion();
  const playing = !userPaused && !still;
  const timeRef = useRef(0);

  useEffect(() => {
    const el = stageBox.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !visible) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      if (stageBox.current?.contains(document.activeElement)) {
        last = now;
        raf = requestAnimationFrame(tick);
        return;
      }
      timeRef.current = (timeRef.current + (now - last)) % TOTAL;
      last = now;
      setTime(timeRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, visible]);

  const jump = useCallback(
    (i: number) => {
      // With reduced motion, jump to the end of the chapter so the finished state shows.
      timeRef.current = STARTS[i] + (still || userPaused ? SCENES[i].dur - 1 : 1);
      setTime(timeRef.current);
    },
    [still, userPaused],
  );

  const idx = STARTS.findLastIndex((s) => time >= s);
  const scene = SCENES[idx];
  const t = still ? scene.dur - 1 : time - STARTS[idx];

  return (
    <section ref={root} id="how-it-works" className={cx("relative scroll-mt-24 overflow-hidden bg-white px-4 pb-24 pt-20 sm:pb-32 sm:pt-28", visible && "in-view")}>
      <h2 data-reveal className="headline text-center text-[44px] leading-[1.05] text-navy-950 sm:text-[64px] lg:text-[72px]">
        See how{" "}
        <span className="relative inline-block">
          2kPay
          <svg className="draw-on-view pointer-events-none absolute -bottom-[0.12em] left-0 h-[0.2em] w-full overflow-visible text-accent" viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden>
            <path d="M3 9 C 50 3, 120 2, 197 7" pathLength={1} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
        </span>{" "}
        works
      </h2>
      <p data-reveal className="mx-auto mt-5 max-w-[560px] text-center text-[17px] leading-relaxed text-ink-3 sm:text-[19px]">
        From a payment link to money in your account, in under a minute.
      </p>

      <div data-reveal className="mx-auto mt-12 max-w-[1040px] sm:mt-16">
        {/* Stage */}
        <div ref={stageBox} className="relative overflow-hidden rounded-[32px] bg-[#f7f6fa]" style={{ aspectRatio: `${W} / ${H}` }}>
          <div className="absolute left-0 top-0 origin-top-left" style={{ width: W, height: H, transform: `scale(${scale})` }} aria-hidden={scene.id !== "outro"}>
            <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse at 77% 10%, #fff 0%, transparent 56%), linear-gradient(130deg,#f8f9fc,#eee8fb 62%,#f6f6fa)" }} />
            {(scene.id === "intro" || scene.id === "create") && <LinkSculpture compact={c} intro={scene.id === "intro"} time={still ? 0 : time}/>}
            {scene.id === "intro" && <Intro t={t} c={c} />}
            {scene.id === "create" && <Create t={t} c={c} />}
            {scene.id === "share" && <Share t={t} c={c} />}
            {scene.id === "pay" && <Pay t={t} c={c} />}
            {scene.id === "paid" && <Paid t={t} c={c} />}
            {scene.id === "outro" && <Outro t={t} c={c} />}
            {/* Soft cross-fade between chapters */}
            <div className="pointer-events-none absolute inset-0 bg-[#f6f5fa]" style={{ opacity: 1 - p(t, 0, 350) }} />
          </div>
          <p className="sr-only" aria-live="polite">Chapter {idx + 1} of {SCENES.length}: {scene.label}</p>
        </div>

        {/* Player controls: play/pause and chapters */}
        <div className="mt-5 flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => setUserPaused((v) => !v)}
            disabled={still}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-navy-950 text-white transition-colors hover:bg-navy-800 disabled:opacity-40"
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="ml-0.5" />}
          </button>
          <ol className="grid flex-1 gap-1.5 sm:gap-2" style={{ gridTemplateColumns: SCENES.map((s) => `${s.dur}fr`).join(" ") }}>
            {SCENES.map((s, i) => {
              const fill = i < idx ? 1 : i === idx ? t / s.dur : 0;
              return (
                <li key={s.id}>
                  <button type="button" aria-label={s.label} onClick={() => jump(i)} className="group block w-full py-2 text-left" aria-current={i === idx ? "step" : undefined}>
                    <span className="block h-1.5 overflow-hidden rounded-full bg-line">
                      <span className="block h-full rounded-full bg-purple-700" style={{ width: `${fill * 100}%` }} />
                    </span>
                    <span className={cx("mt-2 hidden truncate text-[12.5px] transition-colors sm:block", i === idx ? "font-medium text-navy-950" : "text-ink-4 group-hover:text-ink-2")}>{s.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        <p className="mt-3 text-center text-[13px] text-ink-4 sm:hidden">{scene.label}</p>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- scenes */

function Intro({ t, c }: { t: number; c: boolean }) {
  return (
    <div className="absolute inset-0 grid place-items-center text-center">
      <div>
        <div style={{height:c?200:180}} />
        <div className={cx("mt-8 font-semibold", c ? "text-[44px]" : "text-[54px]")} style={{ lineHeight: 1.05, letterSpacing: "-0.04em", color: "#161519" }}>
          <span className="inline-block" style={enter(t, 600)}>Getting paid</span>{" "}
          <span className="inline-block" style={enter(t, 850)}>in Africa,</span>
        </div>
        <div className="headline mt-1 text-[64px] leading-none text-purple-700" style={enter(t, 1300, 700, 24)}>
          made easy.
        </div>
      </div>
    </div>
  );
}

/** Where the phone sits: right of the text on desktop, under it on phones (bottom crops off the frame). */
const phoneAt = (c: boolean): CSSProperties => (c ? { left: 110, top: 230, width: 300, height: 600 } : { left: 520, top: 40, width: 300, height: 600 });

function StepText({ t, n, title, body, c = true, dark }: { t: number; n: number; title: string; body?: string; c?: boolean; dark?: boolean }) {
  return (
    <div className={cx("absolute", c ? "left-[30px] right-[30px] top-[28px] text-center" : "left-[70px] top-[150px] w-[330px]")} style={enter(t, 200, 700)}>
      <div className={cx("text-[14px] font-medium", dark ? "text-white/55" : "text-ink-3")}>Step {n}</div>
      <div className={cx("mt-2 font-semibold leading-[1.05] tracking-[-0.04em]", c ? "text-[32px]" : "mt-3 text-[40px]", dark ? "text-white" : "text-navy-950")}>{title}</div>
      {body && <p className={cx("mt-3 leading-relaxed", c ? "text-[15px]" : "text-[16px]", dark ? "text-white/60" : "text-ink-3")}>{body}</p>}
    </div>
  );
}

function Window({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div className="absolute overflow-hidden rounded-[14px] bg-white shadow-[0_30px_70px_-30px_rgb(0_0_0/0.45)] ring-1 ring-black/5" style={style}>
      <div className="flex h-9 items-center gap-1.5 border-b border-line px-4">
        <span className="size-2.5 rounded-full bg-[#ff5f57]" />
        <span className="size-2.5 rounded-full bg-[#febc2e]" />
        <span className="size-2.5 rounded-full bg-[#28c840]" />
        <span className="ml-4 rounded-full bg-paper px-3 py-0.5 text-[11px] text-ink-3">dashboard.2kpay.co.tz</span>
      </div>
      {children}
    </div>
  );
}

function Pointer({ x, y, down }: { x: number; y: number; down?: boolean }) {
  return (
    <svg className="absolute z-30 drop-shadow-[0_4px_6px_rgb(0_0_0/0.3)]" width="26" height="26" viewBox="0 0 24 24" style={{ left: x, top: y, transform: `scale(${down ? 0.86 : 1})`, transition: "transform 120ms" }}>
      <path d="M4 2l16 9-7 2-3 7z" fill="#121212" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function Create({ t, c }: { t: number; c: boolean }) {
  const win = p(t, 0, 900);
  const item = typed(t, 1000, "Kanga, 2 pieces", 60);
  const amount = typed(t, 2200, "18,000", 90);
  // Pointer travels to the button, clicks at 3900ms
  const k = p(t, 3000, 3800);
  const px = 340 - 212*k;
  const py = 190 + 94*k;
  const down = t > 3850 && t < 4050;
  const made = p(t, 4100, 4700);
  return (
    <>
      <div className="absolute tracking-tight" style={c ? {left:196,top:34,width:310} : {left:68,top:300,width:330}}>
        <div className="text-[15px] font-semibold text-purple-700">Step 1</div>
        <h3 className={cx("font-bold leading-[1.02] tracking-[-.05em]",c?"text-[32px]":"mt-3 text-[48px]")}>Create a payment link.</h3>
        {!c && <p className="mt-4 text-[18px] text-ink-2">Add an item and set the price. Your link is ready to share.</p>}
      </div>
      <div className="absolute rounded-[28px] border border-white bg-white/95 p-8" style={{
        left:c?36:454, top:c?154:52,width:448,height:428,opacity:win,
        boxShadow:"0 2px 2px #fff inset, 0 3px 0 #dedee9, 0 30px 60px -25px #34245255",
        transformStyle:"preserve-3d",
        transform:`perspective(1250px) rotateY(${c?0:-10+made*7}deg) rotateX(${3+12*(1-win)}deg) translateY(${(1-win)*50}px)`
      }}>
            <div className="flex items-center gap-3 text-[24px] font-bold tracking-tight"><Image src="/brand/2k-icon.png" alt="" width={32} height={32}/>New payment link</div>
            <div className="mt-5 grid gap-4">
              <Field label="What are you selling?" value={item} active={t > 1000 && t < 2100} />
              <Field label="Amount (TZS)" value={amount} active={t > 2200 && t < 3000} mono />
            </div>
            <div className="mt-6 flex items-center gap-3">
              <span className={cx("inline-flex h-11 items-center gap-2 rounded-full px-6 text-[14px] font-semibold w-full justify-center", down ? "bg-lime-300 scale-95" : "bg-ice text-ink")}>
                <Link2 size={16} /> Create link
              </span>
            </div>
            <div className="mt-5 flex items-center gap-3 rounded-[18px] bg-white p-4 shadow-xl ring-1 ring-black/5" style={{ opacity: made, transform: `translate3d(0, ${(1 - made) * 20}px, ${made*50}px)` }}>
              <span className="grid size-9 place-items-center rounded-full bg-ice text-navy-950"><Check size={17} strokeWidth={2.6} /></span>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-[13px] font-semibold text-ink">Link ready to share</div>
                <div className="font-mono text-[12px] text-ink-3">2kpay.co.tz/p/K8sT2q</div>
              </div>
              <span className="rounded-full bg-navy-950 px-3 py-1 text-[11.5px] font-medium text-white" style={{ opacity: p(t, 5000, 5300) }}>Copied</span>
            </div>
      {t > 2900 && t < 4300 && <Pointer x={px} y={py} down={down} />}
      </div>
    </>
  );
}

function Field({ label, value, active, mono }: { label: string; value: string; active?: boolean; mono?: boolean }) {
  return (
    <div>
      <div className="text-[12px] font-medium text-ink-2">{label}</div>
      <div className={cx("mt-1.5 flex h-11 items-center rounded-xl border px-4 text-[17px] text-ink", active ? "border-purple-500 ring-4 ring-purple-100" : "border-line", mono && "tnum")}>
        {value}
        {active && <span className="ml-0.5 h-5 w-[2px] animate-pulse bg-navy-950" />}
      </div>
    </div>
  );
}

function Phone({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div className="absolute rounded-[44px] bg-[#1b1d21] p-[8px] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.7),inset_0_0_0_1.5px_#5b6069]" style={{...style,rotate:"3deg",boxShadow:"inset 0 0 0 2px #797982, 3px 1px 0 #cccdd2, 6px 2px 0 #82828c, 12px 25px 40px #2a1d4333"}}>
      <div className="relative h-full overflow-hidden rounded-[36px] bg-[#f2f2f4]">
        <span className="absolute left-1/2 top-2.5 z-20 h-[22px] w-[86px] -translate-x-1/2 rounded-full bg-black" />
        <div className="flex h-10 items-end justify-between px-6 pb-1 text-[11px] font-semibold text-ink">
          9:41 <span className="h-[9px] w-4 rounded-[2px] border border-ink p-[1px]"><span className="block h-full w-3/4 bg-ink" /></span>
        </div>
        {children}
      </div>
    </div>
  );
}

function Share({ t, c }: { t: number; c: boolean }) {
  const phone = p(t, 0, 800);
  return (
    <>
      <StepText t={t} n={2} title="Share it anywhere" body="WhatsApp, Instagram, SMS or email. One link, every network." c={c} />
      <Phone style={{ ...phoneAt(c),  transform: `translate3d(0, ${(1 - phone) * 80}px, 0) rotate(${(1 - phone) * 4}deg)`, opacity: phone }}>
        <div className="flex items-center gap-2.5 border-b border-black/5 bg-white px-4 py-2.5">
          <span className="grid size-8 place-items-center rounded-full bg-[#ffe4c7] text-[12px] font-semibold text-[#7a4100]">NJ</span>
          <div className="leading-tight">
            <div className="text-[13px] font-semibold text-ink">Neema John</div>
            <div className="text-[10.5px] text-ink-4">online</div>
          </div>
        </div>
        <div className="space-y-2.5 p-3 text-[12.5px]">
          <div className="max-w-[80%] rounded-[16px] rounded-tl-[4px] bg-white px-3 py-2 text-ink" style={enter(t, 600, 500, 10)}>
            Habari! Can I pay for the kanga now?
          </div>
          <div className="ml-auto max-w-[86%] rounded-[16px] rounded-tr-[4px] bg-ice px-3 py-2 text-navy-950" style={enter(t, 1500, 500, 10)}>
            Sure, here is your link 👇
          </div>
          <div className="ml-auto w-[86%] overflow-hidden rounded-[16px] rounded-tr-[4px] bg-white" style={enter(t, 2200, 600, 12)}>
            <div className="flex items-center gap-2.5 bg-navy-950 p-3 text-white">
              <Image src="/brand/2k-icon.png" alt="" width={30} height={30} />
              <div className="leading-tight">
                <div className="text-[12.5px] font-semibold">Kanga, 2 pieces</div>
                <div className="text-[11px] text-white/60">Duka la Amina</div>
              </div>
            </div>
            <div className="flex items-center justify-between px-3 py-2">
              <span className="font-mono text-[10.5px] text-ink-3">2kpay.co.tz/p/K8sT2q</span>
              <span className="text-[12px] font-semibold text-ink">TZS 18,000</span>
            </div>
          </div>
          <div className="max-w-[60%] rounded-[16px] rounded-tl-[4px] bg-white px-3 py-2 text-ink" style={enter(t, 3400, 500, 10)}>
            Paying now 🙌
          </div>
        </div>
        <div className="absolute inset-x-3 bottom-4 flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[12px] text-ink-4">
          Message <Send size={14} className="ml-auto text-navy-950" />
        </div>
      </Phone>
    </>
  );
}

function Pay({ t, c }: { t: number; c: boolean }) {
  const phone = p(t, 0, 700);
  const sel = t > 1300; // M-Pesa selected
  const number = typed(t, 1700, "0754 123 456", 80);
  const pressed = t > 3000 && t < 3200;
  const prompt = p(t, 3400, 3900);
  const pins = clamp(Math.floor((t - 4300) / 300), 0, 4);
  const sending = t > 5700;
  return (
    <>
      <StepText t={t} n={3} title="Your customer pays on their phone" body="They pick their network and confirm with their PIN. No app, no card needed." c={c} />
      <Phone style={{ ...phoneAt(c),  opacity: phone, transform: `translate3d(0, ${(1 - phone) * 60}px, 0)` }}>
        <div className="px-4 pt-3">
          <div className="text-center text-[11px] text-ink-4">Pay Duka la Amina</div>
          <div className="mt-1 text-center text-[30px] font-semibold tracking-[-0.04em] text-ink tnum">TZS 18,000</div>
          <div className="mt-0.5 text-center text-[11.5px] text-ink-3">Kanga, 2 pieces</div>
          <div className="mt-4 space-y-2">
            {[
              ["mpesa_tz", "M-Pesa"],
              ["mixx_by_yas", "Mixx by Yas"],
              ["airtel_money_tz", "Airtel Money"],
            ].map(([m, name], i) => (
              <div key={m} className={cx("flex items-center gap-2.5 rounded-[14px] bg-white p-2.5 transition-shadow", sel && i === 0 && "ring-2 ring-navy-950")}>
                <MethodMark method={m} size={30} />
                <span className="flex-1 text-[12.5px] font-semibold text-ink">{name}</span>
                <span className={cx("grid size-4 place-items-center rounded-full border", sel && i === 0 ? "border-navy-950 bg-navy-950" : "border-line")}>
                  {sel && i === 0 && <span className="size-1.5 rounded-full bg-white" />}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 text-[11px] font-medium text-ink-2">M-Pesa number</div>
          <div className={cx("mt-1 flex h-10 items-center rounded-full border bg-white px-3.5 text-[13px] text-ink tnum", t > 1700 && t < 2900 ? "border-navy-950" : "border-line")}>
            {number || <span className="text-ink-4">07XX XXX XXX</span>}
          </div>
          <div className={cx("mt-3 grid h-11 place-items-center rounded-full text-[13.5px] font-semibold text-white", pressed ? "bg-navy-800" : "bg-navy-950")}>Pay TZS 18,000</div>
        </div>

        {/* Network PIN prompt */}
        <div className="absolute inset-0 grid place-items-center bg-black/40 px-5" style={{ opacity: prompt }}>
          <div className="w-full rounded-[18px] bg-white p-4 text-center" style={{ transform: `scale(${0.92 + 0.08 * prompt})` }}>
            <MethodMark method="mpesa_tz" size={40} />
            <div className="mx-auto mt-2 text-[12.5px] leading-snug text-ink">Pay TZS 18,000 to Duka la Amina? Enter your M-Pesa PIN</div>
            <div className="mt-3 flex justify-center gap-2.5">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={cx("size-3 rounded-full border-2", i < pins ? "border-navy-950 bg-navy-950" : "border-line")} />
              ))}
            </div>
            <div className={cx("mt-4 grid h-9 place-items-center rounded-full text-[12.5px] font-semibold", sending ? "bg-ice text-navy-950" : "bg-navy-950 text-white")}>
              {sending ? "Sending…" : "Confirm"}
            </div>
          </div>
        </div>
      </Phone>
    </>
  );
}

function Paid({ t, c }: { t: number; c: boolean }) {
  const win = p(t, 0, 800);
  const row = p(t, 1100, 1700);
  const bal = 468500 + Math.round(18000 * p(t, 1300, 2600));
  const toast = enter(t, 2900, 600, 14);
  const hook = enter(t, 3700, 600, 14);
  return (
    <>
      <Window style={{ ...(c ? { left: 20, top: 24, width: 480, height: 400 } : { left: 60, top: 50, width: 600, height: 440 }), opacity: win, transform: `translate3d(0, ${(1 - win) * 30}px, 0)` }}>
        <div className="p-6">
          <div className="flex items-end justify-between">
            <div>
              <div className="text-[12px] text-ink-3">Collected today</div>
              <div className="text-[36px] font-semibold tracking-[-0.04em] text-ink tnum">TZS {bal.toLocaleString("en-US")}</div>
            </div>
            <span className="rounded-full bg-[#fff1cc] px-2.5 py-1 text-[11px] font-semibold text-[#6b4b00]">Sandbox</span>
          </div>
          <div className="mt-5 text-[13px] font-semibold text-ink">Payments</div>
          <div className="mt-2 space-y-1.5">
            <div className="flex items-center gap-3 rounded-[14px] bg-ice/40 p-2.5" style={{ opacity: row, transform: `translate3d(0, ${(1 - row) * -14}px, 0)` }}>
              <MethodMark method="mpesa_tz" size={34} />
              <div className="flex-1 leading-tight">
                <div className="text-[13px] font-semibold text-ink">Neema John</div>
                <div className="text-[11px] text-ink-4">Kanga, 2 pieces · just now</div>
              </div>
              <span className="rounded-full bg-[#2fd4a1] px-2 py-0.5 text-[10.5px] font-semibold text-[#03382a]">Succeeded</span>
              <span className="w-[84px] text-right text-[13px] font-semibold text-[#0f7b4b] tnum">+18,000</span>
            </div>
            {[
              ["mixx_by_yas", "Daudi Mushi", "Today, 10:42", "+12,500"],
              ["airtel_money_tz", "Rehema Salim", "Today, 09:15", "+33,000"],
              ["halopesa", "Juma Ally", "Today, 08:03", "+7,000"],
            ].map(([m, n, w, a]) => (
              <div key={n} className="flex items-center gap-3 rounded-[14px] p-2.5" style={{ transform: `translate3d(0, ${(1 - row) * -14}px, 0)` }}>
                <MethodMark method={m} size={34} />
                <div className="flex-1 leading-tight">
                  <div className="text-[13px] font-semibold text-ink">{n}</div>
                  <div className="text-[11px] text-ink-4">{w}</div>
                </div>
                <span className="rounded-full bg-[#2fd4a1] px-2 py-0.5 text-[10.5px] font-semibold text-[#03382a]">Succeeded</span>
                <span className="w-[84px] text-right text-[13px] font-semibold text-[#0f7b4b] tnum">{a}</span>
              </div>
            ))}
          </div>
        </div>
      </Window>

      <div className={cx("absolute space-y-3", c ? "left-[20px] top-[440px] grid w-[480px] grid-cols-2 gap-3 space-y-0" : "left-[640px] top-[70px] w-[270px]")}>
        <div className="rounded-[16px] bg-navy-950 p-4 text-white shadow-[0_24px_50px_-24px_rgb(0_0_0/0.6)]" style={toast}>
          <div className="flex items-center gap-2 text-[12px] text-ice"><Check size={14} strokeWidth={3} /> Payment received</div>
          <div className="mt-1 text-[20px] font-semibold tracking-[-0.03em] tnum">TZS 18,000</div>
          <div className="text-[11.5px] text-white/60">From Neema John via M-Pesa</div>
        </div>
        <div className="rounded-[16px] bg-white p-4 shadow-[0_24px_50px_-24px_rgb(0_0_0/0.35)] ring-1 ring-black/5" style={hook}>
          <div className="text-[12px] font-medium text-ink-4">For developers</div>
          <div className="mt-2 font-mono text-[11.5px] leading-relaxed text-ink">
            <span className="text-accent">POST</span> /webhooks/2kpay
            <br />
            <span className="text-ink-3">event:</span> payment.succeeded
            <br />
            <span className="text-ink-3">amount:</span> 18000
          </div>
          <div className="mt-2 inline-flex rounded-full bg-[#dff7ee] px-2 py-0.5 text-[10.5px] font-semibold text-[#05593f]">200 OK · signed</div>
        </div>
        <div className={cx("pl-1 text-[13px] leading-snug text-ink-2", c && "col-span-2")} style={enter(t, 4500, 600, 10)}>
          <span className="font-semibold text-ink">Step 4.</span> The money shows in your dashboard and your app hears about it at the same moment.
        </div>
      </div>
    </>
  );
}

function Outro({ t, c }: { t: number; c: boolean }) {
  return (
    <div className="absolute inset-0 grid place-items-center text-center">
      <div>
        <div className={cx("mx-auto font-semibold leading-[1.02] tracking-[-0.045em] text-ink", c ? "max-w-[420px] text-[44px]" : "text-[56px]")} style={enter(t, 200, 700, 24)}>
          Build in sandbox today.
        </div>
        <div className={cx("headline mx-auto mt-3 leading-none text-purple-700", c ? "max-w-[420px] text-[44px]" : "text-[56px]")} style={enter(t, 650, 700, 24)}>
          Go live when you&apos;re verified.
        </div>
        <div className={cx("mt-9 flex justify-center gap-3", c && "flex-col items-center")} style={enter(t, 1200, 600, 14)}>
          <a href="/register" className="inline-flex h-12 items-center rounded-full bg-ice px-7 text-[15px] font-semibold text-navy-950">Create free account</a>
          <a href="#demo" className="inline-flex h-12 items-center rounded-full px-7 text-[15px] font-medium text-ink ring-1 ring-inset ring-black/20">Try a payment</a>
        </div>
      </div>
    </div>
  );
}
