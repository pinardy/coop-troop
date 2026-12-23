import type { RaiderDef, RaiderId } from "../core/types";

// What comes over the fence at night.

export const RAIDERS: Record<RaiderId, RaiderDef> = {
  fox: {
    id: "fox", name: "Fox", blurb: "Low, patient, and after the eggs. Nine of Henrietta's eggs put one off.",
    hp: 180, armor: 0, speed: 0.22, bite: 12, biteEvery: 0.5, weight: 1, give: 1,
  },
  bucket: {
    id: "bucket", name: "Bucket fox", blurb: "A fox that found a bucket. The bucket takes a lot of eggs before the fox takes any. Quills ignore it.",
    hp: 180, armor: 300, speed: 0.22, bite: 12, biteEvery: 0.5, weight: 2.6, give: 1,
  },
  weasel: {
    id: "weasel", name: "Weasel", blurb: "Twice as quick as a fox and half as tough. Arrives before you are ready.",
    hp: 90, armor: 0, speed: 0.5, bite: 9, biteEvery: 0.4, weight: 1.2, give: 1,
  },
  magpie: {
    id: "magpie", name: "Magpie", blurb: "After corn, not eggs. Takes a piece off the grass, or out of your store if there is none lying about. Knock it down on its way out and it drops what it took.",
    hp: 60, armor: 0, speed: 0.55, bite: 0, biteEvery: 1, weight: 1.3, give: 1,
  },
  hawk: {
    id: "hawk", name: "Hawk", blurb: "Flies over the first chicken in its lane and comes down behind her. Tom is too tall to clear, and Rusty's crow grounds it.",
    hp: 130, armor: 0, speed: 0.24, bite: 14, biteEvery: 0.5, weight: 2, give: 1,
  },
  badger: {
    id: "badger", name: "Badger", blurb: "Slow, heavy, and bites hard. Takes four foxes' worth of eggs.",
    hp: 800, armor: 0, speed: 0.15, bite: 20, biteEvery: 0.5, weight: 4.5, give: 0.6,
  },
  mole: {
    id: "mole", name: "Mole", blurb: "Tunnels under the whole yard and comes up two squares from the henhouse, behind your throwers. Rusty's crow brings it up early, and anything that shakes the ground reaches it.",
    hp: 150, armor: 0, speed: 0.2, bite: 12, biteEvery: 0.5, weight: 2.2, give: 1,
  },
  wolf: {
    id: "wolf", name: "Wolf", blurb: "Comes last, when the yard is already busy. Honey and crowing only half work on it.",
    hp: 2600, armor: 0, speed: 0.13, bite: 45, biteEvery: 0.5, weight: 13, give: 0.4,
  },
  reynard: {
    id: "reynard", name: "Reynard", blurb: "The oldest fox in the valley. Crouches, then dashes, or slips into the next lane if less is thrown down it. Tom stops a dash, Rusty's crow spoils the crouch, and honey makes the dash a short one. Calls in two weasels at half health.",
    hp: 3300, armor: 0, speed: 0.16, bite: 30, biteEvery: 0.5, weight: 0, give: 0.4,
  },
  bruin: {
    id: "bruin", name: "Bruin", blurb: "The bear. Swats chickens flat, changes lane when he likes, and roars for more foxes. A bale only knocks him back.",
    hp: 8000, armor: 0, speed: 0.09, bite: 999, biteEvery: 1, weight: 0, give: 0.25,
  },
};

export const RAIDER_ORDER: readonly RaiderId[] = ["fox", "bucket", "weasel", "magpie", "hawk", "badger", "mole", "wolf", "reynard", "bruin"];
