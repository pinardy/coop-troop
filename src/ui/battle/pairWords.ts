import { SHARE_ORDER, calledBy, mostOut, railOf, type Game, type FeteId, type Level, type ShareId } from "../../game";
import type { Pair } from "./usePairing";

// What is said to two players of the nights off the road: beforehand, who may do what there, and afterwards, who did.

const NUMBERS = ["None", "One", "Two", "Three", "Four"] as const;

/** Who does what, and out of whose corn. For a night with nothing to share out it is nothing. */
export function shareNotes(level: Level): string[] {
  const notes: string[] = [];
  if (level.belt) notes.push("You have a belt each, and set down whatever comes along your own. When either of you sends a wave early, a card comes to you both.");
  if (level.aim) switch (level.aim.kind) {
    case "chicks": notes.push("Either of you can turn the signpost, and it stays where it was last put. Settle who minds it."); break;
    case "lantern": notes.push("Either of you can fill the lantern, out of your own corn. Settle who watches it."); break;
    case "basket": notes.push("Either of you can fetch a basket that has been dropped."); break;
  }
  if (railOf(level.terrain) >= 0) notes.push("There is one wheelbarrow between you, and either of you can wheel it.");
  switch (level.fete) {
    case "pancakes": case "eggs": notes.push("Either of you can tap one, and the corn comes to you both."); break;
    case "corn": notes.push("Whichever of you cuts it, the corn comes to you both."); break;
    case "sun": notes.push("The card that is ready sooner is only the one of whoever set it down."); break;
    case "stars": notes.push("A wish goes to whoever is standing there, whichever of you called her."); break;
    case "rockets": notes.push("Either of you can let a rocket off. Say so first, since there is only the one in a lane."); break;
  }
  if (level.gate) notes.push("Either of you can bar the gate, out of your own corn.");
  if (level.siege) notes.push(`Either of you can send any chicken at a den, or call her back. ${NUMBERS[mostOut(level)]} can be out at once.`);
  if (level.ends) notes.push("Fern is between you: either of you can send her down any lane, and she goes through the henhouse to get to it.");
  return notes;
}

const DID: Record<Exclude<ShareId, "treat">, string> = {
  oil: "Cans of oil", basket: "Baskets fetched", post: "Turns of the signpost", bar: "Bars on the gate", sally: "Chickens sent out", wheel: "Trips of the wheelbarrow",
};

const TREATS: Partial<Record<FeteId, string>> = { pancakes: "Pancakes", eggs: "Eggs found", rockets: "Rockets let off" };

/** What each of the two did on a night off the road or of the second year, or "" for any other night. */
export function shareWords({ me, pal }: Pick<Pair, "me" | "pal">, g: Game): string {
  if (!(g.level.special || g.level.second) || !g.team) return "";
  const line = (what: string, n: readonly [number, number]) => (n[0] + n[1] ? [`${what}: you ${n[me]}, ${pal} ${n[me ? 0 : 1]}.`] : []);
  const what = (k: ShareId) => (k === "treat" ? TREATS[g.level.fete!] ?? "" : DID[k]);
  return [...(g.level.special ? line(g.belt ? "Cards set down" : "Chickens called", calledBy(g)) : []), ...SHARE_ORDER.flatMap((k) => line(what(k), g.team!.did?.[k] ?? [0, 0]))].join(" ");
}
