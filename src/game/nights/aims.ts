import type { Game, Level, Raider } from "../core/types";
import { chickLine, chickLineStep, chickStars, chicksToCome, snapAt, type ChickLine } from "./chickline";
import { basketStep, basketStars, basketsOut, carry, newBaskets, type Baskets } from "./basket";
import { lampStars, lampStep, newLamp, paw, type Lamp } from "./lamp";

// Nights with something to do besides hold the lanes: chicks to see home, a lantern to keep alight, a basket to get
// back. Each has a file of its own. What the rest of the game asks of all three is asked here, and answered by whichever
// it is.

/** What there is to tell of one of them, as it happens. */
export type AimNews =
  | "post" | "chickWaits" | "chickOff" | "chickHome" | "chickLost"
  | "oil" | "knock" | "drawn" | "dims"
  | "basketOut" | "eggsCold" | "basketDown" | "basketUp" | "basketHome" | "basketLost";

export interface Aim {
  kind: "chicks" | "lantern" | "basket";
}

/** How it stands. `failed` is once the night has been lost by it, and not by a raider getting into the henhouse. */
export type AimGoes = (ChickLine | Lamp | Baskets) & { failed?: true };

export function newAim(level: Level, seed: number): AimGoes {
  switch (level.aim!.kind) {
    case "chicks": return chickLine();
    case "lantern": return newLamp();
    case "basket": return newBaskets(level, seed);
  }
}

/** Once a tick, after everybody has moved. */
export function aimStep(g: Game) {
  const a = g.aim!;
  if (g.status !== "playing") return;
  const row = a.kind === "chicks" ? chickLineStep(g, a) : a.kind === "lantern" ? lampStep(g, a) : basketStep(g, a);
  if (row < 0) return;
  a.failed = true;
  g.status = "lost";
  g.lostRow = row;
  g.events.push({ type: "lost", row });
}

/** Whether a raider has the aim of the night to see to before it can walk on: a chick or a lantern within reach. */
export function atAim(g: Game, r: Raider): boolean {
  const a = g.aim!;
  return a.kind === "chicks" ? snapAt(a, r) : a.kind === "lantern" && paw(g, a, r);
}

/** Whether a raider is going the other way tonight, with the basket or after it, and has been moved along. */
export const goesOff = (g: Game, r: Raider, stuck: number): boolean => g.aim!.kind === "basket" && carry(g.aim!, r, stuck);

/** Whether the raids can be over and the night still not. */
export function aimLeft(g: Game): boolean {
  const a = g.aim!;
  return a.kind === "chicks" ? chicksToCome(a) > 0 : a.kind === "basket" && basketsOut(a);
}

/** What the stars are for on such a night, whatever became of the bales. */
export function aimStars(a: AimGoes): 1 | 2 | 3 {
  return a.kind === "chicks" ? chickStars(a) : a.kind === "lantern" ? lampStars(a) : basketStars(a);
}

/** What matters of it as numbers, for telling whether two yards are the same: see lockstep.ts. */
export function aimSum(a: AimGoes): number[] {
  switch (a.kind) {
    case "chicks": return [a.post, a.sent, a.wait, a.home, a.lost, ...a.out.flatMap((c) => [c.id, c.row, c.x, c.pluck])];
    case "lantern": return [a.oil, a.low, a.cans];
    case "basket": return [a.seed / 64, a.come, a.wait, a.thief, a.home, a.lost, ...(a.at ? [a.at.row, a.at.x, a.at.lain, a.at.held ? 1 : 0] : [])];
  }
}
