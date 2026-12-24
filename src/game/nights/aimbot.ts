import type { Game } from "../core/types";
import { ROWS } from "../core/grid";
import { fetchBasket } from "./basket";
import { CHICK_PACE, pointTo, type ChickLine } from "./chickline";
import { fillLamp, oilPrice } from "./lamp";
import { RAIDERS } from "../raiders/raiders";

// What the stand-in player does about the aim of a night, where it has one. `power` is what a lane deals a second.

/** The lamp is filled from here, which is a little before a star would go. */
const FILL_AT = 63;

/** Sees to it. Returns true when corn has to be kept back for it. */
export function aimBot(g: Game, power: (row: number) => number): boolean {
  const a = g.aim!;
  if (a.kind === "chicks") return pointToBest(g, a, power);
  if (a.kind === "basket") return fetchBasket(g) && false;
  return a.oil < FILL_AT && !fillLamp(g) && g.corn < oilPrice(a) + 25;
}

/** Ticks before a chick sets out that it picks a lane for her. Until then the signpost is only there to lead raiders astray. */
const PICKS = 40;

/** The lane with least in it to stop her, going by who is out there and how fast the lane could be rid of them. In between, the lane that throws hardest. */
function pointToBest(g: Game, a: ChickLine, power: (row: number) => number): boolean {
  if (a.wait < 0 || a.wait > PICKS) {
    const strong = Array.from({ length: ROWS }, (_, row) => power(row));
    const most = Math.max(...strong);
    if (most > strong[a.post] + 10) pointTo(g, strong.indexOf(most));
    return false;
  }
  const risk = (row: number) => g.raiders.reduce((sum, r) => {
    if (r.row !== row || r.kind === "magpie") return sum;
    // How many seconds until she comes up with it, or it with her, less those it takes to be rid of it.
    const gap = RAIDERS[r.kind].speed > CHICK_PACE ? 6 : (9.5 - r.x) / (CHICK_PACE - RAIDERS[r.kind].speed);
    return sum + Math.max(0, (r.hp + r.armor) / Math.max(4, power(row)) - gap) + 0.5;
  }, 0) - Math.min(power(row), 60) / 100;
  const rows = Array.from({ length: ROWS }, (_, row) => row).sort((x, y) => risk(x) - risk(y));
  if (risk(rows[0]) < risk(a.post) - 0.4) pointTo(g, rows[0]);
  return false;
}
