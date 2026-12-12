"use client";

import { ArrowRight, Check, CheckCheck, Copy, FileText, Smartphone, X } from "lucide-react";
import { useState } from "react";
import { cx } from "@/components/ui";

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
        <div className="mt-1 text-[#027eb5] underline">localhost:3100/p/SnRpbBrg</div>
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

export function StatusFlow() {
  const step = (label: string, tone: string) => <span className={cx("rounded-full px-3 py-1.5 text-[12.5px] font-medium", tone)}>{label}</span>;
  return (
    <div className="rounded-[24px] bg-paper p-5">
      <div className="flex flex-wrap items-center gap-2">
        {step("requires_payment_method", "bg-white text-ink-2")}
        <ArrowRight size={14} className="text-ink-4" />
        {step("requires_customer_action", "bg-accent-soft text-accent")}
        <ArrowRight size={14} className="text-ink-4" />
        {step("succeeded", "bg-[#2fd4a1] text-[#03382a]")}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 pl-6 text-[12.5px] text-ink-3">
        <span>or</span>
        {step("requires_payment_method + last_error", "bg-[#fdecea] text-[#8a1c13]")}
        <span>(customer can retry)</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 pl-6 text-[12.5px] text-ink-3">
        <span>or</span>
        {step("unknown_outcome", "bg-[#fff1cc] text-[#6b4b00]")}
        <span>(never retry; wait for the provider)</span>
      </div>
    </div>
  );
}

export function DocsChecklist({ company }: { company?: boolean }) {
  const items = company
    ? ["BRELA certificate of incorporation", "Business licence", "Company TIN certificate", "ID of a director (NIDA, passport, driving licence or voter ID)"]
    : ["Government ID (NIDA, passport, driving licence or voter ID)", "A clear selfie holding the same ID", "TIN certificate"];
  return (
    <div className="space-y-2">
      {items.map((t) => (
        <div key={t} className="flex items-center gap-3 rounded-[16px] bg-paper p-3 text-[14px] text-ink">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-navy-900">
            <FileText size={15} />
          </span>
          {t}
        </div>
      ))}
    </div>
  );
}

export function TestNumbers() {
  const rows: [string, string, React.ReactNode][] = [
    ["0754 123 456", "Any other number", <span key="a" className="inline-flex items-center gap-1 text-good"><Check size={14} /> Prompt sent, approve with simulate</span>],
    ["0754 120 002", "Ends in 0002", <span key="b" className="inline-flex items-center gap-1 text-bad"><X size={14} /> Fails: insufficient_funds</span>],
    ["0754 120 003", "Ends in 0003", <span key="c" className="text-warn">Provider times out: unknown_outcome</span>],
    ["0754 120 004", "Ends in 0004", <span key="d" className="inline-flex items-center gap-1 text-bad"><X size={14} /> Fails: provider_unavailable</span>],
  ];
  return (
    <div className="overflow-hidden rounded-[20px] bg-paper">
      <table className="w-full text-left text-[13.5px]">
        <tbody>
          {rows.map(([n, rule, result]) => (
            <tr key={n} className="border-b border-white last:border-0">
              <td className="px-4 py-3 font-mono text-ink">
                <span className="inline-flex items-center gap-2"><Smartphone size={14} className="text-ink-3" /> {n}</span>
              </td>
              <td className="px-4 py-3 text-ink-3">{rule}</td>
              <td className="px-4 py-3">{result}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type Sample = { lang: string; code: string };

export function CodeTabs({ samples }: { samples: Sample[] }) {
  const [i, setI] = useState(0);
  const [copied, setCopied] = useState(false);
  return (
    <div className="overflow-hidden rounded-[22px] bg-[#141414]">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
        <div className="flex gap-1">
          {samples.map((s, j) => (
            <button key={s.lang} onClick={() => setI(j)} className={cx("rounded-full px-3 py-1.5 text-[12.5px] font-medium", i === j ? "bg-ice text-navy-900" : "text-white/60 hover:text-white")}>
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
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] text-white/70 hover:bg-white/10 hover:text-white"
        >
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-5 font-mono text-[12.5px] leading-[1.75] text-[#e4e4e7]">{samples[i].code}</pre>
    </div>
  );
}
