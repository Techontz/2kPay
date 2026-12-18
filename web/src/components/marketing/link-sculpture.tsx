"use client";
import { useEffect, useRef, useState } from "react";
import { Link2 } from "lucide-react";
import type { linkModel } from "./link-model";

export function LinkSculpture({
  time,
  compact,
  intro,
}: {
  time: number;
  compact: boolean;
  intro: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [model, setModel] = useState<ReturnType<typeof linkModel>>();
  useEffect(() => {
    let cancelled = false;
    let instance: ReturnType<typeof linkModel> | undefined;
    import("./link-model")
      .then(({ linkModel }) => {
        if (cancelled || !canvas.current) return;
        instance = linkModel(canvas.current);
        setModel(instance);
      })
      .catch(() => {
        /* Keep the vector fallback where WebGL is unavailable. */
      });
    return () => {
      cancelled = true;
      instance?.dispose();
    };
  }, []);
  useEffect(() => model?.draw(time), [model, time]);
  const width = intro ? 382 : compact ? 174 : 350;
  return (
    <div
      className="absolute grid place-items-center"
      style={{
        width,
        aspectRatio: "720/520",
        left: intro ? "50%" : compact ? 12 : 46,
        top: intro ? (compact ? 65 : 10) : compact ? 0 : 46,
        translate: intro ? "-50% 0" : undefined,
        filter: "drop-shadow(0 22px 15px #49109526)",
      }}
    >
      {!model && (
        <Link2
          className="absolute -rotate-45 text-purple-700"
          size={width * 0.48}
        />
      )}
      <canvas ref={canvas} className="w-full" />
    </div>
  );
}
