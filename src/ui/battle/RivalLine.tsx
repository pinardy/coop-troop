import { useEffect, useRef } from "react";
import { KEEPSAKES, rivalHint, rivalNews, type Rival, type RivalGoes, type RivalPlan } from "../../game";
import { STILL, drawRaider } from "../../render/figures/critters";
import "../../styles/rival.css";

// Slink, as the sheets before and after a night speak of him.

/** Him on a small canvas of his own, with whatever he has brought. */
export function SlinkPicture({ gear, size = 54 }: { gear?: RivalPlan; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const sharp = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(size * sharp);
    const ctx = canvas.getContext("2d")!;
    ctx.scale((size * sharp) / 100, (size * sharp) / 100);
    ctx.lineCap = ctx.lineJoin = "round";
    // Most of him: the tail may run off the edge, so that what he has on is big enough to be seen.
    ctx.translate(6, 92);
    ctx.scale(0.86, 0.86);
    drawRaider(ctx, "slink", { ...STILL, gear });
  }, [gear, size]);
  return <canvas ref={ref} className="portrait" style={{ width: size, height: size }} aria-hidden="true" />;
}

/** Before a night he is coming to: what he was seen with. */
export function RivalLine({ rival }: { rival?: Rival }) {
  if (!rival) return null;
  return <div className="rival-line"><SlinkPicture gear={rival.plan} /><p>{rivalHint(rival)}</p></div>;
}

/** After one: what came of it, and what he has left behind if that was once too often. */
export function RivalNews({ goes, beaten }: { goes?: RivalGoes; beaten: number }) {
  const line = rivalNews(goes, beaten);
  const left = goes === "beaten" && KEEPSAKES.find((k) => k.at === beaten);
  if (!line) return null;
  return <div className="rival-line"><SlinkPicture size={38} /><p>{line}{left && <b> {left.line}</b>}</p></div>;
}
