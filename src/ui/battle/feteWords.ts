import { BAND, CORN_PAYS, EGG, PANCAKE, STAR, isMovingOn, isTuning, partners, type Game, type Level } from "../../game";
import type { Ui } from "../../render/scene";

// What a night that comes round with the calendar says of itself: on the sheets, and on the line under the tray.

const LANES = ["top", "second", "middle", "fourth", "bottom"] as const;

/** Its rule, for the sheet before it. */
export function feteNotes({ fete }: Level): string[] {
  switch (fete) {
    case "snowmen": return ["Snowmen: a raider on foot stops to knock over the one in its lane. When a cold snap starts, they are all built again."];
    case "pancakes": return [`Pancakes: tap one for ${PANCAKE.pays} corn, or leave it lying. A raider on foot that comes to one stops to eat it.`];
    case "eggs": return [`Eggs: no corn falls, but painted eggs turn up in the grass. Tap one for ${EGG.pays} corn. Now and then one is gold, with a golden cob in it. Raiders pinch any they walk over.`];
    case "band": return [`The band: when it strikes up, raiders on foot change places with the lane beside them. Ribbons show which lanes, ${BAND.warns} seconds ahead.`];
    case "sun": return ["The sun lights one lane at a time, and shows where it goes next. Chickens in it throw half as fast again, and a card set down there is ready again in half the time."];
    case "stars": return [`Falling stars: a ring shows where one will land, ${STAR.falls} seconds ahead. A chicken on that square does what she would with a golden cob. On bare grass it burns raiders close by.`];
    case "corn": return [`Every square of tall corn is worth ${CORN_PAYS} corn to whoever cuts it: a chicken set down on it, a blast, or a bale.`];
    case "sheets": return ["Ghosts: a raider in a sheet goes straight through the first chicken it meets, and then the sheet comes off. Keep somebody behind her."];
    case "rockets": return ["Rockets: tap one and it goes off up its lane. Raiders there run back and stand dazed. It keeps until you do, or until a raider treads on it."];
    case undefined: return [];
  }
}

/** Raids for which it is explained as it happens, if the player has not made any use of it yet. */
const TOLD = 4;

/** What there is to say about it just now, or "". `keys` is whether they are what is being played with. */
export function feteHint(g: Game, ui: Ui): string {
  const f = g.fete!;
  const fresh = !f.had && g.wave < TOLD;
  const tap = ui.keys ? "Press T" : "Tap it";
  switch (g.level.fete) {
    case "pancakes": return fresh && g.drops.some((d) => d.treat && d.landed) ? `A pancake. ${tap} for ${PANCAKE.pays} corn, or leave it for a raider to stop at.` : "";
    case "eggs": return fresh && g.drops.some((d) => d.treat) ? `There is an egg in the grass. ${tap} for corn.` : "";
    case "band": {
      if (!isTuning(g)) return "";
      const [a, b] = partners(f).map(([one, two]) => `${LANES[one]} with ${LANES[two]}`);
      return `The band is tuning up. Lanes change places: ${a}, ${b}.`;
    }
    case "sun": return isMovingOn(g) && f.n < 4 ? `The sun goes to the ${LANES[f.then]} lane next.` : "";
    case "stars": return fresh && f.things.length ? "A star is coming down. A chicken standing in the ring gets her wish." : "";
    case "corn": return fresh && g.wave < 2 ? `Set a chicken down on the tall corn to cut it, for ${CORN_PAYS} corn.` : "";
    case "sheets": return fresh && g.raiders.some((r) => r.sheet === 0 && r.x < 9) ? "That one is in a sheet. It will go straight through the first chicken it meets." : "";
    case "rockets": {
      const lit = g.drops.some((d) => d.treat === "rocket" && g.raiders.some((r) => r.row === Math.floor(d.restY) && r.x < 8));
      return fresh && lit ? `${ui.keys ? "Press T" : "Tap the rocket"} to send it up its lane.` : "";
    }
    default: return "";
  }
}

const some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** How it has gone so far, or went, in a line, or "" when there is nothing to tell. */
export function feteTally(g: Game): string {
  const f = g.fete;
  if (!f) return "";
  switch (g.level.fete) {
    case "snowmen": return f.had ? `Snowmen knocked over: ${f.had}.` : "Not a snowman lost.";
    case "pancakes": return f.had ? `You had ${some(f.had, "pancake")}.` : "";
    case "eggs": return f.n ? `Eggs found: ${f.had} of ${f.n}.` : "";
    case "band": return f.n ? `The band struck up ${f.n === 1 ? "once" : f.n === 2 ? "twice" : `${f.n} times`}.` : "";
    case "stars": return f.had ? `${some(f.had, "wish", "wishes")} granted.` : "";
    case "corn": return f.had ? `Squares of corn brought in: ${f.had} of ${g.level.terrain?.stalks?.length ?? 0}.` : "";
    case "sheets": return f.had ? `Bedsheets left behind: ${f.had}.` : "";
    case "rockets": return f.had ? `Rockets let off: ${f.had}.` : "";
    default: return "";
  }
}
