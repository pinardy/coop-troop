import type { FlockId, Rank } from "../core/types";
import type { Promotion } from "./grow";
import type { Mods } from "../core/stats";

// What a chicken can be promoted to. The promoting itself is in grow.ts.

/**
 * The two promotions there are for each bird, of which she gets one. The first is more of what she does already;
 * the second is something new, and where it is more than numbers the engine looks for it by her rank. Either costs
 * two of her and takes no more room, so it is worth a little less than two of her would be. The two that go off
 * once and are gone have nothing here, and cannot be promoted.
 */
export const RANKS: Partial<Record<FlockId, readonly [Promotion, Promotion]>> = {
  goldie: [
    { name: "Busy feet", line: "Nearly twice the corn", mods: { pace: 0.54, hp: 1.5 } },
    { name: "Mother hen", line: "Heals every chicken round her", mods: { hp: 2 } },
  ],
  henrietta: [
    { name: "Quick eggs", line: "Throws far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Heavy eggs", line: "Harder, and knock raiders back", mods: { dmg: 1.4, hp: 1.5 } },
  ],
  pip: [
    { name: "Quick eggs", line: "Throws far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Side eggs", line: "One down each lane beside hers too", mods: { hp: 1.5 } },
  ],
  puddles: [
    { name: "Quick stones", line: "Throws far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Long skips", line: "Stones skip on through four more", mods: { dmg: 1.3, hp: 1.5 } },
  ],
  ziggy: [
    { name: "Quick quills", line: "Throws far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Bucket breaker", line: "Harder, and knocks buckets off", mods: { dmg: 1.45, hp: 1.5 } },
  ],
  dot: [
    { name: "Quick clods", line: "Throws far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Big lantern", line: "Lights three lanes, hits harder", mods: { dmg: 1.5, hp: 1.5 } },
  ],
  clover: [
    { name: "Quick honey", line: "Throws far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Thick honey", line: "Slows raiders to a crawl", mods: { dmg: 1.2, hp: 1.5 } },
  ],
  tom: [
    { name: "Thick skin", line: "More than twice as tough", mods: { hp: 2.4 } },
    { name: "Thorny", line: "Tougher, and hurts what bites", mods: { hp: 1.5 } },
  ],
  rusty: [
    { name: "Big voice", line: "Crows sooner and further", mods: { dmg: 1.5, pace: 0.68, hp: 1.5, reach: 1.2 } },
    { name: "Rallying cry", line: "Each crow hurries nearby throwers", mods: { hp: 1.5 } },
  ],
  duke: [
    { name: "Big boots", line: "Harder boots, wider jolt", mods: { dmg: 1.45, pace: 0.88, hp: 1.5, reach: 0.5 } },
    { name: "Quick lobs", line: "Lobs far more often", mods: { pace: 0.6, hp: 1.5 } },
  ],
  ember: [
    { name: "Bigger fire", line: "Warms and singes two squares off", mods: { hp: 1.5, reach: 1 } },
    { name: "Banked coals", line: "Throwers round her throw sooner", mods: { dmg: 1.25, hp: 1.5 } },
  ],
  flo: [
    { name: "Quick hands", line: "Mends far more often", mods: { pace: 0.6, hp: 1.5 } },
    { name: "Whole ward", line: "Mends everyone round her at once", mods: { hp: 1.5 } },
  ],
  maggie: [
    { name: "Quick nails", line: "Throws and pulls far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Big magnet", line: "Two buckets at a time, from further", mods: { dmg: 1.4, hp: 1.5, reach: 1.5 } },
  ],
  dolly: [
    { name: "Well padded", line: "More than twice as sturdy", mods: { hp: 2.2 } },
    { name: "Head turner", line: "Draws them from further, and they trip", mods: { hp: 1.5, reach: 1.5 } },
  ],
  olive: [
    { name: "Quick olives", line: "Throws far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Oily olives", line: "Harder, and raiders slip on them", mods: { dmg: 1.4, hp: 1.5 } },
  ],
  fidget: [
    { name: "Quick eggs", line: "Throws far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Hot foot", line: "Off again in half the time, hits harder", mods: { dmg: 1.45, hp: 1.5 } },
  ],
  brolly: [
    { name: "Quick catch", line: "Snaps it open far more often, and harder", mods: { pace: 0.6, dmg: 1.5, hp: 1.5 } },
    { name: "Big umbrella", line: "A quarter off every bite round her", mods: { hp: 1.5 } },
  ],
  minty: [
    { name: "Quick pour", line: "Pours far more often", mods: { pace: 0.55, hp: 1.5 } },
    { name: "Pips and all", line: "A glass hurts, and takes longer to drink", mods: { hp: 1.5 } },
  ],
};

export const rankMods = (kind: FlockId, rank: Rank = 1): Partial<Mods> => (rank && RANKS[kind]?.[rank - 1].mods) || {};
