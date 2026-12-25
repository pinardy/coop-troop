import type { FlockId, Game, Level, RaiderId, Spawn, Wave } from "../core/types";
import { FLOCK_ORDER } from "../birds/flock";
import { downYard, lanesOf, sec } from "../core/grid";

// Last stand, the third kind of puzzle. There is a pile of corn and no more to come, and nothing moves until the
// player has set the yard out and said go. Then every raid comes, one after another. Who is coming down which
// lane is there to be read from the start, and it is the same each time, so it is a thing to be worked out.

const LETTER: Record<string, RaiderId> = { f: "fox", b: "bucket", w: "weasel", h: "hawk", d: "badger", m: "mole", l: "wolf", r: "reynard", k: "bruin", i: "lizard", g: "goat" };
/** Seconds between two raiders of one raid in the same lane, and how far each lane is behind the one above it. */
const APART = 1.7;
const STAGGER = 0.4;

/**
 * `raids` is five strings to a raid, one for each lane from the top, with a letter for each raider in the order they come.
 * With a hedge at either end there are ten. Where the boards say who is in which raid, a lane has one kind in it at a time.
 */
function standYard(id: number, name: string, line: string, corn: number, given: readonly FlockId[], raids: readonly (readonly string[])[], more: Partial<Level> = {}): Level {
  const pool: Level["pool"] = {};
  for (const c of raids.flat().join("")) pool[LETTER[c]] = [1, 0];
  // Where the shade moves, or there are two ends to be at, it is no good knowing who comes without knowing when.
  const timed = !!more.heat || !!more.ends;
  return {
    id, name, line, time: "day", startCorn: corn, sky: 0, lull: 0, gap: 16, waves: raids.length, from: 0, to: 0, bigEvery: 99, pool,
    given: FLOCK_ORDER.filter((k) => given.includes(k)), stand: { raids, ...(timed && { timed }) },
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
  // Three in the heat of the summer. When somebody comes matters in these as much as who does, as the shade will have moved by then.
  standYard(407, "The last of the shade", "The shade is leaving, and there is one jug of lemonade to go round. Some of them are in no hurry.", 850, ["henrietta", "pip", "minty"], [
    ["ff", "f", "", "", ""],
    ["ff", "ff", "", "", ""],
    ["", "", "ff", "fff", ""],
    ["", "", "ff", "fff", "ff"],
    ["", "", "", "fff", "ff"],
    // It is all gone a raid before the last.
  ], { heat: { from: 3, to: -1 } }),
  standYard(408, "Room to give", "There are goats, who put people back a square. It is as well to know what they will be put back into.", 800, ["henrietta", "pip", "minty"], [
    ["ff", "", "f", "", ""],
    ["", "g", "f", "g", "ff"],
    ["w", "", "", "", ""],
    ["f", "g", "ff", "g", "w"],
    ["", "", "ff", "", "f"],
  ], {
    terrain: { mud: [[1, 0], [1, 1], [2, 0], [2, 1], [2, 2], [2, 3], [3, 0], [3, 1]] },
    heat: { from: 4, to: 0, trees: [[1, 3], [3, 3]] },
  }),
  standYard(409, "Long shadows", "Lizards like the sun, and there is nothing but. It will be another matter by the evening.", 1175, ["henrietta", "pip", "ziggy", "minty"], [
    ["ii", "", "", "i", ""],
    ["ii", "f", "", "ii", "f"],
    ["ii", "", "ii", "ii", "w"],
    ["", "g", "iii", "", ""],
    ["f", "", "iiii", "f", "g"],
  ], { time: "dusk", terrain: { mud: [[0, 0], [0, 1], [3, 0], [3, 1]] }, heat: { from: 0, to: 5 } }),
  // And three with a hedge at either end: the five lanes on the right, and then the same five on the left.
  standYard(410, "Over the roof", "Ten lanes, and corn for half as many. Somebody will have to see to both ends of something.", 650, ["henrietta", "tom", "olive"], [
    ["f", "f", "", "ww", "ff", "", "f", "", "", "ff"],
    ["", "ff", "d", "", "ff", "f", "f", "", "ww", "ff"],
    ["f", "f", "", "ww", "", "", "ff", "", "", ""],
    ["", "", "", "", "", "f", "", "d", "ww", ""],
  ], { time: "dusk", ends: { from: 1 } }),
  standYard(411, "Once round", "Hardly anybody is coming by the left. Not to begin with.", 1150, ["henrietta", "tom", "pip"], [
    ["", "d", "f", "f", "", "f", "", "", "", ""],
    ["f", "", "ff", "", "ff", "", "", "", "", ""],
    ["", "", "ff", "d", "ff", "f", "", "", "", ""],
    ["f", "f", "", "", "f", "", "", "", "", ""],
  ], { time: "dusk", ends: { from: 1, turns: ["badger"] } }),
  standYard(412, "All over the place", "Ten lanes, and corn for six or seven chickens. They had better not sit down.", 750, ["henrietta", "tom", "pip", "clover", "fidget"], [
    ["", "ff", "", "ff", "", "", "", "", "", ""],
    ["", "", "", "", "", "ff", "", "fff", "", ""],
    ["", "", "fff", "", "ff", "", "", "", "", ""],
    ["", "", "", "", "", "", "ff", "", "fff", ""],
    ["ff", "", "", "d", "", "", "", "", "", ""],
    ["", "f", "", "", "", "", "", "ww", "", "ff"],
    // Long enough between them for whoever has seen to one to get to the next.
  ], { time: "night", gap: 22, ends: { from: 1, turns: ["badger"] } }),
];

/** Every raid as it was written down. Nothing is left to luck. */
export function standPlan(level: Level): Wave[] {
  const rows = lanesOf(level);
  return level.stand!.raids.map((lanes, i, all) => ({
    big: i === all.length - 1,
    spawns: lanes.flatMap((who, i) => {
      const row = rows[i];
      return [...who].map((c, n): Spawn => ({ at: sec(n * APART + downYard(row) * STAGGER), kind: LETTER[c], row }));
    }).sort((a, b) => a.at - b.at),
  }));
}

/** Whether the yard is still being set out. */
export const isStill = (g: Game) => !!g.level.stand && g.wave === 0 && !g.called;

/** Everyone who will come down a lane before it is over, and how many of each, in the order they are first seen. */
export function laneAhead(level: Level, row: number): { kind: RaiderId; n: number }[] {
  const out: { kind: RaiderId; n: number }[] = [];
  const at = lanesOf(level).indexOf(row);
  for (const c of level.stand!.raids.map((lanes) => lanes[at]).join("")) {
    const had = out.find((o) => o.kind === LETTER[c]);
    if (had) had.n++;
    else out.push({ kind: LETTER[c], n: 1 });
  }
  return out;
}

/** What is on a lane's board: the same, or, where it matters when they come, who is in each raid, counting from 1. */
export function boardOf(level: Level, row: number): { kind: RaiderId; n: number; raid?: number }[] {
  if (!level.stand!.timed) return laneAhead(level, row);
  const at = lanesOf(level).indexOf(row);
  return level.stand!.raids.flatMap((lanes, i) => (lanes[at] ? [{ kind: LETTER[lanes[at][0]], n: lanes[at].length, raid: i + 1 }] : []));
}
