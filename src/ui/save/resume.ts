import {
  BARROW_REST, BASKET_ID, BOONS, COLS, DAILY_ID, DEN_ID, DRAFT_ID, DRAFT_NAME, DRAFT_YARDS, FLOCK_ORDER, LEVELS, LOADOUT, LONG_ID, RAIDERS, RAIDER_ORDER, ROWS, RUSH_ID, SHOWDOWN_ID, RIVAL_PLANS, acted, readActs, DEALT, atDifficulty, basketYard, denRun, draftPicking, draftYard, handicapped, isStill, levelById, longNight, makeRaider, newDraft, newGame, newPopcorn, nightLabel, noDoings, readDraft, settle, todayKey, farmed, morePerches, readFarm, type Draft, type FlockId, type Game, type HandicapId, type Level, type RaiderId, newHarvest, isHarvestYard, newKit, readTools, newDog, readTrick, takesDog, readWay, wayYard, wayPlace, newWay, WINDING_ID, WINDING_NAME, WAY_STEPS, type Way, takesTools, TOOL_ORDER, type ToolId, MARK_ORDER, newMarks, takesMarks, readTraits, takesTraits, readChicks, withChicks, type Chicks, type Traits, newWeather, readWeather, weathered, sec, SPELL, WEATHER_WARNING, readRivalAt, rivalled,
} from "../../game";
import { PUZZLE_YARDS, STARRED } from "./save";
import { store, stored } from "./store";

// A night in progress, kept so that it is still there after the page has been closed. A yard is plain
// data, so what is kept is the yard itself and what it takes to put the screen back round it.
// There is one of these at most. Like the save, it may fail to be written or read, and one that does not
// fit the game as it is now is dropped.

/** A yard to play: which, and for one of the runs, how far along it is and the corn or the count of bales brought to it. */
export interface Yard {
  level: number;
  go: number;
  streak?: number;
  corn?: number;
  bales?: number;
  /** Opens on Hard, or if this is false on Normal. Not given, it is whichever was played last. */
  hard?: boolean;
  /** A run with a scratch flock, as it stands. One that has only just begun has yet to be given this. */
  draft?: Draft;
  /** A run along the winding road, as it stands. One that has only just been opened has yet to be given this. */
  way?: Way;
}

/** What the yard's own screen knows about the night. */
export interface Going {
  g: Game;
  /** Played on Hard. One on Easy has that on its level. */
  hard: boolean;
  /** The handicaps it is played with, if any. */
  handicaps?: readonly HandicapId[];
  /** The cards taken, and the raiders met so far. */
  loadout: FlockId[];
  met: RaiderId[];
  /** The tools taken along, if any. */
  tools?: ToolId[];
}

export interface Night extends Going {
  yard: Yard;
  /** One long night, stopped between two nights. The yard is the one that comes next, with nothing done in it yet. */
  between?: boolean;
}

/** Corn a run of the foxes' yards starts with. */
const RUN_CORN = 250;

/** The run a yard with a scratch flock is part of. A new one takes its seed from when it was begun. */
export const draftIn = ({ go, draft }: Yard): Draft => draft ?? newDraft(go & 0x7fffffff);

export const wayIn = ({ go, way }: Yard): Way => way ?? newWay(go & 0x7fffffff);

export function yardFor({ level, go, streak = 0, corn = RUN_CORN, draft, way }: Yard): Level {
  if (level === WINDING_ID) return wayYard(wayIn({ level, go, way }));
  if (level === DRAFT_ID) return draftYard(draftIn({ level, go, draft }));
  if (level === BASKET_ID) return basketYard(streak);
  if (level === DEN_ID) return denRun(streak, go & 0x7fffffff, corn);
  if (level === LONG_ID) return longNight(streak);
  return levelById(level);
}

const KEY = "coop-troop/night";
/** Goes up when what is kept changes in a way the checks below would not notice. */
const VERSION = 1;

/** The night, where the browser would not store it: it then lasts as long as the page does. */
let memory: string | null = null;

/** The night in progress as text, for the page's host to hold across a reload as well. */
export const nightText = () => memory ?? stored(KEY);
/** Takes that back, if the browser has none of its own. */
export function adoptNight(text: unknown) {
  if (typeof text === "string" && nightText() === null) memory = text;
}

export function keepNight(yard: Yard, { g, hard, handicaps, loadout, met, tools }: Going) {
  const { level, go, streak, corn, bales, draft, way } = yard;
  // The level is worked out again from its number and its difficulty, and what happened this tick has been seen already.
  write(JSON.stringify({ v: VERSION, yard: { level, go, streak, corn, bales, draft, way: movesOf(way) }, day: g.level.daily, hard, easy: g.level.easy, handicaps: handicaps?.length ? handicaps : undefined, farm: g.level.farm, weather: g.level.weather, rival: g.level.rival, acts: g.level.showdown, loadout, tools: tools?.length ? tools : undefined, met, g: { ...g, level: undefined, events: [] } }));
}

/** Keeps a run at all ten nights between two of them: only where it had got to, since the next one starts from nothing. A scratch flock is kept so too, with what it has picked up, and so is a run along the winding road, wherever on it that is. */
export function keepBetween({ level, go, streak, bales, draft, way }: Yard) {
  write(JSON.stringify({ v: VERSION, between: true, yard: { level, go, streak, bales, draft, way: movesOf(way) } }));
}
/** What is written down of a run along the winding road. The rest of it is worked out again from this. */
const movesOf = (way?: Way) => way && { seed: way.seed, log: way.log };

function write(text: string) {
  memory = store(KEY, text) ? null : text;
  // Full, perhaps. An older night must not be left there to come back in place of this one.
  if (memory) store(KEY, null);
}

export function forgetNight() {
  memory = null;
  store(KEY, null);
}

/** The night there is to go back to, if there is one. */
export function waitingNight(): Night | null {
  const text = nightText();
  if (text === null) return null;
  const night = readNight(text);
  if (!night) forgetNight();
  return night;
}

type Loose = Record<string, unknown>;
const kindOf = (x: unknown) => (x === null || x === undefined ? "none" : Array.isArray(x) ? "list" : typeof x);
const isThing = (x: unknown): x is Loose => kindOf(x) === "object";
const whole = (n: unknown, lo: number, hi: number) => Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi;
const among = (list: readonly string[]) => (k: unknown) => list.includes(k as string);

/** Whether everything `model` has is there in `x` and of the same kind. Where the model has nothing, anything goes. */
const like = (x: unknown, model: object): x is Loose => isThing(x) && Object.entries(model).every(([k, m]) => kindOf(m) === "none" || kindOf(x[k]) === kindOf(m));
const allOf = (list: unknown, ok: (x: unknown) => boolean) => Array.isArray(list) && list.every(ok);

const isBird = among(FLOCK_ORDER);
const isRaider = among(Object.keys(RAIDERS));
const isShot = among(["egg", "honey", "quill", "boot", "stone", "clod", "nail"]);
const isTool = among(TOOL_ORDER);
/** Most have no mark. */
const isMark = (k: unknown) => k === undefined || MARK_ORDER.includes(k as never);
const isBale = among(["ready", "rolling", "gone"]);
const isRow = (n: unknown) => whole(n, 0, ROWS - 1);
const onGrass = (x: Loose) => isRow(x.row) && whole(x.col, 0, COLS - 1);

/** Whether `x` could be a yard of this level. It is held up against a new one, so that whatever a yard comes to be made of is looked for here too. */
function fits(x: unknown, level: Level): x is Game {
  const model = newGame(level, 1);
  if (!like(x, model)) return false;
  // Whether there is a belt, eggs or nests goes by the level. A mate is only for two.
  for (const k of ["belt", "eggs", "nests", "barrow", "mate", "pop", "kit", "dog", "team", "marks", "harvest", "weather", "rival"] as const) if (kindOf(x[k]) !== kindOf(model[k])) return false;
  if (!like(x.recharge, model.recharge) || !like(x.tally, model.tally) || !like(x.risen, model.risen)) return false;
  // One of each, to hold the rest up against.
  const spare = newGame(LEVELS[0], 1);
  settle(spare, "goldie", 0, 0);
  const bird = spare.birds[0];
  const raider = makeRaider(spare, "fox", 0, 9);
  /** Slink is only where he is expected. */
  const slinks = (o: Loose) => o.kind !== "slink" || !!level.rival || !!level.showdown;
  /** On his own night he has a trick with him, and in the last raid it is the one he has got to. */
  const tricky = (r: Loose) => (r.kind !== "slink" || !level.showdown ? r.plan === undefined && r.grand === undefined
    : RIVAL_PLANS.includes(r.plan as never) && (r.grand === undefined || (whole(r.grand, 0, RIVAL_PLANS.length - 1) && level.showdown[r.grand as number].plan === r.plan)));
  const spawn = (s: unknown) => like(s, { at: 0, kind: "", row: 0 }) && isRaider(s.kind) && slinks(s) && isRow(s.row) && isMark(s.mark);
  const wave = (w: unknown) => like(w, { big: true, spawns: [] }) && allOf(w.spawns, spawn);
  const lob = (l: unknown) => l === null || like(l, { from: 0, to: 0, t: 0, dur: 0 });
  const shot = (s: unknown) => like(s, { id: 0, kind: "", row: 0, x: 0, dmg: 0, hit: [] }) && isShot(s.kind) && isRow(s.row) && lob(s.lob);
  const drop = (d: unknown) => like(d, { id: 0, x: 0, y: 0, vx: 0, vy: 0, restY: 0, landed: true, life: 0, value: 0 }) && (d.by === undefined || (like(d.by, { id: 0, kind: "" }) && isBird(d.by.kind)));
  const did = (d: unknown) => like(d, { ...noDoings(), n: 0, spent: 0 });
  /** What only some have, and most are without. */
  const maybe = (o: Loose, ...keys: string[]) => keys.every((k) => o[k] === undefined || (Number.isFinite(o[k]) && (o[k] as number) >= 0));
  const hen = (b: unknown) => like(b, bird) && like(b.did, bird.did) && isBird(b.kind) && onGrass(b) && maybe(b, "blaze");
  /** What a raccoon on its way out has hold of: a chicken, or on a night with tools one of those, and not both. */
  const haul = (r: Loose) => r.haul === undefined || (isThing(r.haul) && r.fleeing === true && (r.haul.tool === undefined ? hen(r.haul.bird) : r.haul.bird === undefined && !!model.kit && aTool(r.haul.tool)));
  const bale = (b: unknown) => like(b, model.bales[0]) && isBale(b.state);
  const card = (c: unknown) => like(c, { id: 0, kind: "", x: 0 }) && isBird(c.kind);
  const egg = (e: unknown) => like(e, { id: 0, row: 0, col: 0, sure: true }) && onGrass(e) && (isBird(e.bird) || isRaider(e.raider));
  const square = (m: unknown) => Array.isArray(m) && isRow(m[0]) && whole(m[1], 0, COLS - 1);
  const boons = (list: unknown) => allOf(list, among(Object.keys(BOONS)));
  return ["playing", "won", "lost"].includes(x.status as string)
    && allOf(x.birds, hen)
    && allOf(x.raiders, (r) => like(r, raider) && isRaider(r.kind) && slinks(r) && tricky(r) && isRow(r.row) && maybe(r, "slip", "slid", "keen") && isMark(r.mark) && (r.spent === undefined || r.spent === true) && (r.herded === undefined || r.herded === true) && haul(r))
    && allOf(x.shots, shot) && allOf(x.drops, drop) && allOf(x.bales, bale) && (x.bales as unknown[]).length === ROWS
    && allOf(x.plan, wave) && (x.plan as unknown[]).length === model.plan.length && whole(x.wave, 0, level.endless ? 1e6 : model.plan.length)
    && (!model.rush || (like(x.rush, model.rush) && whole(x.rush.from, 0, x.tick as number) && whole(x.rush.down, 0, x.wave as number)))
    && allOf(x.queue, spawn) && (model.upcoming ? wave(x.upcoming) : true)
    && allOf(x.upgrades, isBird) && allOf(x.second, isBird) && allOf(x.both, isBird) && fitsTraits(x.traits, level) && fitsChicks(x.chicks, x.traits, level) && allOf(x.dealt, isBird) && allOf((x.tally as Loose).used, isBird)
    && ((x.tally as Loose).guest === undefined || (isThing((x.tally as Loose).guest) && Object.values((x.tally as Loose).guest as Loose).every(Number.isInteger)))
    && Object.entries((x.tally as Loose).did as Loose).every(([k, d]) => isBird(k) && did(d))
    && (!model.pop || (like(x.pop, model.pop) && whole(x.pop.seed, -0x80000000, 0x7fffffff) && whole(x.pop.n, 1, 1e6)))
    && boons(x.boons) && (x.offer === null || boons(x.offer))
    && allOf(x.mud, square) && (x.wet === null || square(x.wet))
    && allOf(x.clear, Number.isFinite) && (x.clear as unknown[]).length === ROWS
    && (!model.belt || allOf(x.belt, card))
    && (!model.dog || (like(x.dog, model.dog) && fitsDog(x.dog)))
    && (!model.marks || (like(x.marks, model.marks) && Array.isArray(x.marks.met) && x.marks.met.every((k) => k !== undefined && isMark(k)) && whole(x.marks.down, 0, 1e6)))
    && (!model.harvest || fitsHarvest(x.harvest, level, square))
    && (!model.weather || fitsWeather(x.weather, level))
    && (!model.rival || ["due", "out", "beaten", "bale", "away"].includes(x.rival as string))
    && (!model.kit || fitsKit(x.kit, x.birds as Game["birds"], square))
    // One in the barrow at most, in the lane it is in, and nobody on the rail.
    && (!model.barrow || (like(x.barrow, model.barrow) && fitsRail(x.barrow, model.barrow.col, x.birds as Game["birds"])))
    && (!model.eggs || allOf(x.eggs, egg))
    && (!model.nests || (allOf(x.nests, (n) => typeof n === "boolean") && (x.nests as unknown[]).length === ROWS));
}

/** Traits there are, each out of what its chicken is offered, and none where they do not count. */
function fitsTraits(t: unknown, level: Level): boolean {
  const known = takesTraits(level) ? readTraits(t) : {};
  return isThing(t) && Object.entries(t).every(([k, one]) => known[k as FlockId]?.grown === (one as Loose | null)?.grown && !!known[k as FlockId]);
}

/** Chicks that could be, just as a yard has them, and none where they do not go. The first trait of each has the place of the grown one's. */
const fitsChicks = (c: unknown, traits: unknown, level: Level) =>
  JSON.stringify(c) === JSON.stringify(takesTraits(level) ? readChicks(c) : {}) && JSON.stringify(traits) === JSON.stringify(withChicks(traits as Traits, c as Chicks));

const TOOL = { id: 0, kind: "", row: 0, col: 0, hp: 0, maxHp: 0, hurt: 0, age: 0, act: 0, paid: 0, way: 1 };
const aTool = (t: unknown) => like(t, TOOL) && isTool(t.kind) && onGrass(t) && Math.abs(t.way as number) === 1 && (t.maxHp as number) > 0;

/** Tools of kinds there are, one to a square and nobody else on it, with a count of how many have been put out. */
function fitsKit(k: unknown, birds: Game["birds"], square: (m: unknown) => boolean): boolean {
  if (!like(k, newKit())) return false;
  if (!allOf(k.out, aTool)) return false;
  const all = [...birds, ...(k.out as Game["birds"])].map((o) => o.row * COLS + o.col);
  return new Set(all).size === all.length && allOf(k.wet, square) && like(k.used, newKit().used) && Object.values(k.used).every((n) => whole(n, 0, 1e6));
}

/** Fern somewhere she could be. */
const fitsDog = (d: Loose) => isRow(d.row) && among(["home", "out", "bark", "back"])(d.doing) && (d.at as number) >= 0 && (d.at as number) <= ROWS - 1
  && (d.x as number) >= -1 && (d.x as number) <= COLS && whole(d.bark, 0, 1e4) && whole(d.rest, 0, 1e4) && whole(d.runs, 0, 1e6) && (d.trick === undefined || readTrick(d.trick) !== null);

/** Tall corn no more than the night began with, and fires that are on the grass and not yet burnt out. */
function fitsHarvest(h: unknown, level: Level, square: (m: unknown) => boolean): boolean {
  if (!like(h, newHarvest(level, 1)) || !allOf(h.stalks, square) || !allOf(h.shown, (n) => whole(n, 0, 1e4)) || (h.shown as unknown[]).length !== ROWS) return false;
  const grew = (level.terrain?.stalks ?? []).map(([r, c]) => r * COLS + c);
  return (h.stalks as number[][]).every(([r, c]) => grew.includes(r * COLS + c)) && whole(h.seed, -0x80000000, 0x7fffffff) && whole(h.clock, 0, 1e6) && whole(h.burnt, 0, 1e6)
    && allOf(h.fires, (f) => like(f, { row: 0, col: 0, t: 0 }) && onGrass(f) && whole(f.t, 0, 1e5));
}

/** A spell that is no further on than one goes, and one to come in a wave there is. */
const fitsWeather = (w: unknown, level: Level) => like(w, newWeather(level, 1)) && whole(w.seed, -0x80000000, 0x7fffffff) && whole(w.n, 0, 1e6) && whole(w.t, 0, sec(WEATHER_WARNING + SPELL))
  && Math.abs(w.way as number) === 1 && whole(w.wave, 0, level.endless ? 1e6 : level.waves) && whole(w.after, 0, 1e4);

function fitsRail(b: Loose, col: number, birds: Game["birds"]): boolean {
  const on = birds.filter((o) => o.col === col);
  return b.col === col && isRow(b.row) && isRow(b.to) && whole(b.want, -1, ROWS - 1) && whole(b.rest, 0, BARROW_REST)
    && Math.round(b.at as number) === b.row && on.length < 2 && on.every((o) => o.row === b.row);
}

/** What a night kept from before there was popcorn, or before anyone counted what each chicken does, is without. Whoever is there already starts from nothing, though how many of each have come is known. A chicken who has joined the game since has a card that is ready. */
function sinceKept(g: unknown, level: Level): Loose {
  if (!isThing(g) || !Array.isArray(g.birds) || !isThing(g.tally)) return {};
  const calls = isThing(g.tally.calls) ? g.tally.calls : {};
  const joined = FLOCK_ORDER.filter((k) => !DEALT.includes(k));
  return {
    ...(isThing(g.recharge) && { recharge: { ...g.recharge, ...Object.fromEntries(joined.filter((k) => !(k in (g.recharge as Loose))).map((k) => [k, 0])) } }),
    ...(g.pop === undefined && { pop: newPopcorn(level, Number(g.seed) | 0) }),
    // And from before there were tools, they have all still to be put out.
    ...(g.kit === undefined && takesTools(level) && { kit: newKit() }),
    // Or from before there was a dog, she is at home and ready.
    ...(g.dog === undefined && takesDog(level) && { dog: newDog() }),
    // Nobody who had come by then had a mark, and none of those still to come in a night worked out ahead.
    ...(g.marks === undefined && takesMarks(level) && { marks: newMarks() }),
    // Tall corn that was not there yet, on a night that has been given some since, has all still to be trodden down.
    ...(g.harvest === undefined && isHarvestYard(level) && { harvest: newHarvest(level, Number(g.seed) | 0) }),
    ...(!g.tally.did && {
      birds: g.birds.map((b: object) => ({ ...b, did: noDoings() })),
      tally: { ...g.tally, did: Object.fromEntries(Object.entries(calls).map(([k, n]) => [k, { ...noDoings(), n, spent: 0 }])) },
    }),
  };
}

const YARDS = [0, DAILY_ID, BASKET_ID, DEN_ID, LONG_ID, DRAFT_ID, WINDING_ID, RUSH_ID, SHOWDOWN_ID, ...[...STARRED, ...PUZZLE_YARDS].map((l) => l.id)];

/** Makes a night out of what was kept, or nothing at all if any of it is not as it should be. */
export function readNight(text: string, today = todayKey()): Night | null {
  try {
    const o = JSON.parse(text) as Loose;
    if (!isThing(o) || o.v !== VERSION || !isThing(o.yard)) return null;
    const { level: id, go, streak, corn, bales, draft: kept, way: moves } = o.yard;
    if (!YARDS.includes(id as number) || !Number.isFinite(go)) return null;
    const run = id === BASKET_ID || id === DEN_ID || id === LONG_ID || id === DRAFT_ID || id === WINDING_ID;
    if (run ? !whole(streak, 0, id === LONG_ID ? LEVELS.length - 1 : id === DRAFT_ID ? DRAFT_YARDS - 1 : 1e5) : streak !== undefined) return null;
    // A scratch flock is as far along as its yard says. Only the first yard can be without one, and only between two can there be a pick to make.
    const draft = kept === undefined ? undefined : readDraft(kept);
    if (id === DRAFT_ID ? (draft ? draft.held !== streak : draft === null || streak !== 0) : kept !== undefined) return null;
    if (draft && draftPicking(draft) && o.between !== true) return null;
    // A run along the winding road is always written with its moves, has held as many yards as it says, and is not over. In play, it has come to a yard.
    const way = moves === undefined ? undefined : readWay(moves);
    if (id === WINDING_ID ? !way?.path.length || way.held !== streak || way.at === "end" || (way.at !== "yard" && o.between !== true) : moves !== undefined) return null;
    if (corn !== undefined && !Number.isFinite(corn)) return null;
    if (id === LONG_ID ? !whole(bales, 0, (streak as number) * ROWS) : bales !== undefined) return null;
    if (o.between === true) {
      if (id !== WINDING_ID && ((id !== LONG_ID && id !== DRAFT_ID) || !streak)) return null;
      const yard = { level: id, go, streak, bales, draft, way } as Yard;
      return { yard, g: newGame(yardFor(yard), 1), hard: false, loadout: [], met: [], between: true };
    }
    // Yesterday's daily yard is over.
    if (id === DAILY_ID && o.day !== today) return null;
    if (!allOf(o.loadout, isBird) || !Array.isArray(o.met)) return null;
    const yard = { level: id, go, streak, corn, bales, draft, way } as Yard;
    const hard = o.hard === true;
    const plain = yardFor(yard);
    // Handicaps the night does not take are dropped, and what is left is done to it again.
    // The farm is as it was when the night began, whatever has been built or taken back since.
    const level = acted(rivalled(weathered(farmed(handicapped(atDifficulty(plain, hard ? "hard" : o.easy === true ? "easy" : "normal"), o.handicaps as HandicapId[] | undefined), readFarm(o.farm)), readWeather(o.weather)), readRivalAt(o.rival)), readActs(o.acts));
    if ((o.loadout as unknown[]).length > LOADOUT + morePerches(level)) return null;
    const handicaps = level.handicaps ?? [];
    // A night kept from before a bird had two upgrades to pick from has only firsts, and one from before she could have both has nobody with both. From before there were traits, nobody has one, and from before there were chicks, everybody is grown.
    const g = { ...(o.g as Loose), second: (o.g as Loose | null)?.second ?? [], both: (o.g as Loose | null)?.both ?? [], traits: (o.g as Loose | null)?.traits ?? {}, chicks: (o.g as Loose | null)?.chicks ?? {}, level, events: [], ...sinceKept(o.g, level) } as Loose;
    // And one from before promoted birds had powers has them all ready. The same goes for a nurse's balm, and for a magnet and its bucket.
    if (Array.isArray(g.birds)) g.birds = g.birds.map((b) => (isThing(b) ? { ...b, power: b.power ?? 0, balm: b.balm ?? 0, pull: b.pull ?? 0, tin: b.tin ?? 0 } : b));
    // A chicken nobody had heard of when it was kept has a card like the rest, and is ready.
    if (isThing(g.recharge)) g.recharge = { ...g.recharge, ...Object.fromEntries(FLOCK_ORDER.filter((k) => !DEALT.includes(k)).map((k) => [k, (g.recharge as Loose)[k] ?? 0])) };
    if (!fits(g, level)) return null;
    return { yard, g, hard, handicaps, loadout: (o.loadout as FlockId[]).filter((k) => !level.barred?.includes(k)), met: RAIDER_ORDER.filter((k) => (o.met as unknown[]).includes(k)), tools: readTools(o.tools) };
  } catch {
    return null;
  }
}

/** What a kept night is called, and how far it had got. */
export function nightWords({ yard, g, hard, between }: Night): string {
  if (g.level.draft) {
    const { draft } = g.level;
    return `${DRAFT_NAME}, ${draftPicking(draft) ? `${draft.held} of ${DRAFT_YARDS} held, with one to pick` : `yard ${draft.held + 1}, ${between ? "not begun" : g.wave ? `wave ${g.wave}` : "before the first wave"}`}`;
  }
  if (g.level.way) {
    const { way } = g.level;
    const { kind, name } = wayPlace(way)!;
    const where = way.at === "road" ? "with a way to pick" : way.at === "yard" ? `${name}, ${between ? "not begun" : g.wave ? `wave ${g.wave}` : "before the first wave"}` : kind === "trader" ? "at the trader" : kind === "rest" || kind === "meet" ? "stopped by the road" : `${name} held, with something to pick`;
    return `${WINDING_NAME}, step ${way.path.length} of ${WAY_STEPS}: ${where}`;
  }
  if (g.level.leg) return `One long night, night ${g.level.leg}, ${between ? "not begun" : g.wave ? `wave ${g.wave}` : "before the first wave"}`;
  const n = g.level.handicaps?.length ?? 0;
  const name = `${nightLabel(g.level)}${hard ? ", on Hard" : g.level.easy ? ", on Easy" : ""}${n ? `, ${n} ${n === 1 ? "handicap" : "handicaps"}` : ""}`;
  if (yard.streak !== undefined) return `${name}, yard ${yard.streak + 1}`;
  if (g.eggs || g.nests) return name;
  if (isStill(g)) return `${name}, still being set out`;
  if (g.rush) return `${name}, ${g.wave ? `round ${g.wave}` : "before the first round"}`;
  return `${name}, ${g.wave ? `wave ${g.wave}` : "before the first wave"}`;
}
