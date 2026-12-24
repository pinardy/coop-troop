import type { Game, Level, Raider, Wave } from "../core/types";
import { fork, next } from "../core/rng";
import { ROWS, sec } from "../nights/levels";
import { spawn, surface } from "../core/yard";
import { GOES, RIVAL_PLANS, SLINK, comeWith, habitsIn, laneFor, readRivalAt, say, type Rival, type RivalPlan, type RivalRecord } from "./rival";

// What Slink does on his own night: see nights/showdown.ts for the night itself. Four visits with a trick each, and a
// last one with all five. For that he is as big as a boss: a bar of his own, too much for a bale, and deaf to a dog.
// He has a fifth of his health for each trick, and one blow never takes more than the trick he is at.

/** The raids he comes with before the last one, from 0, and how much of his usual health he has each time. */
export const VISITS: readonly number[] = [2, 4, 6, 8];
const VIGOUR: readonly number[] = [0.6, 0.75, 0.9, 1];

export const GRAND = {
  /** His health in the last raid, a fifth of it to a trick. */
  hp: 8000,
  /** How far he jumps back between one trick and the next, in squares. */
  back: 1.8,
};

// ---- Before the night ----

/** The order for his tricks tonight. Whatever would suit the player's habits comes late, the best of them last of all, and the rest are by lot. */
export function actsFor(level: Level, record: RivalRecord | null, seed: number): Rival[] {
  const box = { seed: fork(seed, 0x736873) };
  const habits = habitsIn(record).reverse();
  const rest = RIVAL_PLANS.filter((p) => !habits.some((h) => h.plan === p));
  const order: RivalPlan[] = [];
  while (rest.length) order.push(...rest.splice(Math.floor(next(box) * rest.length), 1));
  const who = habits.find((h) => h.plan === "bucket")?.who;
  return [...order, ...habits.map((h) => h.plan)].map((plan) => ({ plan, row: laneFor(level, record, plan, box), ...(plan === "bucket" && who && { who }) }));
}

/** Makes sense of an order that was kept: each of his tricks once, or it is none. */
export function readActs(x: unknown): Rival[] | undefined {
  const acts = Array.isArray(x) ? x.map(readRivalAt) : [];
  return acts.length === RIVAL_PLANS.length && RIVAL_PLANS.every((p) => acts.some((a) => a?.plan === p)) ? (acts as Rival[]) : undefined;
}

/** His night with that order. Any other night is left as it was. */
export const acted = (level: Level, acts: readonly Rival[] | undefined): Level => (level.showdown && acts ? { ...level, showdown: acts } : level);

/** The raids of his night with him in them. The last already has him, as its boss. */
export function showdownPlan(level: Level, plan: Wave[]): Wave[] {
  if (!level.showdown) return plan;
  return plan.map((w, i) => {
    const visit = VISITS.indexOf(i);
    if (visit < 0) return w;
    return { big: true, spawns: [...w.spawns, { at: sec(2), kind: "slink" as const, row: level.showdown![visit].row }].sort((a, b) => a.at - b.at) };
  });
}

// ---- In the yard ----

/** He comes out of the hedge, unless he is still out there from the last time. Then he is sent for again in a moment. */
export function comeToShowdown(g: Game, row: number) {
  if (g.raiders.some((r) => r.kind === "slink")) {
    g.queue.push({ at: g.waveClock + sec(2), kind: "slink", row });
    g.queue.sort((a, b) => a.at - b.at);
    return;
  }
  const acts = g.level.showdown!;
  const visit = VISITS.indexOf(g.wave - 1);
  if (visit >= 0) {
    const r = comeWith(g, row, acts[visit].plan);
    r.hp = r.maxHp = Math.round(r.hp * VIGOUR[visit]);
    return;
  }
  const r = comeWith(g, row, acts[0].plan);
  r.hp = r.maxHp = GRAND.hp;
  r.grand = 0;
}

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
