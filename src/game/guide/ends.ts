import { isFar, lanesOf, otherEnd } from "../core/grid";
import { nextWave } from "../core/engine";
import { throwsAhead } from "../core/numbers";
import type { FlockId, Game } from "../core/types";
import { byEnd } from "../nights/ends";
import { isStill } from "../puzzles/stand";

// What there is to say on a night with a hedge at either end: which end is meant, what is about to come to one with nobody
// there, and how it was lost, where that had to do with there being two.

/** Whoever does something else on such a night than she does on any other: what, in her line under the tray. */
export const ENDS_TIP: Partial<Record<FlockId, string>> = { olive: "Olive covers both ends of a lane. Over the roof is less than half weight." };

export const sideName = (row: number) => (isFar(row) ? "left" : "right");

/** Whether she can hit what comes at her. Olive is one of them here, where she throws ahead when there is nobody behind her. */
const throwsHere = (kind: FlockId) => throwsAhead(kind) || kind === "olive";
/** How many there are at the end a lane is at who can. */
const throwersAt = (g: Game, row: number) => g.birds.filter((b) => isFar(b.row) === isFar(row) && throwsHere(b.kind)).length;
/** An end with this many more at the other for each of its own has been let go thin. */
const LOPSIDED = 2.5;

/** What to say of a night lost at one end while there was more to it than the lane. "" if there was not. */
export function endsLoss(g: Game, has: (k: FlockId) => boolean, lane: string): string {
  const row = g.lostRow, side = sideName(row), other = sideName(otherEnd(row));
  const here = throwersAt(g, row), there = throwersAt(g, otherEnd(row));
  if (g.level.stand) return standLoss(g, has, lane);
  if (!here && there) return `Nobody at the ${side} end could throw. The arrow by Next says which hedge they are coming through, a whole raid ahead.`;
  if (g.raiders.some((r) => r.row === row && r.round === "been" && r.x < 1))
    return `That one had been turned away on the ${other} already. ${has("pepper") ? "A Pepper" : "Another thrower"} there would have finished it before it could go round.`;
  if (there >= Math.max(4, here * LOPSIDED)) return `${there} who throw were on the ${other}, and only ${here} on the ${side}. After the first few raids they come by both, so share them out.`;
  const thrower = g.birds.some((b) => b.row === row && throwsHere(b.kind));
  if (!thrower && has("olive")) return `Nothing in ${lane} could throw. Olive covers both ends of a lane, and does the other one by throwing over the roof.`;
  return "";
}

/** The same of a last stand, where the boards have said it all beforehand but for what badgers do. */
function standLoss(g: Game, has: (k: FlockId) => boolean, lane: string): string {
  const row = g.lostRow, bare = !g.birds.some((b) => b.row === row && throwsHere(b.kind));
  if (g.raiders.some((r) => r.row === row && r.round === "been" && r.x < 1)) {
    const from = `That one had come by the ${sideName(otherEnd(row))} first, which is all its board said. A badger goes round when it is half beaten`;
    return `${from}, so ${bare ? "have somebody at the other end of its lane" : "keep enough back for the other half of it"}.`;
  }
  if (!bare || g.tally.eaten[row]) return "";
  if (g.birds.some((b) => b.row === otherEnd(row) && b.kind === "olive"))
    return `Olive throws at one end of a lane at a time, whichever has somebody nearer the henhouse, and nobody else could in ${lane}. That lane wants another.`;
  if (has("olive")) return `Nothing in ${lane} could throw. Olive covers both ends of a lane, and for half the corn.`;
  if (has("fidget")) return `Nothing in ${lane} could throw. Fidget can run through the henhouse to the other end, so send her on as soon as her lane is clear.`;
  return "";
}

/** Which end the next raid is by, for a reader of the screen. */
export function sideWords(g: Game): string {
  const wave = nextWave(g);
  if (!wave) return "";
  const { near, far } = byEnd(wave);
  if (g.duo) return `The next raid is by both ends: ${near} on the right, and ${far} on the left.`;
  return `The next raid is by ${near && far ? "both ends" : `the ${far ? "left" : "right"}`}.`;
}

/** While a raid is on its way to an end with nobody there who throws: that it is. "" otherwise. */
export function endsWords(g: Game): string {
  const wave = g.status === "playing" ? nextWave(g) : null;
  if (!wave || g.queue.length || isStill(g)) return "";
  const n = byEnd(wave);
  const bare = lanesOf(g.level).filter((row) => row === 0 || row === otherEnd(0)).find((row) => n[isFar(row) ? "far" : "near"] && !throwersAt(g, row));
  if (bare === undefined || (!isFar(bare) && g.wave === 0)) return "";
  return g.ends!.round ? `The next lot come from the ${sideName(bare)}, and nobody there can throw.` : "The next lot are coming round the back, from the left. Put somebody there.";
}
