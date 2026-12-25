import type { Breed, FlockId } from "../../game/core/types";
import { FLOCK } from "../../game/birds/flock";
import { CREAM } from "../../palette";
import { drawChicken, hatFit } from "../figures/chicken";
import { wornBy } from "../figures/hats";
import type { Rect } from "../layout";
import { idlePose } from "../figures/pose";
import { text } from "../text";
import { oval, roundRect } from "../yard/things";

// What the cards in the tray and the cards on the belt have in common.

type Ctx = CanvasRenderingContext2D;

/**
 * A bird in the frame of a card, clipped to it, on a patch of grass. `size` is how big each breed is drawn, and `tick`
 * and `n` are as for idlePose: on a card that is kept as a picture she stands still. `def` is for one who is a chick tonight.
 */
export function cardBird(ctx: Ctx, kind: FlockId, f: Rect, size: Record<Breed, number>, tick = 0, n = 1, def = FLOCK[kind]) {
  const x = f.x + f.w / 2;
  const y = f.y + f.h;
  ctx.save();
  roundRect(ctx, f.x, f.y, f.w, f.h, 8);
  ctx.clip();
  oval(ctx, x, y - 1, 36, 8, "#cfe3b4");
  ctx.translate(x - 3, y - 3);
  const z = size[def.breed] * (kind === "tom" ? 1.04 : 1) * (def.size / FLOCK[kind].size);
  const fit = z * hatFit(def, wornBy(kind), (f.h - 4) / z);
  ctx.scale(fit, fit);
  drawChicken(ctx, def, idlePose(tick, n));
  ctx.restore();
}

/** The keys that pick the cards, from the first along: the number row, right to the end, and then those after the letters. */
export const CARD_KEYS = "1234567890-=[]\\;',./";

/** The number of a card's key, in the corner of it. */
export function cardKey(ctx: Ctx, x: number, y: number, n: number | string) {
  oval(ctx, x, y, 9, 9, "rgba(43,26,18,0.75)");
  text(ctx, String(n), x, y + 5, 14, CREAM, "center", 600, 0);
}
