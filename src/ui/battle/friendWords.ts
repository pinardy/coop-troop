import { FRIENDS, HZ, RAIDERS, isBig, laneName, mindsDog, whyNotHelper, type FriendId, type Game, type Raider } from "../../game";

// What is said about whoever is along to help: Fern, Mildred the goose or Tibbs the cat.

/** Where it is kept that each has been sent once. It is a thing about the player and no part of a save: without it they are only explained again. Fern's has always been called that. */
export const LEARNT: Record<FriendId, string> = { fern: "coop-troop/fern", goose: "coop-troop/mildred", cat: "coop-troop/tibbs" };

/** Why nobody can be taken in hand just now. */
export function busyWords(g: Game): string {
  if (g.friend) {
    const { doing, rest } = g.friend;
    // Only he is ever busy. She can be moved at any time.
    return doing !== "home" ? "Tibbs is out already." : `Tibbs is asleep: ${Math.ceil(rest / HZ)} seconds.`;
  }
  const d = g.dog!;
  return d.doing !== "home" ? "Fern is out already." : `Fern is getting her breath back: ${Math.ceil(d.rest / HZ)} seconds.`;
}

/** Somebody in a lane that the cat would sooner not have seen. */
const heavy = (g: Game, row: number): Raider | undefined => g.raiders.find((r) => r.row === row && r.x <= 5 && (isBig(r) || mindsDog(r)));

/** Why the one in hand stays in hand when a lane is tapped, or "" if there is nothing to say. */
export function staysWords(g: Game, row: number): string {
  const why = whyNotHelper(g, row);
  if (g.friend) {
    if (why !== "there") return "";
    if (g.friend.id === "goose") return "Mildred is standing there already.";
    const r = heavy(g, row);
    return r ? `Tibbs wants nothing to do with ${isBig(r) ? RAIDERS[r.kind].name : `a ${RAIDERS[r.kind].name.toLowerCase()}`}.` : "Tibbs is there already, and there is nobody to trip up.";
  }
  if (why !== "nobody") return "";
  const boss = g.raiders.find((r) => r.row === row && isBig(r));
  return boss ? `${RAIDERS[boss.kind].name} takes no notice of a dog.` : "Nobody on foot is near enough there for Fern.";
}

/** With one in hand: what a tap on a lane will do. */
export function handWords(g: Game, dragging: boolean): string {
  const how = `${dragging ? "Let go in" : "Tap"} a lane. `;
  if (g.friend) return how + (g.friend.id === "goose" ? "Mildred stands guard there, and hears the lanes beside it." : "Tibbs trips up whoever is nearest in it, or sits and waits there.");
  const trick = g.dog?.trick;
  return how + (trick === "herd"
    ? "Fern sends the nearest raider out of it."
    : trick === "guard" ? "Fern barks at the nearest raider in it, or waits there." : "Fern barks at the nearest raider in it.");
}

/** Said once a night until the player has moved one of the new ones. */
export const lessonWords = (g: Game) => (g.friend?.id === "goose"
  ? `Mildred is on guard in ${laneName(g.friend.row)}. Tap her, then a lane, to move her.`
  : "Tibbs hunts the small ones by himself. Tap him, then a lane, to call him there.");

/** Who is along tonight in place of Fern, for the sheet over a pause. */
export const alongWords = (g: Game) => (g.friend ? `Helping: ${FRIENDS[g.friend.id].name} ${FRIENDS[g.friend.id].what}. ${FRIENDS[g.friend.id].use}` : "");
