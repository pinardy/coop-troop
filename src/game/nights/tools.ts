import type { Game, Kit, Level, Raider, Tool, ToolId } from "../core/types";
import { isIce } from "./cold";
import { tread, groundFor, isMud, birdAt, toolAt } from "../core/ground";
import { HZ, colsOf, isLane, lanesOf, sec } from "../core/grid";
import { throwsAhead } from "../core/numbers";
import { land, isBig, isStubborn } from "../raiders/basics";
import { RAIDERS } from "../raiders/raiders";
import { hasDifficulty } from "./difficulty";
import { spoil } from "../core/doings";

// Tools: things to stand in the yard that are not chickens. A fence turns raiders into the lane beside, a sprinkler
// makes mud, and a scarecrow keeps birds off. Each costs corn and takes a square, there are only two of each to a
// night, and a raider with nothing better to do will eat one. They are not chickens, so no count of those has them in.

export interface ToolDef {
  id: ToolId;
  name: string;
  cost: number;
  hp: number;
  /** A word for the card, a line for when it is picked up, and two for whoever asks about it. */
  role: string;
  tip: string;
  lines: readonly [string, string];
}

export const TOOLS: Record<ToolId, ToolDef> = {
  fence: {
    id: "fence", name: "Fence", cost: 50, hp: 200, role: "Turns raiders",
    tip: "Raiders on foot turn into the lane its board points to.",
    lines: ["Turns raiders on foot the way its board points.", "Tap it to turn it round. A boss goes through it."],
  },
  sprinkler: {
    id: "sprinkler", name: "Sprinkler", cost: 50, hp: 120, role: "Makes mud",
    tip: "It makes mud of the free squares in front of it.",
    lines: ["Makes mud of up to three free squares in front of it.", "Raiders wade at half speed. No chicken can be put there."],
  },
  scarecrow: {
    id: "scarecrow", name: "Scarecrow", cost: 25, hp: 120, role: "Scares birds",
    tip: "Hawks come down before they reach it, and magpies go home.",
    lines: ["Hawks come down before they reach it. Magpies go home.", "It minds its own lane and the one either side."],
  },
};
export const TOOL_ORDER: readonly ToolId[] = ["fence", "sprinkler", "scarecrow"];

/** How many kinds can be taken into a night, and how many of each there are. */
export const TOOL_KINDS = 2;
export const TOOL_EACH = 2;
/** With two playing each brings this many kinds, and either can put out what the other has brought. There are no more of them than there are for one. */
export const PAIR_TOOLS = 1;
/** Raiders a new fence turns before it falls down. One it has turned already is not fooled again, and eats the next like anything else. */
export const FENCE_TURNS = 8;
/** Seconds each of them stands there working out the board. */
export const FENCE_READ = 2.5;
/** Squares in front of a sprinkler that it reaches, and seconds between one of them and the next. */
export const SPRAY = 3;
const SPRAY_EVERY = 1;
/** How far off birds keep from a scarecrow, in squares and in lanes. */
export const SCARE = { reach: 2.5, lanes: 1 };
/** The share of its price that comes back for one that is sent home as good as new. */
const REFUND = 0.5;

/**
 * The nights with a difficulty have tools, and the endless night and the sandbox. Not one with a belt, where there is
 * no corn, nor a versus night. With two playing they share them: see PAIR_TOOLS.
 */
export const takesTools = (l: Level) => !l.belt && !l.given && !l.versus && !l.own && (hasDifficulty({ ...l, pair: undefined }) || !!l.sandbox || (!!l.endless && l.id === 0));

export const newKit = (): Kit => ({ out: [], used: { fence: 0, sprinkler: 0, scarecrow: 0 }, wet: [], dried: 0 });

/** Makes a pick of tools out of whatever was kept. */
export const readTools = (x: unknown): ToolId[] => (Array.isArray(x) ? TOOL_ORDER.filter((k) => x.includes(k)).slice(0, TOOL_KINDS) : []);

/** Prices stay on the fives, and go with those of the cards. */
export const toolPrice = (g: Game, kind: ToolId) => Math.round((TOOLS[kind].cost * (g.level.price ?? 1)) / 5) * 5;
/** How many more of a kind can be put out tonight. In the sandbox there is no end to them, and in the endless night there is another of each every ten waves. */
export function toolsLeft(g: Game, kind: ToolId): number {
  if (!g.kit) return 0;
  if (g.sand) return Infinity;
  const { used } = g.kit;
  if (!used[kind] && TOOL_ORDER.filter((k) => used[k]).length >= TOOL_KINDS) return 0;
  return TOOL_EACH + (g.level.endless ? Math.floor(g.wave / 10) : 0) - used[kind];
}

/** Why a tool cannot go on a square, or "" when it can. The ground is as it is for a chicken, but that nothing goes on the rail or the water. */
export function whyNotTool(g: Game, kind: ToolId, row: number, col: number): "" | "over" | "off" | "mud" | "water" | "rail" | "fire" | "taken" | "cow" | "fence" | "barren" | "spent" | "corn" {
  if (g.status !== "playing" || !g.kit) return "over";
  if (!Number.isInteger(row) || !Number.isInteger(col)) return "off";
  if (g.barrow?.col === col) return "rail";
  const ground = groundFor(g, "goldie", row, col);
  if (ground) return ground;
  if (toolsLeft(g, kind) <= 0) return "spent";
  return g.corn < toolPrice(g, kind) ? "corn" : "";
}

/** Which way a fence starts out: into whichever lane beside has more that throws, or down if they are even. At the edge there is only one. */
export function wayFrom(g: Game, row: number): 1 | -1 {
  if (!isLane(g.level, row - 1)) return 1;
  if (!isLane(g.level, row + 1)) return -1;
  const throwers = (r: number) => g.birds.filter((b) => b.row === r && throwsAhead(b.kind)).length;
  return throwers(row - 1) > throwers(row + 1) ? -1 : 1;
}

export function placeTool(g: Game, kind: ToolId, row: number, col: number): boolean {
  if (whyNotTool(g, kind, row, col)) return false;
  const paid = toolPrice(g, kind);
  const { hp } = TOOLS[kind];
  const corn = tread(g, row, col);
  const t: Tool = { id: g.nextId++, kind, row, col, hp, maxHp: hp, hurt: 0, age: 0, act: 999, paid, way: wayFrom(g, row), ...(g.mate && { by: g.who }) };
  g.corn -= paid;
  g.kit!.out.push(t);
  g.kit!.used[kind]++;
  g.put[g.who] = { id: t.id, tick: g.tick, ...(corn && { corn }) };
  g.events.push({ type: "tool", row, col, kind });
  return true;
}

/** Turns a fence round, to send them the other way. */
export function turnFence(g: Game, row: number, col: number): boolean {
  const t = toolAt(g, row, col);
  if (g.status !== "playing" || t?.kind !== "fence" || !isLane(g.level, row - t.way)) return false;
  t.way = t.way > 0 ? -1 : 1;
  g.events.push({ type: "turn", row, col });
  return true;
}

const takeAway = (g: Game, t: Tool) => void g.kit!.out.splice(g.kit!.out.indexOf(t), 1);

/** What comes back for a tool sent home: half of what it cost, less for what has been eaten of it. It is not to be had again tonight. */
export const toolRefund = (g: Game, t: Tool) => (g.sand ? 0 : Math.floor((t.paid * REFUND * Math.max(0, t.hp)) / t.maxHp / 5) * 5);

export function shooTool(g: Game, row: number, col: number): boolean {
  const t = toolAt(g, row, col);
  if (g.status !== "playing" || !t) return false;
  const back = toolRefund(g, t);
  takeAway(g, t);
  // To whoever spent it, as for a chicken.
  if (g.mate && t.by !== g.who) g.mate.corn += back;
  else g.corn += back;
  g.tally.refund += back;
  g.events.push({ type: "shoo", row, col, back });
  return true;
}

/** Takes back the last tool put down, as if it had never been there. */
export function undoTool(g: Game, id: number): boolean {
  const t = g.kit?.out.find((o) => o.id === id);
  if (!t) return false;
  takeAway(g, t);
  g.kit!.used[t.kind]--;
  g.corn += t.paid;
  g.events.push({ type: "undo", row: t.row, col: t.col, back: t.paid });
  return true;
}

/** Whether its nose is at the tool's square, as it would be at a chicken's. */
const noseAt = (r: Raider, t: Tool) => r.row === t.row && t.hp > 0 && r.x - (t.col + 0.5) < 0.42 && r.x - (t.col + 0.5) > -0.35;

/** A boss treads on whatever tool is in his way, dashing or walking, and does not so much as slow down. */
export function trample(g: Game, r: Raider) {
  if (!isBig(r)) return;
  for (const t of g.kit!.out) if (noseAt(r, t)) t.hp = 0;
}

/**
 * A raider on foot that has come to a tool. A fence turns it into the next lane, just as far along, and it walks on there;
 * whatever has been turned once is not taken in again. Anything else it stops to eat. Says whether it is eating.
 */
export function atTool(g: Game, r: Raider, stuck: number): boolean {
  const t = g.kit!.out.find((o) => noseAt(r, o));
  if (!t) return false;
  spoil(g, t.id);
  if (t.kind === "fence" && !r.turned && !isStubborn(r)) {
    r.turned = true;
    r.row += t.way;
    t.hp -= t.maxHp / FENCE_TURNS;
    t.act = 0;
    r.daze = Math.max(r.daze, sec(FENCE_READ));
    g.events.push({ type: "turned", row: r.row, x: r.x });
    return false;
  }
  const def = RAIDERS[r.kind];
  r.eating = true;
  if (--r.biteCd <= 0) {
    r.biteCd = Math.round(sec(def.biteEvery) / stuck);
    t.hp -= def.bite;
    t.hurt = 8;
    g.events.push({ type: "bite", row: r.row, x: t.col + 0.5 });
  }
  return true;
}

/** Whether a scarecrow minds a place. */
const minds = (t: Tool, row: number, x: number) => t.kind === "scarecrow" && t.hp > 0 && Math.abs(t.row - row) <= SCARE.lanes && Math.abs(x - (t.col + 0.5)) <= SCARE.reach;

/** Something on the wing that has come too near a scarecrow: a hawk comes down where it is, and a magpie goes home without. */
export function spook(g: Game, r: Raider) {
  const t = g.kit!.out.find((o) => minds(o, r.row, r.x));
  if (!t) return;
  t.act = 0;
  if (r.kind !== "magpie") return land(g, r);
  r.fleeing = true;
  g.events.push({ type: "spook", row: r.row, x: r.x });
}

/** The squares a tool does something for or to, from where it stands: the mud a sprinkler would make, what a scarecrow minds, and where a fence sends them. */
export function toolCovers(g: Game, kind: ToolId, row: number, col: number, way = wayFrom(g, row)): [number, number][] {
  if (kind === "fence") return [[row + way, col]];
  const out: [number, number][] = [];
  if (kind === "sprinkler") {
    for (let c = col + 1; c <= Math.min(colsOf(g.level) - 1, col + SPRAY); c++) if (canSpray(g, row, c)) out.push([row, c]);
    return out;
  }
  for (const r of lanesOf(g.level)) for (let c = 0; c < colsOf(g.level); c++) if (Math.abs(r - row) <= SCARE.lanes && Math.abs(c - col) <= SCARE.reach) out.push([r, c]);
  return out;
}

/** Whether a sprinkler can make mud of a square. Whoever stands on one keeps it dry, as in the rain, and the rail stays clear. */
const canSpray = (g: Game, row: number, col: number) =>
  !birdAt(g, row, col) && !toolAt(g, row, col) && g.barrow?.col !== col && !isIce(g, row, col);

/** One tick of the tools. Only called on a night that has them. */
export function toolStep(g: Game) {
  const kit = g.kit!;
  for (const t of [...kit.out]) {
    t.age++;
    t.act++;
    if (t.hurt > 0) t.hurt--;
    // A fence is worn away in shares, which may not add up to quite all of it.
    if (t.hp > 0.5) continue;
    takeAway(g, t);
    g.events.push({ type: "toolDown", row: t.row, col: t.col, kind: t.kind });
  }
  // The mud of one that has gone dries. What was mud before, or the rain has taken, is none of its doing.
  const wet = kit.wet.filter(([row, col]) => kit.out.some((t) => t.kind === "sprinkler" && t.row === row && col > t.col && col <= t.col + SPRAY));
  if (wet.length < kit.wet.length) {
    g.mud = g.mud.filter(([r, c]) => !kit.wet.some(([row, col]) => r === row && c === col) || wet.some(([row, col]) => r === row && c === col));
    kit.wet = wet;
    kit.dried++;
  }
  for (const t of kit.out) {
    if (t.kind !== "sprinkler" || t.age % (SPRAY_EVERY * HZ)) continue;
    const next = toolCovers(g, "sprinkler", t.row, t.col).find(([row, col]) => !isMud(g, row, col));
    if (!next) continue;
    const [row, col] = next;
    g.mud.push([row, col]);
    kit.wet.push([row, col]);
    g.events.push({ type: "mud", row, col });
  }
}

/** A tool as it is written down, to be stood in another yard or on another day. */
export type Stood = Pick<Tool, "kind" | "row" | "col" | "way">;
export const toolsOut = (g: Game): Stood[] => (g.kit?.out ?? []).map(({ kind, row, col, way }) => ({ kind, row, col, way }));
export const readStood = (x: unknown): Stood[] =>
  (Array.isArray(x) ? (x as Partial<Stood>[]) : []).filter((t): t is Stood => !!t && TOOL_ORDER.includes(t.kind!) && Number.isInteger(t.row) && Number.isInteger(t.col) && Math.abs(t.way!) === 1);
/** Stands them in a new yard, as far as the ground there allows. They were there already, as far as the player is concerned. */
export function standTools(g: Game, tools: readonly Stood[]) {
  for (const { kind, row, col, way } of tools) if (placeTool(g, kind, row, col) && toolAt(g, row, col)!.way !== way) turnFence(g, row, col);
  g.put = [null, null];
  g.events.length = 0;
}
