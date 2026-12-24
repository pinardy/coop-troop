import type { Bird, Game, Raider } from "../core/types";
import { PAST, THROWS } from "../core/numbers";
import { sec } from "../core/grid";
import { credit } from "../core/doings";
import { seesBehind } from "../core/sight";
import { withNeighbours, type Mods } from "../core/stats";
import { loose } from "../core/yard";
import { warmedBy } from "../nights/cold";
import { lostInCorn } from "../nights/harvest";
import { isHidden } from "../raiders/winter";
import { RAIDERS } from "../raiders/raiders";
import { isStubborn } from "../raiders/basics";

// Olive throws the other way: towards the henhouse, at whatever has got past her. It is the whole of what she does, so
// she sees nobody in front of her at all, where every other thrower sees nobody behind. Between them they miss nothing:
// a raider is hers from just the place along the lane where it stops being theirs.

/** Whether she could throw at a raider from column `col`: it is behind her, out of the ground, and she can see it. */
export const isPast = (g: Game, r: Raider, col: number) =>
  r.hp > 0 && !r.under && r.x < col + PAST && seesBehind(g, r.row, col, r.x) && !isHidden(g, r) && !lostInCorn(g, r);

/** The one nearest her of those who have got past her in a lane. */
function past(g: Game, row: number, col: number): Raider | null {
  let best: Raider | null = null;
  for (const r of g.raiders) if (r.row === row && (!best || r.x > best.x) && isPast(g, r, col)) best = r;
  return best;
}

/** Over her shoulder, when there is somebody there to throw at. */
export function throwBack(g: Game, b: Bird, mods: Mods) {
  if (b.cd > 0) return;
  if (!past(g, b.row, b.col)) return;
  credit(g, warmedBy(g, b), "helped");
  mods = withNeighbours(g, b, mods, true);
  const { dmg, every } = THROWS.olive!;
  b.cd = sec(every * mods.pace);
  b.act = 0;
  loose(g, b, dmg * mods.dmg, b.row, { back: true, ...(b.rank === 2 && { heavy: true }) });
}

/** A raider that slips on an oily one stands blinking for this long, in seconds, and does not slip again for that long. */
const SLIP = { daze: 0.9, every: 2.5 };

/** A heavy egg shoves a raider back, but from in front of it that would only send it on its way. So it slips instead. */
export function slip(r: Raider) {
  if (isStubborn(r) || r.knock > 0 || r.flying || r.landAt !== null) return;
  r.knock = sec(SLIP.every);
  r.daze = Math.max(r.daze, sec(SLIP.daze * RAIDERS[r.kind].give));
}

/** How far back an olive goes before it is through the henhouse wall, and gone. */
export const BACK_WALL = -1.2;
