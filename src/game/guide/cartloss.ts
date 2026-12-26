import type { FlockId, Game } from "../core/types";
import { throwsAhead } from "../core/numbers";

/** Chickens swept off that are too many to have been bad luck. */
const CARELESS = 3;

/** What to say of a night on the road that was lost for want of looking down it. Nothing, if there was more to it than that. */
export function cartLoss(g: Game, row: number, lane: string, has: (k: FlockId) => boolean): string {
  const { swept, things } = g.cart!;
  if (swept >= CARELESS)
    return `Low boughs swept off ${swept} chickens. ${has("tom") ? "Tom breaks any that comes to him, so stand him out in front in that lane" : "Pip ducks under them, and so does anybody small"}. Failing that, shoo whoever is in the way while she is still worth half her corn.`;
  const back = (r: number) => g.birds.filter((b) => b.row === r && throwsAhead(b.kind)).length;
  const gap = things.find((t) => t.kind === "gap" && t.row === row);
  if (gap && back(row) < 2) return `Everybody on foot came through the gap into ${lane}, and there was hardly anyone there. The boards say where the next gaps are, six moves ahead.`;
  if (things.some((t) => t.kind === "pond" && t.row === row) && !g.birds.some((b) => b.kind === "puddles" && b.row === row) && has("puddles"))
    return `There was a pond in ${lane}, and nobody throws while she is afloat but Puddles.`;
  return "";
}
