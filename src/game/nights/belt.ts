import type { FlockId, Game, OwnBelt } from "../core/types";
import { HZ, sec } from "../core/grid";
import { weighted } from "../core/rng";
import { putDown } from "../core/undo";
import { THROWS } from "../core/numbers";
import { groundFor } from "../core/ground";

// A night when cards come along a belt instead of being bought. The belt is fair on purpose: with no
// corn to save up, a run of bad cards would be a night lost to nothing the player did.

/** How fast a card slides, in cards a second. */
export const BELT_SLIDE = 1.6;
/** The first few cards come quickly, so there is something to do at once. */
const OPENING = 3;
const OPENING_EVERY = 1.2;
/** The first cards that must throw, and the most in a row after that which may not. */
const THROWERS_FIRST = 2;
const DRY_SPELL = 2;
/** The most of any one card that does not throw that may wait on the belt at once. */
const ALIKE = 2;

const throws = (k: FlockId) => !!THROWS[k];

/** What the next card is. */
function nextCard(g: Game): FlockId {
  const deal = g.level.belt!.deal;
  const recent = g.dealt.slice(-DRY_SPELL);
  const must = g.dealt.length < THROWERS_FIRST || (recent.length === DRY_SPELL && !recent.some(throws));
  const open: Partial<Record<FlockId, number>> = {};
  for (const k of Object.keys(deal) as FlockId[]) {
    // Corn buys nothing here, so Goldie would only be in the way.
    if (k === "goldie") continue;
    if (!throws(k) && (must || g.belt!.filter((c) => c.kind === k).length >= ALIKE)) continue;
    open[k] = deal[k];
  }
  return weighted(g, open);
}

/** Puts a card on at the far end of the belt, and never on top of the one before. */
export function dealCard(g: Game, kind: FlockId) {
  const last = g.belt![g.belt!.length - 1]?.x ?? 0;
  g.belt!.push({ id: g.nextId++, kind, x: Math.max(g.level.belt!.holds, last + 1) });
}

// With two playing there are two belts, and each player has the run of their own. One between them would be a race to
// it, and the better card would go to whoever had the quicker thumb.

export const newOwnBelt = (): OwnBelt => ({ cards: [], clock: 0, dealt: [] });

/** Puts a belt uppermost, and returns the one that was. */
export function changeBelt(g: Game, to: OwnBelt): OwnBelt {
  const was = { cards: g.belt!, clock: g.beltClock, dealt: g.dealt };
  g.belt = to.cards;
  g.beltClock = to.clock;
  g.dealt = to.dealt;
  return was;
}

/** One tick of the belt, or of both. Only called on a night that has one. */
export function beltStep(g: Game) {
  oneBelt(g);
  const { mate } = g;
  if (!mate?.belt) return;
  mate.belt = changeBelt(g, mate.belt);
  oneBelt(g, g.who ? 0 : 1);
  mate.belt = changeBelt(g, mate.belt);
}

function oneBelt(g: Game, who = g.who) {
  const belt = g.belt!;
  const { every, holds } = g.level.belt!;
  // A full belt waits, clock and all, so letting it back up is never the quicker way to more cards.
  // In a yard of eggs nothing is dealt: the cards come out of the eggs.
  if (every > 0 && belt.length < holds && --g.beltClock <= 0) {
    const kind = nextCard(g);
    dealCard(g, kind);
    g.dealt.push(kind);
    g.beltClock = sec(g.dealt.length < OPENING ? OPENING_EVERY : every);
    g.events.push({ type: "deal", kind, ...(g.mate && { who }) });
  }
  for (let i = 0; i < belt.length; i++) belt[i].x = Math.max(i, belt[i].x - BELT_SLIDE / HZ);
}

/** Sets a card's bird down, free. The card leaves the belt and the ones behind it slide up. */
export function placeFromBelt(g: Game, id: number, row: number, col: number): boolean {
  const i = g.belt ? g.belt.findIndex((c) => c.id === id) : -1;
  if (g.status !== "playing" || i < 0) return false;
  const { kind } = g.belt![i];
  if (groundFor(g, kind, row, col)) return false;
  g.belt!.splice(i, 1);
  putDown(g, kind, row, col, 0, { id, at: i });
  return true;
}
