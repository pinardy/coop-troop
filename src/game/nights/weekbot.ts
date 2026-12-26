import type { FlockId, Week } from "../core/types";
import { FLOCK_ORDER, LOADOUT } from "../birds/flock";
import { isAsleep, NIGHTS_ON, WEEK_NIGHTS, weekSorts, type WeekSort } from "./busyweek";

// How the stand-in player picks its hands in a busy week, for finding out how hard one is. It plays a night as it plays
// any other. What there is to compare is one that looks at the whole week with one that thinks of tonight and no more.

/** Who the stand-in does best with on each sort of night, the best of them first, going by a few hundred nights with hands picked out of a hat. */
const WANTED: Record<WeekSort, readonly FlockId[]> = {
  hawks: ["puddles", "rusty", "henrietta", "goldie", "pepper", "clover", "fidget", "ember", "tom", "ziggy", "duke", "shelly", "pip"],
  moles: ["rusty", "shelly", "goldie", "puddles", "henrietta", "pip", "olive", "fidget", "ember", "ziggy", "duke", "clover", "tom", "pepper"],
  badgers: ["goldie", "shelly", "puddles", "henrietta", "pepper", "pip", "fidget", "tom", "ember", "duke", "ziggy", "rusty", "clover"],
  wet: ["puddles", "goldie", "henrietta", "pepper", "rusty", "shelly", "maggie", "pip", "ziggy", "clover", "duke", "tom", "ember"],
  fog: ["puddles", "goldie", "henrietta", "tom", "shelly", "fidget", "dot", "pepper", "duke", "ziggy", "pip", "clover", "rusty", "ember"],
  crowd: ["rusty", "shelly", "puddles", "goldie", "henrietta", "ember", "pepper", "olive", "fidget", "tom", "ziggy", "clover", "pip", "duke"],
  boss: ["goldie", "rusty", "puddles", "henrietta", "shelly", "pepper", "ember", "fidget", "duke", "tom", "ziggy", "pip", "clover"],
};
/** Everybody in a flock, in the order they are wanted. Whoever is not on the list comes after all who are. */
const wanted = (sort: WeekSort, flock: readonly FlockId[]) => {
  const all = [...WANTED[sort], ...FLOCK_ORDER.filter((k) => !WANTED[sort].includes(k))];
  return all.filter((k) => flock.includes(k));
};

/** The best six who are awake, and never mind tomorrow. */
export const greedyHand = (w: Week, flock: readonly FlockId[]): FlockId[] =>
  wanted(weekSorts(w.seed)[w.held], flock.filter((k) => !isAsleep(w, k))).slice(0, LOADOUT);

/** How much each night matters: the later ones are lost more easily. */
const MATTERS = [0.9, 1.2, 1.6, 2, 2.2, 2.3, 2.4];
/** What the first in the order is worth, and the second, and so on. */
const WORTH = [10, 7, 5, 4, 3, 2.5, 2, 1.5, 1.2, 1, 0.8, 0.6];
/** Two sorts of night have somebody they can hardly be held without, so she is wanted there this many times as much. */
const MUST: Partial<Record<WeekSort, number>> = { wet: 3, moles: 2.2 };

/** Tonight's six, or `most` for two, by a plan for all of the week that is left: whoever matters most to a night is put down for it first, and nobody for three running. */
export function plannedHand(w: Week, flock: readonly FlockId[], most = LOADOUT): FlockId[] {
  const sorts = weekSorts(w.seed);
  const plan: FlockId[][] = sorts.map((_, d) => [...(w.hands[d] ?? [])]);
  const wishes = sorts.flatMap((sort, d) => (d < w.held ? [] : wanted(sort, flock).map((k, i) => ({ d, k, worth: MATTERS[d] * (WORTH[i] ?? 0.5) * (i ? 1 : MUST[sort] ?? 1) }))));
  const tooMany = (k: FlockId, d: number) => {
    let run = 1;
    for (let i = d - 1; i >= 0 && plan[i].includes(k); i--) run++;
    for (let i = d + 1; i < WEEK_NIGHTS && plan[i].includes(k); i++) run++;
    return run > NIGHTS_ON;
  };
  for (const { d, k } of wishes.sort((a, b) => b.worth - a.worth)) if (plan[d].length < most && !tooMany(k, d)) plan[d].push(k);
  return plan[w.held];
}
