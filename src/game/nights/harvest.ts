import type { Bird, Game, Level, Raider } from "../core/types";
import { fork, next } from "../core/rng";
import { CLOSE, lantern } from "../core/sight";
import { SPRAY } from "./tools";
import { COLS, HZ, ROWS, isPond, sec, seedFor } from "./levels";
import { spoil } from "../core/undo";
import { birdAt, hurt, isMud, toolAt } from "../core/yard";
import { isBoss } from "../raiders/bosses";
import { isIce } from "./cold";
import { windOf } from "./weather";

// Harvest nights: tall corn left standing in the yard, and fires in the dry. One rule for each, as in the winter.
//
// Tall corn: throwers cannot see a raider on foot in it, until there is a chicken nearly on top of it. It rustles as
// they go through. Setting anyone down on it treads it flat, and so does a blast, a boot, a bale, a boss or a fire.
// Fire: a dry square smoulders, then burns for a while, and hurts whoever is on it. Tall corn next to it may catch.
// Mud never burns, and nothing does next to Puddles or in reach of a sprinkler.
//
// Which squares catch comes out of a box of its own, and never from the yard's own luck.

/** Seconds a square smoulders before it burns: the warning. */
export const SMOULDER = 5;
/** What a second of fire takes off a chicken or a tool, and off a raider. A whole fire leaves a Henrietta standing, and two do not. */
export const SCORCH = 11;
export const SEAR = 14;
/** How often a second of fire is felt, in ticks. */
const FELT = 30;
/** The columns by the henhouse, where nothing catches: Goldies have enough to do. */
export const SAFE_COLS = 2;
/** How much likelier tall corn is to catch than stubble, and the chance that a burning square lights the corn beside it. */
const TINDER = 3;
const SPREADS = 0.6;
/** Seconds a crow has them putting their heads up out of the corn. */
export const HEADS_UP = 4;
/** Ticks between one rustle and the next from the same raider. */
const RUSTLE = 45;
/** Which of the things worked out from a night's seed this is. */
const EMBERS = 0x656d62;

/** A square on fire, or about to be: ticks since it began to smoulder. */
export interface Fire {
  row: number;
  col: number;
  t: number;
}

/** What a harvest night has standing and burning. Only a night with tall corn or fires has one. */
export interface Harvest {
  /** The tall corn still up, as [row, column]. */
  stalks: [number, number][];
  fires: Fire[];
  /** Ticks to the next square to catch, and the box they are drawn from. */
  clock: number;
  seed: number;
  /** Chickens lost to fires. */
  burnt: number;
  /** Ticks for which each lane can see who is in the corn, after a crow. */
  shown: number[];
}

/** Whether a night has any of this. Not where the yard is a puzzle or somebody's own, or one lot of players against another. */
export const isHarvestYard = (l: Level) => (!!l.terrain?.stalks || !!l.fires) && !l.belt && !l.eggs && !l.den && !l.stand && !l.versus && !l.own && !l.draft;

export const newHarvest = (level: Level, seed: number): Harvest => ({
  stalks: (level.terrain?.stalks ?? []).map(([r, c]) => [r, c]), fires: [], burnt: 0,
  clock: level.fires ? sec(level.fires.every) : 0, seed: fork(seedFor(level, seed), EMBERS), shown: Array.from({ length: ROWS }, () => 0),
});

// ---- Tall corn ----

/** The square a raider is on, going by the middle of it and not its nose, since that is what a player goes by. */
export const squareOf = (r: Raider) => Math.floor(r.x + 0.45);

export const isStalk = (g: Game, row: number, col: number): boolean => !!g.harvest?.stalks.some(([r, c]) => r === row && c === col);

/** Whether a raider is wading through tall corn just now. One in the air is over it, one underground is under it, and a boss is taller than it is. */
export const inCorn = (g: Game, r: Raider): boolean =>
  !!g.harvest?.stalks.length && !r.flying && !r.under && r.kind !== "magpie" && !isBoss(r.kind) && isStalk(g, r.row, squareOf(r));

/** Whether it is lost to sight in there. Any chicken in the lane it comes near sees it, and then they all do; so does everybody by the light of a lantern, and for a moment after a crow. */
export const lostInCorn = (g: Game, r: Raider): boolean =>
  inCorn(g, r) && !g.harvest!.shown[r.row] && !lantern(g, r.row) && !g.birds.some((b) => b.row === r.row && Math.abs(r.x - (b.col + 0.5)) <= CLOSE);

/** Has whoever is in the corn put their heads up, in the lanes a crow covers. */
export function headsUp(g: Game, rows: readonly number[], lasts = HEADS_UP) {
  if (g.harvest) for (const r of rows) if (r >= 0 && r < ROWS) g.harvest.shown[r] = Math.max(g.harvest.shown[r], sec(lasts));
}

/** Lays the tall corn flat wherever `where` says. Says whether there was any. */
export function flatten(g: Game, where: (row: number, col: number) => boolean): boolean {
  const h = g.harvest;
  if (!h?.stalks.length) return false;
  const down = h.stalks.filter(([r, c]) => where(r, c));
  if (!down.length) return false;
  h.stalks = h.stalks.filter(([r, c]) => !where(r, c));
  for (const [row, col] of down) g.events.push({ type: "cut", row, col });
  return true;
}
export const tread = (g: Game, row: number, col: number) => flatten(g, (r, c) => r === row && c === col);

// ---- Fire ----

const fireAt = (g: Game, row: number, col: number): Fire | undefined => g.harvest?.fires.find((f) => f.row === row && f.col === col);
export const isBurning = (g: Game, row: number, col: number): boolean => (fireAt(g, row, col)?.t ?? -1) >= sec(SMOULDER);
export const isSmouldering = (g: Game, row: number, col: number): boolean => !!fireAt(g, row, col) && !isBurning(g, row, col);

/** Whether there is water enough about a square that it will not burn: Puddles on it or next to it, or a sprinkler that is, or that reaches it. */
export const isDamp = (g: Game, row: number, col: number): boolean =>
  g.birds.some((b) => b.kind === "puddles" && b.hp > 0 && Math.abs(b.row - row) <= 1 && Math.abs(b.col - col) <= 1)
  || !!g.kit?.out.some((t) => t.kind === "sprinkler" && t.hp > 0 && ((Math.abs(t.row - row) <= 1 && Math.abs(t.col - col) <= 1) || (t.row === row && col > t.col && col <= t.col + SPRAY)));

/** Whether a square would burn at all. */
export const canBurn = (g: Game, row: number, col: number): boolean =>
  row >= 0 && row < ROWS && col >= SAFE_COLS && col < COLS && !isMud(g, row, col) && !isPond(g.level, row) && !isIce(g, row, col) && g.barrow?.col !== col && !isDamp(g, row, col);

function kindle(g: Game, h: Harvest, row: number, col: number) {
  h.fires.push({ row, col, t: 0 });
  g.events.push({ type: "smoulder", row, col });
}

/** Picks the next square to catch, tall corn sooner than stubble. */
function strikes(g: Game, h: Harvest) {
  const dry: [number, number][] = [];
  for (let row = 0; row < ROWS; row++) for (let col = SAFE_COLS; col < COLS; col++) {
    if (canBurn(g, row, col) && !fireAt(g, row, col)) for (let i = isStalk(g, row, col) ? TINDER : 1; i > 0; i--) dry.push([row, col]);
  }
  // Drawn whether or not there is anywhere for it, so that a well watered yard does not change what comes after.
  const at = dry[Math.floor(next(h) * dry.length)];
  if (at) kindle(g, h, ...at);
}

/** Half way through, a burning square may light one of the squares of corn beside it. With a wind it always does, if there is any downwind of it. */
function spreads(g: Game, h: Harvest, f: Fire) {
  const roll = next(h), pick = next(h);
  const beside = ([[0, -1], [0, 1], [-1, 0], [1, 0]] as const).map(([r, c]) => [f.row + r, f.col + c] as const).filter(([r, c]) => isStalk(g, r, c) && canBurn(g, r, c) && !fireAt(g, r, c));
  const down = beside.find(([r, c]) => windOf(g) && r === f.row && c === f.col + windOf(g));
  if (down) kindle(g, h, ...down);
  else if (beside.length && roll < SPREADS) kindle(g, h, ...beside[Math.floor(pick * beside.length)]);
}

/** Everyone on a burning square feels it, twice a second. Ember is used to it, and so is nobody else. */
function scorch(g: Game, h: Harvest, f: Fire) {
  const share = FELT / HZ;
  const b = birdAt(g, f.row, f.col);
  if (b && feelsFire(b) && !b.proof) {
    b.hp -= SCORCH * share;
    if (b.hp <= 0) h.burnt++;
    b.hurt = 8;
    spoil(g, b.id);
    g.events.push({ type: "scorch", row: f.row, x: f.col + 0.5 });
  }
  const t = toolAt(g, f.row, f.col);
  if (t) {
    t.hp -= SCORCH * share;
    t.hurt = 8;
  }
  for (const r of g.raiders) {
    if (r.row !== f.row || r.hp <= 0 || r.under || r.flying || r.kind === "magpie" || squareOf(r) !== f.col) continue;
    hurt(g, r, SEAR * share);
    g.events.push({ type: "scorch", row: r.row, x: r.x });
  }
}
export const feelsFire = (b: Pick<Bird, "kind">) => b.kind !== "ember";

/** One tick of the harvest. Nothing catches before the first wave has set out. */
export function harvestStep(g: Game) {
  const h = g.harvest!;
  for (let row = 0; row < ROWS; row++) if (h.shown[row] > 0) h.shown[row]--;
  if (h.stalks.length) for (const r of g.raiders) {
    if (!inCorn(g, r)) {
      if (isBoss(r.kind)) tread(g, r.row, Math.floor(r.x));
    } else if ((g.tick + r.id * 7) % RUSTLE === 0) g.events.push({ type: "rustle", row: r.row, x: squareOf(r) + 0.5 });
  }
  if (!g.level.fires) return;
  const { every, lasts } = g.level.fires;
  if ((g.wave > 0 || g.sand) && --h.clock <= 0) {
    h.clock = sec(every);
    strikes(g, h);
  }
  const start = sec(SMOULDER), end = start + sec(lasts);
  for (const f of [...h.fires]) {
    f.t++;
    // Wet through, or wet all round: that is the end of it.
    const out = !canBurn(g, f.row, f.col);
    if (out || f.t >= end) {
      h.fires.splice(h.fires.indexOf(f), 1);
      g.events.push({ type: "fireOut", row: f.row, col: f.col, doused: out });
      continue;
    }
    if (f.t === start) {
      tread(g, f.row, f.col);
      g.events.push({ type: "alight", row: f.row, col: f.col });
    }
    if (f.t < start) continue;
    if (f.t === start + Math.round(sec(lasts) / 2)) spreads(g, h, f);
    if ((f.t - start) % FELT === 0) scorch(g, h, f);
  }
}
