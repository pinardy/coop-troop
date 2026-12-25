import type { FlockId } from "../core/types";

// Hats for the flock, won by doing what the goals ask. They are looks and nothing else: no rule reads them.
// Which have been won is worked out from what has been done and never written down, so it cannot drift.

export type HatId = "straw" | "cap" | "bobble" | "daisies" | "nightcap" | "party" | "nest" | "ears" | "wizard" | "topper" | "crown" | "bucket" | "acorn" | "sapling" | "pumpkin";
/** What a bird has on. Only a bird somebody has chosen for is in it, so "none" is a hat taken off and not a hat never given. */
export type Worn = Partial<Record<FlockId, HatId | "none">>;

/** All that has been done, as plain numbers. */
export interface Deeds {
  /** Stars, challenges met and nights held on Hard, everywhere. */
  stars: number;
  feats: number;
  hard: number;
  /** The same on the ten nights alone, and how many nights that is. What is added off the main road never takes a hat back. */
  roadStars: number;
  roadFeats: number;
  roadHard: number;
  nights: number;
  /** Puzzle yards done of each kind, and how many there are. */
  eggs: number;
  eggYards: number;
  den: number;
  denYards: number;
  /** Most waves turned back until sunrise, and the most days running the daily yard has been held. */
  waves: number;
  days: number;
  /** Nights held by two. */
  together: number;
  /** Nights of the second year held, and how many there are. */
  second: number;
  nightsAgain: number;
  /** Nights held of those that come round with the calendar. */
  dates: number;
}

export interface Hat {
  id: HatId;
  name: string;
  /** What wins it. */
  how: string;
  /** How far along that is: so many, of so many. */
  far(d: Deeds): [have: number, want: number];
}

export const HATS: readonly Hat[] = [
  { id: "straw", name: "Straw hat", how: "Goldie came with it", far: () => [1, 1] },
  { id: "cap", name: "Flat cap", how: "Earn 10 stars", far: (d) => [d.stars, 10] },
  { id: "bobble", name: "Bobble hat", how: "Hold a night with someone", far: (d) => [d.together, 1] },
  { id: "daisies", name: "Daisy chain", how: "Meet 3 challenges", far: (d) => [d.feats, 3] },
  { id: "nightcap", name: "Nightcap", how: "Hold a night on Hard", far: (d) => [d.hard, 1] },
  { id: "party", name: "Party hat", how: "Hold the daily yard 5 days running", far: (d) => [d.days, 5] },
  { id: "nest", name: "Nest", how: "Crack every yard of eggs", far: (d) => [d.eggs, d.eggYards] },
  { id: "ears", name: "Fox ears", how: "Rob every yard as the foxes", far: (d) => [d.den, d.denYards] },
  { id: "wizard", name: "Stargazer's hat", how: "Turn back 20 waves in Until sunrise", far: (d) => [d.waves, 20] },
  { id: "topper", name: "Top hat", how: "Every star on the ten nights", far: (d) => [d.roadStars, d.nights * 3] },
  { id: "crown", name: "Crown", how: "Every challenge on the ten nights", far: (d) => [d.roadFeats, d.nights] },
  { id: "bucket", name: "Fox's bucket", how: "All ten nights on Hard", far: (d) => [d.roadHard, d.nights] },
  { id: "acorn", name: "Acorn cup", how: "Hold 10 nights of the second year", far: (d) => [d.second, 10] },
  { id: "sapling", name: "Flowerpot", how: "Hold the whole second year", far: (d) => [d.second, d.nightsAgain] },
  { id: "pumpkin", name: "Pumpkin", how: "Hold 4 different nights by the calendar", far: (d) => [d.dates, 4] },
];

export const hatById = (id: HatId): Hat => HATS.find((h) => h.id === id)!;

/** The hats won so far, in the order of the list. */
export const hatsWon = (d: Deeds): HatId[] => HATS.filter((h) => { const [have, want] = h.far(d); return have >= want; }).map((h) => h.id);

/** What a bird has on, or null. Goldie is in her straw until she is told otherwise. */
export function hatOn(worn: Worn, kind: FlockId): HatId | null {
  const hat = worn[kind] ?? (kind === "goldie" ? "straw" : "none");
  return hat === "none" ? null : hat;
}

/** Makes sense of what was stored, or sent by another player. `won` leaves out hats that have not been. */
export function readWorn(raw: unknown, flock: readonly FlockId[], won?: readonly HatId[]): Worn {
  const out: Worn = {};
  if (!raw || typeof raw !== "object") return out;
  for (const k of flock) {
    if (!Object.prototype.hasOwnProperty.call(raw, k)) continue;
    const hat = (raw as Record<string, unknown>)[k];
    const known = HATS.find((h) => h.id === hat);
    if (hat === "none" || (known && (!won || won.includes(known.id)))) out[k] = hat as HatId | "none";
  }
  return out;
}
