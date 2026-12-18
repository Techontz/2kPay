"use client";

import { Check, Wifi, Pause, Play } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import styles from "./payment-terminal.module.css";

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function subscribe(notify: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

export function PaymentTerminal() {
  const reduced = useSyncExternalStore(subscribe, reducedMotion, () => true);
  const [playback, setPlayback] = useState<"play" | "pause" | null>(null);
  const paused = playback ? playback === "pause" : reduced;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [model, setModel] = useState<ReturnType<typeof import("./terminal-scene").mountTerminal> | null>(null);

  useEffect(() => {
    const surface = canvas.current!;
    let active = true;
    let instance: typeof model;
    if (!window.WebGL2RenderingContext) return;
    import("./terminal-scene").then(({ mountTerminal }) => {
      if (!active) return;
      instance = mountTerminal(surface);
      setModel(instance);
    }).catch(() => {
      // Keep the CSS version on devices without a usable graphics context.
    });
    return () => {
      active = false;
      instance?.dispose();
    };
  }, []);

  useEffect(() => { model?.pause(paused); }, [model, paused]);
  return (
    <div className={styles.stage} data-paused={paused} data-manual={playback !== null}>
      <canvas ref={canvas} className={styles.canvas} aria-hidden />
      {!model && <div className={styles.scene} aria-hidden>
        <div className={styles.shadow} />
        <div className={styles.reader}>
          <div className={styles.face}>
            <div className={styles.speaker} />
            <div className={styles.display}>
              <div className={styles.screenTop}><b>9:41</b><span>••••</span></div>
              <b className={styles.wordmark}>2kPay</b>
              <div className={styles.status}>
                <Wifi className={styles.waiting} />
                <Check className={styles.approved} strokeWidth={3} />
              </div>
              <strong>TZS 26,000</strong>
              <div className={styles.label}>
                <span className={styles.waiting}>Tap to pay</span>
                <span className={styles.approved}>Payment received</span>
              </div>
            </div>
            <div className={styles.homeBar} />
          </div>
        </div>
        <div className={styles.card}>
          <div className={styles.plastic} />
          <div className={styles.front}>
            <svg className={styles.pattern} viewBox="0 0 360 228" fill="none">
              {Array.from({ length: 38 }, (_, i) => (
                <path key={i} d={`M${80+i*5} 250 Q${290-i*3} ${120-i*4} 385 ${15+i*6}`} stroke="currentColor" strokeWidth="1.6" />
              ))}
            </svg>
            <div className={styles.brand}>
              <Image src="/brand/2k-icon.png" alt="" width={48} height={48} />
              2kPay
            </div>
            <Wifi className={styles.tap} />
            <div className={styles.chip} />
            <div className={styles.digits}>•••• &nbsp; •••• &nbsp; •••• &nbsp; 2041</div>
          </div>
        </div>
      </div>}
      <button type="button" className={styles.control} aria-label={paused ? "Play payment animation" : "Pause payment animation"} onClick={() => setPlayback(paused ? "play" : "pause")}>
        {paused ? <Play size={16} /> : <Pause size={16} />}
      </button>
    </div>
  );
}
