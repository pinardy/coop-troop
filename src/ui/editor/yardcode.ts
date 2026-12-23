import { fromB64, seal, toB64, unseal } from "../../codec";
import { COLS, FLOCK_ORDER, HZ, LOADOUT, ROWS, THROWS, botStep, newGame, pickLoadout, stars, step, type Daylight, type FlockId, type Level, type RaiderId, type Terrain } from "../../game";
import { store, stored } from "../save/store";

// Yards the player makes. A sketch is the plain description the editor works on. tidy() makes one out of anything
// at all, so what comes out of storage, a link or a stranger's message is always a yard that can be played, and
// levelOf() turns it into a Level. The code is the sketch packed into a few bytes, short enough for a link.

/** How many of a raider come: a few, some or lots. */
export type Many = 1 | 2 | 3;
type BossId = "reynard" | "bruin";

export interface Sketch {
  name: string;
  time: Daylight;
  mud: [number, number][];
  /** Lanes under water. */
  pond: number[];
  /** The first column in the fog, and the column with the rail, or null. */
  fog: number | null;
  rail: number | null;
  corn: number;
  /** How often corn falls, how many waves, and how hard they build: places in the lists below, but for the waves. */
  sky: number;
  waves: number;
  build: number;
  raiders: Partial<Record<RaiderId, Many>>;
  boss: BossId | null;
  /** The cards everyone is dealt, or none for whichever six the player likes. */
  deal: FlockId[];
  bales: boolean;
}

export const NAME_LONG = 22;
export const TIMES: readonly Daylight[] = ["day", "dusk", "night"];
export const CORNS: readonly number[] = [50, 100, 150, 200, 250, 300, 400, 500, 750, 1000];
export const SKIES = [
  { name: "Never", every: 0 },
  { name: "Seldom", every: 14 },
  { name: "Now and then", every: 10 },
  { name: "Often", every: 6.5 },
] as const;
export const WAVES: readonly number[] = [3, 4, 5, 6, 8, 10, 12, 15, 20];
/** A raid's size at the first wave and the last. Ten main nights run from the first of these to a little past the fourth. */
export const BUILDS = [
  { name: "Gently", from: 1, to: 4 },
  { name: "Steadily", from: 1.5, to: 8 },
  { name: "Briskly", from: 1.5, to: 13 },
  { name: "Hard", from: 2, to: 20 },
  { name: "No mercy", from: 3, to: 30 },
] as const;
/** The raiders there may be any number of, with how often each is drawn when there are some, and how far into the night the first may come. */
const COMES: [RaiderId, number, number][] = [
  ["fox", 1, 0], ["bucket", 0.5, 0.15], ["weasel", 0.5, 0.1], ["magpie", 0.22, 0.15], ["hawk", 0.4, 0.2], ["badger", 0.4, 0.3], ["mole", 0.35, 0.25], ["wolf", 0.3, 0.6],
  ["coat", 0.35, 0.3], ["hedgehog", 0.25, 0.35], ["newt", 0.3, 0.35],
];
export const CROWD: readonly RaiderId[] = COMES.map(([k]) => k);
export const BOSSES: readonly BossId[] = ["reynard", "bruin"];
const SHARE: Record<Many, number> = { 1: 0.4, 2: 1, 3: 2.5 };
/** One lane is always left dry, and this many squares firm enough to stand on is the least a yard has. */
const POND_MOST = ROWS - 1;
export const MUD_MOST = 24;
/** The fog and the rail keep off the ends. */
const FOG_AT: readonly [number, number] = [2, COLS - 1];
const RAIL_AT: readonly [number, number] = [1, COLS - 2];

export const blank = (name: string): Sketch => ({
  name, time: "day", mud: [], pond: [], fog: null, rail: null, corn: 150, sky: 2, waves: 8, build: 1, raiders: { fox: 2 }, boss: null, deal: [], bales: true,
});

type Loose = Record<string, unknown>;
const isNumber = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const whole = (n: unknown, lo: number, hi: number, or: number) => (isNumber(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : or);
const nearest = (list: readonly number[], n: unknown, or: number) => (isNumber(n) ? list.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)) : or);
const listOf = (x: unknown): unknown[] => (Array.isArray(x) ? x.slice(0, 200) : []);
/** A column, or null for none and for anything that is not one. */
const column = (n: unknown, [lo, hi]: readonly [number, number]) => (Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi ? (n as number) : null);

/** A name on one line and of a length there is room for, with nothing in it that is not to be seen. */
export function tidyName(x: unknown): string {
  if (typeof x !== "string") return "";
  const plain = x.slice(0, 400).replace(/[\p{C}\p{Zl}\p{Zp}\ufffd]/gu, "").replace(/\s+/g, " ").trim();
  // A letter with a tower of marks on it would be drawn over everything above it.
  return [...plain.replace(/(\p{M}{2})\p{M}+/gu, "$1")].slice(0, NAME_LONG).join("").trim();
}

/** Makes a sketch out of anything. What does not fit is brought within bounds, or left out. */
export function tidy(x: unknown): Sketch {
  const o = (x && typeof x === "object" ? x : {}) as Loose;
  const base = blank("");
  const lanes = listOf(o.pond);
  const pond = Array.from({ length: ROWS }, (_, r) => r).filter((r) => lanes.includes(r)).slice(0, POND_MOST);
  // Neither a pond nor mud has a rail across it, and it is the rail that gives way to a pond.
  const rail = !pond.length ? column(o.rail, RAIL_AT) : null;
  const mud: [number, number][] = [];
  for (const at of listOf(o.mud)) {
    if (mud.length >= MUD_MOST || !Array.isArray(at)) continue;
    const [r, c] = at as unknown[];
    if (!Number.isInteger(r) || !Number.isInteger(c)) continue;
    const [row, col] = [r as number, c as number];
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS || pond.includes(row) || col === rail || mud.some(([a, b]) => a === row && b === col)) continue;
    mud.push([row, col]);
  }
  const raiders: Sketch["raiders"] = {};
  const some = (o.raiders && typeof o.raiders === "object" ? o.raiders : {}) as Loose;
  for (const k of CROWD) {
    const n = Object.prototype.hasOwnProperty.call(some, k) ? whole(some[k], 0, 3, 0) : 0;
    if (n) raiders[k] = n as Many;
  }
  if (!Object.keys(raiders).length) raiders.fox = 2;
  const cards = listOf(o.deal);
  return {
    name: tidyName(o.name) || "A yard",
    time: TIMES.includes(o.time as Daylight) ? (o.time as Daylight) : base.time,
    mud: mud.sort((a, b) => a[0] - b[0] || a[1] - b[1]), pond, fog: column(o.fog, FOG_AT), rail,
    corn: nearest(CORNS, o.corn, base.corn),
    sky: whole(o.sky, 0, SKIES.length - 1, base.sky),
    waves: nearest(WAVES, o.waves, base.waves),
    build: whole(o.build, 0, BUILDS.length - 1, base.build),
    raiders,
    boss: BOSSES.includes(o.boss as BossId) ? (o.boss as BossId) : null,
    deal: FLOCK_ORDER.filter((k) => cards.includes(k)).slice(0, LOADOUT),
    bales: o.bales !== false,
  };
}

export type Brush = "mud" | "pond" | "fog" | "rail";

/** Whether what a brush paints is on a square already. Water takes a whole lane, and fog and the rail a column. */
export function isPainted(s: Sketch, brush: Brush, row: number, col: number): boolean {
  if (brush === "mud") return s.mud.some(([r, c]) => r === row && c === col);
  return brush === "pond" ? s.pond.includes(row) : s[brush] === col;
}

/** What changes when a brush is put to a square, or takes away what it left there, or why it cannot be. */
export function painted(s: Sketch, brush: Brush, row: number, col: number, on: boolean): Partial<Sketch> | string {
  const off = ([lo, hi]: readonly [number, number]) => col < lo || col > hi;
  switch (brush) {
    case "mud":
      if (!on) return { mud: s.mud.filter(([r, c]) => r !== row || c !== col) };
      if (s.pond.includes(row)) return "That lane is under water.";
      if (s.rail === col) return "The rail is there.";
      return s.mud.length >= MUD_MOST ? "That is as much mud as a yard can take." : { mud: [...s.mud, [row, col]] };
    case "pond":
      if (!on) return { pond: s.pond.filter((r) => r !== row) };
      return s.pond.length >= POND_MOST ? "One lane has to stay dry." : { pond: [...s.pond, row], rail: null };
    case "fog":
      if (!on) return { fog: null };
      return off(FOG_AT) ? "Fog keeps off the two columns by the henhouse." : { fog: col };
    case "rail":
      if (!on) return { rail: null };
      if (s.pond.length) return "No rail goes through water. Dry the lanes first.";
      return off(RAIL_AT) ? "The rail keeps off both ends." : { rail: col, mud: s.mud.filter(([, c]) => c !== col) };
  }
}

/** The number every yard of the player's own goes by. */
const OWN_ID = 600;

/** The yard a sketch is of. Whatever it is given, what comes out can be played. */
export function levelOf(x: unknown, line = "A yard of your own."): Level {
  const s = tidy(x);
  const { from, to } = BUILDS[s.build];
  const pool: Level["pool"] = {};
  const come = COMES.filter(([k]) => s.raiders[k]);
  // Somebody has to be there for the first wave.
  const first = Math.min(...come.map(([, , f]) => f));
  for (const [k, weight, f] of come) pool[k] = [weight * SHARE[s.raiders[k]!], f === first ? 0 : f];
  const terrain: Terrain = {};
  if (s.mud.length) terrain.mud = s.mud;
  if (s.pond.length) terrain.pond = s.pond;
  if (s.fog !== null) terrain.fog = s.fog;
  if (s.rail !== null) terrain.barrow = s.rail;
  return {
    id: OWN_ID, name: s.name, line, time: s.time, own: true,
    startCorn: s.corn, sky: SKIES[s.sky].every, lull: 24, gap: 25, waves: s.waves, from, to, bigEvery: 4,
    pool, terrain, boss: s.boss ?? undefined, given: s.deal.length ? s.deal : undefined, hard: !s.bales,
  };
}

// ---- The code ----

const MARK = "CY1";
/** A yard with any of the newer raiders in it has more to say, and says so by its mark. One without is written as it always was, so it can still be opened by a copy of the game from before them. */
const MARK_2 = "CY2";
/** The order the birds and raiders have in a code. It must never change: anyone new goes on the end. */
export const BIRD_BITS: readonly FlockId[] = ["goldie", "henrietta", "tom", "shelly", "pepper", "clover", "puddles", "rusty", "pip", "ziggy", "duke", "dot"];
const RAIDER_BITS: readonly RaiderId[] = ["fox", "bucket", "weasel", "magpie", "hawk", "badger", "mole", "wolf"];
/** These come after everything else but the name, and only in a code with the second mark. */
const RAIDER_BITS_2: readonly RaiderId[] = ["coat", "hedgehog", "newt"];

export function codeOfYard(x: unknown): string {
  const s = tidy(x);
  const bits: number[] = [];
  const put = (n: number, wide: number) => {
    for (let i = wide - 1; i >= 0; i--) bits.push((n >> i) & 1);
  };
  put(TIMES.indexOf(s.time), 2);
  put(s.bales ? 1 : 0, 1);
  put(s.boss ? BOSSES.indexOf(s.boss) + 1 : 0, 2);
  put(s.sky, 3);
  put(s.corn / 10, 8);
  put(s.waves, 5);
  put(s.build, 3);
  put((s.fog ?? -1) + 1, 4);
  put((s.rail ?? -1) + 1, 4);
  for (let r = 0; r < ROWS; r++) put(s.pond.includes(r) ? 1 : 0, 1);
  for (const k of RAIDER_BITS) put(s.raiders[k] ?? 0, 2);
  for (const k of BIRD_BITS) put(s.deal.includes(k) ? 1 : 0, 1);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) put(s.mud.some(([a, b]) => a === r && b === c) ? 1 : 0, 1);
  const more = RAIDER_BITS_2.some((k) => s.raiders[k]);
  if (more) for (const k of RAIDER_BITS_2) put(s.raiders[k] ?? 0, 2);
  while (bits.length % 8) bits.push(0);
  const bytes = [];
  for (let i = 0; i < bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  // The name is whatever is left, so it goes last.
  return seal(more ? MARK_2 : MARK, toB64(Uint8Array.from([...bytes, ...new TextEncoder().encode(s.name)])));
}

/** Why a code was no good: there is not one there, or some of it is missing. */
export type Unread = "none" | "torn";
export const WHY: Record<Unread, string> = {
  none: "There is no yard in that. A code starts with CY1 or CY2.",
  torn: "Part of that code is missing. Copy all of it and try again.",
};

/** Reads a code back, out of a link or a message or on its own. */
export function readYard(text: string): Sketch | Unread {
  const first = unseal(MARK, text);
  const second = unseal(MARK_2, text);
  const code = typeof first === "string" && second !== "none" ? second : first;
  if (typeof code === "string") return code;
  try {
    const bytes = fromB64(code.body);
    let at = 0;
    const take = (wide: number) => {
      let n = 0;
      for (; wide > 0; wide--, at++) n = n * 2 + (((bytes[at >> 3] ?? 0) >> (7 - (at & 7))) & 1);
      return n;
    };
    const column = () => {
      const n = take(4);
      return n ? n - 1 : null;
    };
    const time = TIMES[take(2)];
    const bales = take(1) === 1;
    const boss = BOSSES[take(2) - 1];
    const sky = take(3);
    const corn = take(8) * 10;
    const waves = take(5);
    const build = take(3);
    const fog = column();
    const rail = column();
    const pond = Array.from({ length: ROWS }, (_, r) => (take(1) ? r : -1));
    const raiders = Object.fromEntries(RAIDER_BITS.map((k) => [k, take(2)]));
    const deal = BIRD_BITS.filter(() => take(1));
    const mud: [number, number][] = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (take(1)) mud.push([r, c]);
    if (code === second) for (const k of RAIDER_BITS_2) raiders[k] = take(2);
    if (bytes.length * 8 < at) return "none";
    return tidy({ time, bales, boss, sky, corn, waves, build, fog, rail, pond, raiders, deal, mud, name: new TextDecoder().decode(bytes.subarray(Math.ceil(at / 8))) });
  } catch {
    return "none";
  }
}

// ---- Kept on this device ----

export interface Kept {
  sketch: Sketch;
  /** The player has held it, just as it is. */
  held: boolean;
  /** It came from somebody else. */
  sent: boolean;
}

/** The most there is room for. */
export const MOST = 10;
const KEY = "coop-troop/yards";
/** The yards, where the browser would not store them: they then last as long as the page does. */
let memory: string | null = null;

/** The yards as text, for the page's host to hold across a reload, and taking them back if the browser has none. */
export const yardsText = () => memory ?? stored(KEY);
export function adoptYards(text: unknown) {
  if (typeof text === "string" && yardsText() === null) memory = text;
}

export function readYards(text = yardsText()): Kept[] {
  try {
    const out: Kept[] = [];
    for (const y of listOf(JSON.parse(text ?? "[]"))) {
      const o = (y && typeof y === "object" ? y : {}) as Loose;
      const sketch = typeof o.code === "string" ? readYard(o.code) : "none";
      if (typeof sketch !== "string" && out.length < MOST) out.push({ sketch, held: o.held === true, sent: o.sent === true });
    }
    return out;
  } catch {
    return [];
  }
}

export function writeYards(yards: readonly Kept[]) {
  const text = JSON.stringify(yards.slice(0, MOST).map((y) => ({ code: codeOfYard(y.sketch), held: y.held, sent: y.sent })));
  memory = store(KEY, text) ? null : text;
}

// ---- How hard it is ----

export type Verdict = "easy" | "fair" | "hard" | "nobody";
const TRIES = 6;
/** Longer than any yard takes that is getting anywhere. */
const OVERTIME = 180;

/**
 * Has the stand-in player try a yard a few times, a little at a time. Each call to the function this returns plays on
 * for about `ms`, and says how it went once every try is over. It plays with the player's own flock and no upgrades.
 */
export function tryOut(level: Level, flock: readonly FlockId[]): (ms: number) => Verdict | null {
  const cards = pickLoadout(flock, level);
  const enough = (level.lull + level.waves * level.gap + OVERTIME) * HZ;
  let g = newGame(level, 7919);
  let n = 0;
  let won = 0;
  let left = 0;
  let verdict: Verdict | null = cards.some((k) => THROWS[k] || k === "pepper" || k === "shelly") ? null : "nobody";
  return (ms) => {
    const until = performance.now() + ms;
    while (!verdict) {
      for (let i = 0; i < 30 && g.status === "playing" && g.tick < enough; i++) {
        botStep(g, cards, { promote: true });
        step(g);
      }
      if (g.status !== "playing" || g.tick >= enough) {
        if (g.status === "won") {
          won++;
          // With no bales there are none to lose, and holding it at all is as good as it gets.
          left += level.hard ? 3 : stars(g);
        }
        if (++n === TRIES) verdict = verdictOf(won, left);
        else g = newGame(level, (n + 1) * 7919);
      }
      if (performance.now() >= until) break;
    }
    return verdict;
  };
}

/** Easy is held every time with hardly a bale gone, and hard is lost more often than not. */
export function verdictOf(won: number, starred: number): Verdict {
  if (!won) return "nobody";
  if (won === TRIES && starred >= TRIES * 2.8) return "easy";
  return won >= TRIES / 2 ? "fair" : "hard";
}
