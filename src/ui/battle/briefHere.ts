import { createContext, useContext } from "react";
import type { RaiderId } from "../../game";
import type { HeldWith, Lineup } from "../save/lineups";

/** What the sheet before a night is told of the save, whichever way the player came to it. */
export interface BriefHere {
  /** The raiders seen so far. Nothing is said of what to do about any other. */
  met: readonly RaiderId[];
  /** The hands that have been kept, those that nights were held with, and what to do when the first of these are changed. */
  lineups: readonly Lineup[];
  heldWith: HeldWith;
  onLineups?(all: Lineup[]): void;
}
export const BriefHereCtx = createContext<BriefHere>({ met: [], lineups: [], heldWith: {} });
export const useBriefHere = () => useContext(BriefHereCtx);
