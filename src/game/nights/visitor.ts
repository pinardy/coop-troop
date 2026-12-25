import type { Game, Level } from "../core/types";

// Somebody who comes by and is on nobody's side.

export type VisitorId = "cow" | "owl";
export const VISITOR_ORDER: readonly VisitorId[] = ["cow", "owl"];

export interface Visitor {
  id: VisitorId;
}

export const newVisitor = (level: Level, _seed: number): Visitor => ({ id: level.visitor! });

/** Once a tick, before anybody moves. */
export function visitorStep(_g: Game) {}
