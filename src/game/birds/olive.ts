import type { Bird, Game, Raider } from "../core/types";
import { PAST, THROWS } from "../core/numbers";
import { colsOf, otherEnd, sec } from "../core/grid";
import { credit } from "../core/doings";
import { seesBehind, seesTo } from "../core/sight";
import { withNeighbours, type Mods } from "../core/stats";
import { loose } from "../core/yard";
import { warmedBy } from "../nights/cold";
import { OVER_ROOF } from "../nights/ends";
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
  const behind = past(g, b.row, b.col);
  const way = behind || !g.ends ? !!behind && "back" : bothWays(g, b);
  if (!way) return;
  credit(g, warmedBy(g, b), "helped");
  mods = withNeighbours(g, b, mods, true);
  const { dmg, every } = THROWS.olive!;
  b.cd = sec(every * mods.pace);
  b.act = 0;
  // Over the roof is as hard as she can throw it, and a good deal less than that comes down. In front of her she only drops them.
  loose(g, b, dmg * mods.dmg * (way === "on" ? OVER_ROOF : 1), b.row, { ...(way === "back" && { back: true }), ...(b.rank === 2 && { heavy: true }) });
}

// With a hedge at either end there is somewhere to throw it, and she comes into her own: whatever is not wanted behind her
// goes over the roof to the other end of her lane, and with nobody there either she sees to whoever is in front.

/** Whether she could reach a raider at the other end of her lane, or of one beside it: anywhere on the grass there. */
export const overThere = (g: Game, r: Raider, row: number, lanes = 0) =>
  !!g.ends && Math.abs(otherEnd(r.row) - row) <= lanes && r.hp > 0 && !r.under && r.x <= colsOf(g.level) + EDGE && !isHidden(g, r);
/** How far past the grass at the other end she can still tell who it is. */
const EDGE = 0.45;

/** Whoever is nearest the henhouse, at whichever end that is, and so which way she throws. */
function bothWays(g: Game, b: Bird): "back" | "on" | null {
  let way: "back" | "on" | null = null, near = Infinity;
  for (const r of g.raiders) {
    if (r.x >= near) continue;
    const there = overThere(g, r, b.row);
    if (!there && (r.row !== b.row || r.hp <= 0 || r.under || r.x < b.col + PAST || r.x > seesTo(g, b.row, b.col) || isHidden(g, r))) continue;
    [way, near] = [there ? "back" : "on", r.x];
  }
  return way;
}

/** A raider that slips on an oily one stands blinking for this long, in seconds, and does not slip again for that long. */
const SLIP = { daze: 0.9, every: 2.5 };

/** A heavy egg shoves a raider back, but from in front of it that would only send it on its way. So it slips instead. */
export function slip(r: Raider) {
  if (isStubborn(r) || r.knock > 0 || r.flying || r.landAt !== null) return;
  r.knock = sec(SLIP.every);
  r.daze = Math.max(r.daze, sec(SLIP.daze * RAIDERS[r.kind].give));
}
