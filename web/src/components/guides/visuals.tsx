"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cx } from "@/components/ui";
import type { Sample } from "./samples";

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

/** Strings in lime, comments dimmed: enough to make a sample easy to scan. */
function Code({ text }: { text: string }) {
  return text.split(/("(?:[^"\\\n]|\\.)*"|`[^`]*`|^\s*(?:#|\/\/).*$)/gm).map((part, i) =>
    i % 2 ? <span key={i} className={/^["`]/.test(part) ? "text-ice" : "text-white/45"}>{part}</span> : part,
  );
}

export function CodeTabs({ samples, className }: { samples: Sample[]; className?: string }) {
  const [i, setI] = useState(0);
  const [copied, setCopied] = useState(false);
  return (
    <div className={cx("flex min-w-0 flex-col overflow-hidden rounded-[22px] bg-navy-950", className)}>
      <div className="flex items-center justify-between gap-2 pl-7 pr-5 pt-5 sm:pl-9">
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
      <pre tabIndex={0} className={cx("min-h-0 flex-1 overflow-auto px-7 pb-8 pt-4 font-mono leading-[1.85] text-[#e4e4e7] sm:px-9", samples[i].code.split("\n").length > 10 ? "text-[13.5px]" : "text-[13.5px] sm:text-[15px]")}><Code text={samples[i].code} /></pre>
    </div>
  );
}
