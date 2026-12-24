import type { Game, Raider, RaiderId } from "../core/types";
import { HZ, ROWS, isWater, sec } from "../nights/levels";
import { THROWS, isMud, spawn } from "../core/yard";

// The big ones, who come with a last wave. Their health, pace and bite are in raiders.ts with everyone else's.

/** Bruin: seconds between roars and between changes of lane, and ticks to wind up a swat. */
export const BRUIN = { roarEvery: 10, shiftEvery: 16, swat: 60 };

export const REYNARD = {
  /** How far down the lane he has to be before he tries anything, so all of him is out of the hedge to be seen. */
  out: 8.3,
  /** Seconds from there to his first crouch, and from one crouch to the next. */
  first: 0.5,
  every: 7,
  /** Ticks he stays down before he goes: the warning. */
  crouch: 60,
  /** Squares a dash covers, how much of that he manages with honey on his feet, and squares a second. */
  dash: 2.2,
  honeyed: 0.5,
  pace: 7,
  /** No dash ends nearer the henhouse than this, and none shorter than `least` is worth crouching for. */
  floor: 2.6,
  least: 0.6,
  /** He changes lane only from further out than this, so there is time to answer it. */
  slipFrom: 5,
  /** Seconds he sees stars for after running into Tom. */
  bump: 1.5,
};

/** Too big to flatten: a bale only knocks one back, and it gets a bar of its own. */
export const isBoss = (kind: RaiderId) => kind === "bruin" || kind === "reynard" || kind === "boreas" || kind === "tusker";

/** A boss, or Slink when he has come to settle it, who is as hard to impress. */
export const isBig = (r: Raider) => isBoss(r.kind) || r.grand !== undefined;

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
  const throwers = (row: number) => g.birds.filter((b) => b.row === row && THROWS[b.kind]).length;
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
