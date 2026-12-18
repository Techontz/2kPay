"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/components/ui";

/*
 * "Join 1,000+ businesses" wall (odoo.com-style): a grid of tiles in mixed shapes that keep
 * swapping between people, brand colours and blanks, around a white centre with handwritten text.
 * Photos are illustrative (Unsplash, see public/images/CREDITS.txt), not named customers.
 */

const PEOPLE = [
  "/images/faces/amina.jpg",
  "/images/faces/baraka.jpg",
  "/images/faces/daudi.jpg",
  "/images/faces/juma.jpg",
  "/images/faces/mama-rehema.jpg",
  "/images/faces/neema.jpg",
  "/images/shop-counter.jpg",
  "/images/clothing-shop.jpg",
  "/images/shopkeeper.jpg",
  "/images/market-stall.jpg",
  "/images/founder-laptop.jpg",
  "/images/business-phone.jpg",
  "/images/market.jpg",
];

/** Tile silhouettes: soft square, circle, and "drops" with one or three big corners. */
const SHAPES = [
  "rounded-[14%]",
  "rounded-full",
  "rounded-[14%_50%_14%_14%]",
  "rounded-[50%_14%_14%_14%]",
  "rounded-[50%_50%_14%_50%]",
  "rounded-[50%_50%_50%_14%]",
  "rounded-[14%_14%_50%_14%]",
];

const FILLS = ["bg-accent", "bg-accent", "bg-[#ececee]", "bg-[#ececee]", "bg-[#ececee]", "bg-ice", "bg-navy-950", "bg-[#f6f6f7]", "bg-transparent", "bg-transparent"];

type Tile = { v: number; shape: number; photo: number | null; fill: number };

const COLS = 12;
const ROWS = 5;
const COUNT = COLS * ROWS;

/** Small seeded PRNG so the first render is identical on server and client. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTile(r: () => number, v = 0): Tile {
  const photo = r() < 0.34 ? Math.floor(r() * PEOPLE.length) : null;
  return { v, shape: Math.floor(r() * SHAPES.length), photo, fill: Math.floor(r() * FILLS.length) };
}

const INITIAL = (() => {
  const r = rng(2026);
  return Array.from({ length: COUNT }, () => makeTile(r));
})();

export function JoinWall() {
  const root = useRef<HTMLElement>(null);
  const [tiles, setTiles] = useState(INITIAL);
  const [visible, setVisible] = useState(false);
  const [count, setCount] = useState<number | null>(null);

  // Real number from the same source as the stats line (admin-set start plus real sign-ups).
  useEffect(() => {
    let off = false;
    fetch("/api/public/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => !off && d?.businesses && setCount(d.businesses))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // While on screen, swap one or two random tiles every ~0.55s.
  useEffect(() => {
    if (!visible || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = rng(Date.now() & 0xffff);
    const id = window.setInterval(() => {
      setTiles((prev) => {
        const next = prev.slice();
        const n = r() < 0.35 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const i = Math.floor(r() * COUNT);
          next[i] = makeTile(r, prev[i].v + 1);
        }
        return next;
      });
    }, 550);
    return () => window.clearInterval(id);
  }, [visible]);

  const label = count ? `${count.toLocaleString("en-US")}+` : "1,000+";

  return (
    <section ref={root} className={cx("relative overflow-hidden bg-white px-4 py-20 sm:py-28", visible && "in-view")} aria-labelledby="join-wall-title">
      <div data-reveal className="relative mx-auto max-w-[1180px]">
        <ul className="pay-mosaic grid grid-cols-6 gap-2.5 sm:grid-cols-12 sm:gap-3 lg:gap-5" aria-hidden>
          {tiles.map((t, i) => (
            // Phones: 6 columns x 8 rows (first 48 tiles). Larger screens: 12 x 5.
            <li key={i} className={cx("relative aspect-square", i >= 48 && "hidden sm:block")}>
              <span key={t.v} className={cx("tile-in absolute inset-0 overflow-hidden", SHAPES[t.shape], t.photo === null && FILLS[t.fill])}>
                {t.photo !== null && <Image src={PEOPLE[t.photo]} alt="" fill sizes="(min-width: 640px) 90px, 60px" className="object-cover object-[50%_30%]" />}
              </span>
            </li>
          ))}
        </ul>

        {/* White centre that the tiles sit around */}
        <div className="absolute inset-x-[-4%] top-1/2 flex -translate-y-1/2 justify-center sm:inset-x-[14%]">
          <div className="relative w-full rounded-[999px] bg-white px-6 py-10 text-center shadow-[0_0_0_14px_white] sm:px-10 sm:py-14 lg:py-16">
            <h2 id="join-wall-title" className="headline text-[40px] leading-[1] text-navy-950 sm:text-[64px] lg:text-[80px]">
              Join {label} businesses
            </h2>
            <p className="mt-3 text-[16px] text-ink-2 sm:mt-4 sm:text-[22px]">that get paid with 2kPay</p>
          </div>
        </div>
      </div>
    </section>
  );
}
