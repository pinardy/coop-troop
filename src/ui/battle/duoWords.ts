import {
  BELL_REST, FLOCK, PASS_REST, STUNS, leansOn, passIn, sideA, whyNotPass, whyNotPull, type Game, type Level, type Who,
} from "../../game";
import type { Ui } from "../../render/scene";

// What is said about a fence across the yard: under the tray while a night goes on, on the sheet before it, and after it.

/** The line under the tray, or "" when there is nothing to say about the fence just now. */
export function fenceWords(g: Game, ui: Ui): string {
  if (!g.duo || g.status !== "playing") return "";
  const pal = ui.pal ?? "Your friend";
  const held = ui.passing ? g.birds.find((b) => b.id === ui.passing && !whyNotPass(g, b)) : undefined;
  if (held) return `${ui.dragging ? "Let go on" : "Tap"} a dotted square, and ${FLOCK[held.kind].name} goes to ${pal}, mended.`;
  if (ui.passing) return g.birds.some((b) => !whyNotPass(g, b)) ? `Tap somebody who is lit up, to hand over to ${pal}.` : "Nobody of yours is near enough to the fence.";
  return "";
}

/** The same with nothing in hand: what is coming, and what to do for each other. */
export function sideWords(g: Game, ui: Ui): string {
  const { duo, level } = g;
  if (!duo || g.status !== "playing") return "";
  const pal = ui.pal ?? "Your friend";
  if (duo.bell && duo.bell.down[g.who ? 0 : 1] > 0 && !whyNotPull(g)) return `${pal} has a rope down. Pull yours, quick!`;
  const lean = level.duo!.leans ? leansOn(g, g.wave + 1) : null;
  // Said when it changes over, which is when there is something to be done about it.
  if (lean !== null && g.wave && lean !== leansOn(g, g.wave))
    return lean === g.who ? "The next raids are for your side, and the corn will fall on the other."
      : `The next raids are for ${pal}'s side. Corn falls on yours, so send some over.`;
  if (level.duo!.barren && g.wave < 3) return sideA(g) === g.who ? `Only you have corn. ${pal} will need some.` : `Nothing grows on your side. Tap your corn to ask ${pal} for some.`;
  if (duo.passed < 1 && !passIn(g) && g.wave > 0 && g.wave < 5 && g.birds.some((b) => !whyNotPass(g, b))) return `Drag a chicken over the fence to hand her to ${pal}.`;
  return "";
}

/** Which side is whose, for the sheet before a night. */
export function sidesLine(g: Game, me: Who, pal: string): string {
  const rule = g.level.duo!;
  const first = sideA(g) === me;
  if (rule.barren) return first ? `You are by the henhouse tonight, and ${pal} is out by the hedge.` : `You are out by the hedge tonight, and ${pal} is by the henhouse.`;
  return rule.bell ? `You have the ${first ? "top" : "bottom"} of the yard, and ${pal} the ${first ? "bottom" : "top"}.`
    : `You have the ${first ? "top" : "bottom"} two lanes, and ${pal} the ${first ? "bottom" : "top"} two.`;
}

/** And for whoever cannot see it, with the keys. */
export const fenceLabel = (g: Game, me: Who, pal: string): string =>
  (g.duo ? ` ${sidesLine(g, me, pal)} H hands a chicken over the fence.${g.duo.bell ? " B pulls your rope of the bell." : ""}` : "");

/** What there is to know about the fence, for the same sheet. */
export function fenceNotes({ duo }: Level): string[] {
  if (!duo) return [];
  return [
    "A fence: you place, promote and pick up on your own side. Tap the other side to point there.",
    `Drag a chicken who is near it over to them, one every ${PASS_REST} seconds. She arrives mended, and throws faster for a while.`,
    ...(duo.leans ? [`The raids come at one side for ${duo.leans} waves, then the other. Paws by the hedge show which is next. Corn falls on the quiet side. The middle lane is anybody's.`] : []),
    ...(duo.barren ? ["Corn grows only by the henhouse, and nobody there can throw far past the fence."] : []),
    ...(duo.bell ? [`The bell: pull both ropes together, and every raider is knocked back and sits for ${STUNS} seconds. It rests for ${BELL_REST}.`] : []),
  ];
}

/** What went over the fence, for the sheet after a night. */
export function overWords(g: Game): string {
  if (!g.duo) return "";
  const { passed, bell } = g.duo;
  const over = passed && `${passed} ${passed === 1 ? "chicken" : "chickens"} went over the fence`;
  const rang = bell?.rung && `the bell rang ${bell.rung === 1 ? "once" : `${bell.rung} times`}`;
  const said = [over, rang].filter(Boolean).join(", and ");
  return said && `${said[0].toUpperCase()}${said.slice(1)}.`;
}

