import { CART_WARNS, CLIMB, FLOCK, ahead, ducks, sec, sweeps, whyNot, type FlockId, type Game, type Level, type WayMark } from "../../game";
import { cellAt, type Layout } from "../../render/layout";
import type { Ui } from "../../render/scene";

// What a night with the henhouse on a cart says of itself: on the sheets, and on the line under the tray.

/** What each of the things on the road does, in the fewest words that will do. */
const RULES: Partial<Record<WayMark, string>> = {
  wall: `Walls: a raider on foot takes ${CLIMB} seconds to climb one, and eggs go over. A chicken a wall comes to stands on top, out of reach until it is climbed.`,
  mud: "Mud: a chicken it comes to is at half speed until it has gone by. Raiders wade, and nobody can be set down in it.",
  pond: "Ponds: a chicken one comes to can only float until it has gone by, but Puddles throws half as fast again. Raiders wade.",
  bough: "Low boughs: sweep off any chicken they come to, corn and all. Tom breaks them, and Pip, Shelly and Pepper duck.",
  hedge: "Hedges: raiders on foot all go round by the gap, and nothing thrown gets through but by the gap. Duke throws over.",
  corn: "Tall corn: nobody can throw at a raider in it unless she is close, or has a lantern.",
};
const LETTERS: Record<string, WayMark> = { m: "mud", c: "corn", p: "pond", w: "wall", b: "bough", h: "hedge" };
/** What there is along a road, the new things first. */
const along = (level: Level) => (["wall", "bough", "hedge", "pond", "mud", "corn"] as const).filter((what) => level.cart!.way.some((s) => s.some((row) => [...row].some((c) => LETTERS[c] === what))));

/** Its rules, for the sheet before it. The last night has the lot, and they have all been met by then. */
export function cartNotes(level: Level): string[] {
  if (!level.cart) return [];
  const all = along(level);
  const moves = `The cart: every ${level.cart.every} seconds all the ground moves one square towards the henhouse. Chickens stay put. Boards on the hedge say what is next in each lane, and in how many moves.`;
  if (all.length > 3) return [moves, "Walls, ponds, mud, tall corn, low boughs and hedges with gaps in them: all as before, and all at once."];
  return [moves, ...all.map((what) => RULES[what]!)];
}

const NAMES: Partial<Record<WayMark, string>> = { wall: "A wall", mud: "Mud", pond: "A pond", bough: "A low bough", hedge: "The hedge" };
/** Moves ahead it is worth saying what is on its way to a square. */
const FAR = 5;

/** What is on its way to the square a card is held over, that whoever is on it would sooner know of. */
function onItsWay(g: Game, kind: FlockId, row: number, col: number): string {
  for (let n = 1; n <= FAR; n++) {
    const what = ahead(g, row, col, n);
    if (!NAMES[what] || (what === "pond" && kind === "puddles")) continue;
    const when = n === 1 ? "next move" : `in ${n} moves`;
    if (what !== "bough") return `${NAMES[what]} gets here ${when}.`;
    const does = kind === "tom" ? "Tom will break it." : ducks(kind) ? `${FLOCK[kind].name} will duck.` : `It will sweep ${FLOCK[kind].name} off.`;
    return `A low bough gets here ${when}. ${does}`;
  }
  return "";
}

/** Waves for which what is in front of somebody is put into words as well. */
const TOLD = 4;

/** What there is to say about it just now, or "". */
export function cartHint(g: Game, ui: Ui, l: Layout): string {
  if (ui.selected && ui.pointer) {
    const at = cellAt(l, ui.pointer.x, ui.pointer.y);
    const line = at && !["taken", "off"].includes(whyNot(g, ui.selected, at.row, at.col)) ? onItsWay(g, ui.selected, at.row, at.col) : "";
    if (line) return line;
  }
  // The one thing that is a loss, whenever it is about to be.
  const due = g.birds.find((b) => sweeps(b) && [1, 2].some((n) => ahead(g, b.row, b.col, n) === "bough"));
  if (due) return `A low bough is coming for ${FLOCK[due.kind].name}. Put Tom in its way, or shoo her while there is time.`;
  if (g.wave >= TOLD) return "";
  if (g.wave === 0 && g.cart!.at === 0 && g.cart!.clock > sec(CART_WARNS)) return "The ground moves and the chickens do not. The boards on the hedge say what is coming, and in how many moves.";
  const hedge = g.cart!.things.some((t) => t.kind === "hedge" && t.col >= 3);
  if (hedge && g.wave < 2) return "Raiders on foot will all come through the gap. Put your throwers in the lanes that have one.";
  return "";
}

/** How it has gone so far, or went, in a line, or "" when there is nothing to tell. */
export function cartTally(g: Game): string {
  const c = g.cart;
  if (!c?.at) return "";
  const lost = c.swept ? `, and ${c.swept} ${c.swept === 1 ? "chicken" : "chickens"} swept off` : "";
  const broken = c.snapped ? ` Boughs broken: ${c.snapped}.` : "";
  return `${c.at} squares down the road${lost}.${broken}`;
}
