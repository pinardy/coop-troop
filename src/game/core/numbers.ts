import { HZ, colsOf } from "./grid";
import type { Bale, FlockId, Level, ShotKind } from "./types";

// The numbers that more than one part of the rules goes by. What only one of them needs is kept beside it.

/** How long a rallying cry hurries a thrower for. */
export const RALLY_TICKS = 5 * HZ;
/** What is left of a crow's shove each time the same raider hears one. Without this two Rustys hold a whole yard still for ever. */
export const USED_TO = 0.75;
export const BOOT_REACH = 1.2;
/** Even in fog a bird sees what is nearly on top of her: this far past the middle of her square. */
export const CLOSE = 1.6;
/** How long a crow keeps the fog off, in ticks. */
export const CLEAR_TICKS = 4 * HZ;

/** Where raiders come in. */
export const ENTRY = 9.7;
/** And where that is on a night with shorter lanes. */
export const entryOf = (level: Pick<Level, "ends">) => (level.ends ? colsOf(level) + 0.7 : ENTRY);
/** How far back an olive goes before it is through the henhouse wall, and gone. */
export const BACK_WALL = -1.2;
/** A bale standing where it should. */
export const READY: Bale = { state: "ready", x: -0.62 };

/**
 * A thrower sees whoever is at least this far along her own square, and Olive whoever is not. What she throws starts
 * out a little further on, so that it does not begin beyond somebody who is only just past her.
 */
export const PAST = 0.15;
export const BACK_FROM = 0.26;

/** What each thrower throws, how hard, and how often (seconds). */
export const THROWS: Partial<Record<FlockId, { kind: ShotKind; dmg: number; every: number }>> = {
  henrietta: { kind: "egg", dmg: 20, every: 1.4 },
  pip: { kind: "egg", dmg: 20, every: 1.4 },
  clover: { kind: "honey", dmg: 12, every: 1.5 },
  ziggy: { kind: "quill", dmg: 18, every: 1.45 },
  duke: { kind: "boot", dmg: 70, every: 3 },
  puddles: { kind: "stone", dmg: 20, every: 1.4 },
  dot: { kind: "clod", dmg: 11, every: 1.6 },
  maggie: { kind: "nail", dmg: 12, every: 1.5 },
  olive: { kind: "olive", dmg: 45, every: 1.3 },
  fidget: { kind: "egg", dmg: 16, every: 1.4 },
};

/** Whether a bird throws at whoever is coming, which is what a lane is counted by. Olive does not. */
export const throwsAhead = (kind: FlockId) => !!THROWS[kind] && kind !== "olive";

/** Seconds a Shelly takes to dig in. */
export const SHELLY_DIG = 6;
/** What a Shelly or a Pepper does to a raider when she goes off. */
export const BLAST = 900;
/** Seconds between a Rusty's crows. */
export const RUSTY_EVERY = 7;
