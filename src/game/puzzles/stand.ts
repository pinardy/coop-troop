import type { FlockId, Game, Level, RaiderId, Spawn, Wave } from "../core/types";
import { FLOCK_ORDER } from "../birds/flock";
import { sec } from "../nights/levels";

// Last stand, the third kind of puzzle. There is a pile of corn and no more to come, and nothing moves until the
// player has set the yard out and said go. Then every raid comes, one after another. Who is coming down which
// lane is there to be read from the start, and it is the same each time, so it is a thing to be worked out.

const LETTER: Record<string, RaiderId> = { f: "fox", b: "bucket", w: "weasel", h: "hawk", d: "badger", m: "mole", l: "wolf", r: "reynard", k: "bruin" };
/** Seconds between two raiders of one raid in the same lane, and how far each lane is behind the one above it. */
const APART = 1.7;
const STAGGER = 0.4;

/** `raids` is five strings to a raid, one for each lane from the top, with a letter for each raider in the order they come. */
function standYard(id: number, name: string, line: string, corn: number, given: readonly FlockId[], raids: readonly (readonly string[])[], more: Partial<Level> = {}): Level {
  const pool: Level["pool"] = {};
  for (const c of raids.flat().join("")) pool[LETTER[c]] = [1, 0];
  return {
    id, name, line, time: "day", startCorn: corn, sky: 0, lull: 0, gap: 16, waves: raids.length, from: 0, to: 0, bigEvery: 99, pool,
    given: FLOCK_ORDER.filter((k) => given.includes(k)), stand: { raids },
    // No bales: with them, the cheapest thing to do about a lane would be nothing.
    hard: true, ...more,
  };
}

export const STAND_YARDS: readonly Level[] = [
  standYard(401, "What there is", "One sack of corn. Nobody is coming down one of the lanes, and too many down another.", 800, ["henrietta", "tom"], [
    ["f", "", "ff", "w", "f"],
    ["ff", "", "fff", "w", "f"],
    ["ff", "", "ffff", "ww", "fw"],
    ["fff", "", "ffffff", "www", "ff"],
  ]),
  standYard(402, "Two ponds", "Most of them have learnt to swim, and swimmers come in single file.", 875, ["henrietta", "tom", "clover", "puddles"], [
    ["f", "ff", "", "ff", ""],
    ["f", "ffff", "w", "ff", "f"],
    ["w", "fffff", "f", "fffb", "f"],
    ["ff", "fffbff", "w", "ffbf", "w"],
  ], { terrain: { pond: [1, 3] } }),
  standYard(403, "Hardware", "Every bucket in the valley, and most of them in two lanes.", 1100, ["henrietta", "tom", "ziggy", "pip"], [
    ["b", "f", "f", "bb", "f"],
    ["bb", "f", "ww", "bb", "f"],
    ["bb", "ff", "f", "bbb", "w"],
    ["bbb", "fb", "www", "bbbb", "ff"],
  ], { time: "dusk" }),
  standYard(404, "Soft ground", "Half of them are under the grass already.", 900, ["henrietta", "tom", "rusty", "duke"], [
    ["f", "m", "f", "", "m"],
    ["f", "mm", "bf", "f", "m"],
    ["fb", "mf", "f", "m", "mm"],
    ["fff", "mmf", "bbf", "mf", "mmf"],
  ], { time: "dusk", terrain: { mud: [[0, 3], [2, 4], [4, 3]] } }),
  standYard(405, "Thick as soup", "The fog has come right up the yard, and nobody can throw at what she cannot see.", 1300, ["henrietta", "tom", "pip", "dot"], [
    ["f", "w", "ff", "", "h"],
    ["ff", "w", "bf", "f", "h"],
    ["fff", "ww", "bff", "w", "hf"],
    ["ffb", "ww", "bbff", "ff", "hf"],
  ], { time: "night", terrain: { fog: 4 } }),
  standYard(406, "The old fox", "Reynard has let the rest go first. He comes down whichever lane throws the least, so keep something back for him.", 1900, ["henrietta", "tom", "clover", "pip", "duke", "pepper"], [
    ["f", "f", "w", "f", "f"],
    ["f", "f", "ff", "w", "f"],
    ["b", "w", "f", "f", "ff"],
    ["f", "w", "r", "w", "f"],
  ], { time: "night" }),
];

/** Every raid as it was written down. Nothing is left to luck. */
export const standPlan = (level: Level): Wave[] =>
  level.stand!.raids.map((lanes, i, all) => ({
    big: i === all.length - 1,
    spawns: lanes.flatMap((who, row) => [...who].map((c, n): Spawn => ({ at: sec(n * APART + row * STAGGER), kind: LETTER[c], row }))).sort((a, b) => a.at - b.at),
  }));

/** Whether the yard is still being set out. */
export const isStill = (g: Game) => !!g.level.stand && g.wave === 0 && !g.called;

/** Everyone who will come down a lane before it is over, and how many of each, in the order they are first seen. */
export function laneAhead(level: Level, row: number): { kind: RaiderId; n: number }[] {
  const out: { kind: RaiderId; n: number }[] = [];
  for (const c of level.stand!.raids.map((lanes) => lanes[row]).join("")) {
    const had = out.find((o) => o.kind === LETTER[c]);
    if (had) had.n++;
    else out.push({ kind: LETTER[c], n: 1 });
  }
  return out;
}
