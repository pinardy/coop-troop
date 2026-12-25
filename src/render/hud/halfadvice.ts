import type { FlockId, Raider, RaiderId } from "../../game/core/types";
import { isMuddy, isMunching, isShamming } from "../../game/raiders/halfway";

// What to do about a boss of a main night once half its health is gone: for the sheet before the night, and for the
// panel in the yard when it is tapped. See game/raiders/halfway.ts for what it is they do.

/** What is still to come from each of them, before it has. */
export const LATER: Partial<Record<RaiderId, string>> = {
  reynard: "Half beaten, he shams dead: put somebody down beside him.",
  bruin: "Half beaten, he goes after corn left lying.",
  boreas: "Half beaten, he howls the cold in.",
  tusker: "Half beaten, he rolls in mud, and eggs do half.",
  stilts: "Half beaten, she marks two squares.",
  percival: "Half beaten, his tail dazzles three lanes.",
};

type Turned = Pick<Raider, "kind" | "windup"> & { half?: Raider["half"] };

/** What to say of one that has turned, as it is just now. Nothing, if what there is to say of it otherwise will do. */
export function halfLines(r: Turned, hand: readonly FlockId[]): string[] | null {
  if (!r.half) return null;
  const has = (k: FlockId) => hand.includes(k);
  const { at } = r.half;
  const whole = r as Raider;
  switch (r.kind) {
    case "reynard":
      if (at > 0 || isShamming(whole)) return ["He is not dead. He is mending.", "Put somebody down beside him and he is found out."];
      return null;
    case "bruin":
      if (isMunching(whole)) return ["Busy with your corn. Hit him now.", "Everything does half as much again to him."];
      return ["He goes after corn left lying.", "With none about, he goes where least is thrown."];
    case "boreas":
      if (r.windup === 0) return null;
      return ["This howl brings the cold in.", has("rusty") ? "Rusty's crow spoils it." : has("tom") ? "Tom in front of him cuts it short." : "Hit him hard while his head goes back."];
    case "tusker":
      if (at > 0) return ["Once he is muddy, eggs do half.", has("rusty") ? "Rusty's crow spoils it." : "Hit him hard while he rolls and he gives up."];
      if (!isMuddy(whole)) return null;
      return [
        "Eggs do half until the mud dries.",
        has("tom") ? "Run into Tom, he loses it all." : has("ziggy") ? "Ziggy's quills go through it." : has("pepper") ? "Pepper goes through it." : "Run into a fence, he loses it all.",
      ];
    default: return null;
  }
}
