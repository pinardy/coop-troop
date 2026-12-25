import type { Bird, FlockId, Game, Level, Who } from "../core/types";
import { credit } from "../core/doings";
import { CLEAR_TICKS, THROWS } from "../core/numbers";
import { dropCorn } from "../core/corn";
import { wake } from "../core/yard";
import { burn } from "../birds/ember";
import { COLS, HZ, NOWHERE, fogFrom, lanesOf, sec } from "../core/grid";
import { RAIDERS } from "../raiders/raiders";
import type { Shares } from "./shares";

// What only two can do. Either may give the other corn. And when one of them uses a chicken's power, the other has
// a few seconds to answer it with one: if they do, both powers go off as they would have, and something more does
// besides. What that is goes by the two chickens, whichever of them was first.
//
// Whoever tapped is the one who has used a power, whoever's corn the chicken was bought with, so one player alone
// can never make both halves of it.

export interface Team {
  /** The power that is waiting to be answered: who used it, on which chicken, where she stood, and ticks left. */
  call: { who: Who; id: number; kind: FlockId; row: number; col: number; left: number } | null;
  /** Ticks before there can be another joint move. A power used before then is only a power. */
  rest: number;
  /** Joint moves made so far, and the corn each has given the other. */
  done: number;
  given: [number, number];
  /** Who has done what of all there is to do on a night with more to it, once anybody has: see shares.ts. */
  did?: Shares;
}

export type JointId = "wing" | "volley" | "chorus" | "toffee" | "wall" | "supper";

export const JOINTS: Record<JointId, { name: string; line: string }> = {
  wing: { name: "Wing in wing", line: "Every thrower throws half as fast again for ten seconds." },
  volley: { name: "Henhouse volley", line: "Four big eggs down every lane, straight from the henhouse." },
  chorus: { name: "Dawn chorus", line: "Every raider is crowed back up the lane, and the fog is gone." },
  toffee: { name: "Hot toffee", line: "Every raider is scorched, and stuck in it for six seconds." },
  wall: { name: "Closed ranks", line: "Everyone is mended, and nothing can hurt them for four seconds." },
  supper: { name: "Shared supper", line: "Three more cobs of corn, and you both get all of it." },
};

/** How long a power waits to be answered: long enough to read who is waiting, find a bolt that is lit, and tap it. */
export const CALL_TICKS = 6 * HZ;
/** And how long it is from one joint move to the first power that can begin another. */
export const JOINT_REST = 40 * HZ;
/** What one tap gives, or one more moment of holding on. */
export const GIFT = 25;

const RALLIED = 10 * HZ;
const EGGS = 4;
const EGG = 60;
const TOFFEE = 60;
const STUCK = 6 * HZ;
const SHOVE = 2;
const DAZE = 1.6;
/** What is left of a chorus each time the same raider hears a crow, as with one rooster by himself. */
const USED_TO = 0.75;
const BANDAGE = 150;
const SAFE = 4 * HZ;
const COBS = 3;

/** Whether the two of a night for two can do any of it. In a versus night they are not on the same side, and a boss rush is timed, so it has nothing that would leave an old time behind. */
export const teamsUp = (level: Level) => !!level.pair && !level.versus && !level.rush;
export const newTeam = (): Team => ({ call: null, rest: 0, done: 0, given: [0, 0] });

// ---- Giving corn ----

/** Hands over some of the corn that is uppermost to the other player. Not in a yard that is standing still. */
export function give(g: Game, n: number): boolean {
  if (!g.team || !g.mate || g.status !== "playing" || g.offer || g.pedlar?.offer) return false;
  if (!Number.isInteger(n) || n <= 0 || n > g.corn) return false;
  g.corn -= n;
  g.mate.corn += n;
  g.team.given[g.who] += n;
  g.events.push({ type: "give", who: g.who, n });
  return true;
}

// ---- The joint move ----

const CROWS: readonly FlockId[] = ["rusty", "dot"];
const GUARDS: readonly FlockId[] = ["tom", "dolly"];

/** What two chickens do together. The order they come in makes no difference. */
export function jointOf(a: FlockId, b: FlockId): JointId {
  const one = (p: (k: FlockId) => boolean, q: (k: FlockId) => boolean) => (p(a) && q(b)) || (p(b) && q(a));
  if (a === "goldie" && b === "goldie") return "supper";
  if (one((k) => k === "clover", (k) => k === "ember")) return "toffee";
  if (one((k) => GUARDS.includes(k), (k) => k === "flo")) return "wall";
  if (CROWS.includes(a) && CROWS.includes(b)) return "chorus";
  return THROWS[a] && THROWS[b] ? "volley" : "wing";
}

/** A power has gone off. It answers the one that was waiting, if that was the other player's, or else it waits for an answer itself. */
export function usedPower(g: Game, b: Bird) {
  const t = g.team;
  if (!t || t.rest > 0) return;
  const c = t.call;
  if (!c || c.who === g.who) {
    t.call = { who: g.who, id: b.id, kind: b.kind, row: b.row, col: b.col, left: CALL_TICKS };
    // Another of the same player's only takes the place of the first, and is not called out again.
    if (!c) g.events.push({ type: "call", who: g.who, row: b.row, col: b.col });
    return;
  }
  t.call = null;
  t.rest = JOINT_REST;
  t.done++;
  const joint = jointOf(c.kind, b.kind);
  g.events.push({ type: "joint", joint, row: b.row, col: b.col, with: { row: c.row, col: c.col } });
  together(g, joint, b, c);
}

/** One tick of a power's waiting, and of the rest between two joint moves. */
export function teamStep(t: Team) {
  if (t.rest > 0) t.rest--;
  if (t.call && --t.call.left <= 0) t.call = null;
}

/** The chickens whose power could still answer the one that is waiting, whoever's they are. */
export const answers = (g: Game): Bird[] => {
  const left = g.team?.call?.left;
  return left ? g.birds.filter((b) => b.rank && b.hp > 0 && b.power < left && b.fury <= 0 && b.proof <= 0) : [];
};

/** `b` answered and `a` called. She may have gone since, but what is done is put down to them both. */
function together(g: Game, joint: JointId, b: Bird, a: { id: number; kind: FlockId; row: number; col: number }) {
  const out = g.raiders.filter((r) => r.hp > 0 && r.x < COLS + 0.4);
  const seen = out.filter((r) => !r.under && r.kind !== "magpie");
  switch (joint) {
    case "wing":
      for (const o of g.birds) if (THROWS[o.kind]) o.rally = Math.max(o.rally, RALLIED);
      break;
    case "volley":
      // One behind another from inside the henhouse, so that they come out by themselves, and at both sides of it where it has two.
      for (const row of g.ends ? lanesOf(g.level) : lanesOf({})) for (let i = 0; i < EGGS; i++) {
        const by = i % 2 ? a : b;
        g.shots.push({ id: g.nextId++, kind: "egg", row, x: -0.4 - i * 0.7, dmg: EGG, hit: [], lob: null, from: by.id, thrower: by.kind });
      }
      break;
    case "chorus":
      for (const r of out) {
        if (r.kind === "magpie") r.fleeing = true;
        else wake(g, r, SHOVE, DAZE, RAIDERS[r.kind].give * Math.pow(USED_TO, r.heard++));
      }
      if (fogFrom(g.level) < NOWHERE) {
        g.clear = g.clear.map((n) => Math.max(n, CLEAR_TICKS));
        g.events.push({ type: "clear", rows: g.clear.map((_, row) => row) });
      }
      break;
    case "toffee":
      for (const r of seen) r.slow = r.thick = Math.max(r.slow, r.thick, STUCK);
      burn(g, b, seen, TOFFEE);
      break;
    case "wall":
      for (const o of g.birds) {
        if (o.kind === "pepper" || o.hp <= 0) continue;
        o.proof = Math.max(o.proof, SAFE);
        const n = Math.min(BANDAGE, o.maxHp - o.hp);
        if (n <= 0) continue;
        o.hp += n;
        credit(g, a.kind === "flo" ? a : b, "helped", n);
        g.events.push({ type: "mend", row: o.row, col: o.col, big: true });
      }
      break;
    case "supper":
      for (let i = 0; i < COBS; i++) {
        const by = i % 2 ? a : b;
        const { row, col } = i % 2 ? a : b;
        dropCorn(g, col + 0.5, row + 0.35, row + 0.72 + i * 0.05, (0.35 - i * 0.3) / HZ, -2.4 / HZ, by);
      }
      break;
  }
}

/** The seconds left on a power that is waiting, as they are counted down. */
export const callLeft = (t: Team) => Math.ceil((t.call?.left ?? 0) / sec(1));
