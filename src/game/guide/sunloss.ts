import type { FlockId, Game } from "../core/types";
import { THROWS } from "../core/numbers";
import { WILTS_AFTER, shadeIn } from "../nights/heat";

// What to say when a last stand in the sun is lost. The raids and the shade are the same every time, so what is
// worth knowing is where the shade had got to by the raid that did it.

/** Squares of shade in so many words. */
const squares = (n: number) => (n === 0 ? "was no shade at all" : n === 1 ? "was 1 square of shade" : `were ${n} squares of shade`);

/** The advice for it, or "" when the sun had no hand in the matter. */
export function sunLoss(g: Game, has: (k: FlockId) => boolean, lane: string): string {
  const { level, lostRow: row } = g;
  const shade = shadeIn(level, Math.max(1, g.wave));
  if (g.lostTo === "goat") return "A goat butts the first chicken it comes to back a square, and hurts her badly if there is no room there. Leave her some, and somewhere cool.";
  if (g.lostTo === "lizard")
    return `A lizard runs in the sun and crawls in the shade, and in raid ${g.wave} there ${squares(shade)}. A lane they come down early wants more in it than one they come down late.`;
  const jug = g.birds.some((b) => b.kind === "minty" && Math.abs(b.row - row) <= 1);
  if (has("minty") && !jug && shade < shadeIn(level, 1))
    return `By raid ${g.wave} there ${squares(shade)}, and whoever throws in the sun is at half pace after ${WILTS_AFTER} seconds. Minty keeps the squares round her cool, in three lanes at once.`;
  if (g.birds.some((b) => b.row === row && THROWS[b.kind])) return "";
  return `Everything that threw in ${lane} was eaten. The raids are the same every time, so a lane with few in it can spare some corn for this one.`;
}
