import type { Corn, FlockId, Game, Level, Raider, Wave } from "../core/types";
import { FLOCK, FLOCK_ORDER } from "../birds/flock";
import { fork, next } from "../core/rng";
import { COLS, HZ, ROWS, isWater, sec } from "../core/grid";
import { ROAD } from "../nights/levels";
import { seedFor } from "../nights/plan";
import { ENTRY, throwsAhead } from "../core/numbers";
import { dropCorn } from "../core/corn";
import { isMud } from "../core/ground";
import { makeRaider, surface, isBoss } from "./basics";
import { RAIDERS } from "./raiders";

// Slink: one fox with a name, a red scarf and a good memory. He comes on some of the numbered nights from the fifth on,
// played alone, and he has watched the ones before: which chickens are always called, and which lanes are built up. He
// brings something along to get round that, and the sheet before the night says what he was seen with.
//
// Whether he comes, what with and down which lane is settled before the night begins and is part of the level, as the
// weather is. The yard never looks at the save, so a night with him in it is as fixed as any other. He comes in place
// of some of the raid he is in, with a little corn on him, so a night is about as hard with him as without.

/** Under a bucket, round by the edge, under the wall with a spade, after the corn with a sack, or behind a chicken mask, up to nothing anyone could guess. */
export type RivalPlan = "bucket" | "edge" | "spade" | "sack" | "mask";
/** The save has a plan as its place in this list, so more go at the end. */
export const RIVAL_PLANS: readonly RivalPlan[] = ["bucket", "edge", "spade", "sack", "mask"];

/** What is settled about him before a night: his plan, the lane he comes in by, and for the bucket, whose throws he is tired of. */
export interface Rival {
  plan: RivalPlan;
  row: number;
  who?: FlockId;
}
/** How it is going with him in a night he is in. Got away is with the corn he came for, and not into the henhouse. */
export type RivalGoes = "due" | "out" | "beaten" | "bale" | "away";

export const SLINK = {
  /** What his bucket takes before he does. It is a better one than most. */
  bucket: 420,
  /** Ticks he stands still before he does something clever: the warning. */
  pause: 34,
  /** He goes over to another lane between these two, so all of him can be seen, and there is time to answer it. */
  hopFrom: 8.2,
  hopTo: 3.6,
  /** How much nearer he comes between one change of lane and the next. */
  apart: 1.8,
  /** How near a chicken he starts to dig, how far behind her he comes up, and squares a second on the way. */
  digAt: 0.95,
  digPast: 0.5,
  digPace: 0.7,
  /** Cobs a sack holds, how far ahead of him he smells one, and how much quicker he is on his way to it and home again. */
  sack: 3,
  smells: 2.6,
  keen: 1.5,
  home: 2.2,
  /** Cobs he drops when he is beaten, besides whatever is in the sack. */
  cobs: 3,
};
/** How often he may have a go at what he came to do. */
export const GOES: Record<RivalPlan, number> = { bucket: 0, edge: 1, spade: 1, sack: SLINK.sack, mask: 2 };
/** How many goes at tonight's trick he has left. */
export const goesLeft = (r: Raider) => r.roar;

// ---- When he comes ----

const FIRST_NIGHT = 5;
/** Of the nights he may come to, how many he does. He is never at two running, so it comes to about one in three. */
const SHARE = 0.45;
/** Which of the things worked out from a night's seed these are. */
const COMES = 0x736c6b;
const WAVE = 0x736c77;

/** Whether he may come to a night: one with a number, from the fifth, played alone and with nothing else about it out of the ordinary. Never on top of weather, which is enough to think about. */
export const takesRival = (l: Level): boolean =>
  l.id >= FIRST_NIGHT && ROAD.some((o) => o.id === l.id) && !l.weather && !l.belt && !l.storm && !l.leg && !l.draft && !l.way && !l.daily && !l.given
    && !l.own && !l.pair && !l.versus && !l.sandbox && !l.rush && !l.eggs && !l.den && !l.stand && !l.endless;

/** The same night with him in it. On one he does not come to he is left off, and the night is as it was. */
export const rivalled = (level: Level, rival: Rival | undefined): Level => (rival && takesRival(level) ? { ...level, rival } : level);

/** Makes sense of what was kept of him with a night. */
export function readRivalAt(x: unknown): Rival | undefined {
  const o = (x && typeof x === "object" ? x : {}) as Partial<Rival>;
  if (!RIVAL_PLANS.includes(o.plan!) || !Number.isInteger(o.row) || o.row! < 0 || o.row! >= ROWS) return undefined;
  return { plan: o.plan!, row: o.row!, ...(FLOCK_ORDER.includes(o.who!) && { who: o.who }) };
}

/** Whether he is to come to a night, and how if he is. `seed` is anything that is not the same every time, and `record` what he knows of the player. */
export function rivalFor(level: Level, record: RivalRecord | null, seed: number): Rival | undefined {
  if (!takesRival(level) || record?.came) return undefined;
  const box = { seed: fork(seed, COMES) };
  return next(box) < SHARE ? schemes(level, record, box) : undefined;
}

// ---- What he has seen ----

/** What he knows of the player, the last few nights counting for most. */
export interface RivalRecord {
  /** The few chickens called most, and how much each is leaned on. */
  birds: Partial<Record<FlockId, number>>;
  /** How far each lane is built up. */
  lanes: number[];
  /** How often he has been beaten, and what with the last time, which he does not try again straight away. */
  beaten: number;
  foiled?: RivalPlan;
  /** He came to the last night there was. */
  came?: true;
}
/** What there is to be seen in one night: how many of each were called, and how many stood in each lane at the end of it. And what he was up to there, if he was in it. */
export interface RivalNight {
  birds: Partial<Record<FlockId, number>>;
  lanes: number[];
  plan?: RivalPlan;
  goes?: RivalGoes;
}

/** How much of what he knew is left after another night, and what that night is worth. All of it stays under what a letter of a code can hold. */
const KEEPS = 0.6;
const BIRDS = 40;
const LANES = 25;
const MOST = 63;
/** The chickens he keeps in mind at once. */
const MINDS = 5;
const BEATEN_MOST = 999;

/** What he could learn from a night that is over, held or not. Nothing from one where the cards were dealt, nor where there are two at it or none of it is the player's own. */
export function rivalNight(g: Game): RivalNight | undefined {
  const { level: l, tally } = g;
  if (g.vs || g.sand || g.nests || g.mate || l.showdown || l.given || l.belt || l.eggs || l.stand || l.own) return undefined;
  const lanes = Array.from({ length: ROWS }, (_, row) => g.birds.filter((b) => b.row === row && b.kind !== "goldie").length);
  return { birds: { ...tally.calls }, lanes, ...(l.rival && { plan: l.rival.plan, goes: g.rival }) };
}

/** Puts a night into what he knows. */
export function rivalLearns(record: RivalRecord | null, night: RivalNight | undefined): RivalRecord | null {
  if (!night) return record;
  const was = record ?? { birds: {}, lanes: [], beaten: 0 };
  const calls = FLOCK_ORDER.reduce((n, k) => n + (night.birds[k] ?? 0), 0);
  const most = Math.max(1, ...night.lanes);
  const mix = (had: number, now: number) => Math.min(MOST, Math.round(had * KEEPS + now));
  const birds = FLOCK_ORDER.map((k) => [k, mix(was.birds[k] ?? 0, ((night.birds[k] ?? 0) / Math.max(1, calls)) * BIRDS)] as const);
  const beaten = night.goes === "beaten";
  const foiled = beaten ? night.plan : night.plan ? undefined : was.foiled;
  return readRival({
    birds: Object.fromEntries(birds), lanes: night.lanes.map((n, row) => mix(was.lanes[row] ?? 0, (n / most) * LANES)),
    beaten: was.beaten + (beaten ? 1 : 0), foiled, came: !!night.plan,
  });
}

// ---- What he makes of it ----

const WALLS: readonly FlockId[] = ["tom", "dolly"];
/** Those whose throws ring on a bucket and do no more. A quill goes through one, a boot is heavy enough, and Maggie takes it off him. */
const LIGHT: readonly FlockId[] = ["henrietta", "pip", "clover", "puddles", "dot", "olive", "fidget"];
/** How big a share of the cards makes a habit of corn, of walls, or of one light thrower, and how little an edge has against the middle to be worth going round by. */
const HABIT = { corn: 0.42, wall: 0.2, light: 0.36, edge: 0.55 };

/** Each habit there is something in, the strongest first, with who it is where that is one chicken. */
export function habitsIn(record: RivalRecord | null): { plan: RivalPlan; how: number; who?: FlockId }[] {
  if (!record) return [];
  const { birds, lanes } = record;
  const sum = (of: readonly FlockId[]) => of.reduce((n, k) => n + (birds[k] ?? 0), 0);
  const all = Math.max(1, sum(FLOCK_ORDER));
  const top = LIGHT.reduce((a, b) => ((birds[b] ?? 0) > (birds[a] ?? 0) ? b : a));
  const middle = Math.max(lanes[1], lanes[2], lanes[3]), edge = Math.min(lanes[0], lanes[ROWS - 1]);
  return [
    { plan: "sack" as const, how: (birds.goldie ?? 0) / all / HABIT.corn },
    { plan: "spade" as const, how: sum(WALLS) / all / HABIT.wall },
    { plan: "bucket" as const, how: (birds[top] ?? 0) / all / HABIT.light, who: top },
    { plan: "edge" as const, how: middle ? HABIT.edge / Math.max(0.1, edge / middle) : 0 },
  ].filter((h) => h.how >= 1).sort((a, b) => b.how - a.how);
}

const pick = <T>(box: { seed: number }, from: readonly T[]) => from[Math.floor(next(box) * from.length)];

/** What he brings and where he comes in, going by what he knows. What he was last beaten with stays at home, and with no habit to go by he puts on the mask. */
function schemes(level: Level, record: RivalRecord | null, box: { seed: number }): Rival {
  const habit = habitsIn(record).find((h) => h.plan !== record!.foiled);
  const plan = habit?.plan ?? "mask";
  return { plan, row: laneFor(level, record, plan, box), ...(plan === "bucket" && { who: habit!.who }) };
}

/** The lane he comes in by for a plan: whichever edge has least in it, or straight down the lane with most, where the wall is, or where the eggs will ring loudest. For the other two it is luck. */
export function laneFor(level: Level, record: RivalRecord | null, plan: RivalPlan, box: { seed: number }): number {
  const dry = Array.from({ length: ROWS }, (_, row) => row).filter((row) => !isWater(level, row));
  const lanes = record?.lanes ?? [];
  const built = (row: number) => lanes[row] ?? 0;
  const luck = pick(box, dry);
  return plan === "edge" ? [0, ROWS - 1].reduce((a, b) => (built(b) < built(a) || (built(b) === built(a) && luck > 2) ? b : a))
    : plan === "spade" || plan === "bucket" ? dry.reduce((a, b) => (built(b) > built(a) ? b : a), luck) : luck;
}

// ---- In the raid ----

/**
 * The raids of a night with him in one of them: past the middle, never the last, in place of about as much as he is
 * worth. Nobody the night is there to bring gives way, and somebody always comes with him.
 */
export function rivalPlan(level: Level, plan: Wave[], seed: number): Wave[] {
  if (!level.rival || plan.length < 4) return plan;
  const box = { seed: fork(seedFor(level, seed), WAVE) };
  const from = Math.floor(plan.length / 2);
  const at = from + Math.floor(next(box) * (plan.length - 1 - from));
  const spawns = [...plan[at].spawns];
  let left = RAIDERS.slink.weight;
  // The heaviest that is no more than what is left to make room for, until there is none.
  for (;;) {
    const fits = spawns.flatMap((s, i) => (s.kind !== level.meet && !isBoss(s.kind) && RAIDERS[s.kind].weight <= left + 0.3 ? [i] : []));
    if (!fits.length || spawns.length < 2) break;
    const i = fits.reduce((a, b) => (RAIDERS[spawns[b].kind].weight > RAIDERS[spawns[a].kind].weight ? b : a));
    left -= RAIDERS[spawns[i].kind].weight;
    spawns.splice(i, 1);
  }
  spawns.push({ at: sec(2), kind: "slink", row: level.rival.row });
  spawns.sort((a, b) => a.at - b.at);
  return plan.map((w, i) => (i === at ? { ...w, spawns } : w));
}

/** What he is up to. On his own night each time he comes has a plan of its own. */
export const planOf = (g: Game, r?: Raider): RivalPlan => r?.plan ?? g.level.rival?.plan ?? "mask";
export const say = (g: Game, r: Raider, what: "comes" | "dig" | "beaten" | "bale" | "away") => g.events.push({ type: "slink", what, plan: planOf(g, r), row: r.row, x: r.x });

export function comeWith(g: Game, row: number, own?: RivalPlan): Raider {
  const luck = g.seed;
  const r = makeRaider(g, "slink", row, ENTRY + 0.2);
  g.seed = luck;
  if (own) r.plan = own;
  const plan = planOf(g, r);
  if (plan === "bucket") r.armor = SLINK.bucket;
  // How many goes he has left at what he came to do.
  r.roar = GOES[plan];
  r.shift = 0;
  g.raiders.push(r);
  g.rival = "out";
  say(g, r, "comes");
  return r;
}

const mid = (b: { col: number }) => b.col + 0.5;
const throwersIn = (g: Game, row: number) => g.birds.filter((b) => b.row === row && throwsAhead(b.kind)).length;

/**
 * The lane he would go over to if he went now, or null when he would stay where he is. Come round by the edge, he goes
 * once somebody ahead of him can throw, and only for a lane with fewer who can. In the mask he goes whatever there is.
 * It is asked by the panel about him as well.
 */
export function slinksTo(g: Game, r: Raider): number | null {
  const plan = planOf(g, r);
  if ((plan !== "edge" && plan !== "mask") || r.roar <= 0) return null;
  const free = (row: number) => row >= 0 && row < ROWS && !isWater(g.level, row) && !isMud(g, row, Math.floor(r.x)) && !g.birds.some((b) => b.row === row && Math.abs(r.x - mid(b)) < 0.9);
  const lanes = [r.row - 1, r.row + 1].filter(free);
  if (!lanes.length) return null;
  const to = lanes.reduce((a, b) => (throwersIn(g, b) < throwersIn(g, a) ? b : a));
  if (plan === "mask") return to;
  return throwersIn(g, to) < throwersIn(g, r.row) ? to : null;
}

/** The first chicken in front of him, or null. */
const ahead = (g: Game, r: Raider) => g.birds.filter((b) => b.row === r.row && r.x - mid(b) > -0.35).reduce<Game["birds"][number] | null>((a, b) => (!a || b.col > a.col ? b : a), null);

/** Whether he is where he would do what he came to do. */
function ready(g: Game, r: Raider): boolean {
  if (r.roar <= 0) return false;
  if (planOf(g, r) === "spade") {
    const b = ahead(g, r);
    // Nobody digs through a pond, nor right under the henhouse.
    return !!b && b.col > 0 && r.x - mid(b) <= SLINK.digAt && !isWater(g.level, r.row);
  }
  const from = SLINK.hopFrom - (planOf(g, r) === "mask" ? (GOES.mask - r.roar) * SLINK.apart : 0);
  return r.x <= from && r.x >= SLINK.hopTo && !r.eating && slinksTo(g, r) !== null;
}

/** The nearest corn a little way ahead, in his lane or one beside it, with nobody standing between. What is golden, and popcorn, he leaves. */
function smells(g: Game, r: Raider): Corn | null {
  let best: Corn | null = null;
  const inWay = (row: number, to: number) => g.birds.some((b) => b.row === row && mid(b) < r.x + 0.35 && mid(b) > to - 0.45);
  for (const d of g.drops) {
    const row = laneOf(d);
    if (!d.landed || d.gold || d.pop || d.x > r.x + 0.4 || r.x - d.x > SLINK.smells || Math.abs(row - r.row) > 1 || inWay(row, d.x) || (row !== r.row && inWay(r.row, d.x))) continue;
    if (!best || d.x > best.x) best = d;
  }
  return best;
}
const laneOf = (d: Corn) => Math.max(0, Math.min(ROWS - 1, Math.floor(d.y)));

/** His own business, each tick he is free to move. Returns true when it is all he does, and he neither walks nor bites as a fox would. */
export function slink(g: Game, r: Raider, stuck: number): boolean {
  if (r.hp <= 0 || r.slip) return false;
  const plan = planOf(g, r);
  const pace = (RAIDERS.slink.speed * stuck) / HZ;
  if (r.under) {
    // Down his own hole, and up again behind her.
    r.x = Math.max(r.landAt ?? 0, r.x - (SLINK.digPace * stuck) / HZ);
    r.stride += 0.3;
    if (r.x <= (r.landAt ?? 0)) surface(g, r);
    return true;
  }
  r.landAt = null;
  if (r.fleeing) {
    r.eating = false;
    r.x += pace * SLINK.home;
    r.stride += pace * SLINK.home * 14;
    if (r.x > ENTRY + 0.9) {
      r.fled = true;
      g.rival = "away";
      say(g, r, "away");
    }
    return true;
  }
  if (r.windup > 0 || (plan !== "sack" && ready(g, r))) {
    r.eating = false;
    if (++r.windup < SLINK.pause) return true;
    r.windup = 0;
    // The yard may have changed his mind while he stood there.
    if (ready(g, r)) {
      doIt(g, r, plan);
      r.roar--;
    }
    return true;
  }
  if (plan !== "sack" || r.roar <= 0) return false;
  const cob = smells(g, r);
  if (!cob) return false;
  r.eating = false;
  const row = laneOf(cob);
  const dx = cob.x - r.x;
  if (row !== r.row && Math.abs(dx) < 0.7) {
    g.events.push({ type: "sneak", row, x: r.x, from: r.row });
    r.row = row;
  }
  r.x += Math.max(-pace * SLINK.keen, Math.min(pace, dx));
  r.stride += pace * SLINK.keen * 14;
  if (Math.abs(dx) >= 0.12 || row !== r.row) return true;
  g.drops.splice(g.drops.indexOf(cob), 1);
  r.loot += cob.value;
  // Once the sack is full he has what he came for, unless he has come to settle it.
  if (--r.roar <= 0) r.fleeing = r.grand === undefined;
  g.events.push({ type: "steal", row: r.row, x: r.x, fromStore: false });
  return true;
}

function doIt(g: Game, r: Raider, plan: RivalPlan) {
  if (plan === "spade") {
    r.landAt = Math.max(1, mid(ahead(g, r)!) - SLINK.digPast);
    r.under = true;
    say(g, r, "dig");
    return;
  }
  const row = slinksTo(g, r)!;
  g.events.push({ type: "sneak", row, x: r.x, from: r.row });
  r.row = row;
}

/** He has had enough, and runs for it. What he had on him stays behind, and all that was in the sack. Going over with a bale is not being beaten, as that would have been the same for anyone. */
export function slinkDown(g: Game, r: Raider) {
  g.rival = r.hp < -1e5 ? "bale" : "beaten";
  const x = Math.max(0.8, Math.min(COLS - 0.8, r.x + 0.3));
  for (let i = 0; i < SLINK.cobs; i++) dropCorn(g, x + (i - (SLINK.cobs - 1) / 2) * 0.42, r.row + 0.3, r.row + 0.78, 0, 1.6 / HZ);
  if (r.loot > 0) Object.assign(dropCorn(g, x, r.row + 0.2, r.row + 0.62, 0, 1.6 / HZ), { value: r.loot });
  r.loot = 0;
  say(g, r, g.rival);
}

// ---- What is said of him ----

/** On the sheet before a night: what he was seen with, and as much of a hint as he deserves. */
export function rivalHint({ plan, row, who }: Rival): string {
  switch (plan) {
    case "bucket": return `Slink has had enough of ${who ? FLOCK[who].name : "eggs"}. He was seen by the bins with a bucket, but none that would stop a quill or a Pepper.`;
    case "edge": return `Slink was seen creeping along the ${row < ROWS / 2 ? "top" : "bottom"} hedge, where he thinks nobody will be looking.`;
    case "spade": return "Slink was seen sharpening a spade. He will dig under one chicken, but hardly two.";
    case "sack": return "Slink was seen with an empty sack, sniffing after corn. Best leave none of it lying about.";
    case "mask": return "Slink was seen in a chicken mask, practising walking the wrong way. Keep something back for him.";
  }
}

/** On the sheet after one. Nothing where the sheet has said it already, or he never came. `beaten` is how often he has been by now. */
export function rivalNews(goes: RivalGoes | undefined, beaten: number): string {
  if (goes === "beaten") return beaten <= 1 ? "Slink ran for it. He will think of something else for next time." : `Slink ran for it. That is ${beaten === 2 ? "twice" : `${beaten} times`} now.`;
  if (goes === "bale") return "It took a bale to stop Slink. He will be telling everyone he was never beaten.";
  if (goes === "away") return "Slink got home with three cobs of your corn.";
  return "";
}

// ---- What the farm has to show for it ----

export type KeepsakeId = "scarf" | "bucket" | "vane";
/** What stands on the farm once he has been beaten so often. It is there to be looked at, and does nothing. */
export const KEEPSAKES: readonly { id: KeepsakeId; at: number; name: string; line: string }[] = [
  { id: "scarf", at: 3, name: "His scarf", line: "There is a scarecrow on the farm now, in his scarf." },
  { id: "bucket", at: 6, name: "His bucket", line: "He left his bucket for good. It has flowers in it, on the farm." },
  { id: "vane", at: 10, name: "A weathervane", line: "There is a new weathervane on the barn. It looks a lot like him." },
];
export const keepsakes = (beaten: number) => KEEPSAKES.filter((k) => beaten >= k.at);

// ---- Keeping it ----

const whole = (n: unknown, most: number) => (Number.isFinite(n) ? Math.max(0, Math.min(most, Math.round(n as number))) : 0);

/** Makes what he knows out of whatever was kept, or out of what `packRival` made. Null if there is nothing in it. */
export function readRival(from: unknown): RivalRecord | null {
  const raw = typeof from === "string" ? unpack(from) : from;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Partial<Record<keyof RivalRecord, unknown>>;
  const had = (o.birds && typeof o.birds === "object" ? o.birds : {}) as Record<string, unknown>;
  const birds = FLOCK_ORDER.map((k) => [k, whole(had[k], MOST)] as const).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, MINDS);
  const lanes = Array.from({ length: ROWS }, (_, row) => whole(Array.isArray(o.lanes) ? o.lanes[row] : 0, MOST));
  const out: RivalRecord = { birds: Object.fromEntries(birds), lanes, beaten: whole(o.beaten, BEATEN_MOST) };
  if (RIVAL_PLANS.includes(o.foiled as RivalPlan)) out.foiled = o.foiled as RivalPlan;
  if (o.came === true) out.came = true;
  return birds.length || lanes.some(Boolean) || out.beaten || out.foiled || out.came ? out : null;
}

// In a code: a letter for each lane, two for how often he has been beaten, one for what with and whether he came last
// time, and two for each chicken he has in mind.
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function packRival(record: RivalRecord): string {
  const { birds, lanes, beaten, foiled, came } = record;
  const parts = [...lanes, beaten % 64, Math.floor(beaten / 64), (foiled ? RIVAL_PLANS.indexOf(foiled) + 1 : 0) * 2 + (came ? 1 : 0)];
  for (const k of FLOCK_ORDER) if (birds[k]) parts.push(FLOCK_ORDER.indexOf(k), birds[k]!);
  return parts.map((n) => LETTERS[n]).join("");
}

function unpack(text: string): Record<string, unknown> {
  const n = [...text].map((c) => Math.max(0, LETTERS.indexOf(c)));
  const [state = 0] = n.slice(ROWS + 2);
  const birds: Record<string, number> = {};
  for (let i = ROWS + 3; i + 1 < n.length; i += 2) if (FLOCK_ORDER[n[i]]) birds[FLOCK_ORDER[n[i]]] = n[i + 1];
  return { lanes: n.slice(0, ROWS), beaten: (n[ROWS] ?? 0) + (n[ROWS + 1] ?? 0) * 64, foiled: RIVAL_PLANS[(state >> 1) - 1], came: state % 2 === 1, birds };
}
