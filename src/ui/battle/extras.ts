import { TOOLS, TRICKS, WEATHER, handicapPoints, type HandicapId, type ToolId, type TrickId, type WeatherId } from "../../game";
import { HANDICAP_SIGN } from "./HandicapSheet";

// Extras: whatever a night may have beyond the cards and the difficulty. The sheet before a night shows on one button
// what is on, and all of it is changed on one panel. Which parts of it there are, and what each has on, is worked out here.

/** What a night offers. A part that is left out is not to be had there. */
export interface Extras {
  /** The tools going along. */
  tools?: readonly ToolId[];
  /** What Fern will do tonight, and what she has learnt. */
  trick?: { on: TrickId | null; open: readonly TrickId[] };
  /** The handicaps that are on, those there are to take, and the most points the night has been held for. */
  handicaps?: { on: readonly HandicapId[]; open: readonly HandicapId[]; best: number };
  /** The weather there is to be had, and whether it has not been turned down. */
  sky?: { id: WeatherId; on: boolean };
}

export type PartId = "tools" | "trick" | "handicaps" | "weather";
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
export function partsOf({ tools, trick, handicaps, sky }: Extras): Part[] {
  const out: Part[] = [];
  if (tools) out.push({ id: "tools", name: "Tools", word: capital(tools.map((k) => TOOLS[k].name.toLowerCase()).join(" and ") || "none"), on: tools.length > 0 });
  if (trick) out.push({ id: "trick", name: "Fern's trick", word: trick.on ? TRICKS[trick.on].name : "None", on: !!trick.on });
  if (handicaps) {
    const points = handicapPoints(handicaps.on);
    out.push({ id: "handicaps", name: "Handicaps", word: points ? `${HANDICAP_SIGN} ${points}` : handicaps.best ? `None, best ${handicaps.best}` : "None", say: points ? `worth ${points}` : undefined, on: points > 0 });
  }
  if (sky) out.push({ id: "weather", name: "Weather", word: sky.on ? skyName(sky.id) : "None", on: sky.on });
  return out;
}

/** What the button on the sheet says to whoever cannot see the pictures on it. */
export function extrasLabel(parts: readonly Part[]): string {
  const on = parts.filter((p) => p.on);
  return `Extras: ${on.length ? on.map((p) => `${p.name}, ${p.say ?? p.word}`).join("; ") : "none on"}`;
}
