import { useEffect, useRef } from "react";
import { FLOCK, type FlockId, type HatId, type MarkId, type RaiderId } from "../../game";
import { drawChicken, hatFit, REST } from "../../render/figures/chicken";
import { drawnAt } from "../../render/figures/chicks";
import { STILL, drawRaider, raiderHeight, raiderLength } from "../../render/figures/critters";
import { drawMark } from "../../render/figures/marks";
import { wornBy } from "../../render/figures/hats";
import { useChicksHere } from "../flock/chicksHere";

interface Props {
  bird?: FlockId;
  raider?: RaiderId;
  /** With its badge at the corner. */
  mark?: MarkId;
  size?: number;
  dim?: boolean;
  /** She has on what she wears in the yard, or this, or, with `pal`, what the other player has given her. */
  hat?: HatId | null;
  pal?: boolean;
  /** How grown she is, if it is a chick out of the nest. Not given, it is whichever of her kind is in the yard. */
  grown?: number;
}

/** A picture of a bird or a raider, standing still, on a small canvas of its own. */
export function Portrait({ bird, raider, mark, size = 72, dim = false, pal = false, hat = bird ? wornBy(bird, pal) : null, grown }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { out } = useChicksHere();
  const stage = grown ?? (bird && out[bird]?.size);
  useEffect(() => {
    const canvas = ref.current!;
    const sharp = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * sharp);
    canvas.height = Math.round(size * sharp);
    const ctx = canvas.getContext("2d")!;
    ctx.scale((size * sharp) / 100, (size * sharp) / 100);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (bird) {
      const def = drawnAt(bird, stage);
      const z = (def.breed === "chick" ? 1.25 : def.breed === "hen" ? 0.88 : 0.72) * (def.size / FLOCK[bird].size);
      const fit = z * hatFit(def, hat, 92 / z);
      ctx.translate(46, 94);
      ctx.scale(fit, fit);
      drawChicken(ctx, def, { ...REST, rot: 0.05, hx: 2 }, undefined, 0, hat);
    } else if (raider) {
      // Tails and wings reach past the body, so leave room for them. The two that fly are shown in the air.
      const lift = raider === "hawk" ? 63 : raider === "magpie" ? 49 : 0;
      const len = raiderLength(raider) * (lift ? 1.3 : 1.14);
      const z = Math.min(86 / len, 70 / (raiderHeight(raider) + 8));
      ctx.save();
      ctx.translate(50 - (len * z) / 2, lift ? 56 + lift * z : 86);
      ctx.scale(z, z);
      drawRaider(ctx, raider, { ...STILL, flying: lift > 0 });
      ctx.restore();
      if (mark) drawMark(ctx, mark, 76, 24, 17);
    }
  }, [bird, raider, mark, size, hat, stage]);
  return <canvas ref={ref} className={dim ? "portrait dim" : "portrait"} style={{ width: size, height: size }} aria-hidden="true" />;
}
