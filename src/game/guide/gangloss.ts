import type { FlockId, Game } from "../core/types";
import { isHowling } from "../raiders/acts";

/** What to do another time about whoever got in by an arrangement with somebody else, or "" if that is not how it was. */
export function gangLoss(g: Game, has: (k: FlockId) => boolean, lane: string): string {
  if (!g.level.gang) return "";
  // Whoever it was that got in is the furthest along of them.
  const r = g.raiders.filter((o) => o.row === g.lostRow && o.hp > 0).sort((a, b) => a.x - b.x)[0];
  switch (r?.came) {
    case "rider": {
      const how = r.kind === "weasel" ? `The weasel in ${lane} came in on somebody's back, and ran for it when he dropped.` : `With a weasel up on his back he was in ${lane} half as soon again.`;
      if (has("ziggy")) return `${how} Ziggy's quills go through him to her.`;
      if (has("puddles")) return `${how} One of Puddles's stones skips on from him to her.`;
      if (has("rusty")) return `${how} Rusty's crow has her off long before that.`;
      return `${how} Keep a thrower well back, for once she is down.`;
    }
    case "ladder": {
      const how = `They came into ${lane} over a ladder, and Tom is no use against one.`;
      if (has("ziggy")) return `${how} Ziggy's quills reach the fox behind, and without him it is dropped.`;
      if (has("puddles")) return `${how} Puddles's stones skip on to the fox behind, and without him it is dropped.`;
      if (has("pepper")) return `${how} A Pepper while they are putting it up gets them both.`;
      if (has("rusty")) return `${how} Rusty's crow makes them put it up all over again.`;
      if (has("olive")) return `${how} Olive, a square out from him, gets the fox behind first, and without him it is dropped.`;
      if (has("shelly")) return `${how} A Shelly in front of whoever is first gets them both.`;
      return `${how} Two throwers behind whoever is in front will be waiting for them.`;
    }
    case "hole": {
      const how = `A mole and a fox came up in ${lane}, out of the one hole.`;
      if (has("shelly")) return `${how} A Shelly in the second square is there to meet him, and it falls in on her.`;
      if (has("olive")) return `${how} Olive, a few squares out, throws back at him. If he goes first it falls in on her.`;
      if (has("rusty")) return `${how} Rusty's crow brings them both up early, in front of him.`;
      return `${how} See the mole off quickly from the first square and it falls in on her.`;
    }
  }
  const wolf = g.raiders.find((o) => isHowling(o) && Math.abs(o.row - g.lostRow) <= 1);
  if (!wolf) return "";
  return `A wolf was howling, and everybody in ${lane} was hurrying for him. Enough thrown down his own lane and he is half the wolf he was, so build that one up first.`;
}
