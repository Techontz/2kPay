"use client";

import { Check, Copy, TriangleAlert, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

export function Modal({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fade-in absolute inset-0 bg-ink/30" onClick={onClose} />
      <div className="modal-in relative w-full max-w-[480px] rounded-[28px] bg-white shadow-float">
        <div className="flex items-center justify-between px-7 pb-2 pt-6">
          <h2 className="text-[20px] font-medium tracking-[-0.02em] text-ink">{title}</h2>
          <button onClick={onClose} className="grid size-9 place-items-center rounded-full text-ink-3 hover:bg-line-2 hover:text-ink" aria-label="Close">
            <X size={17} />
          </button>
        </div>
        <div className="px-7 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 px-7 pb-6 pt-1">{footer}</div>}
      </div>
    </div>
  );
}

export function CopyField({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      {label && <div className="mb-1.5 text-[12px] font-medium text-ink-2">{label}</div>}
      <div className="flex items-center gap-2 rounded-[10px] border border-line bg-canvas py-1.5 pl-3 pr-1.5">
        <code className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-ink">{value}</code>
        <button
          onClick={() => {
            navigator.clipboard?.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="inline-flex h-7 items-center gap-1.5 rounded-md bg-white px-2.5 text-[12px] font-medium text-ink shadow-card ring-1 ring-line hover:bg-line-2"
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

export function ShownOnce() {
  return (
    <p className="mb-4 flex gap-2.5 rounded-[10px] bg-warn-soft px-3.5 py-3 text-[13px] leading-snug text-warn">
      <TriangleAlert size={15} className="mt-0.5 shrink-0" />
      Copy this now and store it in your server&apos;s secret manager. For your security it will not be shown again.
    </p>
  );
}
