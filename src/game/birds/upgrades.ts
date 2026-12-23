import type { FlockId } from "../core/types";
import type { Mods } from "../core/stats";

// One upgrade for each bird, bought between nights with stars. Each is worth about a third or less on the
// thing she is for, so it is felt in the yard but does not hold a night by itself.

export interface Upgrade {
  name: string;
  /** What it does, with its number, for the almanac. */
  line: string;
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
};

/** What an upgrade costs. Every star is worth 1, and so is every challenge met. */
export const UPGRADE_COST = 3;

export const upgradeMods = (kind: FlockId): Partial<Mods> => UPGRADES[kind].mods;

/** The upgrades out of `want` that there is a bird for and the money for, first bought first. */
export function fitUpgrades(want: readonly FlockId[], flock: readonly FlockId[], money: number): FlockId[] {
  return [...new Set(want)].filter((k) => flock.includes(k)).slice(0, Math.max(0, Math.floor(money / UPGRADE_COST)));
}
