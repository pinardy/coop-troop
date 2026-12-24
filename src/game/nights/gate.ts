import type { Game, Level } from "../core/types";

// The sixth lane, and the gate at the end of it.

export interface GateRule {
  /** The wave it first comes open with. */
  from: number;
}

export interface Gate {
  open: boolean;
}

export const newGate = (_level: Level): Gate => ({ open: false });

/** Once a tick, before the waves. */
export function gateStep(_g: Game) {}
