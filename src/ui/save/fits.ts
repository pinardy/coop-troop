import {
  BARGAIN_ORDER, BARROW_REST, BASKETS, BOONS, CHICKS, CHICK_LASTS, CHICK_WAITS, COLS, COMING, EGGS_KEEP, FLOCK_ORDER, GOING, LAMP_FULL, LEVELS, MARK_ORDER, RAIDERS, RATTLE,
  RIVAL_PLANS, ROWS, SIEGE, SPELL, STILTS, SUN_MOST, TERMS, TOOL_ORDER, TURNING, WEATHER_WARNING, isBoss, makeRaider, newFlood, newGame, newGate, newHarvest, newKit, newPedlar, newRun,
  newVisitor, newWeather, CUD, GATE_OUT, STAYS_MOST, hasPostOn, isWater, noDoings, readChicks, readTraits, readTrick, bringFriend, readFriend, FRIEND_DOES,
  HELPER_HOME, takesFriend, rowsOf, sec, settle, takesAgain, takesPocket, takesTraits, readPocket, readAir, lasts, FIREWORK, POCKETS, withChicks, BACK_WALL, colsOf, isLane, newEnds, newFete,
  TREATS, FETES,
  WON, canBeWon, jobOf,
  ACTS, ACT_ORDER, HUSH,
  type ActId, CART_THINGS, CLIMB, cornOnWay, newCart,
  type AimGoes, type Chicks, type Den, type FlockId, type Game, type Level, type PocketId, type RaiderId, type Siege, type Traits,
} from "../../game";
import { BALM } from "../../game/birds/helpers";

// Whether something that was kept could be a yard. It is held up against a new one of the same level, so that whatever a
// yard comes to be made of is looked for here too, and after that each part of it has a check of its own.

export type Loose = Record<string, unknown>;
type Check = (x: unknown) => boolean;
const kindOf = (x: unknown) => (x === null || x === undefined ? "none" : Array.isArray(x) ? "list" : typeof x);
export const isThing = (x: unknown): x is Loose => kindOf(x) === "object";
export const whole = (n: unknown, lo: number, hi: number) => Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi;
const among = (list: readonly string[]) => (k: unknown) => list.includes(k as string);
/** Whether everything `model` has is there in `x` and of the same kind. Where the model has nothing, anything goes. */
const like = (x: unknown, model: object): x is Loose => isThing(x) && Object.entries(model).every(([k, m]) => kindOf(m) === "none" || kindOf(x[k]) === kindOf(m));
export const allOf = (list: unknown, ok: Check): list is unknown[] => Array.isArray(list) && list.every(ok);

const SEED = [-0x80000000, 0x7fffffff] as const;
/** More of anything than there will ever be. */
const LOTS = 1e6;

export const isBird = among(FLOCK_ORDER);
const isRaider = among(Object.keys(RAIDERS));
const isShot = among(["egg", "honey", "quill", "boot", "stone", "clod", "nail", "olive"]);
const isTool = among(TOOL_ORDER);
const isBargain = among(BARGAIN_ORDER);
/** Most have no mark. */
const isMark = (k: unknown) => k === undefined || MARK_ORDER.includes(k as never);
/** How many lanes there are in the yard that is being looked at. */
let lanes = ROWS;
/** And the yard's ground: some numbers may be no lane's, and a lane may be a short one. */
let ground: Level = LEVELS[0];
const isRow = (n: unknown) => whole(n, 0, lanes - 1) && isLane(ground, n as number);
const onGrass = (x: Loose) => isRow(x.row) && whole(x.col, 0, colsOf(ground) - 1);
const isSquare = (m: unknown) => Array.isArray(m) && onGrass({ row: m[0], col: m[1] });
const boons = (list: unknown) => allOf(list, among(Object.keys(BOONS)));
/** What only some have, and most are without. */
const maybe = (o: Loose, ...keys: string[]) => keys.every((k) => o[k] === undefined || (Number.isFinite(o[k]) && (o[k] as number) >= 0));

/** One of each, to hold the rest up against. */
const spare = newGame(LEVELS[0], 1);
settle(spare, "goldie", 0, 0);
const BIRD = spare.birds[0];
const RAIDER = makeRaider(spare, "fox", 0, 9);
const BALE = spare.bales[0];
const TOOL = { id: 0, kind: "", row: 0, col: 0, hp: 0, maxHp: 0, hurt: 0, age: 0, act: 0, paid: 0, way: 1 };

const isHen = (b: unknown) => like(b, BIRD) && like(b.did, BIRD.did) && isBird(b.kind) && onGrass(b) && whole(b.balm, 0, BALM) && maybe(b, "blaze", "legs")
  && (b.sun === undefined || whole(b.sun, 0, SUN_MOST));
const aTool = (t: unknown) => like(t, TOOL) && isTool(t.kind) && onGrass(t) && Math.abs(t.way as number) === 1 && (t.maxHp as number) > 0;

// ---- Raiders ----

/** Slink is only where he is expected. */
const slinks = (o: Loose, level: Level) => o.kind !== "slink" || !!level.rival || !!level.showdown || !!level.lead?.slink;

/** On his own night he has a trick with him, and in the last raid it is the one he has got to. Nobody else has either. */
function fitsTrick({ kind, plan, grand }: Loose, { showdown, lead }: Level): boolean {
  // Sent by the player he has the one the yard says.
  if (kind === "slink" && lead) return plan === lead.slink && grand === undefined;
  if (kind !== "slink" || !showdown) return plan === undefined && grand === undefined;
  return RIVAL_PLANS.includes(plan as never) && (grand === undefined || (whole(grand, 0, RIVAL_PLANS.length - 1) && showdown[grand as number].plan === plan));
}

/** What a raccoon on its way out has hold of: a chicken, or on a night with tools one of those, and not both. */
function fitsHaul({ haul, fleeing }: Loose, tools: boolean): boolean {
  if (haul === undefined) return true;
  return isThing(haul) && fleeing === true && (haul.tool === undefined ? isHen(haul.bird) : haul.bird === undefined && tools && aTool(haul.tool));
}

/** What Stilts is up to, which she always has and nobody else does, and a toad that has gone over somebody. */
function fitsWade({ kind, wade, leapt }: Loose): boolean {
  if (leapt !== undefined && (leapt !== true || kind !== "toad")) return false;
  if (kind !== "stilts") return wade === undefined;
  return like(wade, { does: "", row: 0, col: 0, wings: 0, called: true, over: [] }) && among(["stab", "fly", "call"])(wade.does) && isRow(wade.row) && whole(wade.col, 0, COLS)
    && whole(wade.wings, 0, 1e4) && allOf(wade.over, Number.isInteger) && wade.over.length <= STILTS.over;
}

/** What a boss that has turned has going on. Only the boss of a night where that changes anything ever does. */
function fitsHalf({ kind, half, maxHp }: Loose, level: Level): boolean {
  if (half === undefined) return true;
  return !!level.halfway && isBoss(kind as RaiderId) && like(half, { turn: 0, next: 0, at: 0, on: 0, was: 0, to: 0 }) && whole(half.turn, 0, TURNING) && whole(half.next, 0, 1e4)
    && whole(half.at, 0, 1e3) && whole(half.on, 0, 1e4) && whole(half.to, -1, COLS - 1) && (half.was as number) >= 0 && (half.was as number) <= (maxHp as number);
}

/** Whether it came as a ghost, which is only for the night that has any. */
const fitsSheet = ({ sheet }: Loose, level: Level) => sheet === undefined || (level.fete === "sheets" && whole(sheet, -1, LOTS));

/** What one has arranged with another, on a night that has any of that: an act that is its own to be in, and somebody to be in it with. */
function fitsTie({ id, kind, came, with: tie }: Loose, level: Level, all: readonly unknown[]): boolean {
  if (came !== undefined && !(level.gang && among(ACT_ORDER)(came))) return false;
  if (tie === undefined) return true;
  if (!level.gang || !like(tie, { act: "", id: 0, lead: true, t: 0 }) || !among(ACT_ORDER)(tie.act)) return false;
  const act = ACTS[tie.act as ActId];
  if (kind !== (tie.lead ? act.lead : act.second) && !(kind === "bruin" && tie.lead && act.id === "rider")) return false;
  if (!whole(tie.t, tie.act === "howl" ? HUSH : 0, 1e5) || !maybe(tie, "at", "sat") || !!act.second !== !!tie.id) return false;
  return !act.second || all.some((o) => isThing(o) && o.id === tie.id && isThing(o.with) && o.with.id === id && o.with.act === tie.act && o.with.lead === !tie.lead);
}

/** How far along the road it has got over a wall, and how far it is up the next, where there is a road. */
const fitsClimb = ({ stile, climb }: Loose, level: Level) => (stile === undefined || (!!level.cart && whole(stile, 0, LOTS)))
  && (climb === undefined || (!!level.cart && whole(climb, 0, sec(CLIMB) * 40)));

const fitsRaider = (level: Level, tools: boolean): Check => (r) =>
  like(r, RAIDER) && isRaider(r.kind) && slinks(r, level) && fitsTrick(r, level) && isRow(r.row) && maybe(r, "slip", "slid", "keen", "sip") && isMark(r.mark)
  && (r.spent === undefined || r.spent === true) && (r.herded === undefined || r.herded === true) && fitsHaul(r, tools) && fitsWade(r) && fitsHalf(r, level)
  && fitsSheet(r, level) && fitsClimb(r, level) && (r.round === undefined || (!!level.ends?.turns?.includes(r.kind as RaiderId) && among(["going", "been"])(r.round)));

const fitsSpawn = (level: Level): Check => (s) => like(s, { at: 0, kind: "", row: 0 }) && isRaider(s.kind) && slinks(s, level) && isRow(s.row) && isMark(s.mark)
  && (s.act === undefined || (!!level.gang && among(ACT_ORDER)(s.act) && (s.kind === ACTS[s.act as ActId].lead || (s.kind === "bruin" && s.act === "rider"))));
const fitsWave = (level: Level): Check => (w) => like(w, { big: true, spawns: [] }) && allOf(w.spawns, fitsSpawn(level));

// ---- What is in the air or on the grass ----

const fitsLob: Check = (l) => l === null || like(l, { from: 0, to: 0, t: 0, dur: 0 });
const fitsShot: Check = (s) => like(s, { id: 0, kind: "", row: 0, x: 0, dmg: 0, hit: [] }) && isShot(s.kind) && isRow(s.row) && fitsLob(s.lob)
  && [s.back, s.over].every((o) => o === undefined || o === true);
/** Something of the day's to be tapped, which there is only on a day that has it, and on a square of the grass. */
function fitsTreat({ treat, left, restY, x }: Loose): boolean {
  if (treat === undefined) return left === undefined;
  return !!ground.fete && among(TREATS)(treat) && ground.fete === `${treat}s` && isRow(Math.floor(restY as number)) && (x as number) >= 0 && (x as number) <= COLS
    && (treat === "pancake" ? whole(left, 0, 1e4) : left === undefined);
}
const fitsCorn: Check = (d) => like(
  d, { id: 0, x: 0, y: 0, vx: 0, vy: 0, restY: 0, landed: true, life: 0, value: 0 }
) && (d.by === undefined || (like(d.by, { id: 0, kind: "" }) && isBird(d.by.kind))) && fitsTreat(d);
const fitsBale: Check = (b) => like(b, BALE) && among(["ready", "rolling", "gone"])(b.state);

/** Fidgets on their way, each to a square nobody else is on or bound for. There is no list until one has been sent. */
function fitsTrots(list: unknown, birds: Game["birds"]): boolean {
  if (list === undefined) return true;
  const ok: Check = (t) => like(t, { row: 0, col: 0, t: 0, dur: 0 }) && onGrass(t) && whole(t.dur, 1, 1e4) && whole(t.t, 0, t.dur as number) && isHen(t.bird) && (t.bird as Loose).kind === "fidget";
  if (!allOf(list, ok)) return false;
  const all = [...birds, ...(list as NonNullable<Game["trots"]>).map((t) => t.bird)].map((b) => b.row * COLS + b.col);
  return !list.length || new Set(all).size === all.length;
}

/** No more goes had than there are in it, and those only counted where there is more than one. */
const fitsGoes = ({ id, used, had }: Loose) => (used && POCKETS[id as PocketId].goes ? whole(had, 1, POCKETS[id as PocketId].goes!) : had === undefined);
/** What was in the pocket, whether it has been used, and where a firework has got to if one is on its way, or how long there is to go of what a weathervane was turned to. */
function fitsPocket(level: Level, p: unknown, wave: number): boolean {
  if (!like(p, { id: "", used: 0 }) || !readPocket(p.id) || !whole(p.used, 0, wave) || !fitsGoes(p) || (p.paid !== undefined && p.paid !== true)) return false;
  const t = p.turned;
  if (t !== undefined && !(p.id === "vane" && (p.used as number) > 0 && like(t, { to: "", left: 0 }) && !!readAir(t.to) && whole(t.left, 1, lasts(readAir(t.to)!)))) return false;
  const f = p.fly;
  return f === undefined || (p.id === "firework" && (p.used as number) > 0 && like(f, { row: 0, at: 0, past: [] }) && whole(f.row, 0, rowsOf(level) - 1)
    && (f.at as number) >= FIREWORK.from && (f.at as number) <= FIREWORK.to && allOf(f.past, (id) => whole(id, 0, LOTS)));
}

/** Whoever has been won over: no more of them than there have been treats given, each somewhere along a lane and about something that one of its kind does. */
const fitsWon = (won: unknown, p: unknown): boolean => {
  if (!like(p, { id: "", used: 0 }) || p.id !== "treats" || !p.used) return false;
  const model = { id: 0, kind: "", row: 0, x: 0, hp: 0, maxHp: 0, hurt: 0, stride: 0, doing: "", t: 0, shook: 0, wait: 0, left: 0, prey: 0, lane: 0 };
  return allOf(won, (w) => like(w, model) && isRaider(w.kind) && canBeWon(w.kind as RaiderId) && isRow(w.row) && isRow(w.lane) && (w.x as number) >= -1 && (w.x as number) <= COLS + 4
    && (w.hp as number) >= 0 && (w.hp as number) <= (w.maxHp as number) && (w.maxHp as number) <= 1e5 && (w.stride as number) >= 0
    && among(jobOf(w.kind as RaiderId) === "hold" ? ["eats", "work", "off"] : ["eats", "work", "out", "back", "off"])(w.doing)
    && [w.id, w.hurt, w.t, w.shook, w.wait, w.prey].every((n) => whole(n, 0, LOTS)) && whole(w.left, 0, Math.max(WON.few, WON.cobs, WON.goes, WON.leafs)))
    && (won as unknown[]).length <= ((p as Loose).had as number);
};

// ---- What has been counted ----

function fitsTally({ used, guest, did }: Loose): boolean {
  const doings: Check = (d) => like(d, { ...noDoings(), n: 0, spent: 0 });
  return allOf(used, isBird) && (guest === undefined || (isThing(guest) && Object.values(guest).every(Number.isInteger))) && Object.entries(did as Loose).every(([k, d]) => isBird(k) && doings(d));
}

// ---- Who the flock is ----

/** Traits there are, each out of what its chicken is offered, and none where they do not count. */
function fitsTraits(t: unknown, level: Level): boolean {
  const known = takesTraits(level) ? readTraits(t) : {};
  return isThing(t) && Object.entries(t).every(([k, one]) => known[k as FlockId]?.grown === (one as Loose | null)?.grown && !!known[k as FlockId]);
}

/** Chicks that could be, just as a yard has them, and none where they do not go. The first trait of each has the place of the grown one's. */
const fitsChicks = (c: unknown, traits: unknown, level: Level) =>
  JSON.stringify(c) === JSON.stringify(takesTraits(level) ? readChicks(c) : {}) && JSON.stringify(traits) === JSON.stringify(withChicks(traits as Traits, c as Chicks));

// ---- What only some nights have ----

/** One in the barrow at most, in the lane it is in, and nobody on the rail. */
function fitsBarrow(b: Loose, col: number, birds: Game["birds"]): boolean {
  const on = birds.filter((o) => o.col === col);
  return b.col === col && isRow(b.row) && isRow(b.to) && whole(b.want, -1, lanes - 1) && whole(b.rest, 0, BARROW_REST)
    && Math.round(b.at as number) === b.row && on.length < 2 && on.every((o) => o.row === b.row);
}

/** Tools of kinds there are, one to a square and nobody else on it, with a count of how many have been put out. */
function fitsKit(k: Loose, birds: Game["birds"]): boolean {
  if (!allOf(k.out, aTool)) return false;
  const all = [...birds, ...(k.out as Game["birds"])].map((o) => o.row * COLS + o.col);
  return new Set(all).size === all.length && allOf(k.wet, isSquare) && like(k.used, newKit().used) && Object.values(k.used).every((n) => whole(n, 0, LOTS));
}

/** Fern somewhere she could be. */
const fitsDog = (d: Loose) => isRow(d.row) && among(["home", "out", "bark", "back"])(d.doing) && (d.at as number) >= 0 && (d.at as number) <= lanes - 1
  && (d.x as number) >= (ground.ends ? BACK_WALL : -1) && (d.x as number) <= COLS
  && whole(d.bark, 0, 1e4) && whole(d.rest, 0, 1e4) && whole(d.runs, 0, LOTS) && (d.trick === undefined || readTrick(d.trick) !== null);

/** And whoever came in her place. She is never anywhere but at home, and he is only out with somebody to be after. */
const fitsFriend = (f: Loose) => isRow(f.row) && isRow(f.to) && among(f.id === "goose" ? ["home"] : ["home", "stalk", "out", "act", "back"])(f.doing) && among(FRIEND_DOES)(f.did)
  && (f.at as number) >= 0 && (f.at as number) <= lanes - 1 && (f.x as number) >= HELPER_HOME && (f.x as number) <= COLS
  && whole(f.t, 0, 1e3) && whole(f.rest, 0, 1e4) && whole(f.prey, 0, LOTS) && whole(f.n, 0, LOTS);

/** Tall corn no more than the night began with, unless there is more of it down the road, and fires that are on the grass and not yet burnt out. */
function fitsHarvest(h: unknown, level: Level): boolean {
  if (!like(h, newHarvest(level, 1)) || !allOf(h.stalks, isSquare) || !allOf(h.shown, (n) => whole(n, 0, 1e4)) || h.shown.length !== lanes) return false;
  const grew = (level.terrain?.stalks ?? []).map(([r, c]) => r * COLS + c);
  return (h.stalks as number[][]).every(([r, c]) => cornOnWay(level) || grew.includes(r * COLS + c)) && whole(h.seed, ...SEED) && whole(h.clock, 0, LOTS) && whole(h.burnt, 0, LOTS)
    && allOf(h.fires, (f) => like(f, { row: 0, col: 0, t: 0 }) && onGrass(f) && whole(f.t, 0, 1e5));
}

/** A spell that is no further on than one goes, and one to come in a wave there is. */
const fitsWeather = (w: unknown, level: Level) => like(w, newWeather(level, 1)) && whole(w.seed, ...SEED) && whole(w.n, 0, LOTS) && whole(w.t, 0, sec(WEATHER_WARNING + SPELL))
  && Math.abs(w.way as number) === 1 && whole(w.wave, 0, level.endless ? LOTS : level.waves) && whole(w.after, 0, 1e4);

/** Each kind by what it counts, none of them more than there are. */
function fitsAim(a: unknown, model: AimGoes): boolean {
  if (!like(a, model) || a.kind !== model.kind || (a.failed !== undefined && a.failed !== true)) return false;
  const upTo = (n: unknown, most: number) => Number.isFinite(n) && (n as number) >= 0 && (n as number) <= most;
  switch (model.kind) {
    case "chicks":
      return isRow(a.post) && whole(a.wait, -1, CHICK_WAITS) && [a.sent, a.home, a.lost].every((n) => whole(n, 0, CHICKS))
        && allOf(a.out, (c) => like(c, { id: 0, row: 0, x: 0, pluck: 0, caught: 0 }) && whole(c.caught, 0, 2) && whole(c.id, 1, a.sent as number) && isRow(c.row)
          && upTo((c.x as number) + 1, COLS + 2) && (c.pluck as number) <= CHICK_LASTS)
        && a.out.length + (a.home as number) + (a.lost as number) === a.sent;
    case "lantern":
      return upTo(a.oil, LAMP_FULL) && upTo(a.low, LAMP_FULL) && whole(a.cans, 0, LOTS) && whole(a.hurt, 0, 60);
    case "basket":
      return whole(a.seed, ...SEED) && whole(a.come, 0, BASKETS) && whole(a.wait, -1, LOTS) && whole(a.thief, 0, LOTS) && whole(a.home, 0, BASKETS) && whole(a.lost, 0, BASKETS)
        && (a.at === null || (like(a.at, { row: 0, x: 0, held: true, lain: 0 }) && isRow(a.at.row) && upTo(a.at.x, COLS + 2) && whole(a.at.lain, 0, EGGS_KEEP)))
        && (a.home as number) + (a.lost as number) + (a.at ? 1 : 0) === a.come;
  }
}

/** A gate that is no further through the night than there are times for it to open, and not both open and barred. No more has been paid for than there was a use for. */
function fitsGate(o: unknown, level: Level): boolean {
  const { opens } = level.gate!;
  if (!like(o, newGate(level)) || !whole(o.n, 0, opens.length) || !whole(o.t, 0, sec(RATTLE)) || !whole(o.bars, 0, opens.length)) return false;
  return !(o.open && (o.barred || o.t)) && (o.n as number) + (o.barred ? 1 : 0) >= (o.bars as number) && (o.n !== opens.length || !(o.open || o.barred || o.t));
}

/** The pedlar no further along than he goes, after a wave there is, with two different bargains or none, and only what he could have struck. */
function fitsPedlar(p: unknown, level: Level): boolean {
  if (!like(p, newPedlar(level, 1)) || !allOf(p.shown, isBargain) || p.shown.length > 4 || !among(["away", "in", "out"])(p.at)) return false;
  const { offer, struck } = p;
  const waiting = offer === null || (p.at === "in" && allOf(offer, isBargain) && offer.length === 2 && offer[0] !== offer[1]);
  return waiting && whole(p.seed, ...SEED) && whole(p.wave, 0, level.waves) && whole(p.calls, 0, 2) && whole(p.t, 0, Math.max(COMING, GOING)) && whole(p.turn, 0, 1)
    && allOf(struck, (s) => like(s, { id: "", wave: 0, left: 0 }) && isBargain(s.id) && whole(s.wave, 1, level.waves) && whole(s.left, 0, sec(TERMS.fresh.dry)))
    && struck.length <= 2;
}

/** A cow in a lane she could be in, no longer about it than she would be, or an owl with a post where there may be one. */
function fitsVisitor(v: unknown, level: Level): boolean {
  if (!like(v, newVisitor(level, 1)) || v.id !== level.visitor || !whole(v.seed, ...SEED) || !whole(v.t, 0, sec(999))) return false;
  if (v.id === "owl")
    return among(["away", "in", "up", "stoop", "back"])(v.at) && hasPostOn(level, v.row as number, v.col as number) && whole(v.cd, 0, sec(60)) && whole(v.wants, 0, 60)
      && whole(v.prey, 0, LOTS) && whole(v.had, 0, LOTS) && Number.isFinite(v.x) && Number.isFinite(v.y);
  const lane: Check = (row) => isRow(row) && !isWater(level, row as number);
  return among(["away", "coming", "in", "grazing", "over", "home"])(v.at) && (v.at === "away" || lane(v.row)) && isRow(v.from) && whole(v.calls, 0, 2) && whole(v.wave, 0, level.waves)
    && whole(v.after, 0, sec(60)) && [v.x, v.to].every((x) => Number.isFinite(x) && (x as number) >= 0 && (x as number) <= GATE_OUT) && [1, -1].includes(v.way as number)
    && whole(v.stay, 0, STAYS_MOST) && whole(v.fill, 0, sec(CUD.most)) && whole(v.moves, 0, 1) && whole(v.next, -1, 1) && whole(v.bite, 0, sec(CUD.eats));
}

/** No more in a row than the most there have been, and no more of those than waves sent early. */
const fitsRun = (r: unknown, { early }: Loose) => like(r, newRun()) && whole(early, 0, LOTS) && whole(r.best, 0, early as number) && whole(r.n, 0, r.best as number) && whole(r.paid, 0, LOTS);

/** What the day has brought: things on squares, none more than there is of it, and for the sun, in lanes there are. */
function fitsFete(f: unknown, level: Level): boolean {
  if (!like(f, newFete(level, 1)) || !FETES.includes(level.fete!)) return false;
  const lane: Check = (n) => (level.fete === "sun" ? isRow(n) : n === -1);
  return whole(f.seed, ...SEED) && whole(f.n, 0, LOTS) && whole(f.clock, -1, LOTS) && whole(f.had, 0, LOTS) && lane(f.at) && lane(f.then)
    && allOf(f.things, (t) => like(t, { id: 0, row: 0, col: 0, t: 0, hp: 0 }) && onGrass(t) && whole(t.t, 0, LOTS) && (t.hp as number) >= 0) && f.things.length <= lanes * COLS;
}

/** What there is on the road and has come of it: no two things on a square, and the ground never longer about moving than it is. */
function fitsCart(c: unknown, level: Level): boolean {
  const model = newCart(level, 1);
  if (!like(c, model) || !like(c.told, model.told) || !Object.values(c.told as Loose).every((n) => whole(n, 0, LOTS))) return false;
  const thing: Check = (t) => like(t, { kind: "", row: 0, col: 0 }) && among(CART_THINGS)(t.kind) && onGrass(t);
  return whole(c.seed, ...SEED) && whole(c.at, 0, LOTS) && whole(c.clock, 1, sec(level.cart!.every)) && whole(c.swept, 0, LOTS) && whole(c.snapped, 0, LOTS)
    && allOf(c.things, thing) && new Set((c.things as unknown as { row: number; col: number }[]).map((t) => t.row * COLS + t.col)).size === c.things.length;
}

/** The river in none but the lanes it goes into, or that Stilts can call it into where she is coming, and not on its way into some while it is still in others. */
function fitsFlood(f: unknown, level: Level, plan: Game["plan"]): boolean {
  if (!like(f, newFlood(level, 1))) return false;
  const called = plan.some((w) => w.spawns.some((s) => s.kind === "stilts"));
  const wet: Check = (list) => allOf(list, (row) => (called ? isRow(row) : level.flood!.lanes.includes(row as number))) && new Set(list).size === list.length;
  return wet(f.under) && wet(f.coming) && wet(f.was) && !((f.under as unknown[]).length && (f.coming as unknown[]).length) && whole(f.clock, 0, LOTS) && whole(f.seed, ...SEED);
}

const fitsEgg: Check = (e) => like(e, { id: 0, row: 0, col: 0, sure: true }) && onGrass(e) && (isBird(e.bird) || isRaider(e.raider));

/** Somebody out of her square, on her way along the lane she left it in. */
const fitsOut = (s: unknown) => like(s, { bird: {}, from: 0, doing: "", cd: 0, knack: 0 }) && isHen({ ...(s.bird as Loose), col: s.from }) && among(["out", "home"])(s.doing)
  && Number.isFinite((s.bird as Loose).col) && ((s.bird as Loose).col as number) >= (s.from as number) && ((s.bird as Loose).col as number) < COLS
  && whole(s.cd, 0, 1e4) && whole(s.knack, 0, 1e4);

/** The dens the night has, none with more to it than it began with, and no more chickens out than can be. */
function fitsSiege(s: unknown, level: Level, model: Siege): boolean {
  if (!like(s, model) || !allOf(s.dens, (d) => like(d, model.dens[0])) || !allOf(s.out, fitsOut) || s.out.length > SIEGE.most) return false;
  const dens = s.dens as unknown as Den[];
  return dens.length === model.dens.length && allOf(s.tired, (n) => whole(n, 0, LOTS)) && whole(s.trips, 0, LOTS) && whole(s.seed, ...SEED)
    && dens.every((d, i) => d.row === model.dens[i].row && d.hp >= 0 && d.hp <= level.siege!.hp && whole(d.calm, 0, LOTS) && whole(d.burn, 0, 1e4) && whole(d.nip, 0, 1e4));
}

/** Those parts, each there on just the nights that a new yard has it. A mate is only for two, and so is a team. */
const SOME = {
  belt: (x) => allOf(x.belt, (c) => like(c, { id: 0, kind: "", x: 0 }) && isBird(c.kind)),
  eggs: (x) => allOf(x.eggs, fitsEgg),
  nests: (x) => allOf(x.nests, (n) => typeof n === "boolean") && x.nests.length === lanes,
  barrow: (x, _, model) => like(x.barrow, model.barrow!) && fitsBarrow(x.barrow, model.barrow!.col, x.birds as Game["birds"]),
  pop: (x, _, model) => like(x.pop, model.pop!) && whole(x.pop.seed, ...SEED) && whole(x.pop.n, 1, LOTS),
  kit: (x) => like(x.kit, newKit()) && fitsKit(x.kit, x.birds as Game["birds"]),
  dog: (x, _, model) => like(x.dog, model.dog!) && fitsDog(x.dog),
  friend: (x, _, model) => like(x.friend, model.friend!) && fitsFriend(x.friend),
  marks: (x, _, model) => like(x.marks, model.marks!) && allOf(x.marks.met, (k) => k !== undefined && isMark(k)) && whole(x.marks.down, 0, LOTS),
  harvest: (x, level) => fitsHarvest(x.harvest, level),
  weather: (x, level) => fitsWeather(x.weather, level),
  ends: (x, level) => like(x.ends, newEnds(level, 1)) && (x.ends.round === true || (x.wave as number) < level.ends!.from),
  siege: (x, level, model) => fitsSiege(x.siege, level, model.siege!),
  aim: (x, _, model) => fitsAim(x.aim, model.aim!),
  gate: (x, level) => fitsGate(x.gate, level),
  pedlar: (x, level) => fitsPedlar(x.pedlar, level),
  visitor: (x, level) => fitsVisitor(x.visitor, level),
  flood: (x, level) => fitsFlood(x.flood, level, x.plan as Game["plan"]),
  fete: (x, level) => fitsFete(x.fete, level),
  cart: (x, level) => fitsCart(x.cart, level),
  run: (x) => fitsRun(x.run, x.tally as Loose),
  heat: (x, _, model) => like(x.heat, model.heat!) && (x.heat.shade as number) >= 0 && (x.heat.shade as number) <= COLS,
  // No corn that has not come in, and no more gone out than there was a chance to send.
  lead: (x, _, model) => like(x.lead, model.lead!) && whole(x.lead.corn, 0, LOTS) && whole(x.lead.clock, 0, LOTS) && whole(x.lead.sent, 0, LOTS),
  rival: (x) => among(["due", "out", "beaten", "bale", "away"])(x.rival),
  mate: () => true,
  team: () => true,
} satisfies { [K in keyof Game]?: (x: Loose, level: Level, model: Game) => boolean };

/** A plan is as long as the night, but for a night with dens, which goes on having another wave until they are down. */
const fitsLength = (n: number, { plan, siege }: Game) => (siege ? whole(n, plan.length, 999) : n === plan.length);

/** Whether `x` could be a yard of this level. */
export function fits(x: unknown, level: Level): x is Game {
  lanes = rowsOf(level);
  ground = level;
  const model = newGame(level, 1);
  // Somebody may be along in Fern's place, and then she is not.
  if (isThing(x) && isThing(x.friend) && takesFriend(level)) bringFriend(model, readFriend(x.friend.id));
  if (!like(x, model) || !like(x.recharge, model.recharge) || !like(x.tally, model.tally) || !like(x.risen, model.risen)) return false;
  const wave = fitsWave(level);
  return among(["playing", "won", "lost"])(x.status)
    && allOf(x.birds, isHen) && fitsTrots(x.trots, x.birds as Game["birds"]) && allOf(x.raiders, fitsRaider(level, !!model.kit))
    && (x.raiders as Loose[]).every((r) => fitsTie(r, level, x.raiders as Loose[]))
    && allOf(x.shots, fitsShot) && allOf(x.drops, fitsCorn)
    && allOf(x.bales, fitsBale) && x.bales.length === lanes
    && allOf(x.plan, wave) && fitsLength(x.plan.length, model) && whole(x.wave, 0, level.endless ? LOTS : x.plan.length)
    && allOf(x.queue, fitsSpawn(level)) && (!model.upcoming || wave(x.upcoming))
    && (!model.rush || (like(x.rush, model.rush) && whole(x.rush.from, 0, x.tick as number) && whole(x.rush.down, 0, x.wave as number)))
    && [x.upgrades, x.second, x.both, x.dealt].every((list) => allOf(list, isBird))
    && fitsTraits(x.traits, level) && fitsChicks(x.chicks, x.traits, level)
    && fitsTally(x.tally)
    && (x.again === undefined || (takesAgain(level) && whole(x.again, 2, (x.wave as number) + 1)))
    && (x.pocket === undefined || (takesPocket(level) && fitsPocket(level, x.pocket, x.wave as number)))
    && (x.won === undefined || fitsWon(x.won, x.pocket))
    && boons(x.boons) && (x.offer === null || boons(x.offer))
    && allOf(x.mud, isSquare) && (x.wet === null || isSquare(x.wet))
    && allOf(x.clear, Number.isFinite) && x.clear.length === lanes
    && (Object.keys(SOME) as (keyof typeof SOME)[]).every((k) => kindOf(x[k]) === kindOf(model[k]) && (kindOf(model[k]) === "none" || SOME[k](x, level, model)));
}
