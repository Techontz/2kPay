"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { money, number, shortDate } from "@/lib/format";

type Point = { date: string; volume: number; count: number };

/** Single-series area chart: navy line, light fill, recessive grid, crosshair tooltip. */
export function VolumeChart({ data, currency }: { data: Point[]; currency: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [hover, setHover] = useState<number | null>(null);
  const height = 240;
  const pad = { top: 12, right: 12, bottom: 28, left: 56 };

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { x, y, ticks, line, area } = useMemo(() => {
    const max = Math.max(1, ...data.map((d) => d.volume));
    const step = niceStep(max / 4);
    const top = Math.ceil(max / step) * step;
    const iw = width - pad.left - pad.right;
    const ih = height - pad.top - pad.bottom;
    const x = (i: number) => pad.left + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw);
    const y = (v: number) => pad.top + ih - (v / top) * ih;
    const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
    const pts = data.map((d, i) => `${x(i).toFixed(1)},${y(d.volume).toFixed(1)}`);
    const line = `M${pts.join("L")}`;
    const area = `${line}L${x(data.length - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z`;
    return { x, y, ticks, line, area };
  }, [data, width, pad.left, pad.right, pad.top, pad.bottom]);

  const labelEvery = Math.ceil(data.length / Math.max(2, Math.floor(width / 90)));
  const h = hover !== null ? data[hover] : null;

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    const iw = width - pad.left - pad.right;
    const i = Math.round(((px) / iw) * (data.length - 1));
    setHover(Math.min(data.length - 1, Math.max(0, i)));
  }

  return (
    <div ref={wrap} className="relative">
      <svg width={width} height={height} role="img" aria-label={`Daily volume over ${data.length} days`} className="block">
        <defs>
          <linearGradient id="vol-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8a12ec" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#8a12ec" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="#f0f0f2" />
            <text x={pad.left - 10} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-3 text-[11px] tnum">
              {money(t, currency, { compact: true }).replace(`${currency} `, "")}
            </text>
          </g>
        ))}
        {data.map((d, i) =>
          (i % labelEvery === 0 && data.length - 1 - i >= labelEvery / 2) || i === data.length - 1 ? (
            <text key={d.date} x={x(i)} y={height - 8} textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"} className="fill-ink-3 text-[11px]">
              {shortDate(d.date)}
            </text>
          ) : null,
        )}
        <path d={area} fill="url(#vol-fill)" />
        <path d={line} fill="none" stroke="#8a12ec" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {h && hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={height - pad.bottom} stroke="#9a9ca6" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(h.volume)} r={5} fill="#8a12ec" stroke="#fff" strokeWidth={2} />
          </g>
        )}
        <rect
          x={pad.left}
          y={pad.top}
          width={width - pad.left - pad.right}
          height={height - pad.top - pad.bottom}
          fill="transparent"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      {h && hover !== null && (
        <div
          className="pointer-events-none absolute top-2 z-10 min-w-[160px] rounded-[10px] border border-line bg-white px-3 py-2.5 shadow-float"
          style={{ left: Math.min(Math.max(x(hover) - 80, 0), width - 170) }}
        >
          <div className="text-[12px] text-ink-3">{new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" }).format(new Date(h.date))}</div>
          <div className="mt-1 text-[14px] font-semibold text-ink tnum">{money(h.volume, currency)}</div>
          <div className="text-[12px] text-ink-2 tnum">{number(h.count)} payments created</div>
        </div>
      )}
      <details className="mt-2 text-[12px] text-ink-3">
        <summary className="cursor-pointer select-none hover:text-ink-2">View as table</summary>
        <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-line">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-canvas">
              <tr>
                <th className="px-3 py-2 font-medium">Date</th>
                <th className="px-3 py-2 text-right font-medium">Volume</th>
                <th className="px-3 py-2 text-right font-medium">Payments</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.date} className="border-t border-line-2 text-ink-2">
                  <td className="px-3 py-1.5">{shortDate(d.date)}</td>
                  <td className="px-3 py-1.5 text-right tnum">{money(d.volume, currency)}</td>
                  <td className="px-3 py-1.5 text-right tnum">{d.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function niceStep(raw: number) {
  const pow = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
}
