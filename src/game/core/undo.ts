import type { Bird, FlockId, Game, Put } from "./types";
import { HZ } from "../nights/levels";
import { forget } from "./doings";
import { isStalk } from "../nights/harvest";
import { undoTool } from "../nights/tools";
import { settle } from "./yard";

// Taking back a chicken put down by mistake. For a few seconds she can go as if she had never come: all her
// corn, her card ready again, and nothing said about her in the tally. After that there is only Shoo.

/** How long there is to think better of it, in ticks. */
export const UNDO_TICKS = 3 * HZ;

/** Stands a bird the player has picked on her square, and remembers her in case she is taken back. */
export function putDown(g: Game, kind: FlockId, row: number, col: number, paid: number, card?: Put["card"]) {
  const corn = isStalk(g, row, col);
  const { id } = settle(g, kind, row, col, paid);
  g.tally.calls[kind] = (g.tally.calls[kind] ?? 0) + 1;
  if (g.who) (g.tally.guest ??= {})[kind] = (g.tally.guest[kind] ?? 0) + 1;
  // Pepper is off before anyone could change their mind.
  g.put[g.who] = kind === "pepper" ? null : { id, tick: g.tick, ...(card && { card }), ...(corn && { corn }) };
}

/** Too late for this bird: she has been bitten, promoted or given a golden cob, or has done the one big thing she does. */
export function spoil(g: Game, id: number) {
  if (g.put[0]?.id === id) g.put[0] = null;
  if (g.put[1]?.id === id) g.put[1] = null;
}

/** Ticks left to take back the last bird this player put down, or 0 when it is too late or there is none. */
export function undoLeft(g: Game): number {
  const p = g.put[g.who];
  if (g.status !== "playing" || !p || ![...g.birds, ...(g.kit?.out ?? [])].some((b) => b.id === p.id)) return 0;
  return Math.max(0, UNDO_TICKS - (g.tick - p.tick));
}

/** Takes back the last bird this player put down, as if she had never been there. */
export function undo(g: Game): boolean {
  if (!undoLeft(g)) return false;
  const { id, card, corn } = g.put[g.who]!;
  const b = g.birds.find((o) => o.id === id) as Bird;
  g.put[g.who] = null;
  // The corn she trod down stands up again, or an acre of it could be had flat for nothing.
  const on = corn && [...g.birds, ...(g.kit?.out ?? [])].find((o) => o.id === id);
  if (on) g.harvest?.stalks.push([on.row, on.col]);
  // It may have been a tool.
  if (!b) return undoTool(g, id);
  g.birds.splice(g.birds.indexOf(b), 1);
  // What she has in the air goes with her, or she could be put down and taken back all night for the eggs.
  g.shots = g.shots.filter((s) => s.from !== id);
  g.corn += b.paid;
  g.recharge[b.kind] = 0;
  g.tally.placed--;
  forget(g, b);
  if (g.who && g.tally.guest?.[b.kind]) g.tally.guest[b.kind]!--;
  if (!--g.tally.calls[b.kind]!) {
    // Nobody of her kind has been called out after all.
    delete g.tally.calls[b.kind];
    g.tally.used = g.tally.used.filter((k) => k !== b.kind);
  }
  // Back where it was. The cards behind move along, and one that no longer fits waits at the hatch.
  if (card && g.belt) {
    g.belt.splice(Math.min(card.at, g.belt.length), 0, { id: card.id, kind: b.kind, x: card.at });
    g.belt.forEach((c, i) => (c.x = Math.max(c.x, i)));
  }
  g.events.push({ type: "undo", row: b.row, col: b.col, back: b.paid });
  return true;
}
