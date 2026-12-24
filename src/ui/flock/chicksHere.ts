import { createContext, useContext } from "react";
import type { Chick, Chicks, FlockId } from "../../game";

/** What everything on the screen of one yard is told about the chicks out of the nest. */
export interface ChicksHere {
  /** Those who are in this night, so that a portrait of their kind is a portrait of them. */
  out: Chicks;
  /** All the player has, and what to do when one is to come along or stay at home. */
  all: readonly Chick[];
  onAlong?(kind: FlockId, along: boolean): void;
  /** Whoever the night just over has hatched, or seen grow up. */
  news: readonly Chick[];
}
/** Away from a yard, a portrait of Goldie is of Goldie. */
export const ChicksHereCtx = createContext<ChicksHere>({ out: {}, all: [], news: [] });
export const useChicksHere = () => useContext(ChicksHereCtx);
