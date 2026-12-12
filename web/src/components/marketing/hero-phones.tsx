"use client";

import { ArrowLeft, Check, ChevronRight, Coffee, Download, ShoppingBag } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { MethodMark } from "@/components/dashboard/payments-table";
import { cx } from "@/components/ui";
import phones from "../../../public/images/hero/phones.png";
import fill from "../../../public/images/hero/screens-fill.png";

/*
 * Two photographed phones with their screens keyed out (public/images/hero/phones.png, 950×1140).
 * Live HTML screens sit BEHIND the image and are warped onto each screen with a projective
 * transform, so the bezel and notch in the photo mask them exactly. Corners are in image pixels.
 */
type Pt = [number, number];
const IMG_W = 950;
const IMG_H = 1140;
const SCREEN_W = 300;
const SCREEN_H = 660;

const FRONT: [Pt, Pt, Pt, Pt] = [[530.9, 162.3], [908.1, 243.9], [654.8, 1092.8], [282.6, 990.9]]; // tl, tr, br, bl
const BACK: [Pt, Pt, Pt, Pt] = [[47.2, 97.6], [374.8, 27.2], [597.8, 783.4], [270.2, 853.8]];

/** CSS matrix3d that maps a w×h box (origin top-left) onto the quad tl, tr, br, bl. */
function quad(w: number, h: number, [p0, p1, p2, p3]: [Pt, Pt, Pt, Pt]) {
  const [x0, y0] = p0, [x1, y1] = p1, [x2, y2] = p2, [x3, y3] = p3;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den;
  const hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, c = x0;
  const d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3, f = y0;
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, c, f, 0, 1];
  return `matrix3d(${m.map((v) => +v.toFixed(8)).join(",")})`;
}

const FRONT_T = quad(SCREEN_W, SCREEN_H, FRONT);
const BACK_T = quad(SCREEN_W, SCREEN_H, BACK);

export function HeroPhones() {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.56);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / IMG_W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={box} className="relative w-full" style={{ aspectRatio: `${IMG_W} / ${IMG_H}` }} aria-hidden>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: IMG_W, height: IMG_H, transform: `scale(${scale})` }}>
        {/* Exact screen shapes in screen grey, so rounded corners never show the page behind */}
        <Image src={fill} alt="" className="pointer-events-none absolute inset-0 h-full w-full select-none" sizes="(min-width: 1024px) 560px, 100vw" />
        <ScreenLayer transform={BACK_T}>
          <ReceiptScreen />
        </ScreenLayer>
        <ScreenLayer transform={FRONT_T}>
          <CheckoutScreen />
        </ScreenLayer>
        <Image src={phones} alt="" priority className="pointer-events-none absolute inset-0 h-full w-full select-none" sizes="(min-width: 1024px) 560px, 100vw" />
      </div>
    </div>
  );
}

function ScreenLayer({ transform, children }: { transform: string; children: ReactNode }) {
  return (
    <div className="absolute left-0 top-0 overflow-hidden bg-[#f2f2f4] antialiased" style={{ width: SCREEN_W, height: SCREEN_H, transform, transformOrigin: "0 0" }}>
      {children}
    </div>
  );
}

function StatusBar() {
  return (
    <div className="flex h-[52px] items-center justify-between px-8 pt-4 text-[12px] font-semibold text-ink">
      19:27
      <span className="flex items-end gap-[2px]">
        {[4, 6, 8, 10].map((h) => <span key={h} className="w-[3px] rounded-[1px] bg-ink" style={{ height: h }} />)}
        <span className="ml-1 h-[10px] w-5 rounded-[3px] border border-ink p-[1px]"><span className="block h-full w-3/4 rounded-[1px] bg-ink" /></span>
      </span>
    </div>
  );
}

function CheckoutScreen() {
  return (
    <>
      <StatusBar />
      <div className="px-5 pt-4">
        <div className="flex items-center">
          <ArrowLeft size={18} className="text-ink" />
          <span className="flex-1 pr-[18px] text-center text-[16px] font-semibold text-ink">Payment</span>
        </div>

        <div className="mt-5 flex items-center gap-3 rounded-[16px] bg-white p-3.5">
          <span className="grid size-9 place-items-center rounded-full bg-[#f2f2f4]"><ShoppingBag size={16} /></span>
          <div className="leading-tight">
            <div className="text-[13.5px] font-semibold text-ink">Kahawa Café</div>
            <div className="text-[11px] text-ink-4">Order no. 2041</div>
          </div>
        </div>

        <div className="mt-5 text-[13px] font-semibold text-ink">Product (1)</div>
        <div className="mt-2 flex items-center gap-3">
          <span className="grid size-14 place-items-center rounded-[14px] bg-[#e8e3dc] text-[#6b4f3a]"><Coffee size={24} /></span>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-[13.5px] font-semibold text-ink">House blend</div>
            <div className="text-[11px] text-ink-4">Kahawa Café</div>
          </div>
          <span className="text-[13px] font-semibold text-ink">TZS 26,000</span>
        </div>

        <div className="mt-5 text-[13px] font-semibold text-ink">Payment method</div>
        <div className="mt-2 space-y-2">
          {[
            ["mpesa_tz", "M-Pesa", "+255 754 ••• 456"],
            ["mixx_by_yas", "Mixx by Yas", "+255 714 ••• 218"],
            ["airtel_money_tz", "Airtel Money", "+255 784 ••• 090"],
          ].map(([key, name, sub], i) => (
            <div key={key} className={cx("flex items-center gap-3 rounded-[16px] bg-white p-3", i === 0 && "ring-2 ring-ink")}>
              <MethodMark method={key} size={32} />
              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-[13px] font-semibold text-ink">{name}</div>
                <div className="text-[11px] text-ink-4">{sub}</div>
              </div>
              <ChevronRight size={15} className="text-ink-4" />
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-end justify-between">
          <span className="text-[12px] text-ink-3">Total amount</span>
          <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink">TZS 26,000</span>
        </div>
        <div className="mt-3 grid h-12 place-items-center rounded-full bg-[#1c1c1e] text-[14px] font-semibold text-white">Pay now</div>
      </div>
    </>
  );
}

function ReceiptScreen() {
  const row = (k: string, v: ReactNode) => (
    <div className="flex items-center justify-between py-2.5 text-[12.5px]">
      <span className="text-ink-3">{k}</span>
      <span className="font-medium text-ink">{v}</span>
    </div>
  );
  return (
    <>
      <StatusBar />
      <div className="px-5 pt-10 text-center">
        <span className="mx-auto grid size-[72px] place-items-center rounded-full bg-ice text-navy-950">
          <Check size={34} strokeWidth={2.6} />
        </span>
        <div className="mt-5 text-[19px] font-semibold tracking-[-0.02em] text-ink">Payment received</div>
        <div className="mt-1 text-[30px] font-semibold tracking-[-0.04em] text-ink">TZS 26,000</div>
        <div className="mt-1 text-[12px] text-ink-3">Kahawa Café · Order no. 2041</div>

        <div className="mt-6 rounded-[18px] bg-white px-4 py-1 text-left">
          {row("Paid with", <span className="inline-flex items-center gap-1.5"><MethodMark method="mpesa_tz" size={20} /> M-Pesa</span>)}
          <div className="h-px bg-[#ececef]" />
          {row("Reference", "LINK-SnRpbBrg")}
          <div className="h-px bg-[#ececef]" />
          {row("Date", "5 Dec, 19:27")}
          <div className="h-px bg-[#ececef]" />
          {row("Status", <span className="rounded-full bg-[#2fd4a1] px-2 py-0.5 text-[11px] font-semibold text-[#03382a]">Succeeded</span>)}
        </div>

        <div className="mt-5 flex h-11 items-center justify-center gap-2 rounded-full bg-white text-[13px] font-semibold text-ink">
          <Download size={15} /> Download receipt
        </div>
        <div className="mt-2.5 grid h-11 place-items-center rounded-full bg-[#1c1c1e] text-[13px] font-semibold text-white">Back to shop</div>
      </div>
    </>
  );
}
