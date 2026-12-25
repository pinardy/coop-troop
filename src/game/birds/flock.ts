import type { FlockDef, FlockId } from "../core/types";
import { BARN, CARROT, CREAM, CREAM_DEEP, INK, LEAF, STRAW, STRAW_DEEP } from "../../palette";

// The flock is the Pecking Order roster, as Cluck & Cover has it: the same names and feathers,
// and jobs that follow from the shots each one throws there.

export const FLOCK: Record<FlockId, FlockDef> = {
  goldie: {
    id: "goldie", name: "Goldie", breed: "hen", role: "Corn", size: 1,
    tip: "Goldie scratches up corn. Put her at the back.",
    blurb: "Scratches up corn. Plant her early, at the back, and often.",
    cost: 50, recharge: 6, hp: 100,
    colors: { body: "#e9b65a", belly: "#cf9840", wing: "#d9a44a", comb: BARN, beak: CARROT, leg: STRAW_DEEP, tail: "#cf9840", eye: INK },
    look: { comb: 1.1, wattle: 1.1, tail: "tuft" },
  },
  henrietta: {
    id: "henrietta", name: "Henrietta", breed: "hen", role: "Eggs", size: 1,
    tip: "Henrietta throws eggs down her lane.",
    blurb: "Throws an egg down her lane whenever there is something in it.",
    cost: 100, recharge: 6, hp: 100,
    colors: { body: CREAM, belly: CREAM_DEEP, wing: "#f0e2c2", comb: BARN, beak: STRAW, leg: STRAW, tail: CREAM_DEEP, eye: INK },
    look: { comb: 1, wattle: 1, tail: "tuft" },
  },
  tom: {
    id: "tom", name: "Tom", breed: "rooster", role: "Wall", size: 1.12,
    tip: "Tom is a wall: slow to eat, too tall to fly over.",
    blurb: "The biggest bird in the yard. Throws nothing, takes a very long time to eat, and is too tall to fly over.",
    cost: 50, recharge: 22, hp: 1400,
    colors: { body: "#6b4a34", belly: "#523624", wing: "#7d5a3f", comb: "#c23b3b", beak: "#c9a26b", leg: "#c26a6a", tail: "#8a6440", eye: INK },
    look: { comb: 0.7, wattle: 2.4, tail: "plume", spots: "#a58363" },
  },
  shelly: {
    id: "shelly", name: "Shelly", breed: "chick", role: "Mine", size: 1,
    tip: "Shelly digs in, then goes off underfoot. Moles too.",
    blurb: "Digs in for a few seconds, then goes off under the first raider to step on her. At the back of a lane she is what a mole comes up on.",
    cost: 25, recharge: 16, hp: 80,
    colors: { body: "#fbe9a6", belly: "#f3d67a", wing: "#efcc6c", comb: "#efcc6c", beak: CARROT, leg: CARROT, tail: "#f3d67a", eye: INK },
    look: { comb: 0, wattle: 0, tail: "none", shell: true },
  },
  pepper: {
    id: "pepper", name: "Pepper", breed: "chick", role: "Blast", size: 1,
    tip: "Pepper goes off at once and clears the squares round her.",
    blurb: "Hatched in the chilli patch. Goes off at once and clears everything around her.",
    cost: 150, recharge: 35, hp: 300,
    colors: { body: "#dc5038", belly: "#bd3d2b", wing: "#c5432f", comb: LEAF, beak: STRAW, leg: STRAW_DEEP, tail: "#bd3d2b", eye: INK },
    look: { comb: 0, wattle: 0, tail: "none" },
  },
  clover: {
    id: "clover", name: "Clover", breed: "hen", role: "Honey", size: 1,
    tip: "Clover's honey slows raiders to half speed.",
    blurb: "Keeper of the beehives. Her honey sticks feet, so raiders walk and bite at half speed.",
    cost: 175, recharge: 7, hp: 100,
    colors: { body: "#7a5a3a", belly: "#e7b84a", wing: "#664a2f", comb: BARN, beak: STRAW, leg: STRAW_DEEP, tail: "#e7b84a", eye: INK },
    look: { comb: 0.9, wattle: 0.9, tail: "tuft", spots: "#e7b84a" },
  },
  puddles: {
    id: "puddles", name: "Puddles", breed: "hen", role: "Stones", size: 1,
    tip: "Puddles skims a stone that skips on to a second raider.",
    blurb: "The pond's own. Skims stones that skip on to a second raider, and the only bird that can be put on water.",
    cost: 125, recharge: 7, hp: 100,
    colors: { body: "#fbfaf4", belly: "#e9e4d4", wing: "#e3ddca", comb: "#e3ddca", beak: CARROT, leg: CARROT, tail: "#e3ddca", eye: INK },
    look: { comb: 0, wattle: 0, tail: "tuft" },
  },
  pip: {
    id: "pip", name: "Pip", breed: "chick", role: "Rapid", size: 1,
    tip: "Pip throws two eggs at a time.",
    blurb: "Small, loud, everywhere. Two eggs for every one of Henrietta's.",
    cost: 200, recharge: 7, hp: 80,
    colors: { body: "#f8d976", belly: STRAW, wing: "#ecbd48", comb: "#ecbd48", beak: CARROT, leg: CARROT, tail: STRAW, eye: INK },
    look: { comb: 0, wattle: 0, tail: "none" },
  },
  rusty: {
    id: "rusty", name: "Rusty", breed: "rooster", role: "Crow", size: 1,
    tip: "Rusty crows raiders back, moles up and fog away.",
    blurb: "Crows raiders back down his lane and the lanes either side, and leaves them blinking. Scares hawks and magpies out of the air and moles out of the ground, and blows the fog off for a few seconds. Raiders get used to it: each crow they hear moves them less.",
    cost: 125, recharge: 12, hp: 160,
    colors: { body: "#dd8d50", belly: "#bd6d38", wing: "#c47540", comb: BARN, beak: STRAW, leg: STRAW, tail: LEAF, eye: INK },
    look: { comb: 1.7, wattle: 1.5, tail: "plume" },
  },
  ziggy: {
    id: "ziggy", name: "Ziggy", breed: "rooster", role: "Quills", size: 1,
    tip: "Ziggy's quills go through the whole lane, buckets and all.",
    blurb: "Quills go through every raider in the lane, and through buckets as if they were not there.",
    cost: 225, recharge: 8, hp: 100,
    colors: { body: "#f4efe6", belly: "#d9d2c5", wing: "#cfc8ba", comb: LEAF, beak: STRAW, leg: STRAW, tail: BARN, eye: INK },
    look: { comb: 2.6, wattle: 1.2, tail: "plume" },
  },
  duke: {
    id: "duke", name: "Duke", breed: "rooster", role: "Boot", size: 1.05,
    tip: "Duke lobs a boot that jolts everything near where it lands.",
    blurb: "Heavyweight of the hayloft. Lobs an old boot that flattens what it lands on and jolts everything near it.",
    cost: 300, recharge: 10, hp: 200,
    colors: { body: "#4b5670", belly: "#374058", wing: "#3a445e", comb: BARN, beak: STRAW, leg: STRAW_DEEP, tail: STRAW, eye: CREAM },
    look: { comb: 2, wattle: 1.8, tail: "plume" },
  },
  dot: {
    id: "dot", name: "Dot", breed: "hen", role: "Lantern", size: 1,
    tip: "Dot's lantern lights her lane, and a clod brings down a hawk.",
    blurb: "Speckled and unbothered. Carries a lantern, so nothing in her lane is lost in the fog. Her clods do little harm, but one is enough to bring a hawk down or send a magpie home.",
    cost: 75, recharge: 8, hp: 110,
    colors: { body: "#d6d0c8", belly: "#b9b2a9", wing: "#aaa39a", comb: "#cf5d4f", beak: STRAW, leg: STRAW, tail: "#aaa39a", eye: INK },
    look: { comb: 0.8, wattle: 0.8, tail: "tuft", spots: "#8d867e", lantern: true },
  },
  ember: {
    id: "ember", name: "Ember", breed: "hen", role: "Warmth", size: 1,
    tip: "Ember keeps the squares round her warm, and singes raiders in them.",
    blurb: "Carries a little brazier wherever she goes. The cold does nothing to her or to any chicken in the eight squares round her, and raiders who come that near are singed.",
    cost: 75, recharge: 10, hp: 160,
    colors: { body: "#a8492f", belly: "#87351f", wing: "#6f2b1b", comb: BARN, beak: STRAW, leg: STRAW_DEEP, tail: "#4a2018", eye: INK },
    look: { comb: 0.9, wattle: 0.9, tail: "tuft", brazier: true },
  },
  flo: {
    id: "flo", name: "Flo", breed: "hen", role: "Nurse", size: 1,
    tip: "Flo mends whoever is worst hurt near her. The plaster takes a third off bites.",
    blurb: "Trained at the bigger hospital. Every few seconds she mends whoever is worst hurt in the squares round her, and only then herself. For two seconds after, the plaster takes a third off every bite. Tom and Dolly are too big for one. Throws nothing.",
    cost: 100, recharge: 10, hp: 180,
    colors: { body: "#7fc4b2", belly: "#5fa593", wing: "#68b09e", comb: BARN, beak: STRAW, leg: STRAW_DEEP, tail: "#5fa593", eye: INK },
    look: { comb: 0.7, wattle: 0.7, tail: "tuft", apron: true },
  },
  maggie: {
    id: "maggie", name: "Maggie", breed: "hen", role: "Magnet", size: 1,
    tip: "Maggie pulls buckets off, in her lane and the lanes beside.",
    blurb: "Never passes a scrapyard. Pulls the bucket off a raider in her lane or the lanes either side, and stands it in front of her, where it takes a few bites for her. Throws nails in between.",
    cost: 125, recharge: 9, hp: 110,
    colors: { body: "#8a6fb0", belly: "#6d5494", wing: "#775c9f", comb: "#d9662a", beak: STRAW, leg: STRAW, tail: "#6d5494", eye: INK },
    look: { comb: 1.2, wattle: 0.9, tail: "tuft", magnet: true },
  },
  dolly: {
    id: "dolly", name: "Dolly", breed: "hen", role: "Decoy", size: 1.04,
    tip: "Raiders come over to stare at Dolly, and throws hit them half as hard again.",
    blurb: "Cannot bear not to be looked at. Raiders on foot in the lanes either side come over into hers to get at her, and while they stare, whatever is thrown at them does half as much again. She is sturdy, but no Tom. Bosses, and whatever flies or tunnels, take no notice.",
    cost: 75, recharge: 18, hp: 650,
    colors: { body: "#f0a3b8", belly: "#dc7f9a", wing: "#e58fa8", comb: BARN, beak: CARROT, leg: CARROT, tail: "#dc7f9a", eye: INK },
    look: { comb: 0.9, wattle: 1.1, tail: "tuft", spots: CREAM, frills: CREAM },
  },
  olive: {
    id: "olive", name: "Olive", breed: "hen", role: "Behind", size: 1,
    tip: "Olive only throws behind her, at whatever has got past.",
    blurb: "Never looks where she is throwing. Her olives go back over her shoulder, hard, at whatever has got past her: a mole that comes up by the henhouse, or a hawk that went over. She does nothing at all about what is in front.",
    cost: 50, recharge: 7, hp: 120,
    colors: { body: "#e0d9a0", belly: "#c4bb7c", wing: "#7f7f38", comb: BARN, beak: STRAW, leg: STRAW_DEEP, tail: "#7f7f38", eye: INK },
    look: { comb: 0.9, wattle: 0.9, tail: "none", basket: true },
  },
  fidget: {
    id: "fidget", name: "Fidget", breed: "hen", role: "Runner", size: 1,
    tip: "Fidget throws eggs, and can be sent to another square.",
    blurb: "Cannot sit still, and need not. Tap her, then any empty square, and she trots over there. Then she wants a breather before she goes again. Throws small eggs down whichever lane she is in, and none on the way.",
    cost: 100, recharge: 7, hp: 100,
    colors: { body: "#74abd0", belly: "#578fb5", wing: "#6199c0", comb: BARN, beak: CARROT, leg: CARROT, tail: "#578fb5", eye: INK },
    look: { comb: 0.6, wattle: 0.6, tail: "tuft", runner: true },
  },
  brolly: {
    id: "brolly", name: "Brolly", breed: "hen", role: "Shelter", size: 1,
    tip: "Brolly keeps the squares round her dry, and shoos raiders back a step.",
    blurb: "Has never once been caught in the rain. She can be put down in a flood, and in one she keeps the eight squares round her dry. Wet or dry, whatever walks up to her gets an umbrella in the face, and goes back a step.",
    cost: 75, recharge: 10, hp: 220,
    colors: { body: "#8fa6bf", belly: "#dfe6ea", wing: "#6f89a5", comb: BARN, beak: STRAW, leg: STRAW_DEEP, tail: "#6f89a5", eye: INK },
    look: { comb: 0.8, wattle: 0.8, tail: "tuft", wellies: LEAF },
  },
  minty: {
    id: "minty", name: "Minty", breed: "hen", role: "Lemonade", size: 1,
    tip: "Minty keeps the squares round her cool. Raiders in her lane stop for a glass.",
    blurb: "Pours for anybody, and does not ask who they are. The heat does nothing to a chicken in the eight squares round her. Each raider on foot that comes up her lane stops once for a glass, and stands there pulling a face over it. She has not been told about sugar.",
    cost: 75, recharge: 10, hp: 180,
    colors: { body: "#c5e3bd", belly: "#a3cc9c", wing: "#8fbf8c", comb: BARN, beak: STRAW, leg: STRAW_DEEP, tail: "#5f9a63", eye: INK },
    look: { comb: 0.8, wattle: 0.8, tail: "tuft", jug: true },
  },
};

/** The order they join in, which is the order of the cards. */
export const FLOCK_ORDER: readonly FlockId[] = [
  "goldie", "henrietta", "tom", "shelly", "pepper", "clover", "puddles", "rusty", "pip", "ziggy", "duke", "dot", "ember", "flo", "maggie", "dolly",
  "olive", "fidget", "brolly", "minty",
];

/**
 * Those a yard may be dealt when it is worked out from a date, a seed or a code. These are the ones there were when the
 * first such yards were made: anyone who has joined since is left out, or yards already played would change.
 */
export const DEALT: readonly FlockId[] = ["goldie", "henrietta", "tom", "shelly", "pepper", "clover", "puddles", "rusty", "pip", "ziggy", "duke", "dot"];

/** How many cards can be taken into a night. */
export const LOADOUT = 6;
