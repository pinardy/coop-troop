import {
  DEALT, FLOCK_ORDER, isHarvestYard, newDog, newFete, newFlood, newHarvest, newHeat, newKit, newMarks, newPopcorn, newRun, noDoings, takesDog, takesMarks, takesRun, takesTools, type Level,
} from "../../game";
import { isThing, type Loose } from "./fits";

// A night kept before the game had all that it has now is without some of it. Whatever has come since is given to it here,
// as it would be at the start of a night, so that nobody's night is lost to a new version.

/** The yard as the game would have it now. What is no yard at all comes back as no more of one. */
export function broughtUpToDate(kept: unknown, level: Level): Loose {
  const g = (kept ?? {}) as Loose;
  const out: Loose = {
    ...g,
    // From before a bird had two upgrades to pick from there are only firsts, and from before she could have both nobody has.
    second: g.second ?? [], both: g.both ?? [],
    // From before there were traits, nobody has one, and from before there were chicks, everybody is grown.
    traits: g.traits ?? {}, chicks: g.chicks ?? {},
    ...(isThing(g) && Array.isArray(g.birds) && isThing(g.tally) && partsSince(g, level)),
  };
  // From before promoted birds had powers, they are all ready. The same goes for a nurse's balm, and for a magnet and its bucket.
  if (Array.isArray(out.birds)) out.birds = out.birds.map((b) => (isThing(b) ? { ...b, power: b.power ?? 0, balm: b.balm ?? 0, pull: b.pull ?? 0, tin: b.tin ?? 0 } : b));
  // A chicken who has joined the game since has a card like the rest, and it is ready.
  if (isThing(out.recharge)) out.recharge = { ...out.recharge, ...Object.fromEntries(FLOCK_ORDER.filter((k) => !DEALT.includes(k)).map((k) => [k, (out.recharge as Loose)[k] ?? 0])) };
  return out;
}

/** The parts of a yard that have come since it was kept. */
function partsSince(g: Loose, level: Level): Loose {
  const seed = Number(g.seed) | 0;
  const tally = g.tally as Loose;
  const calls = isThing(tally.calls) ? tally.calls : {};
  return {
    ...(g.pop === undefined && { pop: newPopcorn(level, seed) }),
    // The tools have all still to be put out.
    ...(g.kit === undefined && takesTools(level) && { kit: newKit() }),
    // The dog is at home and ready, unless somebody came in her place.
    ...(g.dog === undefined && g.friend === undefined && takesDog(level) && { dog: newDog() }),
    // Nobody who had come by then had a mark, and none of those still to come in a night worked out ahead.
    ...(g.marks === undefined && takesMarks(level) && { marks: newMarks() }),
    // Tall corn on a night that has been given some since has all still to be trodden down.
    ...(g.harvest === undefined && isHarvestYard(level) && { harvest: newHarvest(level, seed) }),
    // A river on a night that has been given one since is still to come up.
    ...(g.flood === undefined && level.flood && { flood: newFlood(level, seed) }),
    // The sun on a night that has been given some since has done nobody any harm yet.
    ...(g.heat === undefined && level.heat && { heat: newHeat(level, seed) }),
    // Whatever the day brings has still to begin.
    ...(g.fete === undefined && level.fete && { fete: newFete(level, seed) }),
    // However many waves had been sent early by then, a run begins with the next.
    ...(g.run === undefined && takesRun(level) && { run: newRun() }),
    // Nobody had counted what each chicken does. Whoever is there already starts from nothing, though how many of each have come is known.
    ...(!tally.did && {
      birds: (g.birds as object[]).map((b) => ({ ...b, did: noDoings() })),
      tally: { ...tally, did: Object.fromEntries(Object.entries(calls).map(([k, n]) => [k, { ...noDoings(), n, spent: 0 }])) },
    }),
  };
}
