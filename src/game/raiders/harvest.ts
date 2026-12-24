import type { Bird, Game, Raider, Tool } from "../core/types";
import { credit } from "../core/doings";
import { refundOf } from "../core/engine";
import { spoil } from "../core/undo";
import { ENTRY, THROWS, birdAt, groundFor, isMud } from "../core/yard";
import { tinTakes } from "../birds/helpers";
import { COLS, HZ, ROWS, isWater, sec } from "../nights/levels";
import { toolRefund } from "../nights/tools";
import { RAIDERS } from "./raiders";

// Who comes at harvest: the raccoon, who takes things, and Tusker, the wild boar, who runs at them.
// Their health, pace and bite are in raiders.ts with everyone else's.

export const RACCOON = {
  /** Seconds it tugs at something before it has it, which is time to do something about it. */
  tug: 1,
  /** How near a tool in a lane beside has to be, in squares, before it steps over for it, and how near a chicken there may be to where it would step. */
  over: 2.5,
  clear: 0.9,
  /** How much of its pace it has with its paws full, and how far past the edge of the grass it is away with it. */
  laden: 0.8,
  away: 0.6,
};

export const TUSKER = {
  /** How far down the lane he has to be before he charges, so all of him is out of the hedge to be seen. */
  out: 8.5,
  /** Seconds from there to the first time he paws the ground, and from one time to the next, not counting any he spends getting over a charge. */
  first: 1,
  every: 8,
  /** And after a crow has put him off, which only makes him wait. */
  again: 1.5,
  /** Ticks he paws the ground before he goes: the warning. */
  paw: 110,
  /** Squares a second he charges at, how many he covers, and how many with honey on his feet. */
  pace: 5.5,
  run: 4.5,
  honeyed: 1.6,
  /** The run-up he wants: with less room than this he backs off up the lane for it first, at so many squares a second. */
  room: 2,
  back: 1.1,
  /** No charge ends nearer the henhouse than this. Nearer than `last` he has no more need of them, and just walks. */
  floor: 2,
  last: 3,
  /** What Tom takes for standing in front of one. */
  butt: 700,
  /** Seconds he reels after running into Tom, a fence or mud or being tripped by honey, and seconds he stands blowing after running into anybody else. */
  reel: 3.5,
  puff: 2.75,
  /** How much more everything does to him in that time. */
  soft: 1.5,
};

/** What a raccoon has hold of: a chicken or a tool, just as it was when it was picked up. */
export interface Haul {
  bird?: Bird;
  tool?: Tool;
}

/** One tick of what wears off, whatever else is happening to them: Tusker gets over it. */
export function harvestStep(r: Raider) {
  if (r.kind === "tusker" && r.shift > 0) r.shift--;
}

// ---- The raccoon ----

const nose = (r: Raider, o: { row: number; col: number }) => (o.row === r.row ? r.x - (o.col + 0.5) : 99);
const inReach = (r: Raider, o: { row: number; col: number }) => nose(r, o) < 0.42 && nose(r, o) > -0.35;

/** The nearest tool still ahead of it, in its own lane or one beside. */
function wanted(g: Game, r: Raider): Tool | null {
  let best: Tool | null = null;
  const far = (t: Tool) => r.x - t.col + Math.abs(t.row - r.row);
  for (const t of g.kit?.out ?? []) {
    if (t.hp <= 0 || Math.abs(t.row - r.row) > 1 || r.x - (t.col + 0.5) <= -0.35) continue;
    if (!best || far(t) < far(best)) best = t;
  }
  return best;
}

/** Steps into the lane beside for a tool there, once it is near enough. Not on top of a chicken, and not away from a Dolly it is making for. */
function stepOver(g: Game, r: Raider) {
  const t = wanted(g, r);
  if (!t || t.row === r.row || r.x - (t.col + 0.5) > RACCOON.over) return;
  if (g.birds.some((b) => (b.row === t.row && Math.abs(nose({ ...r, row: t.row }, b)) < RACCOON.clear) || (b.kind === "dolly" && nose(r, b) < 99 && nose(r, b) > 0))) return;
  r.row = t.row;
}

/** What it has come to that it can lift: a tool, or any chicken but Tom, who is too heavy, one nothing can hurt, or a Shelly who is dug in. */
function atPaw(g: Game, r: Raider): Haul | null {
  const tool = g.kit?.out.find((t) => t.hp > 0 && inReach(r, t));
  if (tool) return { tool };
  const bird = g.birds.filter((b) => b.hp > 0 && inReach(r, b) && !(b.kind === "shelly" && b.armed)).reduce<Bird | null>((a, b) => (!a || b.col > a.col ? b : a), null);
  // A Pepper is alight, and it has more sense.
  return bird && bird.kind !== "tom" && bird.kind !== "pepper" && !bird.proof ? { bird } : null;
}

/**
 * A raccoon's own business, each tick it is free to move: it takes the first thing it comes to that it can lift, going
 * a lane out of its way if that is a tool, and carries it off the way it came. Returns true while it is tugging at
 * something or on its way home. The rest of the time it walks, and Tom it has to bite, like anyone else.
 */
export function raccoon(g: Game, r: Raider, stuck: number): boolean {
  // Seen off this very tick, it goes no further: where it is now is where things fall.
  if (r.hp <= 0) return true;
  if (r.fleeing) {
    r.eating = false;
    delete r.slip;
    const step = (RAIDERS.raccoon.speed * (r.haul ? RACCOON.laden : 1.5) * stuck * (isMud(g, r.row, Math.floor(r.x)) ? 0.5 : 1)) / HZ;
    r.x += step;
    r.stride += step * 14;
    if (r.x > ENTRY + RACCOON.away) r.fled = true;
    return true;
  }
  // On ice it has no say in where it goes.
  if (r.slip) return false;
  stepOver(g, r);
  const take = atPaw(g, r);
  if (!take) return false;
  const it = (take.tool ?? take.bird)!;
  // As good as at a meal, so no Dolly calls it away from it.
  r.eating = true;
  spoil(g, it.id);
  it.hurt = Math.max(it.hurt, 3);
  if (++r.windup < (RACCOON.tug * HZ) / stuck) return true;
  r.windup = 0;
  const from: { id: number }[] = take.tool ? g.kit!.out : g.birds;
  from.splice(from.indexOf(it), 1);
  r.haul = take;
  r.fleeing = true;
  g.events.push({ type: "lift", row: it.row, col: it.col });
  return true;
}

/** It lets go of what it has, which stands where it falls if the square will take it. If not, half its corn comes back to whoever spent it. */
export function letGo(g: Game, r: Raider) {
  const { bird, tool } = r.haul ?? {};
  const it = tool ?? bird;
  delete r.haul;
  if (!it) return;
  const { row } = r;
  const col = Math.max(0, Math.min(COLS - 1, Math.floor(r.x)));
  // Nothing but a chicken goes on the rail.
  if (!groundFor(g, bird?.kind ?? "goldie", row, col) && !(tool && g.barrow?.col === col)) {
    Object.assign(it, { row, col, hurt: 0 });
    if (tool) {
      // The paths may have crossed on the way, and there is no lane past the last.
      if (row + tool.way < 0 || row + tool.way >= ROWS) tool.way = tool.way > 0 ? -1 : 1;
      g.kit!.out.push(tool);
    } else g.birds.push(bird!);
    g.events.push({ type: "letGo", row, col });
    return;
  }
  const back = tool ? toolRefund(g, tool) : refundOf(bird!, g);
  if (g.mate && it.by !== g.who) g.mate.corn += back;
  else g.corn += back;
  g.tally.refund += back;
  g.events.push({ type: "shoo", row, col, back });
}

/** A crow, or anything else that makes it jump, has it drop what it is carrying and go home without. */
export function startle(g: Game, r: Raider) {
  if (r.haul) letGo(g, r);
}

/** A raccoon has left the yard, or been seen off in it: what it had is lost, or falls. */
export function haulEnds(g: Game, r: Raider) {
  if (!r.haul) return;
  if (!r.fled) return letGo(g, r);
  const { bird } = r.haul;
  if (bird) {
    g.tally.lost++;
    if (THROWS[bird.kind]) g.tally.eaten[bird.row]++;
  }
  delete r.haul;
  g.events.push({ type: "madeOff", row: r.row, x: r.x });
}

// ---- Tusker ----

type Stop = { x: number; into: "tom" | "fence" | "mud" | "bird"; bird?: Bird; tool?: Tool };

/** The first thing ahead of him that would stop a charge, and where he would be when it did. */
function ahead(g: Game, r: Raider): Stop | null {
  let at: Stop | null = null;
  const nearer = (x: number) => !at || x > at.x;
  for (const [row, col] of g.mud) if (row === r.row && col + 1 <= r.x + 1e-6 && nearer(col + 1)) at = { x: col + 1, into: "mud" };
  for (const t of g.kit?.out ?? []) if (t.kind === "fence" && nose(r, t) < 99 && nose(r, t) > -0.35 && nearer(t.col + 0.9)) at = { x: t.col + 0.9, into: "fence", tool: t };
  for (const b of g.birds) {
    // An armed Shelly does not stop him. She goes off under him instead.
    if (b.row !== r.row || nose(r, b) <= -0.35 || (b.kind === "shelly" && b.armed) || !nearer(b.col + 0.9)) continue;
    at = { x: b.col + 0.9, into: b.kind === "tom" ? "tom" : "bird", bird: b };
  }
  return at;
}

/** Tusker at full tilt, when he hears nothing and nobody can shove him. */
export const charging = (r: Raider) => r.kind === "tusker" && r.landAt !== null;

function reel(g: Game, r: Raider, into: "tom" | "fence" | "mud" | "honey") {
  r.shift = sec(TUSKER.reel);
  g.events.push({ type: "crash", row: r.row, x: r.x, into });
}

/** He runs into a chicken: back she goes a square, and whoever is right behind her budges up. If there is nowhere for the last of them to go, she is trampled. */
function shove(g: Game, b: Bird) {
  const { row, col } = b;
  const line = [b];
  for (let next; (next = birdAt(g, row, line[line.length - 1].col - 1)); ) line.push(next);
  const last = line[line.length - 1];
  // Not off the grass, nor anywhere that one of them could not have been put.
  const room = last.col > 0 && !groundFor(g, last.kind, row, last.col - 1);
  if (room) for (const o of line) {
    o.col--;
    spoil(g, o.id);
  } else if (!b.proof) b.hp = 0;
  spoil(g, b.id);
  b.hurt = 8;
  g.events.push({ type: "shove", row, col, back: room });
}

/** What comes of the end of a charge. */
function meets(g: Game, r: Raider, at: Stop) {
  if (at.into === "bird") {
    r.shift = sec(TUSKER.puff);
    return shove(g, at.bird!);
  }
  if (at.tool) at.tool.hp = 0;
  if (at.bird) {
    if (!at.bird.proof) at.bird.hp -= tinTakes(at.bird, TUSKER.butt);
    at.bird.hurt = 8;
    spoil(g, at.bird.id);
    credit(g, at.bird, "helped");
  }
  reel(g, r, at.into);
}

/**
 * Tusker's own business, each tick he is free to move: backing off for a run-up, pawing the ground, then charging down
 * his lane until something stops him, and reeling if it was Tom, a fence, mud or the honey on his feet. Returns true
 * while he is at any of it, when he neither walks nor bites. A crow while he paws the ground puts him off for a moment.
 */
export function tusker(g: Game, r: Raider, stuck: number): boolean {
  if (r.hp <= 0) return false;
  if (r.shift > 0) {
    r.eating = false;
    return true;
  }
  if (r.landAt !== null) {
    // Looked at every tick, because something may be put in his way while he runs.
    const at = ahead(g, r);
    const to = Math.max(at?.x ?? 0, r.landAt);
    r.x = Math.min(r.x, Math.max(to, r.x - TUSKER.pace / HZ));
    r.stride += 0.6;
    // Tall corn he runs through goes flat. That is the harvest ground's to do: call it here with r.row and Math.floor(r.x).
    if (r.x > to) return true;
    r.landAt = null;
    if (at && r.x <= at.x) meets(g, r, at);
    else if (r.slow > 0) reel(g, r, "honey");
    return true;
  }
  if (r.windup === 0) {
    if (r.x > TUSKER.out) return false;
    if (r.roar > 0) r.roar--;
    if (r.roar > 0 || r.slip || r.x < TUSKER.last || isWater(g.level, r.row)) return false;
    // Far enough back to get up speed, and out of the mud, unless that is back in the hedge.
    if ((r.x - (ahead(g, r)?.x ?? 0) < TUSKER.room || isMud(g, r.row, Math.floor(r.x))) && r.x < TUSKER.out - 0.05) {
      r.eating = false;
      r.x += (TUSKER.back * stuck) / HZ;
      r.stride -= (TUSKER.back * stuck * 14) / HZ;
      return true;
    }
    r.roar = sec(TUSKER.every);
  }
  r.eating = false;
  if (++r.windup < TUSKER.paw) return true;
  r.windup = 0;
  r.landAt = Math.max(TUSKER.floor, r.x - (r.slow > 0 ? TUSKER.honeyed : TUSKER.run));
  g.events.push({ type: "charge", row: r.row, x: r.x });
  return true;
}
