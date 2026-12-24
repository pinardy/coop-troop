import type { Level } from "../core/types";

// Slink's own night, for whoever has beaten him often enough. He has asked everybody he knows. His gang come in raid
// after raid with his scarf on, and he comes with four of them, each time with another of his tricks. The one that
// would suit the player's habits best he keeps back, and in the last raid he does all five, one after another.
// How he goes about it is in raiders/showdown.ts.

export const SHOWDOWN_ID = 170;
/** How often he has to have been beaten before he wants to settle it. */
export const SHOWDOWN_AFTER = 10;

export const SHOWDOWN: Level = {
  id: SHOWDOWN_ID, name: "Slink's own night", line: "He has asked everybody he knows, and he is not leaving until it is settled.", time: "night",
  startCorn: 275, sky: 10, lull: 30, gap: 26, waves: 11, from: 1.5, to: 19, bigEvery: 99,
  pool: { fox: [1, 0], weasel: [0.5, 0.1], bucket: [0.45, 0.2], coat: [0.25, 0.45] },
  terrain: { mud: [[1, 6], [3, 6]] }, boss: "slink",
  // What he does with nothing known of the player. Whoever starts the night puts in what he has made of them.
  showdown: [{ plan: "edge", row: 0 }, { plan: "sack", row: 3 }, { plan: "spade", row: 2 }, { plan: "bucket", row: 1 }, { plan: "mask", row: 2 }],
};
