import type { Level } from "../core/types";

// The travelling coop: the henhouse is on a cart, and the yard goes by underneath it. What there is about that is in
// cartway.ts. These are the five nights of it, and the road each of them goes down, in the letters that has for things.
// Each night has one thing to learn, and the last has the lot.

/** They are numbered from here. */
export const CART_ID = 900;

/** Walls, which are good news, and mud, which is not. */
const WALLS = [
  [
    ".........w......",
    "......w......mmm",
    "...........w....",
    ".......mmm....w.",
    "..........w.....",
  ], [
    "...w....mmmm..w.",
    "mm......w.......",
    "...mmmm.....w...",
    "w.....w.....mmm.",
    "..mmm.....w.....",
  ], [
    "..mmm...w....mm.",
    ".....w....mmm...",
    "mmm....w.....w..",
    "..w..mmmm.......",
    "......w..mmm..w.",
  ],
];
/** Ponds, long and short, and mud where they have been. */
const PONDS = [
  [
    "........ppp....",
    "...........mm..",
    "......pp.......",
    "............ppp",
    ".........mm....",
  ], [
    "....mm....pppp..",
    "..ppp.........mm",
    ".......pppp.....",
    ".mm.......ppp...",
    "....ppp......mm.",
  ], [
    ".pp....mm...pp..",
    ".pp.....pppp....",
    "....mm..........",
    "...pppp....pp...",
    ".........mm.pp..",
  ],
];
/** Low boughs, one lane at a time and then two, with a wall here and there. */
const BOUGHS = [
  [
    ".............b..",
    "......w.........",
    ".........b......",
    "..........w.....",
    "..............b.",
  ], [
    "...w.......b....",
    "......b.........",
    "...........w....",
    "..b.........b...",
    ".......b.w......",
  ], [
    "....b.......b...",
    "..w.......b.....",
    ".......b........",
    "....b.....w.....",
    ".........b...b..",
  ],
];
/** Hedges right across the road, with two gaps in them that are somewhere else later on, and tall corn in between. */
const HEDGES = [
  [
    ".......h...h...h....",
    ".......=...=...=....",
    ".......h.c.h...h.cc.",
    ".......=...=...=....",
    ".......h...h.c.h....",
  ], [
    "h...h.c.h...h...",
    "=...=...=...=...",
    "h.c.h...h.c.h...",
    "h...h.c.h...h.c.",
    "h.c.h...h...h.c.",
  ],
];
const LOT = [
  [
    ".........w...h..",
    "......mm.....=..",
    "..........pp.h..",
    "........b....=..",
    ".......w.....h..",
  ], [
    "..b....cc....pp.",
    ".....pp....w....",
    "w......b......mm",
    "....ccc.....b...",
    ".mm.......pp....",
  ], [
    ".w....h...b.....",
    "...cc.=.....mm..",
    ".b....h.w......b",
    "....w.h...pp....",
    "..pp..=.b....w..",
  ],
];

export const CART_NIGHTS: readonly Level[] = [
  {
    id: 901, name: "All aboard", line: "Somebody has put the henhouse on a cart. Somebody else has let the brake off.", time: "day", set: "cart",
    startCorn: 200, sky: 9, lull: 26, gap: 25, waves: 10, from: 1.5, to: 20, bigEvery: 5,
    pool: { fox: [1, 0], bucket: [0.35, 0.2], weasel: [0.4, 0.1], badger: [0.3, 0.4] },
    cart: { every: 10, way: WALLS },
  },
  {
    id: 902, name: "Mind the puddles", line: "It has rained on the low road. Puddles has been looking forward to this all week.", time: "day", set: "cart",
    startCorn: 225, sky: 9, lull: 26, gap: 25, waves: 11, from: 1.5, to: 18, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.4, 0.1], weasel: [0.4, 0.1], hawk: [0.25, 0.2], badger: [0.35, 0.3] },
    cart: { every: 9, way: PONDS },
  },
  {
    id: 903, name: "Heads down", line: "A road through the woods. Nobody has cut the branches back, and Tom says he will not be ducking.", time: "dusk", set: "cart",
    startCorn: 225, sky: 9, lull: 26, gap: 25, waves: 12, from: 1.5, to: 26, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.4, 0.1], weasel: [0.4, 0.1], hawk: [0.35, 0.15], badger: [0.35, 0.25], hedgehog: [0.15, 0.4] },
    cart: { every: 9, way: BOUGHS },
  },
  {
    id: 904, name: "One at a time, please", line: "Somebody planted a hedge right across the road. Somebody else was in a hurry, and left a gap.", time: "dusk", set: "cart",
    startCorn: 275, sky: 9, lull: 26, gap: 25, waves: 12, from: 1.5, to: 12.5, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.4, 0.1], badger: [0.4, 0.2], wolf: [0.06, 0.6] },
    cart: { every: 12, way: HEDGES },
  },
  {
    id: 905, name: "Are we nearly there", line: "The last mile, in the dark, and something very big is coming the other way.", time: "night", set: "cart",
    startCorn: 300, sky: 11, lull: 28, gap: 26, waves: 13, from: 1.5, to: 20, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.45, 0.1], hawk: [0.3, 0.15], badger: [0.4, 0.2], hedgehog: [0.12, 0.3], wolf: [0.06, 0.6] },
    cart: { every: 8, way: LOT }, boss: "tusker",
  },
];
