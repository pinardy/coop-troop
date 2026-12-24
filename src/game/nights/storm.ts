import type { Game } from "../core/types";
import { COLS, isPond, rowsOf, sec } from "../core/grid";
import { weighted } from "../core/rng";
import { birdAt, isMud, toolAt } from "../core/ground";

// A night when it rains, and the mud spreads a square at a time. A chicken keeps the square she
// stands on dry, so where to put them is also a question of which ground to save.

/** How long a square shows wet before it goes, in ticks. */
export const WET_TICKS = sec(2.5);
/** The columns by the henhouse, which stay dry whatever happens. */
export const DRY_COLS = 2;
/** The middle of a lane, where throwers and walls go, and how many of its squares are always left. */
export const MIDDLE: readonly [number, number] = [DRY_COLS, 6];
export const KEEP = 2;

/** Whether the rain could take a square next: beside mud already, with nobody on it, and leaving its lane enough to stand on. */
export function canSoak(g: Game, row: number, col: number): boolean {
  if (row < 0 || row >= rowsOf(g.level) || col < DRY_COLS || col >= COLS) return false;
  if (isMud(g, row, col) || isPond(g.level, row) || birdAt(g, row, col) || toolAt(g, row, col) || g.barrow?.col === col) return false;
  if (!g.mud.some(([r, c]) => Math.abs(r - row) + Math.abs(c - col) === 1)) return false;
  const [from, to] = MIDDLE;
  if (col > to) return true;
  let dry = 0;
  for (let c = from; c <= to; c++) if (!isMud(g, row, c)) dry++;
  return dry > KEEP;
}

/** One tick of the rain. Only called on a night that has it. */
export function stormStep(g: Game) {
  const { every, most } = g.level.storm!;
  g.stormClock--;
  if (g.stormClock === WET_TICKS && g.mud.length < most) {
    // The water runs downhill, towards the henhouse: the nearer a square is, the likelier. Otherwise most of
    // the mud would end up at the far end, where it only slows raiders down.
    const open: Record<string, number> = {};
    for (let row = 0; row < rowsOf(g.level); row++) for (let col = DRY_COLS; col < COLS; col++) if (canSoak(g, row, col)) open[row * COLS + col] = COLS - col;
    const at = Object.keys(open).length ? Number(weighted(g, open)) : -1;
    g.wet = at < 0 ? null : [Math.floor(at / COLS), at % COLS];
  }
  if (g.stormClock > 0) return;
  g.stormClock = sec(every);
  // Someone set down on the wet patch in time saves it, and the rain has missed its turn.
  if (g.wet && canSoak(g, g.wet[0], g.wet[1])) {
    const [row, col] = g.wet;
    g.mud.push([row, col]);
    g.events.push({ type: "mud", row, col });
  }
  g.wet = null;
}
