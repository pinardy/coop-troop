import type { FlockId, Game, RaiderId, ToolId, Who } from "../core/types";
import { FLOCK_ORDER } from "../birds/flock";
import { act, as, sitAs, type Act } from "./pair";
import { SHARE_ORDER, calledBy } from "./shares";
import { step } from "../core/engine";
import { ACT_ORDER } from "../raiders/acts";
import { MARK_ORDER } from "../raiders/marks";
import { TOOL_ORDER } from "../nights/tools";
import { TRICK_ORDER } from "../nights/dog";
import { FRIEND_ORDER } from "../nights/friend";
import { POCKET_ORDER } from "../nights/pocket";
import { AIR_ORDER, airLeft, readAir } from "../nights/vane";
import { wonSum } from "../nights/won";
import { aimSum } from "../nights/aims";
import { feteSum } from "../nights/fete";
import { cartSum } from "../nights/cartway";
import { visitorSum } from "../nights/visitor";
import { duoSum } from "../nights/duo";
import { BARGAIN_ORDER, type BargainId } from "../nights/pedlar";

// Two devices playing one yard. Each runs the whole of it, and all that passes between them is what the players
// did: the yard plays out the same way from the same seed and the same taps. Time is cut into short turns.
// What is done in one turn takes effect two turns later on both devices, which is time for it to get across, and
// neither device starts a turn until it has heard what the other did for it.

/** Pausing and speed are the pair's, so they go by turns like everything else. */
export type Cmd = Act | { k: "pause"; on: boolean } | { k: "speed"; n: number };

export type LockMessage =
  /** What this player did, for turn n. */
  | { k: "t"; s: number; n: number; a: Cmd[] }
  /** A fingerprint of the yard before turn n, from the guest. */
  | { k: "sum"; s: number; n: number; h: number }
  /** The whole yard as the host has it before turn n, for when the two have come apart. */
  | { k: "yard"; s: number; n: number; g: unknown; paused: boolean; speed: number };

/** Ticks to a turn, and how many turns ahead a player's doings are sent. */
export const TURN = 6;
const AHEAD = 2;
/** How often the two compare, and how many turns are kept to be played over again. */
const COMPARE = 10;
const KEEP = 60;

/** Those whose heads down, tails up and tails off are all there is to tell one yard from another by for a while. */
const SUMMERS: readonly RaiderId[] = ["lizard", "goat", "percival"];

/** Where everyone is and how they are, boiled down to a number. */
export function fingerprint(g: Game): number {
  return as(g, 0, () => {
    let h = g.tick | 0;
    const mix = (n: number) => { h = (Math.imul(h, 31) + Math.round(n * 64)) | 0; };
    mix(g.corn);
    mix(g.mate?.corn ?? 0);
    mix(g.seed / 64);
    mix(g.gold);
    for (const b of g.birds) { mix(b.id); mix(b.hp); mix(b.cd); mix(b.rank); mix(b.power); if (b.legs) mix(b.legs); if (b.balm) mix(b.balm); if (b.sun) mix(b.sun); }
    for (const t of g.trots ?? []) { mix(t.bird.id); mix(t.bird.row * 9 + t.bird.col); mix(t.t); }
    for (const r of g.raiders) { mix(r.id); mix(r.x); mix(r.hp); mix(r.row); if (r.mark) mix(MARK_ORDER.indexOf(r.mark) + (r.spent ? 9 : 1)); if (r.haul) mix((r.haul.bird ?? r.haul.tool)!.id); }
    for (const { round } of g.raiders) if (round) mix(round === "going" ? 2 : 1);
    for (const { wade: w } of g.raiders) if (w) for (const n of [w.row * 9 + w.col, w.wings, ...w.over]) mix(n);
    for (const { half: f } of g.raiders) if (f) for (const n of [f.turn, f.next, f.at, f.on, f.was, f.to]) mix(n);
    for (const r of g.raiders) if (SUMMERS.includes(r.kind)) { mix(r.windup); mix(r.shift); mix(r.roar); }
    for (const { with: w } of g.raiders) if (w) for (const n of [ACT_ORDER.indexOf(w.act), w.id, +w.lead, w.t, w.at ?? -1, w.sat ?? -1]) mix(n);
    if (g.dog) { mix(g.dog.x); mix(g.dog.at); mix(g.dog.row); mix(g.dog.rest); mix(TRICK_ORDER.indexOf(g.dog.trick!)); }
    if (g.friend) for (const n of [FRIEND_ORDER.indexOf(g.friend.id), g.friend.x, g.friend.at, g.friend.row, g.friend.t, g.friend.rest, g.friend.prey, g.friend.n]) mix(n);
    if (g.barrow) { mix(g.barrow.at); mix(g.barrow.want); mix(g.barrow.rest); }
    mix(g.shots.length);
    mix(g.drops.length);
    mix(g.boons.length);
    if (g.team) for (const n of [g.team.rest, g.team.done, ...g.team.given, g.team.call ? g.team.call.id * 2 + g.team.call.who : -1, g.team.call?.left ?? 0]) mix(n);
    for (const k of SHARE_ORDER) for (const n of g.team?.did?.[k] ?? []) mix(n);
    if (g.belt) for (const b of [{ cards: g.belt, clock: g.beltClock }, ...(g.mate?.belt ? [g.mate.belt] : [])]) {
      mix(b.clock);
      for (const c of b.cards) { mix(c.id); mix(c.x); mix(FLOCK_ORDER.indexOf(c.kind)); }
    }
    if (g.level.storm) for (const n of [g.stormClock, ...(g.wet ?? []), -1, ...g.mud.flat()]) mix(n);
    mix(g.marks?.down ?? 0);
    for (const t of g.kit?.out ?? []) { mix(t.id); mix(t.hp); mix(t.way); }
    if (g.harvest) {
      const { stalks, fires, clock, seed, shown } = g.harvest;
      mix(clock);
      mix(seed / 64);
      for (const [row, col] of stalks) mix(row * 9 + col);
      for (const f of fires) { mix(f.row * 9 + f.col); mix(f.t); }
      for (const n of shown) mix(n);
    }
    if (g.aim) for (const n of aimSum(g.aim)) mix(n);
    if (g.gate) for (const n of [+g.gate.open, g.gate.n, g.gate.t, +g.gate.barred, g.gate.bars]) mix(n);
    if (g.flood) for (const n of [g.flood.seed / 64, g.flood.clock, ...g.flood.under, 7, ...g.flood.coming]) mix(n);
    if (g.heat) mix(g.heat.shade);
    for (const r of g.raiders) if (r.sip) mix(r.sip);
    if (g.weather) for (const n of [g.weather.seed / 64, g.weather.n, g.weather.t, g.weather.wave]) mix(n);
    if (g.visitor) for (const n of visitorSum(g.visitor)) mix(n);
    if (g.siege) {
      for (const d of g.siege.dens) mix(d.hp);
      mix(g.siege.trips);
      for (const id of g.siege.tired) mix(id);
      for (const { bird: b, cd } of g.siege.out) { mix(b.id); mix(b.hp); mix(b.col); mix(cd); }
    }
    if (g.ends) { mix(+g.ends.round); for (const n of calledBy(g)) mix(n); for (const s of g.shots) if (s.over) mix(s.x); }
    if (g.duo) for (const n of duoSum(g.duo)) mix(n);
    if (g.fete) for (const n of feteSum(g)) mix(n);
    if (g.cart) for (const n of cartSum(g)) mix(n);
    if (g.lead) for (const n of [g.lead.corn, g.lead.clock, g.lead.sent]) mix(n);
    if (g.run) for (const n of [g.run.n, g.run.best, g.run.paid]) mix(n);
    if (g.pocket) for (const n of [POCKET_ORDER.indexOf(g.pocket.id), g.pocket.used, g.pocket.had ?? 0, g.pocket.fly?.at ?? -1]) mix(n);
    if (g.pocket?.turned) for (const n of [AIR_ORDER.indexOf(g.pocket.turned.to), airLeft(g)]) mix(n);
    if (g.won) for (const n of wonSum(g)) mix(n);
    if (g.pedlar) {
      const { seed, wave, t, turn, offer, struck } = g.pedlar;
      for (const n of [seed / 64, wave, t, turn, ...(offer ?? []).map((id) => BARGAIN_ORDER.indexOf(id)), -1]) mix(n);
      for (const s of struck) { mix(BARGAIN_ORDER.indexOf(s.id)); mix(s.left); }
    }
    return h;
  });
}

/** Whether something from the other device can be done to a yard at all. Whether it may be is for the yard to say. */
const sound = (c: unknown): c is Cmd => {
  if (!c || typeof c !== "object") return false;
  const o = c as Record<string, unknown>;
  const whole = (...keys: string[]) => keys.every((k) => Number.isInteger(o[k]));
  switch (o.k) {
    case "place": return FLOCK_ORDER.includes(o.bird as FlockId) && whole("row", "col");
    case "promote": return (o.rank === 1 || o.rank === 2) && whole("row", "col");
    case "tool": return TOOL_ORDER.includes(o.tool as ToolId) && whole("row", "col");
    case "card": return whole("id", "row", "col");
    case "shoo": case "gild": case "power": case "turn": return whole("row", "col");
    case "trot": case "pass": return whole("row", "col", "toRow", "toCol");
    case "rebuild": case "dog": case "post": return whole("row");
    case "wave": return whole("n");
    case "bargain": return o.id === null || BARGAIN_ORDER.includes(o.id as BargainId);
    case "give": return whole("n") && (o.n as number) > 0;
    case "sally": return whole("id") && (o.home === undefined || typeof o.home === "boolean");
    case "pocket": return (o.row === undefined || whole("row")) && (o.to === undefined || !!readAir(o.to)) && (o.id === undefined || whole("id"));
    case "clear": return typeof o.all === "boolean";
    default: return true;
  }
};

export class Lockstep {
  turn = 0;
  paused = false;
  speed = 1;
  /** Ticks gone of the turn under way. */
  private sub = 0;
  private mine: Cmd[] = [];
  private sent: [Map<number, Cmd[]>, Map<number, Cmd[]>] = [new Map(), new Map()];
  private sums = new Map<number, number>();
  private resend = false;
  private fresh: Extract<LockMessage, { k: "yard" }> | null = null;
  /** Times the yard has had to be sent over whole. */
  mended = 0;

  constructor(readonly g: Game, readonly me: Who, readonly s: number, private send: (m: LockMessage) => void) {
    for (let n = 0; n < AHEAD; n++) for (const box of this.sent) box.set(n, []);
  }

  /** Something this player has done. */
  queue(c: Cmd) {
    this.mine.push(c);
  }

  receive(m: LockMessage) {
    if (m.s !== this.s) return;
    if (m.k === "t") this.sent[this.me ? 0 : 1].set(m.n, Array.isArray(m.a) ? m.a.filter(sound) : []);
    else if (m.k === "sum") {
      // Only the host answers, and only for a turn it has been through itself. The guest is never far enough ahead for it not to have been.
      if (this.me !== 0) return;
      if (!this.sums.has(m.n)) this.sums.set(-m.n, m.h);
      else if (this.sums.get(m.n) !== m.h) this.resend = true;
    } else if (this.me === 1) this.fresh = m;
  }

  /** One tick, with `run` called if the yard moves in it. "waiting" is when the other device has not been heard from. */
  tick(run: () => void): "ran" | "held" | "waiting" {
    if (this.sub === 0) {
      if (this.fresh && this.fresh.n <= this.turn) this.takeOver();
      if (!this.sent[0].has(this.turn) || !this.sent[1].has(this.turn)) return "waiting";
      this.begin();
    }
    this.sub++;
    if (!this.paused) run();
    const ran = !this.paused;
    if (this.sub === TURN) {
      this.sub = 0;
      this.turn++;
    }
    return ran ? "ran" : "held";
  }

  private begin() {
    const n = this.turn;
    if (this.resend) {
      this.resend = false;
      this.mended++;
      this.send({ k: "yard", s: this.s, n, g: wholeYard(this.g), paused: this.paused, speed: this.speed });
    }
    if (n % COMPARE === 0 && n > 0) {
      const h = fingerprint(this.g);
      if (this.me === 1) this.send({ k: "sum", s: this.s, n, h });
      else {
        this.sums.set(n, h);
        // The guest's came first.
        if (this.sums.has(-n) && this.sums.get(-n) !== h) this.resend = true;
        this.sums.delete(-n);
        this.sums.delete(n - COMPARE * 5);
      }
    }
    const a = this.mine;
    this.mine = [];
    this.sent[this.me].set(n + AHEAD, a);
    this.send({ k: "t", s: this.s, n: n + AHEAD, a });
    this.obey(n);
    for (const box of this.sent) box.delete(n - KEEP);
  }

  /** Does what both players did for a turn: always the host's first. */
  private obey(n: number) {
    for (const who of [0, 1] as const) for (const c of this.sent[who].get(n) ?? []) {
      if (c.k === "pause") this.paused = !!c.on;
      else if (c.k === "speed") this.speed = c.n === 2 ? 2 : 1;
      // Nothing is done to a yard that is standing still.
      else if (!this.paused) act(this.g, c, who);
    }
  }

  /** Puts the host's yard in place of this one, and plays it up to where this one had got to. */
  private takeOver() {
    const m = this.fresh!;
    this.fresh = null;
    if (this.turn - m.n > KEEP - AHEAD) return;
    const { g } = this;
    if (!moveIn(g, m.g, this.me)) return;
    this.paused = m.paused;
    this.speed = m.speed;
    for (let n = m.n; n < this.turn; n++) {
      this.obey(n);
      if (!this.paused) for (let i = 0; i < TURN; i++) as(g, 0, () => step(g));
    }
    g.events.length = 0;
    this.mended++;
  }
}

/** The whole yard as plain data, to send across or to put away. The level goes without saying: both devices know the night. */
export const wholeYard = (g: Game): unknown => as(g, 0, () => ({ ...g, level: null, events: [] }));

/** Puts a yard that has come as plain data in place of this one. `who` is the player at this device. False, and nothing done, if it is not a yard at all. */
export function moveIn(g: Game, whole: unknown, who: Who): boolean {
  const w = whole as Partial<Game> | null;
  const lists = w && typeof w === "object" ? [w.birds, w.raiders, w.shots, w.drops, w.bales, w.plan, w.queue] : [];
  if (!lists.length || !lists.every(Array.isArray) || !Number.isFinite(w!.tick) || !w!.mate || !w!.recharge || !w!.tally) return false;
  const { level } = g;
  // A copy, since the one that came may be wanted again.
  as(g, 0, () => Object.assign(g, JSON.parse(JSON.stringify(w)), { level, who: 0, events: [] }));
  // Whoever is along to help is there in place of the other, so one that is not in that yard is not in this.
  // And nobody is still on her way across this one if she never set off in that.
  for (const k of ["dog", "friend", "trots", "won"] as const) if (!w![k]) delete g[k];
  sitAs(g, who);
  return true;
}
