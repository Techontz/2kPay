"use client";

import { Check, CheckCheck, Copy } from "lucide-react";
import { useState } from "react";
import { cx } from "@/components/ui";
import type { Sample } from "./samples";

/* Small illustrations used by the Academy lessons. They show how a step looks; they are not live data. */

export function PhonePrompt({ amount = "TZS 25,000", merchant = "KAHAWA CAFE", network = "M-Pesa" }: { amount?: string; merchant?: string; network?: string }) {
  return (
    <div className="mx-auto w-[230px] rounded-[38px] bg-[#1b1d21] p-[7px] shadow-[0_30px_60px_-30px_rgb(20_20_20/0.5)]">
      <div className="relative h-[300px] overflow-hidden rounded-[32px] bg-[linear-gradient(180deg,#2b2b2b,#141414)] px-4 pt-12">
        <span className="absolute left-1/2 top-2 h-5 w-20 -translate-x-1/2 rounded-full bg-black" />
        <div className="rounded-[18px] bg-white/95 p-4 text-center text-[12.5px] leading-relaxed text-ink">
          <div className="text-[12px] font-semibold text-ink-3">{network}</div>
          <p className="mt-2">
            Lipa <b>{amount}</b> kwa <b>{merchant}</b>. Ingiza PIN kuthibitisha.
          </p>
          <div className="mt-3 h-8 rounded-lg bg-paper text-left font-mono leading-8 tracking-[0.4em] text-ink-3"> ••••</div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[12px] font-medium">
            <span className="rounded-lg bg-paper py-1.5">Ghairi</span>
            <span className="rounded-lg bg-navy-900 py-1.5 text-white">Tuma</span>
          </div>
        </div>
        <p className="mt-3 text-center text-[11px] text-white/50">What the customer sees</p>
      </div>
    </div>
  );
}

export function WhatsAppShare() {
  return (
    <div className="mx-auto max-w-[320px] rounded-[24px] bg-[#e7ddd3] p-4">
      <div className="ml-auto max-w-[250px] rounded-[14px] rounded-tr-sm bg-[#d9fdd3] p-3 text-[13px] text-[#111b21] shadow-sm">
        Habari Asha! Lipa TZS 33,000 kwa oda yako ya kahawa hapa:
        <div className="mt-1 text-[#027eb5] underline">2kpay.co.tz/p/SnRpbBrg</div>
        <div className="mt-1 flex items-center justify-end gap-1 text-[10.5px] text-[#667781]">
          10:42 <CheckCheck size={13} className="text-[#53bdeb]" />
        </div>
      </div>
      <div className="mt-2 max-w-[200px] rounded-[14px] rounded-tl-sm bg-white p-3 text-[13px] text-[#111b21] shadow-sm">
        Nimelipa, asante! 🙏
        <div className="mt-1 text-right text-[10.5px] text-[#667781]">10:44</div>
      </div>
    </div>
  );
}

const OUTCOMES = [
  ["0754 123 456", "Waits for approval"],
  ["0754 120 002", "Not enough balance"],
  ["0754 120 003", "Times out"],
  ["0754 120 004", "Network unavailable"],
];

export function TestNumbers() {
  return (
    <dl className="divide-y divide-line border-y border-line">
      {OUTCOMES.map(([number, result]) => (
        <div key={number} className="flex items-center justify-between gap-4 py-4 text-[15px]">
          <dt className="font-medium text-navy-950 tnum">{number}</dt>
          <dd className="text-ink-3">{result}</dd>
        </div>
      ))}
    </dl>
  );
}

export function CodeTabs({ samples }: { samples: Sample[] }) {
  const [i, setI] = useState(0);
  const [copied, setCopied] = useState(false);
  return (
    <div className="overflow-hidden rounded-[20px] bg-navy-950">
      <div className="flex items-center justify-between gap-2 pl-6 pr-3 pt-3">
        <div className="flex gap-5">
          {samples.map((s, j) => (
            <button key={s.lang} onClick={() => setI(j)} aria-pressed={i === j} className={cx("h-10 text-[14px] font-medium transition-colors", i === j ? "text-white" : "text-white/50 hover:text-white")}>
              {s.lang}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            navigator.clipboard?.writeText(samples[i].code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          aria-label={copied ? "Copied" : "Copy code"}
          title={copied ? "Copied" : "Copy"}
          className="grid size-10 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          {copied ? <Check size={17} /> : <Copy size={17} />}
        </button>
      </div>
      <pre className="overflow-x-auto px-6 pb-7 pt-3 font-mono text-[12.5px] leading-[1.8] text-[#e4e4e7]">{samples[i].code}</pre>
    </div>
  );
}
