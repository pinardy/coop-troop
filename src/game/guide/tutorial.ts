import type { Bird, FlockId, Game, Level } from "../core/types";
import { callEarly, collect, collectNear, newGame, place, step } from "../core/engine";
import { FLOCK } from "../birds/flock";
import { promote, whyNotPromote } from "../birds/grow";
import { doPower } from "../birds/powers";
import { HZ } from "../core/grid";
import { birdAt } from "../core/ground";
import { dropCorn } from "../core/corn";
import { makeRaider } from "../raiders/basics";

// The tutorial: a small yard where everything is sent by a script, and nothing moves while something is being
// asked for. It runs on the same engine as any night, but the player can only do what a lesson allows, so there
// is no way to lose it or to be left without the corn for what comes next. What to say, what to point at and
// when a lesson is over are all worked out here, and the screen only shows it.

/** Not one of LEVELS, so that stars, goals, the save and a night left part way through know nothing of it. */
export const TUTORIAL: Level = {
  id: 100, name: "Tutorial", line: "Eight things to do, and nothing to lose.", time: "day",
  startCorn: 125, sky: 0, lull: 24, gap: 24, waves: 1, from: 1, to: 1, bigEvery: 9, pool: { fox: [1, 0] },
};
/** The two cards there are, in the order they stand in the tray. */
export const TUTORIAL_FLOCK: readonly FlockId[] = ["goldie", "henrietta"];

type Part = "corn" | "goldie" | "hen" | "watch" | "choose" | "bale" | "sweep" | "promote" | "send" | "last" | "done";
const NEXT: Record<Part, Part> = {
  corn: "goldie", goldie: "hen", hen: "watch", watch: "choose", choose: "bale", bale: "sweep", sweep: "promote", promote: "send", send: "last",
  last: "done", done: "done",
};
/** Which of the eight lessons each part belongs to, for the row of dots. */
const LESSON: Record<Part, number> = { corn: 0, goldie: 1, hen: 2, watch: 2, choose: 3, bale: 4, sweep: 5, promote: 6, send: 7, last: 7, done: 8 };
export const LESSONS = 8;

export interface Tutorial {
  g: Game;
  part: Part;
  /** The card in hand, and the bird whose promotions are showing. */
  hand: FlockId | null;
  focus: { row: number; col: number } | null;
  /** The first fox's lane, then the two to choose between. None of them is Goldie's. */
  lanes: number[];
  /** Cobs Goldie has still to scratch up. She keeps to the script, or there might be corn for two where there should be corn for one. */
  owed: number;
  /** Ticks the line about the bale has been up. */
  read: number;
}

/** Something to point at. Places on the grass are in cells. */
export type Mark =
  | { k: "corn"; x: number; y: number }
  | { k: "sweep"; from: number; to: number; y: number }
  | { k: "card"; kind: FlockId }
  | { k: "cell"; row: number; col: number }
  | { k: "bale"; row: number }
  | { k: "rank"; n: 1 | 2; row: number; col: number }
  | { k: "early" };

export interface Ask {
  say: string;
  at: Mark[];
}

/** What came of a tap. A wrong one changes nothing, and may get a word of advice. */
export interface Answer {
  ok: boolean;
  say?: string;
}
const YES: Answer = { ok: true };
const no = (say?: string): Answer => ({ ok: false, say });

const HEN = FLOCK.henrietta.cost;
/** Foxes here have been up all night: five eggs see one off, not nine. */
const TIRED = 100;
/** Where the foxes stop and wait for the player: the first, and then the pair. */
const WAIT_ONE = 8.2;
const WAIT_TWO = 7.4;
/** The furthest forward a chicken may go, so that no fox gets to her. */
const FRONT = 4;
/** How long the line about the bale stays up, and how soon a tap may move it on, in ticks. */
const READ = 5 * HZ;
const READ_LEAST = HZ;
/** Later than any wave: these two raiders never come, and while they are owed the night cannot be over. */
const NEVER = 1e9;

export function newTutorial(): Tutorial {
  const g = newGame(TUTORIAL, 5);
  const never = [{ at: NEVER, kind: "fox" as const, row: 0 }, { at: NEVER, kind: "fox" as const, row: 0 }];
  g.plan = [{ big: false, spawns: never }];
  g.wave = 1;
  g.queue = [...never];
  const t: Tutorial = { g, part: "corn", hand: null, focus: null, lanes: [1, 3, 0], owed: 0, read: 0 };
  for (const [x, y] of [[3.4, 2.7], [4.7, 1.75], [5.9, 2.75]]) dropCorn(g, x, y, y, 0, 0).landed = true;
  return t;
}

export const lessonOf = (t: Tutorial) => LESSON[t.part];
export const isOver = (t: Tutorial) => t.part === "done";

const find = (t: Tutorial, kind: FlockId): Bird[] => t.g.birds.filter((b) => b.kind === kind);
const rolling = (t: Tutorial) => t.g.bales.some((b) => b.state === "rolling");
const falling = (t: Tutorial) => t.g.drops.some((d) => !d.landed);
/** The one of the pair's lanes that was left empty. */
const bare = (t: Tutorial) => t.lanes.slice(1).find((row) => !find(t, "henrietta").some((b) => b.row === row)) ?? t.lanes[2];
/** The line about the bale is up, and nothing else is going on. */
export const isReading = (t: Tutorial) => t.part === "bale" && !t.g.raiders.length && !rolling(t);

function fox(t: Tutorial, row: number) {
  t.g.raiders.push({ ...makeRaider(t.g, "fox", row, 9.6), hp: TIRED, maxHp: TIRED });
}

/** How fast the yard goes: 0 while it waits for the player, and quicker than life while there is only walking to watch. */
export function paceOfTutorial(t: Tutorial): number {
  const { raiders } = t.g;
  switch (t.part) {
    case "hen": return raiders.some((r) => r.x > WAIT_ONE) ? 4 : 0;
    case "choose": return raiders.some((r) => r.x > WAIT_TWO) ? 3 : 0;
    case "watch": return 1;
    case "bale": return isReading(t) ? 0 : rolling(t) ? 1 : raiders.length > 1 ? 2 : 5;
    case "sweep": return falling(t) ? 1 : 0;
    case "last": return 1.6;
    default: return 0;
  }
}

/** One tick of it. The yard itself only moves if this part has it moving. */
export function tutorialTick(t: Tutorial) {
  const { g } = t;
  if (paceOfTutorial(t) > 0) {
    for (const b of find(t, "goldie")) b.cd = t.owed ? Math.min(b.cd, 1.7 * HZ) : NEVER;
    for (const r of g.raiders) r.hp = Math.min(r.hp, (r.maxHp = TIRED));
    // Corn waits to be picked up, however long that takes.
    for (const d of g.drops) d.life = Math.max(d.life, 9 * HZ);
    step(g);
    t.owed -= g.events.filter((e) => e.type === "lay").length;
  }
  if (isReading(t)) t.read++;
  if (finished(t)) begin(t, NEXT[t.part]);
}

/** Whether what this part asks for has been done. */
function finished(t: Tutorial): boolean {
  const { g } = t;
  switch (t.part) {
    case "corn": return !g.drops.length;
    case "goldie": return find(t, "goldie").length > 0;
    case "hen": return find(t, "henrietta").length > 0;
    case "watch": return !g.raiders.length && t.owed <= 0 && !falling(t);
    case "choose": return find(t, "henrietta").length > 1;
    case "bale": return t.read >= READ;
    case "sweep": return !g.drops.length;
    case "promote": return g.tally.promoted > 0;
    case "send": return g.called;
    case "last": return g.status === "won";
    case "done": return false;
  }
}

function begin(t: Tutorial, part: Part) {
  const { g } = t;
  t.part = part;
  t.hand = null;
  t.focus = null;
  // Nobody has to wait for a card here, and there is no taking back what a lesson stands on.
  for (const k of TUTORIAL_FLOCK) g.recharge[k] = 0;
  g.put = [null, null];
  if (part === "hen") {
    const home = find(t, "goldie")[0].row;
    t.lanes = [1, 3, 2, 4, 0].filter((row) => row !== home).slice(0, 3);
    fox(t, t.lanes[0]);
  }
  if (part === "watch") t.owed = 2;
  if (part === "choose") for (const row of t.lanes.slice(1)) fox(t, row);
  if (part === "sweep") for (let i = 0; i < 8; i++) dropCorn(g, 2.4 + i * 0.78, -0.4 - (i % 3) * 0.3, 2.56 + (i % 2) * 0.12, 0, 2.6 / HZ);
  if (part === "send") {
    // Now there is a wave to send for, down the two lanes that have a thrower.
    g.plan = [{ big: false, spawns: find(t, "henrietta").map((b, i) => ({ at: i * 40, kind: "fox", row: b.row })) }];
    g.queue = [];
    g.wave = 0;
    g.waveClock = 0;
  }
}

/** The one thing to do now, in under a dozen words, and where to do it. Nothing to point at means there is only watching to do. */
export function askOf(t: Tutorial): Ask {
  const { g, hand, lanes, focus } = t;
  const corn = (): Mark[] => g.drops.filter((d) => d.landed).slice(0, 1).map((d) => ({ k: "corn", x: d.x, y: d.y }));
  switch (t.part) {
    case "corn": return { say: g.tally.corn ? "And the rest of it." : "Corn buys chickens. Tap it to pick it up.", at: corn() };
    case "goldie":
      return hand ? { say: "Put her at the back, by the henhouse.", at: [{ k: "cell", row: 2, col: 0 }] } : { say: "Goldie finds more corn. Tap her card.", at: [{ k: "card", kind: "goldie" }] };
    case "hen":
      return hand
        ? { say: "Put her in the fox's lane. She covers no other.", at: [{ k: "cell", row: lanes[0], col: 2 }] }
        : { say: "A fox, after the eggs. Tap Henrietta's card.", at: [{ k: "card", kind: "henrietta" }] };
    case "watch": return { say: g.drops.length ? "Goldie has found some corn. Pick it up." : "She throws until it goes.", at: corn() };
    case "choose":
      if (g.corn < HEN) return { say: `Two more. Pick up the corn: Henrietta costs ${HEN}.`, at: corn() };
      if (!hand) return { say: "Two foxes, and corn for one Henrietta. Tap her card.", at: [{ k: "card", kind: "henrietta" }] };
      return { say: "Which lane gets her? You choose.", at: [lanes[1], lanes[2]].map((row) => ({ k: "cell", row, col: 2 })) };
    case "bale":
      return isReading(t)
        ? { say: "A bale rolls once. After that the lane needs a chicken.", at: [{ k: "bale", row: bare(t) }] }
        : { say: "Nobody guards this lane. Watch the bale.", at: rolling(t) ? [] : [{ k: "bale", row: bare(t) }] };
    case "sweep": {
      const xs = g.drops.map((d) => d.x);
      return { say: "Spare corn. Slide along it to sweep it up.", at: falling(t) || !xs.length ? [] : [{ k: "sweep", from: Math.min(...xs), to: Math.max(...xs), y: 2.6 }] };
    }
    case "promote": {
      if (focus) return { say: "One or the other, for good. Pick either.", at: [1, 2].map((n) => ({ k: "rank", n: n as 1 | 2, ...focus })) };
      const b = find(t, "henrietta")[0];
      return { say: "Corn also promotes a chicken. Tap Henrietta.", at: [{ k: "cell", row: b.row, col: b.col }] };
    }
    case "send": return { say: "Ready early? Send for them. The sooner, the more corn.", at: [{ k: "early" }] };
    case "last": return { say: "Last two. There is a thrower in each lane.", at: [] };
    case "done": return { say: "That is all there is to it.", at: [] };
  }
}

/** The card this part is about, if it is about one. */
const wanted = (t: Tutorial): FlockId | null => (t.part === "goldie" ? "goldie" : t.part === "hen" || (t.part === "choose" && t.g.corn >= HEN) ? "henrietta" : null);

/** Taps a card: in hand, or, if she is there already, out of it. */
export function pickCardIn(t: Tutorial, kind: FlockId): Answer {
  if (t.hand === kind) {
    t.hand = null;
    return YES;
  }
  const want = wanted(t);
  if (kind !== want) return no(want ? `${FLOCK[want].name} this time.` : t.part === "corn" || t.part === "choose" ? "Corn first." : "Not just now. Keep your corn.");
  t.hand = kind;
  return YES;
}

/** Taps a square, with a card in hand or without. */
export function tapCell(t: Tutorial, row: number, col: number): Answer {
  const { g, hand } = t;
  if (isReading(t)) return readOn(t);
  if (hand) {
    const why = whyNotThere(t, row, col);
    if (why) return no(why);
    if (!place(g, hand, row, col)) return no();
    t.hand = null;
    g.put = [null, null];
    return YES;
  }
  if (t.part === "promote") {
    const b = birdAt(g, row, col);
    const same = !!b && t.focus?.row === row && t.focus.col === col;
    t.focus = b && !same && !whyNotPromote(g, b) ? { row, col } : null;
    return b ? YES : no();
  }
  if (g.raiders.some((r) => r.row === row && Math.abs(r.x + 0.4 - col - 0.5) < 0.8)) return no("A fox. It wants the eggs.");
  if (doPower(g, row, col)) return YES;
  if (birdAt(g, row, col)) return no("She is fine where she is.");
  return no();
}

/** What is wrong with a square for the chicken in hand, in words. */
function whyNotThere(t: Tutorial, row: number, col: number): string {
  const { g, lanes, part } = t;
  if (part === "goldie") return col > 1 ? "Nearer the henhouse. She is no fighter." : "";
  if (part === "hen" && row !== lanes[0]) return "She only throws down her own lane. Try the fox's.";
  if (part === "choose" && !g.raiders.some((r) => r.row === row))
    return find(t, "henrietta").some((b) => b.row === row) ? "That lane has one. Pick a lane with a fox." : "No fox there. Pick a lane with one.";
  return col > FRONT ? "Further back. She throws a long way." : "";
}

/** Picks up whatever corn is near. That is always allowed. */
export function pickUpIn(t: Tutorial, x: number, y: number, r: number): Answer {
  return collectNear(t.g, x, y, r) ? YES : no();
}

/** One of the two buttons in the bubble by a chicken. */
export function promoteIn(t: Tutorial, rank: 1 | 2): Answer {
  if (t.part !== "promote" || !t.focus || !promote(t.g, t.focus.row, t.focus.col, rank)) return no();
  t.focus = null;
  return YES;
}

export function sendIn(t: Tutorial): Answer {
  if (t.part !== "send") return no("Nobody to send for yet.");
  return callEarly(t.g) >= 0 ? YES : no();
}

/** Moves on from the line about the bale, once it has been up long enough to read. */
export function readOn(t: Tutorial): Answer {
  if (!isReading(t) || t.read < READ_LEAST) return no();
  t.read = READ;
  return YES;
}

/** Nothing in hand. */
export function dropIn(t: Tutorial) {
  t.hand = null;
  t.focus = null;
}

/** Does what is being pointed at, for a keyboard with nothing to point with. */
export function doIt(t: Tutorial): Answer {
  if (isReading(t)) return readOn(t);
  const [m] = askOf(t).at;
  switch (m?.k) {
    case "corn": return pickUpIn(t, m.x, m.y, 0.1);
    case "sweep":
      for (const d of [...t.g.drops]) collect(t.g, d.id);
      return YES;
    case "card": return pickCardIn(t, m.kind);
    case "cell": return tapCell(t, m.row, m.col);
    case "rank": return promoteIn(t, m.n);
    case "early": return sendIn(t);
    default: return no();
  }
}
