import type { FlockId, Game, RaiderId } from "../core/types";

/** What to say of a boss that came through after it had turned, which is mostly when they do: see raiders/halfway.ts. Nothing, if it had not. */
export function halfLoss(g: Game, who: RaiderId, has: (k: FlockId) => boolean): string {
  if (!g.raiders.some((r) => r.kind === who && r.half)) return "";
  switch (who) {
    case "reynard": return "Half beaten, Reynard shams dead, and mends while nobody throws. Put somebody down beside him and he is found out, and sees stars.";
    case "bruin":
      // With somebody to pick it all up there is never any left for him.
      return "Half beaten, Bruin makes for the lane beside him that throws least. " + (g.autoCollect
        ? "Build up both of them while he is still far off."
        : "He would sooner have corn: leave some lying in front of a strong lane, and hit him while he eats.");
    case "boreas":
      if (has("rusty")) return "Half beaten, Boreas howls the cold in on everybody. Rusty's crow spoils a howl, so keep his power for it.";
      if (has("tom")) return "Half beaten, Boreas howls the cold in on everybody. A Tom right in front of him cuts the howl short, and no cold comes.";
      return `Half beaten, Boreas howls the cold in on everybody. ${has("ember") ? "Whoever is beside an Ember does not feel it." : "Hit him hard while his head goes back and none comes."}`;
    case "tusker":
      return "Half beaten, Tusker rolls in the mud, and it stops half of what is thrown. " + (has("rusty")
        ? "Rusty's crow spoils the roll."
        : `Run him into ${has("tom") ? "Tom" : "a fence"} and it all comes off.`);
    case "stilts":
      return `Half beaten, Stilts marks two squares, and takes the second if the first is empty. Shoo whoever is on them both${has("tom") ? ", unless it is Tom," : ""} and her beak sticks. Hit her then.`;
    case "percival":
      return "Half beaten, Percival's tail dazzles the lanes either side of him as well. " + (has("rusty")
        ? "Rusty's crow shuts it, so keep his power for that."
        : has("pepper") ? "Keep a Pepper for when it is open. She does half as much again to him." : "Hit him hard while it is going up and it never opens.");
    default: return "";
  }
}
