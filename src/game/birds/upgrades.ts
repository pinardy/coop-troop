import type { FlockId } from "../core/types";
import type { Mods } from "../core/stats";

// Two upgrades for each bird, bought between nights with stars. She has one of them or the other, and a third
// step, for more stars than either, gives her both. Each is worth about a third or less on the thing she is for,
// so it is felt in the yard but does not hold a night by itself. The two pull different ways and never add to the
// same number, so that one flock is not built like another and having both is no more than having each.

export interface Upgrade {
  name: string;
  /** What it does, with its number, for the almanac. */
  line: string;
  /** Where it is only numbers. What the second of Henrietta's, Puddles', Rusty's and Fidget's do is in the engine. */
  mods: Partial<Mods>;
}

export const UPGRADES: Record<FlockId, Upgrade> = {
  goldie: { name: "Strong feet", line: "Scratches up corn every 19 seconds, not every 24.", mods: { pace: 0.8 } },
  henrietta: { name: "Quick wing", line: "Throws a quarter faster.", mods: { pace: 0.8 } },
  tom: { name: "Thick feathers", line: "Takes 40% more eating.", mods: { hp: 1.4 } },
  shelly: { name: "A good spade", line: "Digs in within 3 seconds, not 6.", mods: { pace: 0.5 } },
  pepper: { name: "Extra hot", line: "Her blast reaches half a square further, front and back.", mods: { reach: 0.5 } },
  clover: { name: "Runny honey", line: "Her honey splashes, and slows everything within a square of what it hits.", mods: { reach: 1 } },
  puddles: { name: "Heavy stones", line: "Stones hit 30% harder, and so do their skips.", mods: { dmg: 1.3 } },
  rusty: { name: "Big lungs", line: "His crow carries a third further, to nearly five squares.", mods: { reach: 1.2 } },
  pip: { name: "Works for crumbs", line: "Costs 150 corn, not 200.", mods: { cost: 0.75 } },
  ziggy: { name: "Sharp quills", line: "Quills hit 30% harder.", mods: { dmg: 1.3 } },
  duke: { name: "A second boot", line: "Lobs a third more often: every 2¼ seconds, not every 3.", mods: { pace: 0.75 } },
  dot: { name: "Cheap candles", line: "Costs 50 corn, not 75.", mods: { cost: 2 / 3 } },
  ember: { name: "Dry kindling", line: "Singes raiders half as hard again.", mods: { dmg: 1.5 } },
  flo: { name: "Bigger bandages", line: "Mends 195 health at a time, not 150.", mods: { dmg: 1.3 } },
  maggie: { name: "Stronger magnet", line: "Pulls buckets off from a square and a half further.", mods: { reach: 1.5 } },
  dolly: { name: "Extra stuffing", line: "Takes a third more eating.", mods: { hp: 4 / 3 } },
  olive: { name: "Strong shoulder", line: "Olives hit 30% harder.", mods: { dmg: 1.3 } },
  fidget: { name: "Good eye", line: "Eggs hit a quarter harder.", mods: { dmg: 1.25 } },
  brolly: { name: "Golfing umbrella", line: "Keeps everyone dry two squares off, not one.", mods: { reach: 1 } },
  minty: { name: "A bigger jug", line: "Cools everyone two squares off, not one, and pours a square further up her lane.", mods: { reach: 1 } },
};

/** The other one each could have instead. */
export const SECOND: Record<FlockId, Upgrade> = {
  goldie: { name: "Up with the lark", line: "Costs 35 corn, not 50.", mods: { cost: 0.7 } },
  henrietta: { name: "Hard-boiled", line: "Her eggs go through the first raider and hit the one behind half as hard.", mods: {} },
  tom: { name: "Light sleeper", line: "Ready again in 14 seconds, not 22.", mods: { recharge: 14 / 22 } },
  shelly: { name: "A bigger bang", line: "Her blast reaches half a square further, front and back.", mods: { reach: 0.5 } },
  pepper: { name: "Second helping", line: "Ready again in 25 seconds, not 35.", mods: { recharge: 25 / 35 } },
  clover: { name: "Bees in the pot", line: "Her honey stings: 24 a pot, not 12.", mods: { dmg: 2 } },
  puddles: { name: "Flat stones", line: "Stones skip on to a third raider, and lose a fifth of their weight each skip, not two fifths.", mods: {} },
  rusty: { name: "A new tune", line: "Raiders are slower to get used to his crow: each one they hear moves them 15% less, not 25%.", mods: {} },
  pip: { name: "A good arm", line: "Eggs hit a quarter harder.", mods: { dmg: 1.25 } },
  ziggy: { name: "Spare quills", line: "Costs 175 corn, not 225.", mods: { cost: 7 / 9 } },
  duke: { name: "A size twelve", line: "The boot's jolt reaches half a square further.", mods: { reach: 0.5 } },
  dot: { name: "Flint in the clods", line: "Clods hit a third harder.", mods: { dmg: 4 / 3 } },
  ember: { name: "Coals to spare", line: "Costs 50 corn, not 75.", mods: { cost: 2 / 3 } },
  flo: { name: "Spare aprons", line: "Costs 75 corn, not 100.", mods: { cost: 0.75 } },
  maggie: { name: "Sharp nails", line: "Nails hit a third harder.", mods: { dmg: 4 / 3 } },
  dolly: { name: "Louder frock", line: "Raiders come over, and stare, from a square further off.", mods: { reach: 1 } },
  olive: { name: "Job lot", line: "Costs 35 corn, not 50.", mods: { cost: 0.7 } },
  fidget: { name: "Good shoes", line: "Can be sent again after 8 seconds, not 12.", mods: {} },
  brolly: { name: "Well-oiled catch", line: "Snaps it open every 4½ seconds, not every 6.", mods: { pace: 0.75 } },
  minty: { name: "Spare glasses", line: "Pours every 3 seconds, not every 4.", mods: { pace: 0.75 } },
};

/** Both of a bird's, the first first. */
export const branchesOf = (kind: FlockId): readonly [Upgrade, Upgrade] => [UPGRADES[kind], SECOND[kind]];

/** How much of a hard-boiled egg's weight is left for the raider behind. */
export const BOILED = 0.5;
/** How much of a flat stone's weight is left after each skip. */
export const FLAT_SKIP = 0.8;
/** What is left of a new tune's shove each time the same raider hears one. */
export const NEW_TUNE = 0.85;

/** Who has an upgrade and which: those with one, those of them whose one is the second, and those who have the other as well. A yard and a save both keep it so. */
export interface Upgraded {
  upgrades: readonly FlockId[];
  second: readonly FlockId[];
  both: readonly FlockId[];
}

/** Whether a bird has the second of her two. */
export const hasSecond = (of: Upgraded, kind: FlockId) => of.upgrades.includes(kind) && (of.second.includes(kind) || of.both.includes(kind));
/** The one she has, if she has one. For a bird with both it is the one she had first. */
export const upgradeOf = (of: Upgraded, kind: FlockId): Upgrade | null => (of.upgrades.includes(kind) ? branchesOf(kind)[Number(of.second.includes(kind))] : null);

/** All she has: none, one, or both, the one she had first at the front. */
export function upgradesOf(of: Upgraded, kind: FlockId): readonly Upgrade[] {
  const has = upgradeOf(of, kind);
  return !has ? [] : of.both.includes(kind) ? [has, ...branchesOf(kind).filter((u) => u !== has)] : [has];
}

/** What an upgrade costs. Every star is worth 1, and so is every challenge met. */
export const UPGRADE_COST = 3;
/** And what the other one costs on top of it: enough that all there is to earn does not come to both for everybody. */
export const BOTH_COST = 6;

export const upgradeMods = (kind: FlockId, second = false): Partial<Mods> => (second ? SECOND : UPGRADES)[kind].mods;

/** The upgrades out of `want` that there is a bird for and the money for, first bought first. */
export function fitUpgrades(want: readonly FlockId[], flock: readonly FlockId[], money: number): FlockId[] {
  return [...new Set(want)].filter((k) => flock.includes(k)).slice(0, Math.max(0, Math.floor(money / UPGRADE_COST)));
}

/** Those out of `want` who have an upgrade for it to be the second of. */
export const fitSecond = (want: readonly FlockId[], upgrades: readonly FlockId[]): FlockId[] => upgrades.filter((k) => want.includes(k));
/** Those out of `want` who have an upgrade to add the other to, as far as the money left goes once everybody's first has been paid for, first bought first. */
export const fitBoth = (want: readonly FlockId[], upgrades: readonly FlockId[], money: number): FlockId[] =>
  [...new Set(want)].filter((k) => upgrades.includes(k)).slice(0, Math.max(0, Math.floor((money - UPGRADE_COST * upgrades.length) / BOTH_COST)));
