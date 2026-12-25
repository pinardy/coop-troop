import type { Game, Level, RaiderId, Spawn, Wave } from "../core/types";
import { HZ, PADDOCK, sec } from "../core/grid";
import { between, fork, weighted } from "../core/rng";
import { RAIDERS } from "../raiders/raiders";
import { swollen } from "./swell";

// The sixth lane, and the gate at the end of it. It is a strip of paddock along the foot of the yard, over a low fence,
// with a bale and a door into the henhouse of its own. The gate there is shut to begin with. A few times in a night it
// starts to rattle, and ten seconds later it is open, and stays so until a raid or two has come down the paddock as well.
// For corn it can be barred, and then whoever was coming that way goes home. Each bar costs more than the last, so there
// is a lane to be held in the end, or a good deal of corn to be found.
//
// Who comes by the gate is worked out with the rest of the night, on the ends of the raids it is open for. So the tab, the
// eyes in the hedge and the bar at the foot of the yard all know of them, and barring it takes them out of all of those.

export interface GateRule {
  /** The raids it is open for, as the first and the last of them, from 1. They come in order, with a raid or more between. */
  opens: readonly (readonly [from: number, to: number])[];
  /** How big a raid comes by it, the first time it is open and the last. */
  size: readonly [first: number, last: number];
  /** Who comes that way, by weight, and the time it is open, from 1, that each is first seen. */
  pool: Partial<Record<RaiderId, readonly [weight: number, from: number]>>;
  /** What the first bar costs. */
  bar: number;
}

export interface Gate {
  open: boolean;
  /** Which of the times it opens is next, or is now, from 0. */
  n: number;
  /** Ticks until it opens, once it has started to rattle, and 0 before that. */
  t: number;
  /** There is a bar across it, which will hold the once. */
  barred: boolean;
  /** Bars that have been paid for. */
  bars: number;
}

/** Seconds it rattles for before it opens. */
export const RATTLE = 10;
/** It is not pulled to on anybody: they have to be this far in, in squares. */
const CLEAR = 8.2;
/** Which of the things worked out from a night's seed this is. */
const PARTY = 0x67617465;

export const newGate = (_level: Level): Gate => ({ open: false, n: 0, t: 0, barred: false, bars: 0 });

/** The raids it is open for next, or just now, or null when it has been open for the last time. */
export const nextOpening = (g: Game): readonly [from: number, to: number] | null => (g.gate && g.level.gate!.opens[g.gate.n]) || null;

/** Works out who comes by the gate, and adds them to the raids they come with. `seed` is what the rest of the night was worked out from. */
export function withGate(level: Level, plan: Wave[], seed: number): Wave[] {
  const rule = level.gate;
  if (!rule) return plan;
  const box = { seed: fork(seed, PARTY) };
  const out = [...plan];
  rule.opens.forEach(([from, to], n) => {
    const [first, last] = rule.size;
    const size = first + (last - first) * (rule.opens.length > 1 ? n / (rule.opens.length - 1) : 1);
    for (let wave = from; wave <= to; wave++) {
      if (!out[wave - 1]) continue;
      // Nobody can come by it before it is open.
      const party = partyOf(rule, n + 1, swollen(level, wave - 1, size), box, wave === from ? RATTLE + 0.6 : 1);
      out[wave - 1] = { ...out[wave - 1], spawns: [...out[wave - 1].spawns, ...party].sort((a, b) => a.at - b.at) };
    }
  });
  return out;
}

function partyOf({ pool }: GateRule, n: number, size: number, box: { seed: number }, start: number): Spawn[] {
  const kinds = (Object.keys(pool) as RaiderId[]).filter((k) => pool[k]![1] <= n);
  const odds = Object.fromEntries(kinds.map((k) => [k, pool[k]![0]]));
  const out: Spawn[] = [];
  let left = size;
  let at = start;
  while (left >= 0.95) {
    const drawn = weighted(box, odds) as RaiderId;
    const kind = RAIDERS[drawn].weight <= left + 0.3 ? drawn : "fox";
    left -= RAIDERS[kind].weight;
    out.push({ at: sec(at), kind, row: PADDOCK });
    at += between(box, 0.9, 2.1);
  }
  return out;
}

/** What a bar costs now, on the fives like everything else: the second is twice the first, and the third three times. There is only so much wood about. */
export const barPrice = (g: Game): number => Math.round((g.level.gate!.bar * (g.gate!.bars + 1) * (g.level.price ?? 1)) / 5) * 5;

/** Why the gate cannot be barred, or "" when it can. */
export function whyNotBar(g: Game): "" | "over" | "open" | "barred" | "done" | "corn" {
  if (g.status !== "playing" || !g.gate) return "over";
  if (g.gate.open) return "open";
  if (g.gate.barred) return "barred";
  if (!nextOpening(g)) return "done";
  return g.corn < barPrice(g) ? "corn" : "";
}

const byTheGate = (s: Spawn) => s.row === PADDOCK;

/** Puts a bar across the gate. It holds the next time it would have opened, and those who were coming by it do not come. */
export function barGate(g: Game): boolean {
  if (whyNotBar(g)) return false;
  g.corn -= barPrice(g);
  const [from, to] = nextOpening(g)!;
  g.gate!.barred = true;
  g.gate!.bars++;
  g.plan = g.plan.map((w, i) => (i + 1 >= from && i + 1 <= to ? { ...w, spawns: w.spawns.filter((s) => !byTheGate(s)) } : w));
  g.queue = g.queue.filter((s) => !byTheGate(s));
  g.events.push({ type: "gate", what: "bar", row: PADDOCK });
  return true;
}

/** Seconds until it opens, or until it would if it were not barred, once it has started to rattle; and 0 before that. */
export const gateIn = (g: Game) => (g.gate ? Math.ceil(g.gate.t / HZ) : 0);

/** Once a tick, before the waves. */
export function gateStep(g: Game) {
  const gate = g.gate!;
  const now = nextOpening(g);
  if (!now) return;
  const [from, to] = now;
  const say = (what: "rattle" | "open" | "shut" | "held") => g.events.push({ type: "gate", what, row: PADDOCK });
  if (gate.open) {
    // Sent for so soon that the next lot are here already, it has not been shut in between.
    const after = g.level.gate!.opens[gate.n + 1];
    if (after && g.wave >= after[0]) return void gate.n++;
    // Behind the last of them, once they are all well in.
    if (g.wave < to || g.queue.some(byTheGate) || g.raiders.some((r) => r.row === PADDOCK && r.x > CLEAR)) return;
    gate.open = false;
    gate.n++;
    return say("shut");
  }
  if (g.wave < from) return;
  if (!gate.t) {
    gate.t = sec(RATTLE);
    return say("rattle");
  }
  if (--gate.t) return;
  if (gate.barred) {
    // They have found it barred. That is one bar gone.
    gate.barred = false;
    gate.n++;
    return say("held");
  }
  gate.open = true;
  say("open");
}
