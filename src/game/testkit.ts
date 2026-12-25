import { expect } from "vitest";
import {
  HZ, LEVELS, Lockstep, as, birdAt, boundFor, botStep, makeRaider, newGame, place, sitAs, step,
  type Act, type Bird, type BotOptions, type Cmd, type FlockId, type Game, type Level, type LockMessage, type Raider, type RaiderId, type Who,
} from "./index";

// What the tests share.

/** A yard where nothing happens unless the test makes it: no raids, and no corn from the sky. */
export const QUIET: Level = { ...LEVELS[0], id: 99, startCorn: 5000, sky: 0, lull: 99999, challenge: undefined };
export const yard = (over: Partial<Level> = {}) => newGame({ ...QUIET, ...over }, 1);

export function raider(g: Game, kind: RaiderId, row: number, x: number, over: Partial<Raider> = {}): Raider {
  const r = Object.assign(makeRaider(g, kind, row, x), over);
  g.raiders.push(r);
  return r;
}

/** Calls a bird out whether or not her card is ready. */
export function put(g: Game, kind: FlockId, row: number, col: number): Bird {
  g.recharge[kind] = 0;
  expect(place(g, kind, row, col)).toBe(true);
  return birdAt(g, row, col)!;
}

/** So many ticks, or as many as it takes for `each` to say true. Says whether it did. */
export function ticks(g: Game, n: number, each?: () => unknown): boolean {
  for (let i = 0; i < n && g.status === "playing"; i++) {
    step(g);
    if (each?.() === true) return true;
  }
  return false;
}
export const run = (g: Game, seconds: number, each?: () => unknown) => ticks(g, seconds * HZ, each);

/** Plays a night to its end, or for forty minutes, with `each` called before every tick. */
export function playOut(g: Game, each?: (g: Game) => void): Game {
  while (g.status === "playing" && g.tick < 40 * 60 * HZ) {
    each?.(g);
    step(g);
  }
  return g;
}

/** What the stand-in player would do to a yard just now, as taps. It is played on a copy. */
function wants(g: Game, hand: readonly FlockId[]): Act[] {
  const copy = { ...structuredClone({ ...g, level: null }), level: g.level, tick: 0 } as Game;
  const before = new Set(copy.birds.map((b) => b.id));
  botStep(copy, hand, { early: false });
  const out: Act[] = copy.birds.filter((b) => !before.has(b.id)).map((b) => ({ k: "place", bird: b.kind, row: b.row, col: b.col }));
  for (const d of g.drops) if (d.landed) out.push({ k: "corn", x: d.x, y: d.y, r: 0.3 });
  return out;
}

/** The same on a night with something else to do besides: everything the stand-in player sees to there, as the taps it would take. */
export function allWants(g: Game, hand: readonly FlockId[], opts: BotOptions = {}): Act[] {
  // The clock is kept near enough, as a can of oil waits on it.
  const copy = { ...structuredClone({ ...g, level: null }), level: g.level, tick: g.tick - (g.tick % 60) } as Game;
  const before = new Set([...copy.birds, ...(copy.siege?.out ?? []).map((s) => s.bird)].map((b) => b.id));
  botStep(copy, hand, { early: false, ...opts });
  const out: Act[] = [];
  const cards = (g.belt ?? []).filter((c) => !copy.belt!.some((o) => o.id === c.id));
  for (const { id, kind, row, col } of copy.birds) if (!before.has(id)) out.push(g.belt ? { k: "card", id: cards.shift()!.id, row, col } : { k: "place", bird: kind, row, col });
  const [a, b] = [g.aim, copy.aim];
  if (a?.kind === "chicks" && b?.kind === "chicks" && a.post !== b.post) out.push({ k: "post", row: b.post });
  if (a?.kind === "lantern" && b?.kind === "lantern" && a.cans !== b.cans) out.push({ k: "oil" });
  if (a?.kind === "basket" && b?.kind === "basket" && a.home !== b.home) out.push({ k: "basket" });
  if (g.gate && g.gate.bars !== copy.gate!.bars) out.push({ k: "bar" });
  for (const { bird } of copy.siege?.out ?? []) if (!g.siege!.out.some((s) => s.bird.id === bird.id)) out.push({ k: "sally", id: bird.id, home: false });
  if (g.barrow && copy.barrow && boundFor(g.barrow) !== boundFor(copy.barrow)) out.push({ k: "wheel", row: boundFor(copy.barrow) });
  for (const t of (copy.trots ?? []).slice(g.trots?.length ?? 0)) out.push({ k: "trot", row: t.row, col: t.col, toRow: t.bird.row, toCol: t.bird.col });
  for (const d of g.drops) if (d.landed) out.push({ k: "corn", x: d.x, y: d.y, r: 0.3 });
  return out;
}

/** What each of two players does at a given tick. */
type Ideas = (g: Game, who: Who, now: number) => Cmd[];
export const botIdeas = (hands: readonly [FlockId[], FlockId[]]): Ideas => (g, who, now) => (now % 20 ? [] : wants(g, hands[who]));

/** Two devices, and a line between them that is `late` ticks slow and can be held up, when what is sent waits, or cut, when it is lost. */
export class Two {
  now = 0;
  line: "good" | "held" | "cut" = "good";
  waited = 0;
  seats: Lockstep[];
  private post: { at: number; to: Who; m: LockMessage }[] = [];

  constructor(readonly late: number, games: [Game, Game], private ideas: Ideas) {
    // Each device sees the yard as its own player.
    this.seats = games.map((g, i) => {
      sitAs(g, i as Who);
      return new Lockstep(g, i as Who, 5, (m) => this.line !== "cut" && this.post.push({ at: this.now + late, to: (1 - i) as Who, m: JSON.parse(JSON.stringify(m)) }));
    });
  }

  private tick(s: Lockstep) {
    return s.tick(() => as(s.g, 0, () => step(s.g)));
  }

  run(seconds: number, each?: (a: Lockstep, b: Lockstep, now: number) => void) {
    for (const end = this.now + seconds * HZ; this.now < end; this.now++) {
      if (this.line === "good") for (let i = 0; i < this.post.length; i++) if (this.post[i].at <= this.now) this.seats[this.post[i].to].receive(this.post.splice(i--, 1)[0].m);
      this.seats.forEach((s, i) => {
        if (this.line === "good") for (const c of this.ideas(s.g, i as Who, this.now)) s.queue(c);
        if (this.tick(s) === "waiting") this.waited++;
      });
      each?.(this.seats[0], this.seats[1], this.now);
    }
  }

  /** Lets whichever is behind catch up, and sees that they agree. */
  expectSame() {
    const [a, b] = this.seats;
    for (const p of this.post.splice(0)) this.seats[p.to].receive(p.m);
    for (const [x, y] of [[a, b], [b, a]]) while (x.g.tick < y.g.tick) if (this.tick(x) === "waiting") break;
    expect(a.g.tick).toBe(b.g.tick);
    expect(fingerprintOf(a)).toBe(fingerprintOf(b));
    expect(a.mended + b.mended).toBe(0);
  }
}
const fingerprintOf = (s: Lockstep) => JSON.stringify(as(s.g, 0, () => ({ ...s.g, events: [] })));
