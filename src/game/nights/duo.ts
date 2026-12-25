import type { FlockId, Game, Level, Wave, Who } from "../core/types";
import { COLS, HZ, ROWS, colsOf, lanesOf, sec } from "../core/grid";
import { fork, next } from "../core/rng";

// Nights made for two, with a fence across the yard. Each player has the squares on their own side and no others: that
// is where they put chickens, see to them and pick up corn. What either has can go over the fence, corn by the handful
// and chickens one at a time, and each of these nights has its own reason why it must.
//
// Here is whose each square is, and what a night does about it. Handing a chicken over and ringing the bell, which are
// things that a player does, are in together/fence.ts.

export interface DuoRule {
  /** Whose each square is, a string to a lane: "a" for one side, "b" for the other, and "." for a square that is anybody's. */
  yard: readonly string[];
  /** Which of the two has side "a" goes by the night, and not by who invited whom. */
  turns?: true;
  /** Raids lean on one side, for this many waves at a time, and then on the other. What corn falls comes down on the side that is let alone. */
  leans?: number;
  /** Corn grows and falls on side "a" and nowhere else, and the fence is too tall to throw over from there. */
  barren?: true;
  /** There is a bell on the fence with two ropes. */
  bell?: true;
  /** There is no fence. They have an end each of a yard with a hedge at either, with the henhouse between them, and corn is anybody's: see ends.ts. */
  house?: true;
}

export interface Bell {
  /** Ticks for which each player's rope is still down. */
  down: [number, number];
  /** Ticks until it can be rung again. */
  rest: number;
  /** Times it has rung. */
  rung: number;
}

export interface Duo {
  /** The second player has side "a", and the first has "b". */
  turned: boolean;
  /** On a night where the raids lean, the side they lean on first. */
  first?: "a" | "b";
  /** How many chickens have been handed over the fence, and ticks until each player can hand over another. */
  passed: number;
  rest: [number, number];
  bell?: Bell;
}

/** Which of the things worked out from a night's seed these are. */
const SIDES = 0x73696465;
const LEAN = 0x6c65616e;

/** The side they lean on to begin with. */
const leansFirst = (seed: number) => (next({ seed: fork(seed, LEAN) }) < 0.5 ? "a" : "b");

/** `seed` is the one the raids are worked out from. */
export const newDuo = (level: Level, seed: number): Duo => ({
  turned: !!level.duo?.turns && next({ seed: fork(seed, SIDES) }) < 0.5, passed: 0, rest: [0, 0],
  ...(level.duo?.leans && { first: leansFirst(seed) }), ...(level.duo?.bell && { bell: { down: [0, 0], rest: 0, rung: 0 } }),
});

// ---- Whose it is ----

/** Whose a square is, or null when it is anybody's. On any other night every square is. */
export function ownerOf(g: Pick<Game, "level" | "duo">, row: number, col: number): Who | null {
  const side = g.duo && g.level.duo?.yard[row]?.[col];
  if (!side || side === ".") return null;
  return (side === "a") === g.duo!.turned ? 1 : 0;
}

/** Whether a player may do anything on a square: it is theirs, or it is anybody's. */
export const mayAt = (g: Game, row: number, col: number, who: Who = g.who): boolean => (ownerOf(g, row, col) ?? who) === who;

/** Which player has side "a". */
export const sideA = (g: Game): Who => (g.duo?.turned ? 1 : 0);

/** Whether nothing will grow on a square, so that a Goldie there would have nothing to scratch for. */
export const isBarren = (g: Game, row: number, col: number): boolean => !!g.level.duo?.barren && ownerOf(g, row, col) !== sideA(g);

/** Whether a player has the side where nothing grows. */
export const barrenFor = (g: Game, who: Who): boolean => !!g.level.duo?.barren && who !== sideA(g);

/** Whoever has nothing to do where there is no corn. */
export const wantsCorn = (kind: FlockId) => kind === "goldie";

/** How far past a tall fence somebody on the side with the corn can still see to throw, in squares. */
const PEERS = 1;
/** The furthest that a chicken on a square can throw for the fence in front of her. Only on the night where all the corn is on one side of it is it that tall. */
export function overWall(g: Game, row: number, col: number): number {
  const lane = g.level.duo!.yard[row] ?? "";
  return g.level.duo!.barren && lane[col] === "a" ? lane.lastIndexOf("a") + 1 + PEERS : COLS + 1;
}

/** The lanes a player has any of. */
export const lanesFrom = (g: Game, who: Who): number[] => lanesOf(g.level).filter((r) => Array.from({ length: colsOf(g.level) }).some((_, c) => mayAt(g, r, c, who)));

/** Whose a piece of corn is: that of whichever side it lies on, or will when it is down. Where the henhouse is between them it is anybody's, and good for both. */
export const cornOf = (g: Game, d: { x: number; restY: number }): Who | null =>
  g.level.duo?.house ? null : ownerOf(g, Math.max(0, Math.min(ROWS - 1, Math.floor(d.restY))), Math.max(0, Math.min(COLS - 1, Math.floor(d.x))));

/** Where corn that falls from the sky comes down, when it is not anywhere: along the side where it grows, or down the lanes of the side that is being let alone. */
export function skyAt(g: Game, x: number, y: number): [number, number] {
  const { yard, barren } = g.level.duo!;
  if (barren) {
    const from = yard[0].indexOf("a"), to = yard[0].lastIndexOf("a") + 1;
    return [from + 0.35 + (x / COLS) * (to - from - 0.7), y];
  }
  const side = g.duo!.first && leanAt(g.level, g.duo!.first, g.wave);
  if (!side) return [x, y];
  const calm = yard.flatMap((lane, row) => (lane.includes(side === "a" ? "b" : "a") ? [row] : []));
  return [x, calm[0] + 0.5 + (y / ROWS) * (calm.length - 0.9)];
}

// ---- Raids that lean ----

/** Which side raid `n`, from 1, leans on, or null when it comes at both. */
function leanAt(level: Level, first: "a" | "b", n: number): "a" | "b" | null {
  const every = level.duo?.leans;
  if (!every || n < 1 || n > level.waves) return null;
  return (Math.floor((n - 1) / every) % 2 === 0) === (first === "a") ? "a" : "b";
}

/** Whose side a raid leans on, or null when it comes at both. */
export function leansOn(g: Game, n: number): Who | null {
  const side = g.duo?.first ? leanAt(g.level, g.duo.first, n) : null;
  return side && ((side === "a") === g.duo!.turned ? 1 : 0);
}

/** Moves each raid over to the side it leans on: its own lanes, and now and then the one between. `seed` is what the rest of the night was worked out from. */
export function withLean(level: Level, plan: Wave[], seed: number): Wave[] {
  if (!level.duo?.leans) return plan;
  const box = { seed: fork(seed, LEAN + 1) }, first = leansFirst(seed);
  const has = (side: string) => level.duo!.yard.flatMap((lane, row) => (lane.includes(side) ? [row] : []));
  return plan.map((w, i) => {
    const side = leanAt(level, first, i + 1);
    if (!side) return w;
    const lanes = [...has(side), ...has(side), ...has(".")];
    return { ...w, spawns: w.spawns.map((s) => ({ ...s, row: lanes[Math.floor(next(box) * lanes.length)] })) };
  });
}

// ---- Once a tick ----

/** Seconds until a player can hand over another chicken. */
export const passIn = (g: Game, who: Who = g.who) => Math.ceil((g.duo?.rest[who] ?? 0) / HZ);
/** Seconds between one ringing of the bell and the next, and for which a rope stays down for the other to be pulled. */
export const BELL_REST = 22;
export const ROPE = 2.5;
export const bellIn = (g: Game) => Math.ceil((g.duo?.bell?.rest ?? 0) / HZ);
export const isSlack = (b: Bell, who: Who) => b.down[who] <= 0;
export const ropeTicks = () => sec(ROPE);

/** Once a tick, before anybody moves: everything gets its breath back, and a rope nobody answered comes up again. */
export function duoStep(g: Game) {
  const { rest, bell } = g.duo!;
  for (const who of [0, 1] as const) {
    if (rest[who] > 0) rest[who]--;
    if (bell && bell.down[who] > 0) bell.down[who]--;
  }
  if (bell && bell.rest > 0) bell.rest--;
}

/** What of it both devices must agree on. */
export const duoSum = ({ turned, first, passed, rest, bell }: Duo): number[] => [+turned, first === "b" ? 1 : 0, passed, ...rest, ...(bell ? [...bell.down, bell.rest, bell.rung] : [])];
