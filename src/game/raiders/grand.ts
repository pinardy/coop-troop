import type { Raider, Game } from "../core/types";
import { RIVAL_PLANS, SLINK, GOES, say } from "./rival";
import { surface } from "./basics";
import { GRAND } from "./showdown";
import { spawn } from "../core/yard";
import { ROWS } from "../core/grid";

// The last raid of Slink's own night, where he goes through all five of his tricks. How he comes to that night is in showdown.ts.

/** What he has left when he is through with trick `n`. */
const floorOf = (r: Raider, n: number) => (r.maxHp * (RIVAL_PLANS.length - 1 - n)) / RIVAL_PLANS.length;

/** Looked at each tick before anybody is seen off. Once a trick has been beaten out of him he jumps back, whistles for somebody either side of him, and is on to the next. */
export function grandStep(g: Game) {
  for (const r of [...g.raiders]) {
    if (r.grand === undefined || r.grand >= RIVAL_PLANS.length - 1 || r.hp > floorOf(r, r.grand)) continue;
    r.hp = floorOf(r, r.grand);
    const { plan } = g.level.showdown![++r.grand];
    if (r.under) surface(g, r);
    Object.assign(r, { plan, armor: plan === "bucket" ? SLINK.bucket : 0, roar: GOES[plan], windup: 0, landAt: null, eating: false, daze: 0, push: Math.max(r.push, GRAND.back) });
    say(g, r, "comes");
    for (const row of [r.row - 1, r.row + 1]) spawn(g, "weasel", row < 0 || row >= ROWS ? r.row : row);
  }
}
