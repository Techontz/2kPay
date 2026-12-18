"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cx } from "@/components/ui";

export type SelectOption<T extends string | number> = { value: T; label: string; hint?: string; disabled?: boolean };

/**
 * Custom listbox in the dashboard style: pill trigger, rounded floating menu, check on the
 * selected row. Keyboard: arrows, Home/End, Enter/Space, Escape, and type-ahead by first letter.
 */
export function Select<T extends string | number>({
  value,
  onChange,
  options,
  label,
  icon,
  size = "md",
  tone = "white",
  align = "left",
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: SelectOption<T>[];
  label: string;
  icon?: ReactNode;
  size?: "md" | "lg";
  /** `frame` sits on the lime dashboard header and menu. */
  tone?: "white" | "paper" | "frame";
  align?: "left" | "right";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function openMenu() {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  }

  function step(from: number, dir: 1 | -1) {
    for (let i = 1; i <= options.length; i++) {
      const n = (from + dir * i + options.length) % options.length;
      if (!options[n].disabled) return n;
    }
    return from;
  }

  function choose(i: number) {
    const o = options[i];
    if (!o || o.disabled) return;
    onChange(o.value);
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
      }
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => step(a, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => step(a, -1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(step(-1, 1));
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(step(options.length, -1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(active);
    } else if (e.key.length === 1) {
      const k = e.key.toLowerCase();
      const n = options.findIndex((o, i) => i > active && !o.disabled && o.label.toLowerCase().startsWith(k));
      const m = n >= 0 ? n : options.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(k));
      if (m >= 0) setActive(m);
    }
  }

  return (
    <div ref={root} className={cx("relative", className)}>
      <button
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-label={label}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
        className={cx(
          "flex w-full items-center gap-2.5 rounded-full pl-5 pr-2 text-left text-[14.5px] outline-none transition",
          size === "lg" ? "h-12" : "h-11",
          tone === "frame"
            ? "bg-white text-navy-950"
            : tone === "paper"
              ? "bg-paper text-ink hover:bg-line-2"
              : "bg-white text-ink ring-1 ring-inset ring-line hover:ring-ink-4/50",
          "focus-visible:ring-2 focus-visible:ring-inset",
          "focus-visible:ring-accent",
          open && "ring-2 ring-inset ring-navy-900",
        )}
      >
        {icon && <span className="-ml-1 shrink-0 text-ink-3">{icon}</span>}
        <span className="min-w-0 flex-1 truncate font-medium">{current?.label ?? "Select"}</span>
        <span className={cx("grid size-8 shrink-0 place-items-center rounded-full transition", open ? "bg-navy-900 text-white" : "bg-line-2 text-ink-2")}>
          <ChevronDown size={16} strokeWidth={2.2} className={cx("transition-transform", open && "rotate-180")} />
        </span>
      </button>

      {open && (
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          onClick={(e) => e.preventDefault()}
          className={cx(
            "pop-in absolute top-[calc(100%+8px)] z-50 max-h-[372px] min-w-full overflow-auto rounded-[22px] bg-white p-1.5 shadow-[0_24px_48px_-16px_rgb(20_20_20/0.28),0_2px_6px_rgb(20_20_20/0.06)] ring-1 ring-black/[0.05]",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {options.map((o, i) => {
            const selected = o.value === value;
            return (
              <li
                key={String(o.value)}
                id={`${id}-${i}`}
                data-index={i}
                role="option"
                aria-selected={selected}
                aria-disabled={o.disabled || undefined}
                onPointerMove={() => !o.disabled && setActive(i)}
                onClick={(e) => {
                  // Inside a <label>, an unhandled click would re-activate the trigger and reopen the menu.
                  e.preventDefault();
                  choose(i);
                }}
                className={cx(
                  "flex cursor-pointer items-center gap-3 rounded-full py-2.5 pl-4 pr-3 text-[14.5px] whitespace-nowrap",
                  o.disabled ? "cursor-not-allowed text-ink-4" : selected ? "bg-ice font-medium text-navy-900" : i === active ? "bg-paper text-ink" : "text-ink-2",
                )}
              >
                <span className="flex-1">
                  {o.label}
                  {o.hint && <span className="ml-2 text-[12.5px] text-ink-4">{o.hint}</span>}
                </span>
                <span className={cx("grid size-5 place-items-center rounded-full", selected ? "bg-navy-900 text-ice" : "opacity-0")}>
                  <Check size={12} strokeWidth={3} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
