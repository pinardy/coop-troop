import type { Bird, FlockId, Game, Level, Raider, Spawn, Wave } from "../core/types";
import { dropCorn } from "../core/corn";
import { credit, spoil, type Doer } from "../core/doings";
import { COLS, HZ, sec } from "../core/grid";
import { groundFor } from "../core/ground";
import { BLAST, THROWS, USED_TO } from "../core/numbers";
import { fork } from "../core/rng";
import { modsFor, refundOf } from "../core/stats";
import { hurt, wake } from "../core/yard";
import { isStubborn } from "../raiders/basics";
import { RAIDERS } from "../raiders/raiders";
import { makeWave, seedFor } from "./plan";

// The dens in the hedge, and going out to knock them down.
//
// The raids on such a night have no last one. They come from three dens at the ends of three of the lanes, more of them
// each time, and go on coming until all three are down. What is thrown never gets that far. So a chicken who is standing
// in a lane with a den can be sent up it: she leaves her square, pecks at whatever she meets, has a go at the den until
// she has had enough, and comes home to get her breath back.
//
// While she is out she is not one of the yard's birds at all, but is kept here. So nothing that goes by who stands on a
// square ever finds her: she cannot be shooed, promoted, given a cob or stood next to until she is back. Raiders do
// find her, as the engine asks for her by `outThere`.

export interface SiegeRule {
  /** The lanes that have a den at the end of them. */
  dens: readonly number[];
  /** What each takes before it is down. */
  hp: number;
  /** How big a raid comes out of each one, on top of the wave, at the first wave and at the one numbered `waves`. After that it goes on growing. */
  from: number;
  to: number;
  /** They have builders in: a den let alone is built back up, as far as the last piece that came off it. */
  mends?: true;
}

export interface Den {
  row: number;
  hp: number;
  /** Ticks since anybody laid a beak on it, and ticks it will go on burning for. */
  calm: number;
  burn: number;
  /** Ticks to the next nip from whoever is at home. */
  nip: number;
}

/** A chicken who is out. Her own `col` is where she has got to, and not a whole number. */
export interface Sally {
  bird: Bird;
  /** The square she left, along her lane. */
  from: number;
  doing: "out" | "home";
  /** Ticks to her next peck, and to the next time she does whatever else it is she does out there. */
  cd: number;
  knack: number;
}

export interface Siege {
  dens: Den[];
  out: Sally[];
  /** Those who have been out and are getting their breath back, by number. */
  tired: number[];
  /** How often anybody has been sent. */
  trips: number;
  /** What the raids out of the dens are worked out from. */
  seed: number;
}

export const SIEGE = {
  /** How many may be out at once, and how many of two players' between them. */
  most: 3,
  mostOfTwo: 4,
  /** She comes home with this share of her health left, and does not go with less than that. */
  spent: 0.35,
  fit: 0.6,
  /** Seconds it takes her to get all of it back, on her square. */
  rest: 60,
  /** How far up her lane she stops, by the middle of her, and how near a raider has to be for her to stop for it. */
  door: 8.68,
  reach: 0.55,
  /** She is this much quicker going home. */
  hurry: 1.5,
  /** Whoever is in the den nips the first at the door: how hard, and every so many seconds. */
  nip: 10,
  nipEvery: 0.5,
  /** Seconds a den is let alone before it is worked on, and that a whole piece of it then takes. */
  calm: 12,
  mend: 20,
  /** Seconds a den burns after Ember has been at it, and what that takes off it in a second. */
  burn: 8,
  scorch: 14,
  /** What going off at the door does to it, for a Pepper and for a Shelly. */
  pepper: 260,
  shelly: 170,
  /** The cobs that are found under it. */
  hoard: 4,
};
/** The pieces a den comes apart in. */
export const DEN_PIECES = 4;

/** How a chicken goes about it out there: squares a second, what a peck does and how often, and what the bubble says of her. */
export interface Knack {
  pace: number;
  peck: number;
  every: number;
  line: string;
}
/** Anybody there is nothing special to say of. */
const PLAIN: Knack = { pace: 1.5, peck: 20, every: 0.5, line: "Will have a go" };
const KNACKS: Partial<Record<FlockId, Knack>> = {
  goldie: { pace: 1.4, peck: 7, every: 0.8, line: "No use at all" },
  henrietta: { pace: 1.5, peck: 24, every: 0.5, line: "Fair, but no Tom" },
  tom: { pace: 0.65, peck: 13, every: 0.8, line: "Slow. Hard to stop" },
  shelly: { pace: 1.2, peck: 0, every: 1, line: "Goes off out there" },
  pip: { pace: 2.3, peck: 16, every: 0.25, line: "Quick. Soon home" },
  clover: { pace: 1.4, peck: 18, every: 0.5, line: "Sticks their feet" },
  puddles: { pace: 1.2, peck: 24, every: 0.5, line: "Fair, but she waddles" },
  rusty: { pace: 1.6, peck: 16, every: 0.6, line: "Crows them back in" },
  ziggy: { pace: 1.6, peck: 20, every: 0.5, line: "Pricks all he meets" },
  duke: { pace: 1.3, peck: 95, every: 1.1, line: "Kicks, very hard" },
  dot: { pace: 1.3, peck: 20, every: 0.5, line: "Fair, in any light" },
  ember: { pace: 1.3, peck: 14, every: 0.6, line: "Leaves it on fire" },
  flo: { pace: 1.5, peck: 8, every: 0.6, line: "Mends whoever is out" },
  maggie: { pace: 1.4, peck: 20, every: 0.5, line: "Minds no bucket" },
  dolly: { pace: 1.1, peck: 10, every: 0.7, line: "Can take some knocks" },
  fidget: { pace: 2.6, peck: 14, every: 0.4, line: "There and back, fast" },
};
export const knackOf = (kind: FlockId): Knack => KNACKS[kind] ?? PLAIN;

/** How far Rusty's crow carries up his own lane, how far it sends them, how long they stand there, and seconds to the next. */
const CROW = { reach: 2.6, push: 1.5, daze: 1.3, every: 3.5 };
/** How often Flo sees to somebody, and what share of her health that is. */
const DAB = { every: 2, share: 0.1 };
/** How far Duke's boot sends whoever is on the end of it. */
const KICK = 0.8;
/** How far off a den a blast still reaches it, by the middle of its door. */
const DOOR_X = 9.4;

// ---- The dens ----

export const denAt = (g: Game, row: number): Den | undefined => g.siege?.dens.find((d) => d.row === row);
/** The den in a lane that is still up. */
export const denUp = (g: Game, row: number): Den | undefined => g.siege?.dens.find((d) => d.row === row && d.hp > 0);
export const densLeft = (g: Game) => g.siege!.dens.filter((d) => d.hp > 0).length;
/** The pieces still standing of a den, from four down to none. */
export const piecesOf = (level: Level, d: Den) => Math.max(0, Math.ceil((d.hp / level.siege!.hp) * DEN_PIECES - 1e-9));
/** Whether somebody is putting a den back together just now. */
export const isBuilding = (g: Game, d: Den) =>
  !!g.level.siege!.mends && d.hp > 0 && d.burn <= 0 && d.calm >= sec(SIEGE.calm) && d.hp < (g.level.siege!.hp * piecesOf(g.level, d)) / DEN_PIECES;

/** Past the last wave there would have been, each raid is this much bigger again than the night had been working up to. */
const LATE = 0.22;
const late = (level: Level, i: number, to: number) => to * (1 + LATE * Math.max(0, i - level.waves + 1));

/** Who comes out of the dens that are up, with wave `i` (from 0). */
function fromDens(level: Level, i: number, rows: readonly number[], seed: number): Spawn[] {
  const { from, to } = level.siege!;
  const own: Level = { ...level, from, to: late(level, i, to), bigEvery: 999, meet: undefined };
  return rows.flatMap((row) => makeWave(own, i, { seed: fork(seed, i * 8 + row) }).spawns.map((s) => ({ ...s, row })));
}
const together = (w: Wave, more: readonly Spawn[]): Wave => ({ ...w, spawns: [...w.spawns, ...more].sort((a, b) => a.at - b.at) });

/** Which of the things worked out from a night's seed this is. */
const DENS = 0x64656e;

/** Puts the dens in the hedge, and what comes out of them into the plan. */
export function newSiege(g: Game): Siege {
  const { level } = g;
  const { dens, hp } = level.siege!;
  const seed = fork(seedFor(level, g.seed), DENS);
  g.plan = g.plan.map((w, i) => together(w, fromDens(level, i, dens, seed)));
  return { dens: dens.map((row) => ({ row, hp, calm: 0, burn: 0, nip: 0 })), out: [], tired: [], trips: 0, seed };
}

/** There is always another wave, for as long as there is a den. None comes down a lane whose den is gone. */
function lookAhead(g: Game, s: Siege) {
  while (g.plan.length < g.wave + 3) {
    const i = g.plan.length;
    const wave = makeWave({ ...g.level, to: late(g.level, i, g.level.to) }, i, { seed: fork(s.seed, i * 8 + 7) });
    const gone = s.dens.filter((d) => d.hp <= 0).map((d) => d.row);
    g.plan.push(together({ ...wave, spawns: wave.spawns.filter((o) => !gone.includes(o.row)) }, fromDens(g.level, i, s.dens.filter((d) => d.hp > 0).map((d) => d.row), s.seed)));
  }
}

/** Takes a piece out of a den. */
export function hitDen(g: Game, d: Den, dmg: number, by?: Doer) {
  if (d.hp <= 0 || !(dmg > 0)) return;
  const was = piecesOf(g.level, d);
  credit(g, by, "dealt", Math.min(d.hp, dmg));
  d.hp = Math.max(0, d.hp - dmg);
  d.calm = 0;
  if (d.hp <= 0) return fall(g, d);
  const left = piecesOf(g.level, d);
  if (left < was) g.events.push({ type: "denPiece", row: d.row, left });
}

/** One of them is down. Nobody else comes by it, and there is corn under it. */
function fall(g: Game, d: Den) {
  d.burn = 0;
  const elsewhere = <T extends { row: number }>(list: T[]) => list.filter((s) => s.row !== d.row);
  g.queue = elsewhere(g.queue);
  g.plan = g.plan.map((w, i) => (i < g.wave ? w : { ...w, spawns: elsewhere(w.spawns) }));
  for (let i = 0; i < SIEGE.hoard; i++) dropCorn(g, COLS - 0.5, d.row + 0.3, d.row + 0.62 + (i % 2) * 0.16, (-0.35 - i * 0.42) / HZ, -2.4 / HZ);
  g.events.push({ type: "denDown", row: d.row, left: densLeft(g) });
}

/** Something has gone off: whatever den is near enough feels it. `half` is how far it reached. */
export function blastDens(g: Game, row: number, x: number, half: number, rows: number, by: Doer) {
  for (const d of g.siege!.dens) {
    if (Math.abs(d.row - row) > rows || DOOR_X - x > half) continue;
    hitDen(g, d, (by.kind === "shelly" ? SIEGE.shelly : SIEGE.pepper) * modsFor(g, by.kind).dmg, by);
  }
}

// ---- Going out ----

export const mostOut = (level: Level) => (level.pair ? SIEGE.mostOfTwo : SIEGE.most);
/** Why a chicken cannot be sent out, or "" when she can. */
export type NoSally = "" | "over" | "lane" | "pepper" | "digging" | "tired" | "busy" | "full";
export function whyNotSally(g: Game, b: Bird): NoSally {
  if (!g.siege || g.status !== "playing" || b.hp <= 0) return "over";
  if (!denUp(g, b.row)) return "lane";
  if (b.kind === "pepper") return "pepper";
  if (b.kind === "shelly" && !b.armed) return "digging";
  if (b.fury > 0) return "busy";
  if (b.hp < b.maxHp * SIEGE.fit) return "tired";
  return g.siege.out.length >= mostOut(g.level) ? "full" : "";
}

/** The chickens raiders may meet up the lanes. On the way home they are past caring, and so are the raiders. */
export const outThere = (g: Game): Bird[] => (g.siege?.out.length ? g.siege.out.filter((s) => s.doing === "out").map((s) => s.bird) : []);
export const sallyOf = (g: Game, id: number): Sally | undefined => g.siege?.out.find((s) => s.bird.id === id);
/** Whoever is out and can still be called back, by the square she left or the one she has got to. */
export const outAt = (g: Game, row: number, col: number): Sally | undefined => {
  const going = g.siege?.out.filter((s) => s.bird.row === row && s.doing === "out");
  return going?.find((s) => s.from === col) ?? going?.find((s) => Math.round(s.bird.col) === col);
};

/**
 * Sends a chicken up her lane, or calls home one who is out. `home` is which of the two was meant, if it was said: two
 * players may both have sent her at once, and the second is not to have her turn round.
 */
export function sally(g: Game, id: number, home?: boolean): boolean {
  if (!g.siege || g.status !== "playing") return false;
  const already = sallyOf(g, id);
  if (home !== undefined && home !== !!already) return false;
  if (already) return callHome(g, already);
  const b = g.birds.find((o) => o.id === id);
  if (!b || whyNotSally(g, b)) return false;
  g.birds.splice(g.birds.indexOf(b), 1);
  // It is too late to say that she was never there.
  spoil(g, b.id);
  b.volley = 0;
  g.siege.tired = g.siege.tired.filter((n) => n !== id);
  g.siege.out.push({ bird: b, from: b.col, doing: "out", cd: 0, knack: 0 });
  g.siege.trips++;
  g.events.push({ type: "sally", row: b.row, col: b.col, kind: b.kind });
  return true;
}

function callHome(g: Game, s: Sally): boolean {
  if (s.doing === "home") return false;
  s.doing = "home";
  g.events.push({ type: "turnBack", row: s.bird.row, col: s.bird.col, kind: s.bird.kind });
  return true;
}

/** Back on her square, or as near to it as there is room. If there is none in the whole lane she goes in, as if she had been shooed. */
function settleHome(g: Game, { bird: b, from }: Sally) {
  const cols = Array.from({ length: COLS }, (_, c) => c).sort((a, c) => Math.abs(a - from) - Math.abs(c - from) || a - c);
  const col = cols.find((c) => !groundFor(g, b.kind, b.row, c));
  if (col === undefined) {
    const back = refundOf(b, g);
    if (g.mate && b.by !== g.who) g.mate.corn += back;
    else g.corn += back;
    g.tally.refund += back;
    g.events.push({ type: "shoo", row: b.row, col: from, back });
    return;
  }
  b.col = col;
  g.birds.push(b);
  if (b.hp < b.maxHp) g.siege!.tired.push(b.id);
  g.events.push({ type: "backHome", row: b.row, col, kind: b.kind });
}

const middle = (b: Bird) => b.col + 0.5;
/** The raiders right in front of her, nearest first. */
const facing = (g: Game, b: Bird, reach: number): Raider[] => g.raiders
  .filter((r) => r.row === b.row && r.hp > 0 && !r.flying && !r.under && !r.fled && r.kind !== "magpie" && r.x - middle(b) < reach && r.x - middle(b) > -0.35)
  .sort((a, c) => a.x - c.x);

/** What she does besides pecking, if she is one who does. */
function special(g: Game, s: Sally, dmg: number) {
  const b = s.bird;
  if (b.kind === "rusty") {
    const near = facing(g, b, CROW.reach);
    if (!near.length) return;
    s.knack = sec(CROW.every);
    b.act = 0;
    credit(g, b, "helped", near.length);
    for (const r of near) wake(g, r, CROW.push, CROW.daze, RAIDERS[r.kind].give * Math.pow(USED_TO, r.heard++));
    g.events.push({ type: "crow", row: b.row, col: b.col });
  }
  if (b.kind === "flo") {
    const worst = outThere(g).filter((o) => o !== b && o.row === b.row && o.hp > 0 && o.hp < o.maxHp).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
    if (!worst) return;
    s.knack = sec(DAB.every);
    b.act = 0;
    const by = Math.min(worst.maxHp - worst.hp, worst.maxHp * DAB.share * dmg);
    worst.hp += by;
    credit(g, b, "helped", by);
    g.events.push({ type: "mend", row: worst.row, col: worst.col });
  }
}

/** A Shelly is out there to go off, at the first thing she comes to. She takes what is round her with her. */
function goOff(g: Game, b: Bird, mods: ReturnType<typeof modsFor>) {
  b.hp = 0;
  const x = middle(b) + 0.4;
  for (const r of g.raiders) if (r.row === b.row && !r.flying && !r.under && Math.abs(r.x - x) <= 1 + mods.reach) hurt(g, r, BLAST * mods.dmg, true, b);
  blastDens(g, b.row, x, 1 + mods.reach, 0, b);
  g.events.push({ type: "blast", row: b.row, x, size: 1 });
}

/** A peck at the nearest of them, or at the den if there is nobody in the way of it. */
function peck(g: Game, s: Sally, near: readonly Raider[], den: Den | undefined, dmg: number, every: number) {
  const b = s.bird;
  s.cd = sec(every);
  b.act = 0;
  if (!near.length) {
    hitDen(g, den!, dmg, b);
    if (b.kind === "ember") den!.burn = den!.hp > 0 ? sec(SIEGE.burn) : 0;
    g.events.push({ type: "jab", row: b.row, x: DOOR_X, kind: b.kind, den: true });
    return;
  }
  for (const r of b.kind === "ziggy" ? near : near.slice(0, 1)) {
    hurt(g, r, dmg, b.kind === "ziggy" || b.kind === "maggie", b);
    if (b.kind === "clover" && !isStubborn(r)) {
      if (r.slow <= 0) credit(g, b, "helped");
      r.slow = sec(5);
    }
    if (b.kind === "duke" && !isStubborn(r)) r.push = Math.max(r.push, KICK * RAIDERS[r.kind].give);
    g.events.push({ type: "jab", row: b.row, x: r.x, kind: b.kind, den: false });
  }
}

/** One tick of a chicken who is out. False once she is not, one way or another. */
function goOn(g: Game, s: Sally): boolean {
  const b = s.bird;
  b.age++;
  b.act++;
  for (const k of ["hurt", "proof", "balm", "rally", "power"] as const) if (b[k] > 0) b[k]--;
  if (b.hp <= 0) {
    g.tally.lost++;
    if (THROWS[b.kind]) g.tally.eaten[b.row]++;
    g.events.push({ type: "birdDown", row: b.row, col: b.col, kind: b.kind });
    return false;
  }
  const knack = knackOf(b.kind);
  if (s.doing === "home") {
    b.col = Math.max(s.from, b.col - (knack.pace * SIEGE.hurry) / HZ);
    if (b.col > s.from) return true;
    settleHome(g, s);
    return false;
  }
  const den = denUp(g, b.row);
  if (!den || b.hp <= b.maxHp * SIEGE.spent) return callHome(g, s);
  const mods = modsFor(g, b.kind, b);
  if (s.cd > 0) s.cd--;
  if (s.knack > 0) s.knack--;
  else special(g, s, mods.dmg);
  const near = facing(g, b, SIEGE.reach);
  const there = middle(b) >= SIEGE.door;
  if (b.kind === "shelly" && (near.length || there)) {
    goOff(g, b, mods);
    return false;
  }
  if (near.length || there) {
    if (s.cd <= 0) peck(g, s, near, den, knack.peck * mods.dmg, knack.every * mods.pace);
  } else b.col = Math.min(SIEGE.door - 0.5, b.col + knack.pace / HZ);
  return true;
}

/** Whoever is in it nips the first at the door, it burns, or it is put back together. */
function atHome(g: Game, d: Den) {
  if (d.hp <= 0) return;
  d.calm++;
  if (d.nip > 0) d.nip--;
  const first = outThere(g).find((b) => b.row === d.row && middle(b) >= SIEGE.door);
  if (first && d.nip <= 0) {
    d.nip = sec(SIEGE.nipEvery);
    if (!first.proof) first.hp -= SIEGE.nip;
    first.hurt = 8;
    if (first.kind === "tom") credit(g, first, "helped");
    g.events.push({ type: "bite", row: d.row, x: middle(first) });
  }
  if (d.burn > 0) {
    d.burn--;
    if (d.burn % 30 === 0) hitDen(g, d, SIEGE.scorch / 2);
  } else if (isBuilding(g, d)) {
    const { hp } = g.level.siege!;
    d.hp = Math.min((hp * piecesOf(g.level, d)) / DEN_PIECES, d.hp + hp / DEN_PIECES / sec(SIEGE.mend));
  }
}

/** Those who are back get their breath, unless somebody is at them. */
function getBreath(g: Game, s: Siege) {
  if (s.tired.length) s.tired = s.tired.filter((id) => {
    const b = g.birds.find((o) => o.id === id);
    if (!b) return false;
    if (b.hurt <= 0) b.hp = Math.min(b.maxHp, b.hp + b.maxHp / sec(SIEGE.rest));
    return b.hp < b.maxHp;
  });
}

/** Once a tick, after everybody has moved. */
export function siegeStep(g: Game) {
  const s = g.siege!;
  if (g.status !== "playing") return;
  // Not filtered in one go, since what one of them does may be to somebody else in the list.
  for (const one of [...s.out]) if (!goOn(g, one)) s.out.splice(s.out.indexOf(one), 1);
  for (const d of s.dens) atHome(g, d);
  getBreath(g, s);
  lookAhead(g, s);
  if (s.dens.some((d) => d.hp > 0)) return;
  g.status = "won";
  g.events.push({ type: "won" });
}
