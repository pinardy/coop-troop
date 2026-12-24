import type { Game, Level } from "../core/types";

// Nights with something to do besides hold the lanes.

export interface Aim {
  kind: "chicks" | "lantern" | "basket";
}

export interface AimGoes {
  done: boolean;
}

export const newAim = (_level: Level, _seed: number): AimGoes => ({ done: false });

/** Once a tick, after everybody has moved. */
export function aimStep(_g: Game) {}
