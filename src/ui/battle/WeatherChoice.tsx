import { useEffect, useRef } from "react";
import { WEATHER, type WeatherId } from "../../game";
import { drawGust, drawMoon } from "../../render/yard/weather";
import { skyName } from "./extras";

// Weather, as the sheet before a night shows it: a small picture of it, and the choice of having the night with it or without.

/** What the sheet before a night needs to know of its weather. */
export interface Sky {
  id: WeatherId;
  /** It is to be had tonight, and has not been turned down. */
  on: boolean;
  /** Turns it down, or has it back. A guest has no say in it. */
  onFlip?(): void;
}

/** The weather on a small canvas of its own, over an evening sky, or with no kind given that sky with nothing in it. */
export function SkyPicture({ id, size = 48 }: { id?: WeatherId; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const sharp = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(size * sharp);
    const ctx = canvas.getContext("2d")!;
    ctx.scale((size * sharp) / 100, (size * sharp) / 100);
    ctx.fillStyle = "#3a4a78";
    ctx.fillRect(0, 0, 100, 100);
    ctx.fillStyle = "#3d6f5c";
    ctx.fillRect(0, 78, 100, 22);
    if (id === "moon") drawMoon(ctx, 52, 40, 25);
    if (id === "wind") drawGust(ctx, 46, 48, 32, 1, "#fff6e3");
  }, [id, size]);
  return <canvas ref={ref} className="portrait" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function WeatherChoice({ id, on, pair, onFlip }: Sky & { pair?: boolean }) {
  const pick = (want: boolean) => (
    <button className={on === want ? "tool on" : "tool"} aria-pressed={on === want} disabled={!onFlip} onClick={() => on !== want && onFlip?.()}>
      <SkyPicture id={want ? id : undefined} size={58} />
      <strong>{want ? skyName(id) : "Without it"}</strong>
      <small>{want ? WEATHER[id].line.replace(/^[^:]*: (.)/, (_, c: string) => c.toUpperCase()) : "The night as it was the first time."}</small>
    </button>
  );
  return (
    <>
      <p className="fine">It turns part way through the night, with a warning first. {pair ? "Whoever sent the invite may have the night without." : "Have it or not, as you like."}</p>
      <div className="tool-grid two">{pick(true)}{pick(false)}</div>
    </>
  );
}
