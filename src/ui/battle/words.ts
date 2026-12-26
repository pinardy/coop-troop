import {
  aimHint, aimRules, LONG_NAME, DRAFT_NAME, DRAFT_YARDS, FLOCK, GOLDEN_LINE, GOLDIE_PAYS, HZ, LEVELS, RAIDERS, ROUNDS, ROWS, birdAt, boundFor, clockWords, costOf,
  groundFor, inBarrow, isBoss, isDawn, isOut, isPuzzle, isStill, LEAD_ID, LEAD_NAME, SETS, SET_NAMES, setNo, POWERS, linkLine, lullLeft, nightLabel, railOf, refundOf, whyNotPower, whyNotPromote,
  ROAD, isWinter, isHarvest, isSpring, isSummer, feelsFire, isBurning, isDamp, isSmouldering, SMOULDER, isShivering, isSnap, isWarm, feelsCold, snapComing, TOOLS,
  toolPrice, toolRefund, toolsLeft, dogReady, quarry, COLS, MARKS, markedName, WAY_STEPS, WINDING_NAME, purseGets, SPELL, WEATHER, VISITORS, PEDLAR, isSpell,
  feelsFlood, floodComing, isFlooded, isKeptDry, isSodden, waveGap, heldBack,
  feelsHeat, isHot, keptCool, shadeIn, shadeNext, sunIn, WILTS_AFTER,
  WEEK_NAME, WEEK_NIGHTS, dayOf,
  spellComing, spellLeft, challengeStands, nextOpening, gateIn, PADDOCK, RATTLE, SIEGE, THROWS, his, isBuilding, endsWords, ENDS_TIP, laneName, whyNotSally,
  ACTS, actSaid, type ActId, type MarkId, type FlockId, type FriendId, type Game, type Level, type RaiderId, type Sand, type Standing,
} from "../../game";
import { OLD_WAYS, fusses } from "../../game/birds/helpers";
import { cellAt, type Layout } from "../../render/layout";
import { leadHint } from "./leadWords";
import type { Ui } from "../../render/scene";
import type { Own } from "./Battle";
import { handWords, lessonWords } from "./friendWords";
import type { Outcome } from "./outcome";
import type { Pair } from "./usePairing";
import { shareWords } from "./pairWords";
import { cartHint, cartNotes } from "./cartWords";
import { feteHint, feteNotes } from "./feteWords";
import { fenceNotes, fenceWords, overWords, sideWords } from "./duoWords";
import { pedlarWords } from "./pedlarWords";
import { pocketHint } from "./pocket";
import { treatHint } from "./treats";
import { weekHeld, weekLost } from "./weekWords";
import { nearPost, visitorWords } from "./visitorWords";
import { wayBeats, type Medals, type Save } from "../save/save";

// What a night says: the line under the tray while it is played, and on the sheets whatever goes by the kind of night it is.

/** What kind of night it is, for the sheets. */
export interface About {
  level: Level;
  /** Played on Hard, by choice. */
  hard: boolean;
  /** Which yard this is of a run, from 0, and the bales kept over the nights before it. */
  streak?: number;
  kept: number;
  own?: Own;
  pair?: Pair;
}

// ---- Under the tray ----

/** Ticks the line about promoting stays up, if nobody takes it up on it. */
const LESSON = 12 * HZ;

/** What the player has still to be shown: the tick at which there was first corn to spare for promoting, whether they have got the idea, and whether a golden cob wants explaining. */
export interface Lesson {
  from: number;
  learnt: boolean;
  gold: boolean;
  /** And whether a power does, the first time there is one to use. */
  power?: boolean;
  /** Fern: the tick there was first somebody close for her to see to tonight, or -1, and whether the player has ever sent her. */
  dog?: { from: number; learnt: boolean };
  /** Whoever has come in her place: the tick the first of them was on the grass tonight, or -1. Those the player has sent before want no telling about. */
  friend?: { from: number; learnt: Partial<Record<FriendId, boolean>> };
  /** The marks there is nothing more to say about, and the one the line is about now, with the tick it goes at. */
  marks?: MarkId[];
  mark?: { id: MarkId; kind: RaiderId; until: number } | null;
  /** The same for what raiders have arranged between them. */
  acts?: ActId[];
  act?: { id: ActId; kind: RaiderId; until: number } | null;
  /** How the night's challenge stood last, and until which tick that is news. */
  feat?: { stood: string; until: number };
}

/** Ticks the line about the challenge stays up, once it has been met or missed. */
const FEAT_FOR = 5 * HZ;
/** Notices that the challenge has just been met or missed. One that was met on another night has nothing left to lose, and goes by without a word. */
export function meetFeat(g: Game, lesson: Lesson, done = false) {
  const at = challengeStands(g);
  if (!at) return;
  const stood = at.back ? "back" : at.state;
  if (stood === lesson.feat?.stood) return;
  // How it stood when the yard was opened is no news, and nor is that somebody has been taken back.
  lesson.feat = { stood, until: lesson.feat && !done && stood !== "on" ? g.tick + FEAT_FOR : 0 };
}

/** What has just become of the challenge, or "" once that has been up for long enough. */
function featWords(g: Game, lesson: Lesson): string {
  const c = g.level.challenge;
  if (!c || g.status !== "playing" || !lesson.feat || g.tick >= lesson.feat.until) return "";
  const { state, back } = challengeStands(g)!;
  if (state === "on") return "";
  if (state === "met") return `That is the challenge met${c.kind === "early" ? `: ${c.n} waves sent early` : ""}. Now hold the yard.`;
  switch (c.kind) {
    case "noLoss": return "A chicken lost, and the challenge with her.";
    case "early": return "Too few waves left to send early. That is the challenge missed.";
    case "maxBirds": return back ? `One over the ${c.n}. Undo, or the challenge is missed.` : `More than ${c.n} chickens. That is the challenge missed.`;
    case "without": {
      const who = FLOCK[c.birds.find((k) => g.tally.used.includes(k))!].name;
      return back ? `The challenge is to do without ${who}. Undo, or it is missed.` : `${who} was to stay at home. That is the challenge missed.`;
    }
    case "unbarred": return "The gate has been barred, and that is the challenge missed.";
  }
}

/** How the challenge stands, for the line about it while the night is paused: the word before it, and what comes after. Short, to be one line on a phone. */
export function featLine({ level }: Game, { state, back, now, of }: Standing, done: boolean): { word: string; so: string } {
  const { kind } = level.challenge!;
  const word = done ? "Already met" : state === "met" ? "Challenge met" : state === "missed" && !back ? "Challenge missed" : "Challenge";
  const cap = kind === "maxBirds";
  if (back) return { word, so: cap ? `${now} now: undo one.` : "Undo her." };
  if (state === "met") return { word, so: "Now hold the yard." };
  if (state === "missed") return { word, so: cap ? `That is ${now}.` : kind === "early" ? `${now} sent, too few left.` : "" };
  if (kind === "noLoss") return { word, so: "None lost so far." };
  if (now === undefined) return { word, so: "So far, so good." };
  return { word, so: cap && now === of && !done ? `${now} so far: no more.` : cap ? `${now} so far.` : `${now} of ${of} so far.` };
}

/** Ticks a new mark is told of for, once whoever has it is out of the hedge. */
const MARK_FOR = 9 * HZ;
/** Notices a mark that has not been seen before, so that the line under the tray can say what it is. */
export function meetMark(g: Game, lesson: Lesson) {
  if (lesson.mark && g.tick >= lesson.mark.until) lesson.mark = null;
  if (!g.marks || lesson.mark) return;
  const r = g.raiders.find((o) => o.mark && o.x < COLS && !lesson.marks?.includes(o.mark));
  if (!r) return;
  (lesson.marks ??= []).push(r.mark!);
  lesson.mark = { id: r.mark!, kind: r.kind, until: g.tick + MARK_FOR };
}

/** And an act that has not. A bear with somebody up on him is told of as the first of those is. */
export function meetAct(g: Game, lesson: Lesson) {
  if (lesson.act && g.tick >= lesson.act.until) lesson.act = null;
  if (!g.level.gang || lesson.act) return;
  const r = g.raiders.find((o) => o.with?.lead && o.x < COLS && !lesson.acts?.includes(o.with.act));
  if (!r) return;
  (lesson.acts ??= []).push(r.with!.act);
  lesson.act = { id: r.with!.act, kind: r.kind, until: g.tick + MARK_FOR };
}

/** How near a raider is when that is first worth saying, in squares, and ticks it is said for. */
const DOG_NEAR = 4;
const DOG_LESSON = 14 * HZ;
/** Whether there is somebody near enough for her to be of use. */
const wantsDog = (g: Game) => dogReady(g) && g.bales.some((_, row) => (quarry(g, row)?.x ?? 99) <= DOG_NEAR);

/** What there is to say about the gate: when it is about to go, if there is nobody there for it, and once before that what can be done about it. */
function gateWords(g: Game): string {
  const now = nextOpening(g);
  if (!now || g.gate!.open) return "";
  const { barred, bars, n } = g.gate!;
  if (gateIn(g)) {
    if (barred) return `They will try the gate in ${gateIn(g)}. The bar will hold.`;
    if (!g.birds.some((b) => b.row === PADDOCK && THROWS[b.kind])) return `The gate opens in ${gateIn(g)}, and nobody in the paddock can throw.`;
  }
  return !n && !bars && !barred && g.wave === now[0] - 1 && g.wave > 0 ? `The gate opens on wave ${now[0]}. Fill the paddock, or tap the gate to bar it.` : "";
}

/** What the line under the tray says: a lesson on the first night, a reminder of what is in hand after that. */
export function hintFor(g: Game, ui: Ui, lesson: Lesson, l: Layout): string {
  // It is gone once it is used, so how that is done comes before anything else.
  if (ui.pocketing && g.pocket) return (g.pocket.id === "treats" && treatHint(g, ui, l)) || pocketHint(g.pocket.id);
  const feat = featWords(g, lesson);
  if (feat) return feat;
  if (ui.looking) return `Tap a lane to show it to ${ui.pal}.`;
  if (ui.shooing) {
    const b = ui.pointer && ui.shoos;
    const t = ui.pointer && ui.shoosTool;
    if (t) return `Take the ${TOOLS[t.kind].name.toLowerCase()} away${g.sand ? "" : ` for ${toolRefund(g, t)} corn`}.`;
    if (g.sand) return b ? `Send ${FLOCK[b.kind].name} back to the coop.` : "Tap a chicken to send her back to the coop.";
    if (b) return `Send ${FLOCK[b.kind].name} back for ${refundOf(b, g)} corn.`;
    const sport = Object.values(g.traits).some((t) => t.id === "sport") || Object.values(g.chicks).some((c) => c.traits.includes("sport"));
    return `Tap a chicken to send her back for ${isStill(g) ? "all" : sport ? "at least half" : "half"} her corn.`;
  }
  if (ui.dogging) {
    return handWords(g, !!ui.dragging);
  }
  if (ui.wheeling) {
    const b = inBarrow(g);
    const more = b && !ui.dragging && ["", "corn"].includes(whyNotPromote(g, b)) ? " Tap the barrow again to promote." : "";
    return `${ui.dragging ? "Let go in" : "Tap"} a lane to wheel ${b ? FLOCK[b.kind].name : "it"} there.${more}`;
  }
  if (ui.passing) return fenceWords(g, ui);
  if (ui.trotting) {
    const b = g.birds.find((o) => o.id === ui.trotting);
    const more = b && !ui.dragging && ["", "corn"].includes(whyNotPromote(g, b)) ? " Tap her again to promote." : "";
    return `${ui.dragging ? "Let go on" : "Tap"} an empty square, and Fidget trots there.${more}`;
  }
  if (ui.gilding) return ui.gilds ? `${FLOCK[ui.gilds].name}: ${GOLDEN_LINE[ui.gilds]}` : "Tap a chicken to give her the golden cob.";
  if (g.nests) {
    if (g.status !== "playing") return "";
    if (ui.sending) return `Tap past the chalk line to send the ${RAIDERS[ui.sending].name.toLowerCase()}.`;
    return g.tally.lost || g.nests.some(Boolean) ? "" : `Pick a raider. Each Goldie eaten pays ${GOLDIE_PAYS} corn.`;
  }
  if (g.sand && ui.sending) return `Tap a lane to let ${named(ui.sending)} in down it.`;
  if (g.vs && g.status === "playing") {
    if (isDawn(g)) return ui.pack ? "Dawn. It is up to whoever is still out there." : "Dawn. See off whoever is left.";
    if (ui.sending) return `Tap a lane to send the ${RAIDERS[ui.sending].name.toLowerCase()} down it.`;
    if (ui.pack && lullLeft(g) > 0) return `Nobody goes for another ${Math.ceil(lullLeft(g))} seconds. Your corn is coming in.`;
    if (ui.pack && !g.vs.sent) return "Pick a raider, then a lane. One gets in where the bale has gone.";
  }
  if (g.lead) return leadHint(g, ui);
  if (g.eggs?.length && !ui.selected && g.eggs.length > g.level.eggs!.from + 6 && !g.raiders.length) return "Tap an egg to crack it. The speckled ones have a chicken in.";
  if (ui.selected) {
    // She can be in hand before she can go down, when her number was pressed with another bird held.
    const { name } = FLOCK[ui.selected], tip = (!fusses(g.level) && OLD_WAYS[ui.selected]) || (g.ends && ENDS_TIP[ui.selected]) || FLOCK[ui.selected].tip;
    if (!g.belt && g.recharge[ui.selected] > 0) return `${name} is not ready yet.`;
    if (!g.belt && g.corn < costOf(g, ui.selected)) return `${name} costs ${costOf(g, ui.selected)} corn. Not enough yet.`;
    return (g.visitor && ui.pointer && nearPost(g, cellAt(l, ui.pointer.x, ui.pointer.y))) || ui.pairs || `${tip} Tap a square.`;
  }
  if (ui.tool) {
    const { name, tip } = TOOLS[ui.tool];
    if (toolsLeft(g, ui.tool) <= 0) return "No more of those tonight.";
    if (g.corn < toolPrice(g, ui.tool)) return `${name}: ${toolPrice(g, ui.tool)} corn. Not enough yet.`;
    return `${tip} Tap a square.`;
  }
  const playing = g.status === "playing";
  const side = g.duo && !ui.focus && sideWords(g, ui);
  if (side) return side;
  const aim = playing && g.aim && !ui.focus && aimHint(g, ui.keys);
  if (aim) return aim;
  if (playing && !ui.focus && pedlarWords(g)) return pedlarWords(g);
  if (playing && lesson.act && !ui.focus) return `${actSaid(lesson.act.id, lesson.act.kind)}: ${ACTS[lesson.act.id].short}`;
  if (playing && lesson.mark && !ui.focus) return `A ${markedName(lesson.mark.kind, lesson.mark.id).toLowerCase()}: ${MARKS[lesson.mark.id].short}`;
  if (playing && g.gate && !ui.focus) {
    const words = gateWords(g);
    if (words) return words;
  }
  if (playing && g.ends && !g.duo && !ui.focus) {
    const words = endsWords(g);
    if (words) return words;
  }
  if (g.sand) return ui.focus ? "" : sandWords(g, g.sand);
  if (playing && !lesson.learnt && lesson.from >= 0 && g.tick - lesson.from < LESSON) return "Tap a chicken to promote her.";
  // Until it has been done once, where there has not been a barrow before or the night hangs on it.
  if (playing && g.barrow && !g.barrow.trips && boundFor(g.barrow) === g.barrow.row && g.wave < 3 && inBarrow(g)) return "Drag the wheelbarrow to another lane, or tap it and then a lane.";
  if (playing && lesson.power && g.tally.promoted) {
    const b = g.birds.find((o) => o.rank && !whyNotPower(g, o));
    if (b) return `${POWERS[b.kind]!.name} is ready. Tap ${FLOCK[b.kind].name} to use it.`;
  }
  if (playing && lesson.dog && !lesson.dog.learnt && !ui.focus && wantsDog(g)) {
    if (lesson.dog.from < 0) lesson.dog.from = g.tick;
    if (g.tick - lesson.dog.from < DOG_LESSON) return "Fern can help. Tap the dog, then the lane they are in.";
  }
  if (playing && g.friend && lesson.friend && !lesson.friend.learnt[g.friend.id] && !ui.focus && g.wave > 0) {
    if (lesson.friend.from < 0) lesson.friend.from = g.tick;
    if (g.tick - lesson.friend.from < DOG_LESSON) return lessonWords(g);
  }
  // With the mouse on a promoted bird, or a finger held on her: what a tap would do.
  const on = playing && ui.pointer && !ui.focus && !ui.pack && g.tally.promoted ? cellAt(l, ui.pointer.x, ui.pointer.y) : null;
  const under = on && birdAt(g, on.row, on.col);
  if (under && under.rank) return `${POWERS[under.kind]!.name}: ${POWERS[under.kind]!.line}${under.power > 0 ? ` Ready in ${Math.ceil(under.power / HZ)}.` : ""}`;
  if (isStill(g)) {
    if (ui.focus) return "";
    if (g.birds.length) return "Press Go when the yard is set out. Until then Shoo gives back every cob.";
    if (g.heat) return "The boards say who comes in which raid, and the lines where the shade will be by then.";
    return g.ends ? "That is all the corn there is, for both ends. The boards say who comes, and in which raid." : "That is all the corn there is. The boards by the hedge show who is coming.";
  }
  if (playing && !ui.focus && g.level.cold) {
    const line = coldWords(g, ui.flock);
    if (line) return line;
  }
  if (playing && !ui.focus && g.fete) {
    const line = feteHint(g, ui);
    if (line) return line;
  }
  if (playing && !ui.focus && g.cart) {
    const line = cartHint(g, ui, l);
    if (line) return line;
  }
  if (playing && !ui.focus && g.harvest) {
    const line = fireWords(g, ui.flock);
    if (line) return line;
  }
  if (playing && !ui.focus && g.siege) {
    const line = siegeWords(g);
    if (line) return line;
  }
  if (playing && !ui.focus && g.flood) {
    const line = floodWords(g, ui.flock);
    if (line) return line;
  }
  if (playing && !ui.focus && g.heat) {
    const line = heatWords(g, ui.flock);
    if (line) return line;
  }
  if (playing && !ui.focus && g.weather) {
    const line = weatherWords(g);
    if (line) return line;
  }
  if (playing && !ui.focus && g.visitor) {
    const line = visitorWords(g, g.visitor);
    if (line) return line;
  }
  if (playing && g.level.id < 5 && g.drops.some((d) => d.pop)) return "Popcorn! Tap it before it goes off.";
  if (g.gold > 0 && lesson.gold) return "Tap the golden cob, then a chicken to give it to.";
  if (g.belt && !g.level.eggs && g.tally.placed === 0) return "Tap a card on the belt, then a square.";
  return playing && g.level.id === 1 ? firstNight(g) : "";
}

/** What a cold snap that is on its way or on means for whoever is out, or "" between two of them. */
function coldWords(g: Game, hand: readonly FlockId[]): string {
  const on = isSnap(g);
  if (!on && !snapComing(g)) return "";
  const n = g.birds.filter((b) => (on ? isShivering(g, b) : feelsCold(b) && !isWarm(g, b.row, b.col))).length;
  if (!n) return "";
  const who = `${n} ${n === 1 ? "chicken" : "chickens"}`;
  return on ? `${who} cold, and a third slower.${hand.includes("ember") ? " They are warm beside Ember." : ""}` : `A cold snap is coming. It will slow ${who}.`;
}

/** Who is wilting, or is about to, and what there is to be done about it, or what the shade is up to. */
function heatWords(g: Game, hand: readonly FlockId[]): string {
  const hot = g.birds.filter((b) => isHot(g, b)).length;
  const help = hand.includes("minty") ? "They stay cool beside Minty." : "Shade or water helps.";
  if (hot) return `${hot} ${hot === 1 ? "chicken" : "chickens"} wilting, and at half pace. ${help}`;
  const soon = g.birds.filter((b) => feelsHeat(b) && sunIn(b) > 0.5 && !keptCool(g, b.row, b.col)).length;
  if (soon) return `${soon} ${soon === 1 ? "chicken" : "chickens"} will wilt soon in this sun. ${help}`;
  if (!shadeNext(g)) return "";
  return g.queue.length || g.wave < 1 ? "" : `The shade goes ${shadeNext(g) < 0 ? "back" : "out"} to ${shadeIn(g.level, g.wave + 1)} squares with the next wave.`;
}

/** What the river means for whoever is standing where it is, or where it is going, or "" while it is down. */
function floodWords(g: Game, hand: readonly FlockId[]): string {
  const { under, coming } = g.flood!;
  if (!under.length && !coming.length) return "";
  const on = under.length > 0;
  const n = g.birds.filter((b) => (on ? isFlooded(g, b.row) && isSodden(g, b) : floodComing(g, b.row) && feelsFlood(b) && !isKeptDry(g, b.row, b.col))).length;
  const where = `the ${LANES[(on ? under : coming)[0]]} lane${(on ? under : coming).length > 1 ? ` and the ${LANES[(on ? under : coming)[1]]}` : ""}`;
  if (!n) return on ? "" : `The river is coming up in ${where}.`;
  const who = `${n} ${n === 1 ? "chicken" : "chickens"}`;
  return on ? `${who} afloat, and at half pace.${hand.includes("brolly") ? " They stay dry beside Brolly." : ""}` : `The river is coming up in ${where}. It will slow ${who}.`;
}

/** What the weather that is coming, or has just come, is going to do, or "" once there has been time to read it. */
function weatherWords(g: Game): string {
  const on = isSpell(g);
  if (on ? spellLeft(g) < SPELL - 8 : !spellComing(g)) return "";
  if (g.level.weather === "moon") return on ? "A clear moon: nobody can hide, and raiders hurry." : "The moon is coming out. Nobody will be hidden, and raiders will hurry.";
  if (g.weather!.way > 0) return on ? "Wind at your back: throws hit harder, and corn rolls away." : "Wind is coming, at your back. Pick up corn before it rolls away.";
  return on ? "Wind in your face: throws fall short, and corn rolls home." : "Wind is coming, in your face. Throws will fall short.";
}

/** Until somebody has been sent out: how it is done, once there is anybody to send. After that, only that a den is being built back up. */
function siegeWords(g: Game): string {
  const { trips, dens } = g.siege!;
  const who = !trips && g.wave > 0 && g.birds.find((b) => THROWS[b.kind] && !whyNotSally(g, b));
  if (who) return `Tap ${FLOCK[who.kind].name}, in ${laneName(who.row)}, to send ${his(who.kind) ? "him" : "her"} at the den.`;
  const up = trips ? dens.find((d) => isBuilding(g, d)) : undefined;
  return up ? `They are building the den back up in ${laneName(up.row)}.` : "";
}

/** What a fire that is under a chicken, or about to be, means for her, or "" while nobody is standing in one. */
function fireWords(g: Game, hand: readonly FlockId[]): string {
  const near = (when: typeof isBurning) => g.birds.find((b) => feelsFire(b) && b.kind !== "pepper" && !isDamp(g, b.row, b.col) && when(g, b.row, b.col));
  const on = near(isBurning);
  if (on) return `${FLOCK[on.kind].name} is standing in a fire.${hand.includes("puddles") ? " Puddles beside it puts it out." : ""}`;
  const next = near(isSmouldering);
  return next ? `The straw is smoking under ${FLOCK[next.kind].name}.${hand.includes("puddles") ? " Puddles beside it stops it catching." : ""}` : "";
}

const LANES = ["top", "second", "middle", "fourth", "bottom"] as const;
/** Ticks for which the sandbox says who got in, and how a wave went. */
const SAID = 4 * HZ;
const SUMMED = 10 * HZ;

const named = (kind: RaiderId) => (isBoss(kind) || kind === "slink" ? RAIDERS[kind].name : `${/^[aeiou]/i.test(RAIDERS[kind].name) ? "an" : "a"} ${RAIDERS[kind].name.toLowerCase()}`);

/** How it is going in the sandbox, where nobody getting in ends anything but it should not go by unseen. */
function sandWords(g: Game, s: Sand): string {
  const got = s.inside.reduce((a, b) => a + b, 0);
  if (!s.on && s.over && g.tick - s.over < SUMMED && !isOut(g)) {
    const where = s.inside.flatMap((n, row) => (n ? [`${n} down the ${LANES[row]} lane`] : []));
    const spent = g.bales.filter((b) => b.state !== "ready").length;
    return `Wave ${g.wave} is over. ` + (got
      ? `Got in: ${where.join(", ")}.`
      : spent ? `Nobody got in, but it took ${spent === 1 ? "a bale" : `${spent} bales`}.` : "Nobody got in, and every bale is standing.");
  }
  if (s.last && g.tick - s.last.tick < SAID) {
    const who = named(s.last.kind);
    return `${who[0].toUpperCase()}${who.slice(1)} got in down the ${LANES[s.last.row]} lane.`;
  }
  return g.birds.length || isOut(g) || s.over ? "" : "Set the yard out. Nobody comes until you send them.";
}

/** What the free square under the bird in hand would do for her or for a neighbour, or "": see neighbours.ts. */
export function pairsUnder(g: Game, ui: Ui, l: Layout): string {
  const at = ui.selected && ui.pointer ? cellAt(l, ui.pointer.x, ui.pointer.y) : null;
  return at && !groundFor(g, ui.selected!, at.row, at.col) ? linkLine(g, ui.selected!, at.row, at.col) : "";
}

function firstNight(g: Game): string {
  const has = (k: FlockId) => g.birds.some((b) => b.kind === k);
  if (g.drops.some((d) => d.landed) && g.tally.corn === 0) return "Tap the corn to pick it up.";
  if (!has("goldie")) return g.corn >= 50 ? "Tap Goldie's card, then a square by the henhouse." : "";
  if (!has("henrietta")) return g.corn >= 100 ? "Now Henrietta, a few squares out. She throws eggs." : "Corn buys chickens. Pick up every piece.";
  if (g.wave <= 2) return "A fox in a lane with no egg-thrower walks straight in.";
  return g.wave <= 4 ? "Ready early? Send them: the sooner, the more corn." : "";
}

// ---- On the sheets ----

/** How far the shade goes on a night, and which way. */
function shadeNote(level: Level): string {
  const [from, to] = [shadeIn(level, 1), shadeIn(level, level.waves)];
  const trees = level.heat!.trees?.length ? " Trees shade a few more." : "";
  return `The barn shades ${from} ${from === 1 ? "square" : "squares"} of each lane to begin with, and ${to || "none"} by the end.${trees}`;
}

/** What to say about the ground, before the night starts. `fern` is whether it is she who comes along. */
export function groundNotes(level: Level, fern = true): string[] {
  const t = level.terrain ?? {};
  const notes: string[] = [];
  if (t.pond?.length && t.frozen) notes.push(`${t.pond.length > 1 ? "Frozen ponds" : "A frozen pond"}: any chicken can stand on it, and it is ice from end to end.`);
  else if (t.pond?.length) notes.push(`${t.pond.length > 1 ? "Flooded lanes" : "A flooded lane"}: only Puddles can go on water.`);
  if (level.stand) notes.push("Nothing moves until you press Go. No corn falls, there are no bales, and the raids are the same every time.");
  if (level.id === 2 && fern) notes.push("Fern the sheepdog starts tonight. Tap her, then a lane: whoever is nearest on foot backs off for a moment.");
  if (level.belt && !level.eggs) notes.push("Every card is free. Send a wave early and the next card comes at once.");
  if (level.gate) notes.push(`Past the last lane is a paddock, with a bale of its own. The gate there rattles for ${RATTLE} seconds, then opens. Tap it to bar it once, for corn.`);
  if (level.storm) notes.push("Rain: mud takes a square at a time, and a wet patch shows which is next. A chicken keeps the square she stands on dry.");
  if (t.ice?.length || (t.frozen && t.pond?.length)) notes.push("Ice: a raider that steps on to it slides a square, past anyone standing there. One shoved over it slides back a square further.");
  if (level.cold) notes.push("Cold snaps: while one is on, chickens who throw or scratch are a third slower, unless Ember is beside them.");
  if (t.stalks?.length) notes.push("Tall corn: nobody can throw at a raider in it unless she is close, or has a lantern. Set a chicken down on it to tread it flat.");
  if (level.fires) notes.push(`Fires: a dry square smokes for ${SMOULDER} seconds, then burns whoever is on it, and may light tall corn beside it. Nothing burns near Puddles or a sprinkler.`);
  if (level.flood) notes.push(`The river: ${level.flood.lanes.length < ROWS ? "some lanes flood" : "any lane may flood"} for a while, with a warning. Everyone there is at half pace unless Brolly is near. Only she and Puddles can go in.`);
  if (level.heat) notes.push(`The sun: a chicken who throws or scratches wilts after ${WILTS_AFTER} seconds in it, and is at half pace until she is out of it. ${shadeNote(level)}`);
  if (t.mud?.length) notes.push("Mud: no chicken stands in it, and raiders wade.");
  if (t.cross?.length)
    notes.push("Paths that cross: half way along, raiders on foot change lanes with the one beside them. Two earths show which path goes where. Tap a raider to be told where it comes out.");
  if (railOf(t) >= 0) notes.push("A rail: only the wheelbarrow stands on it, with one chicken in. Drag it to another lane, or tap it and then the lane. She cannot throw while it rolls.");
  if (t.fog !== undefined) notes.push("Fog: throwers cannot see in. Rusty's crow and Dot's lantern clear it.");
  if (level.aim) notes.push(aimRules(level.aim.kind));
  notes.push(...fenceNotes(level), ...feteNotes(level), ...cartNotes(level));
  if (level.weather) notes.push(WEATHER[level.weather].line);
  if (level.siege) {
    notes.push("Dens: the raids come out of three of them, bigger each time, and only stop when all three are down.");
    notes.push("Tap a chicken in a lane with one to send her at it. She runs home when she has had enough, and then needs a rest.");
    if (level.siege.mends) notes.push(`Builders: let alone for ${SIEGE.calm} seconds, a den is built back up as far as the last piece that came off it.`);
  }
  // With an end each most of that has been said already.
  if (level.ends && level.duo) {
    notes.push("Olive helps at the other end as well: she throws over the roof, at less than a third of her weight.");
    if (level.ends.turns) notes.push("Badgers: one that is half beaten goes out through the hedge and round to the other end of its lane, once. Give them a shout.");
  } else if (level.ends) {
    if (level.stand) notes.push("Two hedges, with the henhouse between, and one pile of corn for both.");
    else notes.push(`Two hedges, with the henhouse between. They start from the right, and from wave ${level.ends.from} come round to the left as well. The arrow by Next says which.`);
    // There is no need of her where she is not to be had.
    if (!level.given || level.given.includes("olive")) notes.push("Everyone faces the hedge at her own end. Olive covers both: she throws over the roof as well, at less than half weight.");
    if (level.ends.turns) notes.push("Badgers: one that is half beaten goes out through the hedge and round to the other end of its lane, once.");
  }
  if (level.pedlar) notes.push(`${PEDLAR} calls tonight with his cart: two bargains between two waves, each with a catch.`);
  if (level.visitor) notes.push(VISITORS[level.visitor].line);
  if (level.own && level.hard) notes.push("No bales: the first raider through ends it.");
  return notes;
}

/** The small line over a sheet's heading. */
export function eyebrowOf({ level, own, streak, pair }: About): string {
  if (own) return own.eyebrow;
  if (level.week) return `${WEEK_NAME}${pair ? ", for two" : ""}: ${dayOf(level.week)}`;
  if (level.leg) return `${LONG_NAME}: ${level.leg} of ${LEVELS.length}`;
  if (level.draft) return `${DRAFT_NAME}: ${level.draft.held + 1} of ${DRAFT_YARDS}`;
  if (level.way) return `${WINDING_NAME}: ${level.way.path.length} of ${WAY_STEPS}`;
  if (level.stand) return "Last stand";
  if (streak !== undefined) return `Yard ${streak + 1}`;
  if (level.eggs) return "Crack the eggs";
  if (level.den) return "The foxes' turn";
  if (level.versus) return "Versus";
  if (level.lead) return `${LEAD_NAME}: yard ${level.id - LEAD_ID}`;
  if (level.duo && !level.ends) return "Made for two";
  const two = pair ? ", for two" : "";
  if (level.endless) return `The endless night${two}`;
  if (level.rush) return `Against the clock${two}`;
  if (pair && level.second) return `Second year${two}: night ${level.second.was}`;
  if (pair && level.fete) return `A night by the calendar${two}`;
  if (pair) return level.special ? `Off the main road${two}` : `Night ${level.id}${two}`;
  if (level.daily) return `Daily yard, ${level.daily}`;
  if (level.showdown) return "One last time";
  if (level.fete) return "A night by the calendar";
  if (level.set) return `${SET_NAMES[level.set]}: ${setNo(level)} of ${SETS[level.set].length}`;
  if (level.special) return "A night off the main road";
  if (level.second) return `The second year: night ${level.second.was} of ${ROAD.length}`;
  if (isSummer(level.id)) return `Summer: night ${level.id} of ${ROAD.length}`;
  if (isSpring(level.id)) return `Spring: night ${level.id} of ${ROAD.length}`;
  return isHarvest(level.id) ? `Harvest: night ${level.id} of ${ROAD.length}` : isWinter(level.id) ? `Winter: night ${level.id} of ${ROAD.length}` : `Night ${level.id} of ${LEVELS.length}`;
}

export function heldHead({ level, hard, own }: About, stars: number, again?: number): string {
  if (again) return "Held in the end";
  if (level.showdown) return "Slink gives in";
  if (hard || ((own || level.daily) && level.hard)) return "Held with nothing to spare";
  if (level.second?.was === ROAD.length) return "Two years running";
  if (level.easy) return "The eggs are safe";
  if (level.week?.held === WEEK_NIGHTS - 1) return "The whole week, and every egg";
  if (level.leg === LEVELS.length) return "All ten in one long night";
  if (level.draft?.held === DRAFT_YARDS - 1) return "A flock made from scratch";
  if (level.way && level.boss) return "All the way to the end";
  if (level.stand) return "Held to the last cob";
  if (level.rush) return "Every last one of them";
  if (level.den) return "Every egg in the valley";
  if (level.eggs) return "Not one bad egg left";
  if (level.siege && stars === 3) return "Out of house and home";
  return stars === 3 ? "Not a feather out of place" : stars === 2 ? "The eggs are safe" : "Held, just";
}

const FEW = ["None", "One", "Two", "Three", "Four"] as const;

/** How well it was held, or "" for an ordinary night, which has its stars to say so. */
export function heldLine({ level, hard, streak, kept, own, pair }: About, r: Outcome, before: { best: number; medals?: Medals; way?: Save["way"]; week?: Save["week"] }, hasNext: boolean): string {
  // The rest of that story is told on the sheet itself, and a medal says how it was held.
  if (level.showdown) return "";
  // On Easy that is all there is anyway.
  if (r.again && !level.easy) {
    const worth = `Held from wave ${r.again}, so it ${hard ? "counts as Normal and " : ""}is worth one star at most.`;
    const more = [hard ? !before.medals?.hard && "the gold medal" : "the rest", level.handicaps?.length && "the handicap points"].filter(Boolean);
    return more.length ? `${worth} Hold it from the start for ${more.join(" and ")}.` : worth;
  }
  if (hard) return before.medals?.hard ? "Again." : "No bales, and nothing got through. That is worth another ★ to spend.";
  if (level.easy) return `One star is the most there is on Easy. The rest are ${level.aim ? "" : "for bales, "}on Normal.`;
  if (level.stand) return r.corn ? `And ${r.corn} corn to spare.` : "And not a cob to spare.";
  if (level.week) return weekHeld(level.week, r.bales, before.week);
  if (level.leg) return `${kept + r.bales} of ${level.leg * ROWS} bales kept${hasNext ? " so far. On to the next, with a clear yard and new cards." : "."}`;
  if (level.draft) {
    const score = level.draft.score + r.score;
    // The best there was when this yard began may be this run's own, as far as it had got.
    const beside = score > before.best ? "That is your best yet." : `Your best is ${before.best.toLocaleString()}.`;
    const left = ROWS - (r.spent?.length ?? 0);
    const bales = left === ROWS ? "every bale" : left === 0 ? "no bale" : left === 1 ? "one bale" : `${FEW[left].toLowerCase()} bales`;
    return hasNext ? `Score ${score.toLocaleString()} so far, with ${bales} standing. Now pick who or what goes on with you.` : `Score ${score.toLocaleString()}. ${beside}`;
  }
  if (level.way) {
    const score = level.way.score + r.score;
    const left = ROWS - (r.spent?.length ?? 0);
    return hasNext
      ? `${left === ROWS ? "Every bale" : `${FEW[left]} of the five bales`} standing, and ${purseGets(level.way, r.purse ?? 0)} corn for your purse.`
      : `Score ${score.toLocaleString()} over ${level.way.held + 1} yards. ${wayBeats(level.way.path.length, score, before.way) ? "That is your best yet." : "You have walked it for more."}`;
  }
  // The time is on a line of its own.
  if (level.rush)
    return !before.best ? "That is the time to beat." : r.time! < before.best ? `Your best yet, by ${clockWords(before.best - r.time!, true)}.` : `Your best is ${clockWords(before.best, true)}.`;
  if (level.den) return `${r.corn} corn left${streak !== undefined ? ", and it goes on with you." : " over."}`;
  if (level.eggs) return streak !== undefined ? "The next one is worse." : "All cracked, and nothing got through.";
  if (own && level.hard) return "No bales, and nothing got through.";
  if (own) return r.stars === 3 ? "Every bale still standing." : `${FEW[r.bales]} of the five bales still standing.`;
  if (level.fete && pair) return "It stays open to the two of you now, whatever the date.";
  if (level.fete) return "It stays open to you now, whatever the date: it is on the Special tab.";
  if (!level.daily) return "";
  const { best } = before;
  const beside = r.score <= best ? `. Best today ${best.toLocaleString()}` : best > 0 ? `, up from ${best.toLocaleString()}` : "";
  return `Score ${r.score.toLocaleString()}${beside}.`;
}

/** Part way through a night that has been taken up again from a flag: how long there is, if it has just been, and what it is worth now. */
export function againLine(g: Game, hard: boolean, fresh: boolean): string {
  const worth = `one star at most${hard ? ", and no gold medal" : ""}.`;
  if (!fresh) return `Gone back to wave ${g.again}. A win is worth ${worth}`;
  const left = Math.max(0, Math.round(waveGap(g) + (heldBack(g) - g.waveClock) / HZ));
  return `The yard is as it was, with ${g.called ? "the raid already sent for" : `${left} seconds in hand`}. A win from here is worth ${worth}`;
}

/** What the two did for each other over a night, or "" if they kept themselves to themselves. */
export function teamWords({ pair }: Pick<About, "pair">, g: Game): string {
  if (!pair || !g.team) return "";
  const { done, given } = g.team;
  const [mine, theirs] = pair.me ? [given[1], given[0]] : given;
  const gave = [mine && `you gave ${pair.pal} ${mine} corn`, theirs && `${pair.pal} gave you ${theirs}${mine ? "" : " corn"}`].filter(Boolean).join(", and ");
  return [shareWords(pair, g), overWords(g), done && `${done} joint ${done === 1 ? "move" : "moves"} between you.`, gave && `${gave[0].toUpperCase()}${gave.slice(1)}.`].filter(Boolean).join(" ");
}

/** The top of the sheet for a night that was lost. */
export function lostWords(about: About, r: Outcome, best: number, far = 0, way?: Save["way"]): { eyebrow: string; head: string; line?: string } {
  const { level, streak } = about;
  const beaten = (n: number) => (n > best ? "That is your best yet." : `Your best is ${best}.`);
  if (level.endless) return { eyebrow: "The endless night", head: `${r.waves} ${r.waves === 1 ? "wave" : "waves"} turned back`, line: beaten(r.waves) };
  if (level.rush) {
    const n = r.rounds ?? 0;
    return {
      eyebrow: level.name,
      head: n ? `${n} of ${ROUNDS.length} rounds seen off` : "Not one of them seen off",
      line: best ? `Your best time is ${clockWords(best, true)}.` : far > n ? `You have seen off ${far} before.` : n ? "You have never got further." : undefined,
    };
  }
  if (level.week) return weekLost(level.week, best);
  if (level.leg) {
    const held = level.leg - 1;
    return {
      eyebrow: LONG_NAME,
      head: held === 0 ? "No nights held" : held === 1 ? "One night held" : `${held} nights held`,
      line: best > held ? `Your best is ${best}.` : held ? "You have never got further." : "It ends at the first one lost, and that was the first.",
    };
  }
  if (level.draft) {
    const { held, score } = level.draft;
    const total = score + r.score;
    return {
      eyebrow: DRAFT_NAME,
      head: held === 0 ? "No yards held" : held === 1 ? "One yard held" : `${held} yards held`,
      line: `Score ${total.toLocaleString()}. ${total < best ? `Your best is ${best.toLocaleString()}.` : held ? "That is your best yet." : "The next flock starts from scratch."}`,
    };
  }
  if (level.way) {
    const { path, held, score } = level.way;
    const steps = path.length - 1;
    const total = score + r.score;
    const yards = held === 0 ? "No yards" : held === 1 ? "One yard" : `${held} yards`;
    const best = wayBeats(steps, total, way)
      ? "That is your best yet."
      : `Your best is ${way!.steps === WAY_STEPS ? "all the way" : `${way!.steps} of ${WAY_STEPS}`}, ${way!.score.toLocaleString()}.`;
    return {
      eyebrow: WINDING_NAME,
      head: steps ? `Lost at step ${path.length} of ${WAY_STEPS}` : "Lost at the first gate",
      line: `${yards} held, score ${total.toLocaleString()}. ${best}`,
    };
  }
  if (streak !== undefined) return { eyebrow: eyebrowOf(about), head: `${streak} ${streak === 1 ? "yard" : "yards"} ${level.den ? "robbed" : "cleared"}`, line: beaten(streak) };
  if (isPuzzle(level)) return { eyebrow: eyebrowOf(about), head: level.den ? "Home hungry" : "They got the eggs" };
  if (level.showdown) return { eyebrow: level.name, head: "Slink has the last laugh", line: "He will do it all in the same order if you try again, so you know what is coming." };
  return {
    eyebrow: nightLabel(level), head: "They got the eggs",
    line: level.daily && `Score ${r.score.toLocaleString()}.${best > r.score ? ` Best today ${best.toLocaleString()}.` : ""}`,
  };
}
