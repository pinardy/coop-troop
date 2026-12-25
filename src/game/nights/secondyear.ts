import type { Level } from "../core/types";
import { ROAD, YEAR_TWO } from "./levels";

// The second year: the thirty nights of the road again, for whoever has held them, each with one thing about it that is
// not as it was. The date is the same, the name is the same, and nobody has told the pond.
//
// Every night here is its own of the first year with the few lines below laid over it, so whatever is not said is as it
// was then. What has changed is one thing with a name, and never the same sort of thing two nights running. How big the
// raids are goes by a whole flock, since everybody has joined by now, and so it is not the first year's number.

/** The sorts of thing that change, for telling one night's from the last's. */
export type Change =
  | "raiders" | "wind" | "cold" | "pedlar" | "boss" | "pond" | "paths" | "fog" | "away" | "pace" | "river" | "rail" | "owl" | "rain" | "slink" | "heat" | "cow" | "purse" | "moon"
  | "dear" | "shade" | "long";

interface Again {
  kind: Change;
  /** Said before the night, and what it comes to in plain words. */
  line: string;
  what: string;
  /** What is laid over the first year's night. What is `undefined` is no longer there at all. */
  on: Partial<Level>;
}

/** By the number each had in the first year, in order. */
const AGAIN: readonly Again[] = [
  {
    kind: "raiders", line: "The foxes are in bed. They have sent somebody else.",
    what: "No foxes. Raccoons, stoats and hedgehogs come instead.",
    on: { to: 25, waves: 8, pool: { raccoon: [0.5, 0], stoat: [1, 0], hedgehog: [0.5, 0.3] } },
  },
  {
    kind: "wind", line: "A wind has got up. You can hear the buckets coming.",
    what: "The wind gets up twice, one way and then the other.",
    on: { to: 25, waves: 9, weather: "wind" },
  },
  {
    kind: "cold", line: "It has snowed on the mud. The weasels are delighted.",
    what: "The mud is ice, and cold snaps come.",
    on: { to: 21, waves: 10, terrain: { ice: [[1, 3], [3, 4], [2, 6], [0, 5]] }, cold: { every: 34, lasts: 8 } },
  },
  {
    kind: "pedlar", line: "Somebody has come to sell it all back to you.",
    what: "Mr Pye the pedlar calls, with two bargains at a time.",
    on: { to: 41, pedlar: true },
  },
  {
    kind: "boss", line: "Reynard is not coming. He has sent a boar.",
    what: "Tusker comes last, in place of Reynard.",
    on: { to: 41, boss: "tusker" },
  },
  {
    kind: "pond", line: "The pond has moved. There is more of it than there was.",
    what: "The top and bottom lanes are under water, and the middle one is not.",
    on: { to: 27, terrain: { pond: [0, 4] } },
  },
  {
    kind: "paths", line: "The moles have been under the paths, and they no longer go where they did.",
    what: "The paths cross: the top two lanes change places, and so do the bottom two.",
    on: { to: 47, terrain: { mud: [[0, 3], [3, 3]], cross: [[0, 5], [3, 5]] } },
  },
  {
    kind: "fog", line: "The fog has come in to see what is going on.",
    what: "The fog comes two squares nearer the henhouse.",
    on: { to: 27, terrain: { fog: 4 } },
  },
  {
    kind: "away", line: "Tom has the night off. He did ask.",
    what: "Tom stays at home.",
    on: { to: 23.5, barred: ["tom"] },
  },
  {
    kind: "pace", line: "Everything with teeth, and all of it early.",
    what: "The first raid and every one after it come sooner.",
    on: { to: 15.2, lull: 16, gap: 19 },
  },
  {
    kind: "river", line: "It was going to snow. It has rained instead, and now there is a river.",
    what: "No snow. The river comes up into the bottom three lanes.",
    on: { to: 33, cold: undefined, flood: { lanes: [2, 3, 4], every: 30, lasts: 12 } },
  },
  {
    kind: "rail", line: "Somebody has laid a rail across the ice and left a wheelbarrow on it.",
    what: "There is a rail down the third square, and one wheelbarrow on it.",
    on: { to: 59, terrain: { ice: [[0, 5], [1, 3], [2, 6], [3, 4], [4, 6]], barrow: 2 }, rider: "pip" },
  },
  {
    kind: "pond", line: "It has thawed. Nobody is skating on anything.",
    what: "The pond has not frozen. Only Puddles can stand on it.",
    on: { to: 20.5, terrain: { pond: [2] } },
  },
  {
    kind: "moon", line: "Dark by teatime, but for the moon, which is out early and does not miss much.",
    what: "A clear moon comes out twice. Nobody can hide while it does, and they all hurry.",
    on: { to: 27, weather: "moon" },
  },
  {
    kind: "raiders", line: "The white wolf has brought the family.",
    what: "Wolves come from the third wave on, and Boreas still comes last.",
    on: { to: 21, pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.45, 0.1], hawk: [0.35, 0.15], wolf: [0.2, 0.15], stoat: [0.3, 0.1] } },
  },
  {
    kind: "rain", line: "Nobody cut the corn, and now it is standing in the wet.",
    what: "It rains, and the mud spreads all night.",
    on: { to: 26, terrain: { ...ROAD[15].terrain, mud: [[2, 4]] }, storm: { every: 11, most: 18 } },
  },
  {
    kind: "slink", line: "Two of them at the bins, and one has a scarf on.",
    what: "Slink comes, with a sack for the corn.",
    on: { to: 27, rival: { plan: "sack", row: 3 } },
  },
  {
    kind: "heat", line: "Still no rain, and not a great deal of shade left either.",
    what: "The sun is out as well. The barn's shade shrinks as the day goes on.",
    on: { to: 36, heat: { from: 5, to: 2 } },
  },
  {
    kind: "cow", line: "Smoke, fog, and something large and brown that is neither.",
    what: "Gladys the cow walks in, and stands where she likes.",
    on: { to: 43, visitor: "cow" },
  },
  {
    kind: "purse", line: "It is all in the barn already. There is no more where that came from.",
    what: "No corn falls from the sky. There is a good deal more to begin with.",
    on: { to: 27, sky: 0, startCorn: 600 },
  },
  {
    kind: "away", line: "Both of those with sensible feet have gone to a wedding.",
    what: "Puddles and Brolly stay at home.",
    on: { to: 40, barred: ["puddles", "brolly"] },
  },
  {
    kind: "boss", line: "Up to the knees, for one of them. She is very tall.",
    what: "Stilts comes with the last wave.",
    on: { to: 46, boss: "stilts", halfway: true },
  },
  {
    kind: "owl", line: "A voice in the ditch, and somebody on a post who would like a word with it.",
    what: "Mrs Tidmarsh the owl has a post, and is up all night.",
    on: { to: 43, visitor: "owl" },
  },
  {
    kind: "river", line: "The river is in a hurry this year. It does not stay, but it does come back.",
    what: "The river takes one lane at a time, twice as often, and is soon gone.",
    on: { to: 44.5, flood: { lanes: [0, 1, 2, 3, 4], every: 14, lasts: 7 } },
  },
  {
    kind: "raiders", line: "High water, and the goats have taken up swimming.",
    what: "Goats and lizards come, where there were badgers and moles.",
    on: {
      to: 39.5,
      pool: {
        fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.45, 0.1], hawk: [0.35, 0.15], newt: [0.15, 0.3], wolf: [0.06, 0.6], raccoon: [0.2, 0.15], otter: [0.5, 0.05],
        toad: [0.35, 0.2], goat: [0.4, 0.1], lizard: [0.4, 0.1],
      },
    },
  },
  {
    kind: "dear", line: "Too hot to lay, and corn has gone up again.",
    what: "Every card and every promotion costs a quarter more.",
    on: { to: 27, price: 1.25 },
  },
  {
    kind: "shade", line: "Somebody has moved the plum trees. They are nearer to them now than to you.",
    what: "The trees are out by the hedge, and so is most of the shade.",
    on: { to: 28, heat: { from: 2, to: 1, trees: [[0, 5], [0, 6], [1, 6], [2, 4], [2, 5], [3, 6], [4, 5], [4, 6]] } },
  },
  {
    kind: "rain", line: "The weather has broken. So has the gutter.",
    what: "No sun. It rains, and the mud spreads all night.",
    on: { to: 37, heat: undefined, storm: { every: 10, most: 22 } },
  },
  {
    kind: "long", line: "The longest night. Somebody has got the calendar the wrong way up.",
    what: "Twenty waves, where there were fourteen.",
    on: { to: 65, waves: 20, lull: 28, gap: 24 },
  },
  {
    kind: "cold", line: "High noon, and it is snowing. Percival has not dressed for it.",
    what: "No sun. It snows, and cold snaps come.",
    on: { to: 51, heat: undefined, cold: { every: 32, lasts: 9 } },
  },
];

/** A night of the first year with what has changed laid over it. Nobody joins for it and nobody is met by it, and there is nothing to hold it by but its stars. */
function comeRound(was: Level, { kind, line, what, on }: Again): Level {
  return { ...was, unlock: undefined, meet: undefined, challenge: undefined, ...on, id: YEAR_TWO + was.id, line, second: { was: was.id, kind, what } };
}

/** The thirty again, in order. A night of it can be played once its own of the first year has been held: see `isSecondOpen` in the save. */
export const SECOND_YEAR: readonly Level[] = ROAD.map((l, i) => comeRound(l, AGAIN[i]));
