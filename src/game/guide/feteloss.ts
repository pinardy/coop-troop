import type { FlockId, Game } from "../core/types";
import { throwsAhead } from "../core/numbers";

/** What to say of a night by the calendar that was lost for want of making the most of the day, or minding it. Nothing, if there was more to it than that. */
export function feteLoss(g: Game, row: number, lane: string, has: (k: FlockId) => boolean): string {
  switch (g.level.fete) {
    case "rockets":
      return g.drops.some((d) => d.treat === "rocket" && Math.floor(d.restY) === row) ? `There was a rocket lying in ${lane}. Tap it, and everybody in the lane runs back and stands dazed.` : "";
    case "sheets": {
      const back = g.birds.filter((b) => b.row === row && throwsAhead(b.kind)).length;
      return g.raiders.some((r) => r.row === row && r.sheet === -1) && back < 2 ? "A ghost goes through the first chicken it meets, so one by herself does not stop it. Two to a lane do." : "";
    }
    case "band": return g.fete!.n && !g.raiders.some((r) => r.row === row && r.x > 3) ? "Lanes change places when the band strikes up, so leave none of them thin. The ribbons show which are next." : "";
    case "pancakes": return g.fete!.had >= 12 && g.tally.calls.goldie! >= 6 ? "Leave a pancake or two lying out in front. Every one stops a raider for a few seconds while the rest throw." : "";
    case "eggs": return g.fete!.n > 10 && g.fete!.had * 2 < g.fete!.n ? `You found ${g.fete!.had} of ${g.fete!.n} eggs, and they are most of the corn there is.${has("goldie") ? " Goldie lays more." : ""}` : "";
    default: return "";
  }
}
