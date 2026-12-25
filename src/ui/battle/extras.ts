import {
  FRIENDS, PEDLAR, POCKETS, TOOLS, TRICKS, VISITORS, WEATHER, chickName, handicapPoints, type Chick, type FriendId, type HandicapId, type PocketId, type ToolId,
  type TrickId, type VisitorId, type WeatherId,
} from "../../game";
import type { Shelf } from "../save/save";
import { HANDICAP_SIGN } from "./HandicapSheet";

// Extras: whatever a night may have beyond the cards and the difficulty. The sheet before a night shows on one button
// what is on, and all of it is changed on one panel. Which parts of it there are, and what each has on, is worked out here.

/** What a night offers. A part that is left out is not to be had there. */
export interface Extras {
  /** The tools going along. */
  tools?: readonly ToolId[];
  /** Who comes along to help, and who there is so far. */
  friend?: { on: FriendId; open: readonly FriendId[] };
  /** What Fern will do tonight, and what she has learnt. */
  trick?: { on: TrickId | null; open: readonly TrickId[] };
  /** The chicks out of the nest there are to take, each in place of the grown one of her kind. */
  chicks?: readonly Chick[];
  /** The handicaps that are on, those there are to take, and the most points the night has been held for. */
  handicaps?: { on: readonly HandicapId[]; open: readonly HandicapId[]; best: number };
  /** The weather there is to be had, and whether it has not been turned down. */
  sky?: { id: WeatherId; on: boolean };
  /** What is going in the pocket, and what there is on the shelf. */
  pocket?: { on: PocketId | null; shelf: Shelf };
  /** The pedlar is about, and whether he may call. */
  caller?: { on: boolean };
  /** Who drops by, and whether she may. */
  guest?: { id: VisitorId; on: boolean };
}

export type PartId = "tools" | "friend" | "trick" | "chicks" | "pocket" | "handicaps" | "weather" | "pedlar" | "visitor";
export interface Part {
  id: PartId;
  name: string;
  /** What is on, in a word or two. */
  word: string;
  /** The same for a screen reader, where that needs more. */
  say?: string;
  on: boolean;
}

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
/** The weather by its name alone: "Wind", "Clear moon". */
export const skyName = (id: WeatherId) => capital(WEATHER[id].name.replace(/^a /, ""));

/** The parts there are tonight, in the order they are shown. */
export function partsOf({ tools, friend, trick, chicks, handicaps, sky, caller, pocket, guest }: Extras): Part[] {
  const out: Part[] = [];
  if (tools) out.push({ id: "tools", name: "Tools", word: capital(tools.map((k) => TOOLS[k].name.toLowerCase()).join(" and ") || "none"), on: tools.length > 0 });
  if (friend) out.push({ id: "friend", name: "Helper", word: `${FRIENDS[friend.on].name} ${FRIENDS[friend.on].what}`, on: friend.on !== "fern" });
  if (trick) out.push({ id: "trick", name: "Fern's trick", word: trick.on ? TRICKS[trick.on].name : "None", on: !!trick.on });
  if (chicks) {
    const along = chicks.filter((c) => c.along);
    out.push({ id: "chicks", name: "Chicks", word: along.length > 2 ? `${along.length} of them` : along.map(chickName).join(" and ") || "None", on: along.length > 0 });
  }
  if (pocket) out.push({ id: "pocket", name: "Pocket", word: pocket.on ? POCKETS[pocket.on].name : "Empty", on: !!pocket.on });
  if (handicaps) {
    const points = handicapPoints(handicaps.on);
    out.push({
      id: "handicaps", name: "Handicaps", word: points ? `${HANDICAP_SIGN} ${points}` : handicaps.best ? `None, best ${handicaps.best}` : "None",
      say: points ? `worth ${points}` : undefined, on: points > 0,
    });
  }
  if (sky) out.push({ id: "weather", name: "Weather", word: sky.on ? skyName(sky.id) : "None", on: sky.on });
  if (caller) out.push({ id: "pedlar", name: "Pedlar", word: caller.on ? `${PEDLAR} calls` : "Turned away", on: caller.on });
  if (guest) out.push({ id: "visitor", name: "Visitor", word: guest.on ? `${VISITORS[guest.id].name} comes` : "Turned away", on: guest.on });
  return out;
}

/** What the button on the sheet says to whoever cannot see the pictures on it. */
export function extrasLabel(parts: readonly Part[]): string {
  const on = parts.filter((p) => p.on);
  return `Extras: ${on.length ? on.map((p) => `${p.name}, ${p.say ?? p.word}`).join("; ") : "none on"}`;
}
