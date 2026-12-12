import Image from "next/image";
import { cx } from "@/components/ui";

export const FACES = {
  amina: "/images/faces/amina.jpg",
  baraka: "/images/faces/baraka.jpg",
  neema: "/images/faces/neema.jpg",
  juma: "/images/faces/juma.jpg",
  rehema: "/images/faces/mama-rehema.jpg",
  daudi: "/images/faces/daudi.jpg",
} as const;

/** Round portrait cropped from the licensed photography in /public/images. */
export function Face({ name, size = 40, ring, className }: { name: keyof typeof FACES; size?: number; ring?: boolean; className?: string }) {
  return (
    <Image
      src={FACES[name]}
      alt=""
      width={size}
      height={size}
      className={cx("shrink-0 rounded-full object-cover", ring && "ring-[3px] ring-ice", className)}
      style={{ width: size, height: size }}
    />
  );
}

/** Small area sparkline. Points are 0–100, plotted left to right. */
export function Spark({ points, color, className }: { points: number[]; color: string; className?: string }) {
  const w = 200;
  const h = 44;
  const step = w / (points.length - 1);
  const xy = points.map((p, i) => [i * step, h - (p / 100) * (h - 6) - 3] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const id = `spark-${color.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={cx("h-11 w-full", className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w} ${h} L0 ${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Rounded month bars, used in the floating "collections" cards. */
export function MonthBars({ values, labels, className }: { values: number[]; labels: string[]; className?: string }) {
  return (
    <div className={cx("grid gap-2", className)} style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}>
      {values.map((v, i) => (
        <div key={labels[i]} className="flex flex-col items-center gap-2">
          <div className="relative flex h-28 w-full items-end overflow-hidden rounded-full bg-navy-50">
            <span className="w-full rounded-full bg-accent" style={{ height: `${v}%` }} />
          </div>
          <span className="text-[11px] text-ink-3">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}
