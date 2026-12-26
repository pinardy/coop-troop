import { FLOCK, type FlockId, type ActId, type HatId, type MarkId, type RaiderId } from "../../game";
import { drawChicken, hatFit, REST } from "../../render/figures/chicken";
import { drawnAt } from "../../render/figures/chicks";
import { ACT_SIZE, drawAct } from "../../render/figures/gang";
import { STILL, drawRaider, raiderHeight, raiderLength } from "../../render/figures/critters";
import { drawMark } from "../../render/figures/marks";
import { wornBy } from "../../render/figures/hats";
import { lookOn } from "../../render/figures/looks";
import { Picture } from "./Picture";
import { useChicksHere } from "../flock/chicksHere";

interface Props {
  bird?: FlockId;
  raider?: RaiderId;
  /** With its badge at the corner. */
  mark?: MarkId;
  /** With whoever it does this with, and whatever they do it with. */
  act?: ActId;
  size?: number;
  dim?: boolean;
  /** With her eyes shut and her head down. */
  asleep?: boolean;
  /** She has on what she wears in the yard, or this, or, with `pal`, what the other player has given her. */
  hat?: HatId | null;
  /** In her own look, or not. */
  look?: boolean;
  pal?: boolean;
  /** How grown she is, if it is a chick out of the nest. Not given, it is whichever of her kind is in the yard. */
  grown?: number;
}

/** A picture of a bird or a raider, standing still, on a small canvas of its own. */
export function Portrait({ bird, raider, mark, act, size = 72, dim = false, asleep = false, pal = false, hat = bird ? wornBy(bird, pal) : null, look = !!bird && lookOn(bird, pal), grown }: Props) {
  const { out } = useChicksHere();
  const stage = grown ?? (bird && out[bird]?.size);
  const draw = (ctx: CanvasRenderingContext2D) => {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (bird) {
      const def = drawnAt(bird, stage, look);
      const z = (def.breed === "chick" ? 1.25 : def.breed === "hen" ? 0.88 : 0.72) * (def.size / FLOCK[bird].size);
      const fit = z * hatFit(def, hat, 92 / z);
      ctx.translate(46, 94);
      ctx.scale(fit, fit);
      drawChicken(ctx, def, { ...REST, rot: 0.05, hx: 2, ...(asleep && { eye: "closed" as const, hy: -5, hrot: 0.22 }) }, undefined, 0, hat);
    } else if (act) {
      const { long, tall } = ACT_SIZE[act];
      const z = Math.min(90 / long, 80 / tall);
      ctx.translate(50 - (long * z) / 2, 50 + (tall * z) / 2);
      ctx.scale(z, z);
      drawAct(ctx, act, raider);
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
  };
  return <Picture size={size} of={[bird, raider, mark, act, hat, look, stage, asleep]} className={dim ? "portrait dim" : "portrait"} draw={draw} />;
}
