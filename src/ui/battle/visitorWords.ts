import { COW, OWL, bigOne, cowOut, laneName, owlHere, owlRoom, shooer, tooNear, type Game, type Visitor } from "../../game";

// The line under the tray for whoever has dropped by: what there is to be done about her, for as long as it takes to read.

/** Seconds something is said for, once it has happened. */
const READ = 8 * 60;

export function visitorWords(g: Game, v: Visitor): string {
  if (v.id === "cow") {
    if (v.at === "coming") return `${COW} is coming down ${laneName(v.row)}.`;
    if (v.at === "in" && v.t < READ) return shooer(g) ? `${COW} follows corn, and goes home for ${shooer(g)}.` : `${COW} will go to corn left near her.`;
    return cowOut(g) && v.at === "over" ? `${COW} is going over to ${laneName(v.row)}.` : "";
  }
  if (owlHere(v)) return v.at === "up" && !v.had && v.t < READ ? `${OWL} has settled. Leave her room.` : "";
  if (g.wave > 6 || v.had) return "";
  const n = tooNear(g, v).length;
  if (n) return `${OWL} will not come: ${n === 1 ? "somebody is" : `${n} are`} too near her post.`;
  if (bigOne(g)) return "";
  return g.wave < 2 ? `${OWL} the owl wants that post, and room round it.` : "";
}

/** With a chicken in hand over one of the owl's squares, or "". */
export function nearPost(g: Game, at: { row: number; col: number } | null): string {
  const v = g.visitor!;
  if (v.id === "cow" || !at || !owlRoom(v).some(([row, col]) => row === at.row && col === at.col)) return "";
  return owlHere(v) ? `Too near ${OWL}. She will go off if somebody stands there.` : `${OWL} will not come while somebody stands there.`;
}
