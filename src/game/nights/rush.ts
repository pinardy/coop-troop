import type { Game, Level, RaiderId, Spawn, Wave } from "../core/types";
import { between, fork, next } from "../core/rng";
import { HZ, ROWS, sec } from "../core/grid";

// Boss rush: the big ones one after another in one yard, against the clock. A round comes as soon as the one before
// it has been seen off, or after a time whether it has or not. The clock is counted in the yard's own ticks, so a
// pause does not cost anything and double speed is no way to a better time.

/** Under those of the puzzles, so that it is one of the nights and leaving it leads back to them. */
export const RUSH_ID = 150;

export interface Round {
  /** What it is called when it comes. */
  name: string;
  /** The big ones, who come in one after another a little way in, each down a lane of its own. */
  bosses: readonly RaiderId[];
  /** The ordinary raiders who come with them, and how many of each. */
  crowd: Partial<Record<RaiderId, number>>;
}

/** The rounds in the order they come. A new boss is a line of its own here: the plan, the sheets and the clock all go by this list. */
export const ROUNDS: readonly Round[] = [
  { name: "Reynard", bosses: ["reynard"], crowd: { fox: 4, weasel: 2 } },
  { name: "Badgers", bosses: [], crowd: { badger: 5, fox: 3 } },
  { name: "Bruin", bosses: ["bruin"], crowd: { fox: 4, bucket: 2 } },
  { name: "Boreas", bosses: ["boreas"], crowd: { fox: 3 } },
  { name: "All at once", bosses: ["reynard", "bruin"], crowd: { fox: 2 } },
];

/** The same for two, who have twice the corn: as many rounds, by the same names, with twice the crowd in each, and at the end all three of the big ones. */
export const ROUNDS_FOR_TWO: readonly Round[] = ROUNDS.map((r) => ({
  ...r, bosses: r.bosses.length > 1 ? [...r.bosses, "boreas"] : r.bosses,
  crowd: Object.fromEntries(Object.entries(r.crowd).map(([k, n]) => [k, n * 2])),
}));

/** Seconds into a round that the first boss comes, and between one and the next, and over how long the crowd is spread. */
const FIRST = 3;
const APART = 5;
const SPREAD = 18;

const everyone = ROUNDS.flatMap((r) => [...(Object.keys(r.crowd) as RaiderId[]), ...r.bosses]);

export const RUSH: Level = {
  id: RUSH_ID, name: "Boss rush", line: "The big ones, one after another, and a clock running. See one off and the next sets out.", time: "night",
  startCorn: 1000, sky: 3, lull: 60, gap: 130, waves: ROUNDS.length, from: 0, to: 0, bigEvery: 1,
  pool: Object.fromEntries(everyone.map((k) => [k, [1, 0]])) as Level["pool"],
  terrain: { mud: [[1, 6], [3, 6]] }, rush: true,
};

/** How a rush is going: the tick its first round came on, or 0, and how many rounds have been seen off. */
export interface Rush {
  from: number;
  down: number;
}
export const newRush = (level: Level): Rush | null => (level.rush ? { from: 0, down: 0 } : null);

/** The rounds, worked out ahead. Who comes and when is the same every time, so that one time can be held up against another. Down which lane is not. */
export function rushPlan(seed: number, pair = false): Wave[] {
  return (pair ? ROUNDS_FOR_TWO : ROUNDS).map((round, i) => {
    const box = { seed: fork(seed, i) };
    /** Every lane once before any of them twice. */
    let lanes: number[] = [];
    const lane = () => {
      if (!lanes.length) lanes = Array.from({ length: ROWS }, (_, row) => row);
      return lanes.splice(Math.floor(next(box) * lanes.length), 1)[0];
    };
    const spawns: Spawn[] = round.bosses.map((kind, n) => ({ at: sec(FIRST + n * APART), kind, row: lane() }));
    const crowd = (Object.keys(round.crowd) as RaiderId[]).flatMap((kind) => Array<RaiderId>(round.crowd[kind]!).fill(kind));
    const every = SPREAD / crowd.length;
    for (let n = 0; crowd.length; n++) {
      const [kind] = crowd.splice(Math.floor(next(box) * crowd.length), 1);
      spawns.push({ at: sec(1 + (n + between(box, 0, 0.6)) * every), kind, row: lane() });
    }
    return { big: true, spawns: spawns.sort((a, b) => a.at - b.at) };
  });
}

/** Called each tick before the next round is thought about: starts the clock, and sends for the next round once the yard is clear. */
export function rushStep(g: Game, rush: Rush) {
  if (!g.wave) return;
  rush.from ||= g.tick;
  if (g.queue.length || g.raiders.length) return;
  rush.down = g.wave;
  if (g.wave < g.plan.length) g.called = true;
}

/** Ticks on the clock. It starts with the first round, and the quiet before that is free. */
export const rushTime = (g: Game) => (g.rush?.from ? g.tick - g.rush.from : 0);
/** Rounds seen off. The last of them is what wins it. */
export const roundsDown = (g: Game) => (g.status === "won" ? g.plan.length : g.rush?.down ?? 0);

/** A time as it is said: 3:07, or to a tenth of a second, 3:07.4. It is never rounded up. */
export function clockWords(ticks: number, tenths = false): string {
  const s = Math.floor(ticks / HZ);
  const clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  return tenths ? `${clock}.${Math.floor(((ticks % HZ) * 10) / HZ)}` : clock;
}
