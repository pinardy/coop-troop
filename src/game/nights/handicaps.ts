import type { Level } from "../core/types";
import { ROAD, SPECIALS } from "./levels";
import { ownRules } from "../core/grid";

// Handicaps: ways to make a night harder that the player takes on by choice, as many at once as they like. Each is
// something done to the night before it starts, as Hard is, and each is worth points if the night is held.

export type HandicapId = "lean" | "swift" | "crowd" | "fog" | "weary" | "goldie";

export interface Handicap {
  id: HandicapId;
  name: string;
  /** What it does, for the sheet. */
  line: string;
  /** What holding a night with it on is worth. */
  points: number;
  /** Whether it would change anything about a night. One that would not cannot be taken there. */
  fits(level: Level): boolean;
  on(level: Level): Level;
}

/** Corn stays on the fives. */
export const fives = (n: number) => Math.round(n / 5) * 5;
/** Where the fog starts on a night that has none of its own, and the nearest it ever comes. */
const FOG_FROM = 6;
const FOG_NEAREST = 4;

export const LEAN = { corn: 0.5, sky: 1.25 };
export const SWIFT = 1.2;
export const CROWD = 1.25;
export const WEARY = { cards: 1.5, belt: 1.3 };
/** Seconds between corn falling from the sky on a night without Goldie, whatever the night's own. */
export const NO_GOLDIE_SKY = 5;

export const HANDICAPS: Record<HandicapId, Handicap> = {
  lean: {
    id: "lean", name: "Thin pickings", line: "Half the corn to start with, and it falls from the sky more slowly.", points: 2,
    fits: (l) => l.startCorn > 0 || l.sky > 0,
    on: (l) => ({ ...l, startCorn: fives(l.startCorn * LEAN.corn), sky: l.sky * LEAN.sky }),
  },
  fog: {
    id: "fog", name: "Pea soup", line: "Fog on the far squares, whatever the night. Where there is some already, it comes a square closer.", points: 1,
    // Not on a yard with a rail: whoever is in the barrow has every lane to see down, and nobody beside her to see for her.
    fits: (l) => l.terrain?.barrow === undefined && (l.terrain?.fog ?? FOG_FROM) > FOG_NEAREST,
    on: (l) => ({ ...l, terrain: { ...l.terrain, fog: l.terrain?.fog === undefined ? FOG_FROM : Math.max(FOG_NEAREST, l.terrain.fog - 1) } }),
  },
  weary: {
    id: "weary", name: "Sleepy heads", line: "Every card takes half as long again to come back. A belt brings them more slowly.", points: 1,
    fits: () => true,
    // On a belt there is nothing to come back, so it is the belt that is slow.
    on: (l) => (l.belt ? { ...l, belt: { ...l.belt, every: l.belt.every * WEARY.belt } } : { ...l, weary: (l.weary ?? 1) * WEARY.cards }),
  },
  swift: {
    id: "swift", name: "Quick feet", line: "Every raider is a fifth quicker, on its feet and with its teeth.", points: 2,
    fits: () => true,
    on: (l) => ({ ...l, haste: (l.haste ?? 1) * SWIFT }),
  },
  crowd: {
    id: "crowd", name: "Bring a friend", line: "Every raid is a quarter bigger.", points: 2,
    fits: () => true,
    on: (l) => ({ ...l, from: l.from * CROWD, to: l.to * CROWD }),
  },
  goldie: {
    id: "goldie", name: "Goldie stays in", line: `No Goldie. A cob falls from the sky every ${NO_GOLDIE_SKY} seconds, and that is all the corn there is.`, points: 3,
    // On a belt she is not dealt in the first place, and with no corn from the sky there would be none at all.
    fits: (l) => !l.belt && !l.given && l.sky > 0,
    on: (l) => ({ ...l, barred: [...(l.barred ?? []), "goldie"], sky: NO_GOLDIE_SKY }),
  },
};

/** In the order they are shown: the lightest first. */
export const HANDICAP_ORDER: readonly HandicapId[] = ["fog", "weary", "lean", "swift", "crowd", "goldie"];
/** The order they are done in. Goldie staying in sets how often corn falls, so it goes before what slows it. */
const DONE_IN: readonly HandicapId[] = ["goldie", "lean", "fog", "weary", "swift", "crowd"];

/** The ten nights, the five in winter and the four off the main road take handicaps, played alone. Nothing else does, and nor does a night on Easy: points are for making a night harder. */
export const takesHandicaps = (level: Level) =>
  [...ROAD, ...SPECIALS].some((l) => l.id === level.id) && !level.pair && !level.own && !level.leg && !level.daily && !level.easy && !ownRules(level);

/** The handicaps there are to take on a night. */
export const handicapsFor = (level: Level): HandicapId[] => (takesHandicaps(level) ? HANDICAP_ORDER.filter((id) => HANDICAPS[id].fits(level)) : []);

/** Makes handicaps out of whatever was kept: those of `ids` that this night takes, once each and in order. */
export const readHandicaps = (ids: unknown, level: Level): HandicapId[] => (Array.isArray(ids) ? handicapsFor(level).filter((id) => ids.includes(id)) : []);

/** The same night with handicaps on. Any it does not take are left out, and with none it is the night as it was. */
export function handicapped(level: Level, ids: readonly HandicapId[] | undefined): Level {
  const on = readHandicaps(ids, level);
  return on.length ? { ...DONE_IN.filter((id) => on.includes(id)).reduce((l, id) => HANDICAPS[id].on(l), level), handicaps: on } : level;
}

/** What holding a night with these on is worth: the sum of them. */
export const handicapPoints = (ids: readonly HandicapId[] = []) => ids.reduce((n, id) => n + HANDICAPS[id].points, 0);
/** The most a night can be worth, with everything it takes. */
export const handicapMost = (level: Level) => handicapPoints(handicapsFor(level));
