import type { FlockId, Game, Level, Raider, RaiderId, Rank, Wave } from "../core/types";
import { FLOCK_ORDER } from "../birds/flock";
import { ENDLESS, ROAD, ROWS, SPECIALS, isPond, nightLabel, sec } from "../nights/levels";
import { RAIDERS } from "../raiders/raiders";
import { endlessWave } from "../raiders/marks";
import { haulEnds } from "../raiders/harvest";
import { newBarrow } from "../nights/barrow";
import { carrier } from "../nights/golden";
import { READY, spawn } from "../core/yard";
import { fork } from "../core/rng";
import { newDog } from "../nights/dog";
import { newKit } from "../nights/tools";
import { newHarvest } from "../nights/harvest";
import { act } from "../together/pair";

// The sandbox: somewhere to try things out. There is all the corn anybody could want and every card is always
// ready. The ground and the raids are those of whichever night the player picks, but nobody comes until they are
// sent for: a wave of that night, whichever the player has picked, or one raider at a time. A raider that gets into
// the henhouse is counted, and that is all. It is never won or lost, so it never earns anything either.

export const SANDBOX_ID = 900;
/** More corn than a yard could take in one tick. It is made up to this again on every one. */
export const PLENTY = 99999;
/** The endless night has no last wave, so this is the furthest into it there is to pick. */
const DEEPEST = 99;

/** The nights whose ground and raids can be tried. Not those with a belt, where there are no cards to call. */
export const SAND_YARDS: readonly Level[] = [...ROAD, ...SPECIALS.filter((l) => !l.belt), ENDLESS];

export const sandboxLevel = (from: Level): Level => ({
  ...from, id: SANDBOX_ID, sandbox: true, name: `Sandbox: ${nightLabel(from)}`, line: "All the corn there is, the whole flock, and nothing at stake.",
  startCorn: PLENTY, sky: 0, lull: 0, special: undefined, after: undefined, unlock: undefined, challenge: undefined, rider: undefined,
});

/** How many waves there are to pick from. */
export const sandWaves = (level: Level) => (level.endless ? DEEPEST : level.waves);

const nobody = () => Array.from({ length: ROWS }, () => 0);

/** Sets a new yard up for it. */
export function openSand(g: Game) {
  g.sand = { seed: g.seed, pick: 1, on: false, inside: nobody(), last: null, over: 0 };
  pickWave(g, 1);
}

/** Wave `n` of the night, from 1. However often it is sent it is the same raid, so that two flocks can be tried against it. */
const waveOf = (g: Game, n: number): Wave => (g.level.endless ? endlessWave(g.level, n - 1, { seed: fork(g.sand!.seed, n) }) : g.plan[n - 1]);

/** Picks the wave that will come when one is next sent for. */
export function pickWave(g: Game, n: number): boolean {
  if (!g.sand || !Number.isInteger(n) || n < 1 || n > sandWaves(g.level)) return false;
  g.sand.pick = n;
  g.upcoming = waveOf(g, n);
  return true;
}

/** Whether there is anybody on the grass, or on the way. */
export const isOut = (g: Game) => g.raiders.length > 0 || g.queue.length > 0;

/** One tick: the corn made up, and the picked wave started if it has been sent for. The engine has sent whoever was due already. */
export function sandStep(g: Game) {
  const s = g.sand!;
  g.corn = PLENTY;
  if (s.on && !isOut(g)) {
    s.on = false;
    s.over = g.tick;
  }
  if (!g.called || g.queue.length) return;
  g.called = false;
  // Raiders of the endless night are as tough as their wave makes them, and that goes by this.
  g.wave = s.pick;
  g.waveClock = 0;
  Object.assign(s, { on: true, inside: nobody(), last: null });
  g.bales = g.bales.map(() => ({ ...READY }));
  const { big, spawns } = g.upcoming!;
  g.queue = carrier(g, spawns);
  g.events.push({ type: "wave", big, last: !g.level.endless && g.wave === g.plan.length, n: g.wave });
}

/** A raider has got into the henhouse. */
export function getsIn(g: Game, r: Raider) {
  const s = g.sand!;
  r.fled = true;
  s.inside[r.row]++;
  s.last = { kind: r.kind, row: r.row, tick: g.tick };
  g.events.push({ type: "inside", row: r.row });
}

/** Why a raider cannot be let in down a lane, or "" when it can. */
export function whyNotLet(g: Game, kind: RaiderId, row: number): "" | "over" | "off" | "water" {
  if (!g.sand || !RAIDERS[kind]) return "over";
  if (!Number.isInteger(row) || row < 0 || row >= ROWS) return "off";
  return kind === "mole" && isPond(g.level, row) ? "water" : "";
}

/** Lets one raider in from the hedge, as tough as the picked wave would have it if the yard is quiet. */
export function letIn(g: Game, kind: RaiderId, row: number): boolean {
  if (whyNotLet(g, kind, row)) return false;
  if (!isOut(g)) {
    g.wave = g.sand!.pick;
    Object.assign(g.sand!, { inside: nobody(), last: null });
  }
  spawn(g, kind, row);
  g.events.push({ type: "send", row, x: g.raiders[g.raiders.length - 1].x, kind });
  return true;
}

/** Sends every raider home and puts the bales back, and with `all` the chickens go too, and everything else that is on the grass. */
export function clearSand(g: Game, all: boolean): boolean {
  const s = g.sand;
  if (!s) return false;
  for (const { row, x, kind, flying } of g.raiders) g.events.push({ type: "raiderDown", row, x, kind, flying });
  Object.assign(s, { on: false, inside: nobody(), last: null, over: 0 });
  // What any of them was making off with stays.
  for (const r of g.raiders) haulEnds(g, r);
  g.raiders = [];
  g.queue = [];
  g.called = false;
  g.bales = g.bales.map(() => ({ ...READY }));
  if (!all) return true;
  for (const { row, col } of [...g.birds, ...(g.kit?.out ?? [])]) g.events.push({ type: "shoo", row, col, back: 0 });
  Object.assign(g, { birds: [], shots: [], drops: [], gold: 0, put: [null, null], wet: null, kit: { ...newKit(), dried: (g.kit?.dried ?? 0) + 1 } });
  g.mud = (g.level.terrain?.mud ?? []).map(([r, c]) => [r, c]);
  if (g.level.storm) g.stormClock = sec(g.level.storm.every);
  g.clear = nobody();
  g.barrow = newBarrow(g.level);
  if (g.dog) g.dog = { ...newDog(), ...(g.dog.trick && { trick: g.dog.trick }) };
  if (g.harvest) g.harvest = newHarvest(g.level, g.sand!.seed);
  return true;
}

/** A chicken as she is written down, to be stood in another yard or on another day. */
export interface Laid {
  kind: FlockId;
  row: number;
  col: number;
  rank: Rank;
}

/** Who is standing where. A Pepper is as good as gone. */
export const laidOut = (g: Game): Laid[] => g.birds.filter((b) => b.kind !== "pepper").map(({ kind, row, col, rank }) => ({ kind, row, col, rank }));

/** Stands a flock in a new yard, as far as the ground there allows. */
export function layOut(g: Game, flock: readonly Laid[]) {
  for (const { kind, row: was, col, rank } of flock) {
    // Whoever was in the wheelbarrow goes wherever it is now.
    const row = g.barrow?.col === col ? g.barrow.row : was;
    if (act(g, { k: "place", bird: kind, row, col }) && rank) act(g, { k: "promote", row, col, rank });
    g.corn = PLENTY;
  }
  // They were there already, as far as the player is concerned.
  g.put = [null, null];
  g.events.length = 0;
}

/** Makes a flock out of whatever was kept, leaving out anything that is not one of ours. The squares are for the yard to judge. */
export const readLaid = (x: unknown): Laid[] =>
  (Array.isArray(x) ? (x as Partial<Laid>[]) : []).filter((b): b is Laid => !!b && FLOCK_ORDER.includes(b.kind!) && Number.isInteger(b.row) && Number.isInteger(b.col) && [0, 1, 2].includes(b.rank!));
