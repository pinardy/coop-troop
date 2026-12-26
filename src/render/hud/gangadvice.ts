import type { ActId, FlockId, Game, Raider } from "../../game/core/types";
import { HZ, sec } from "../../game/core/grid";
import { ACTS, HOLE, HOWL, actName, isUp, partnerOf } from "../../game/raiders/acts";
import type { Tip } from "./advice";

// What there is to say about raiders who have arranged something: to whoever taps one of them, and to whoever asks
// about them before the night. As with the rest of the advice, it goes by who there is to be had.

/** What breaks each of them up. The first that can be done is the one that is said, and the last is for anyone. */
const BREAKS: Record<Exclude<ActId, "howl">, readonly Tip[]> = {
  rider: [
    ["Ziggy's quills go through to the one on top.", "ziggy"], ["Puddles's stones skip on to the one on top.", "puddles"], ["Rusty's crow has her off.", "rusty"],
    ["Duke's boots land on them both.", "duke"], ["A Pepper gets them both.", "pepper"], ["A Shelly in the way gets them both.", "shelly"], ["Keep somebody further back who throws."],
  ],
  ladder: [
    ["Ziggy's quills reach the one behind.", "ziggy"], ["Rusty's crow makes them start again.", "rusty"], ["Olive gets the one behind first.", "olive"],
    ["A Pepper as they put it up gets them both.", "pepper"], ["A Shelly in front of the first gets them both.", "shelly"],
    ["Maggie has the bucket off the first.", "maggie"], ["Puddles's stones reach the one behind.", "puddles"], ["Keep somebody further back who throws."],
  ],
  hole: [
    ["A Shelly in the second square gets him as he comes up.", "shelly"], ["Olive throws back at him.", "olive"], ["Rusty's crow has them both up early.", "rusty"],
    ["A Pepper where he comes up gets him.", "pepper"], ["A thrower in the first square can hit him."],
  ],
};
const breaks = (act: keyof typeof BREAKS, hand: readonly FlockId[]) => (BREAKS[act].find(([, ...k]) => k.some((o) => hand.includes(o))) ?? BREAKS[act][BREAKS[act].length - 1])[0];

/** What the pair of them are called, whichever of the two is asked about. */
export const actTitle = (g: Game, r: Raider) => actName(r.with!.act, (r.with!.lead ? r : partnerOf(g, r) ?? r).kind);

/** What to say about one of them, as things stand, or null for one who has nothing arranged. */
export function actLines(g: Game, r: Raider, hand: readonly FlockId[]): string[] | null {
  const tie = r.with;
  if (!tie) return null;
  const o = partnerOf(g, r);
  switch (tie.act) {
    case "rider":
      if (!tie.t) return tie.lead ? ["He has called for somebody to steer him.", "See her off before she is up."] : ["Off to get up on Bruin. See her off before she does."];
      if (isUp(r)) return ["What is thrown finds him first. When he drops, she runs.", breaks("rider", hand)];
      return [r.kind === "bruin" ? "She steers him to the lane that throws least." : "With her up there he goes half as fast again.", breaks("rider", hand)];
    case "ladder":
      return [tie.t ? "It is going up. See either of them off and it is dropped." : "They go over the first in the lane, Tom or not.", breaks("ladder", hand)];
    case "hole": {
      const him = tie.lead ? r : o;
      if (!him || him.under) return ["A mole, and a fox along behind him.", breaks("hole", hand)];
      return [`The fox is out in ${Math.max(1, Math.ceil((sec(HOLE.after) - him.with!.t) / HZ))}. See the mole off first and it falls in.`];
    }
    case "howl": {
      if (tie.sat === undefined) return ["On his way to sit down by the hedge and howl."];
      const left = Math.max(1, Math.ceil(HOWL.takes - (tie.at! - r.hp)));
      return [`${tie.t < 0 ? "Shushed, for now." : "Everybody in three lanes hurries for him."} Another ${left} off him and he is half the wolf.`, "It wants three throwers in his own lane."];
    }
  }
}

/** What there is to say of an act that has not been seen yet, and whoever is good against it. The cards themselves say who that is. */
export const adviceOnAct = (act: ActId, hand: readonly FlockId[]) => ({ lines: [ACTS[act].line, ACTS[act].answer], good: ACTS[act].good.filter((k) => hand.includes(k)) });
