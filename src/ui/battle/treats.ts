import { RAIDERS, WON, jobOf, whyNotWin, type Game, type NoPocket, type Raider, type RaiderId } from "../../game";
import type { Layout } from "../../render/layout";
import { treatAt, type Aimed } from "../../render/yard/won";

// What is said of a treat while it is in hand: what whoever is pointed at would do for one, or why they will not have it.

const DOES = {
  hold: "stands in the lane and bites back",
  run: `runs at whoever comes and sees off ${["none", "one", "two", "three", "four"][WON.few]}`,
  dig: "",
  swoop: "drops on the others, and on any that fly first",
  mend: "hands leaves out to chickens who are hurt",
};

/** What one would do, or is about to. */
export function treatWords(g: Game, kind: RaiderId): string {
  const job = jobOf(kind);
  const what = g.belt ? "the next card at once" : "corn";
  const does = job !== "dig" ? DOES[job] : kind === "magpie" ? `goes over the hedge and fetches ${what}` : `digs by the henhouse and turns up ${what}`;
  return `${RAIDERS[kind].name}: ${does}.`;
}

/** Why it stays in the tin. */
export function treatNo(why: NoPocket, r?: Raider): string {
  const name = r ? RAIDERS[r.kind].name : "";
  switch (why) {
    case "hedge": return "Wait until it is out of the hedge.";
    case "boss": return `${name} has not come all this way for a biscuit.`;
    case "slink": return "Slink would eat the treat and change nothing.";
    case "stubborn": return `That ${name.toLowerCase()} is a stubborn one. It will not change its mind.`;
    case "full": return "Its mouth is full already.";
    case "home": return "That one is on its way home.";
    case "unseen": return "You would have to see it to give it one.";
    default: return "Nobody there to give a treat to.";
  }
}

/** The line under the tray with one in hand: about whoever is pointed at, or "" when nobody is. */
export function treatHint(g: Game, ui: Aimed, l: Layout): string {
  const { r } = treatAt(g, l, ui);
  if (!r) return "";
  const why = whyNotWin(g, r);
  return why ? treatNo(why, r) : treatWords(g, r.kind);
}
