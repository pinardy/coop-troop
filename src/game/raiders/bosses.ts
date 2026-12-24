import type { Game, Raider } from "../core/types";
import { HZ, ROWS, isWater, sec } from "../core/grid";
import { throwsAhead } from "../core/numbers";
import { isMud } from "../core/ground";
import { spawn } from "../core/yard";
import { REYNARD } from "./basics";

// The big ones, who come with a last wave. Their health, pace and bite are in raiders.ts with everyone else's.

/** What pulls a dash up: the first chicken ahead, the edge of the mud, or the last squares before the henhouse. */
function pullUp(g: Game, r: Raider): { x: number; tom: boolean } {
  let at = { x: REYNARD.floor, tom: false };
  for (const [row, col] of g.mud) if (row === r.row && col + 1 <= r.x && col + 1 > at.x) at = { x: col + 1, tom: false };
  for (const b of g.birds) {
    // An armed Shelly does not stop him. She goes off under him instead.
    if (b.row !== r.row || r.x - (b.col + 0.5) <= -0.35 || (b.kind === "shelly" && b.armed)) continue;
    // Near enough to bite her, and no nearer.
    const x = b.col + 0.9;
    if (x > at.x) at = { x, tom: b.kind === "tom" };
  }
  return at;
}

/** The lane next to his with fewer birds that throw, or null when his own is as quiet. He does not care to get wet or muddy. */
function quieter(g: Game, r: Raider): number | null {
  if (r.x < REYNARD.slipFrom) return null;
  const throwers = (row: number) => g.birds.filter((b) => b.row === row && throwsAhead(b.kind)).length;
  let best: number | null = null;
  let fewest = throwers(r.row);
  for (const row of [r.row - 1, r.row + 1]) {
    if (row < 0 || row >= ROWS || isWater(g.level, row) || isMud(g, row, Math.floor(r.x))) continue;
    if (g.birds.some((b) => b.row === row && Math.abs(r.x - (b.col + 0.5)) < 0.9)) continue;
    if (throwers(row) < fewest) {
      fewest = throwers(row);
      best = row;
    }
  }
  return best;
}

/**
 * What Reynard is crouching for: a lane to slip into, a place to dash to, or null when there is nothing in it for him.
 * It is worked out afresh each time it is asked, so the yard can still change his mind while he is down,
 * and the renderer asks too, to have him look where he means to go.
 */
export function scheme(g: Game, r: Raider): { row: number } | { to: number } | null {
  const row = quieter(g, r);
  if (row !== null) return { row };
  if (isWater(g.level, r.row) || isMud(g, r.row, Math.floor(r.x))) return null;
  const at = pullUp(g, r);
  const to = Math.max(at.x, r.x - REYNARD.dash * (r.slow > 0 ? REYNARD.honeyed : 1));
  return r.x - to >= (at.tom ? 0.01 : REYNARD.least) ? { to } : null;
}

/**
 * Reynard's own business, each tick he is free to move: calling his weasels in once, and crouching before
 * he slips into a quieter lane or dashes. Returns true while he is crouched or dashing, when he neither walks nor bites.
 */
export function reynard(g: Game, r: Raider): boolean {
  if (r.hp <= 0) return false;
  if (r.landAt !== null) {
    // Looked at every tick, because a chicken may be put in his way while he runs.
    const at = pullUp(g, r);
    const to = Math.max(at.x, r.landAt);
    r.x = Math.min(r.x, Math.max(to, r.x - REYNARD.pace / HZ));
    r.stride += 0.55;
    if (r.x > to) return true;
    r.landAt = null;
    if (at.tom && r.x <= at.x) {
      r.daze = sec(REYNARD.bump);
      g.events.push({ type: "blast", row: r.row, x: r.x - 0.2, size: 0 });
    }
    return true;
  }
  if (r.roar > 0 && r.hp <= r.maxHp / 2) {
    // One down the lane either side of him, or his own if he is at the edge.
    r.roar = 0;
    g.events.push({ type: "roar", row: r.row, x: r.x });
    for (const row of [r.row - 1, r.row + 1]) spawn(g, "weasel", row < 0 || row >= ROWS ? r.row : row);
  }
  if (r.windup === 0) {
    if (r.x > REYNARD.out || r.eating) return false;
    if (r.shift > 0) r.shift--;
    if (r.shift > 0 || !scheme(g, r)) return false;
    r.shift = sec(REYNARD.every);
  }
  if (++r.windup < REYNARD.crouch) return true;
  r.windup = 0;
  const plan = scheme(g, r);
  if (!plan) return false;
  g.events.push({ type: "dash", row: r.row, x: r.x });
  if ("row" in plan) r.row = plan.row;
  else r.landAt = plan.to;
  return true;
}
