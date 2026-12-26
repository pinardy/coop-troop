import type { FlockId } from "../../game";
import { STARRED } from "../save/save";

/** What somebody who is not here yet is waiting for, and nothing more about her. The almanac says it, and so does the card of a night of her own. */
export function joinsWhen(k: FlockId): string {
  const level = STARRED.find((l) => l.unlock === k);
  const after = !level || level.special ? level?.name : `night ${level.id}`;
  return after ? `Joins when ${after} is held.` : "Joins further on.";
}
