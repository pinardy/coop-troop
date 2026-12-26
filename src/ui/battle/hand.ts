import {
  FLOCK, HZ, POWERS, SEND_PRICE, act, barPrice, birdAt, boundFor, canCallEarly, GIFT, cornNear, costOf, doingWords, groundFor, handiest, isBarrowAt, isStill,
  promotePrice, rebuildPrice, rowsOf, isLane, sendPrice, mostOut, toolAt, toolPrice, toolsLeft, undoLeft, TOOLS, COW, helperReady, whoHelps, whyNotHelper, whyNot, whyNotGild, whyNotLet,
  whyNotBar, whyNotPower, whyNotPromote, whyNotSally, outAt, his, whyNotRaid, whyNotLead, cornFor, whyNotRebuild, whyNotSend, whyNotTool, type Act, type BeltCard, type Bird, type Cmd, type FlockId,
  type Game, type Lockstep, type PocketId, type RaiderId, type Tool, type ToolId,
} from "../../game";
import { beltCardAt } from "../../render/hud/belt";
import { cardAt, raiderAt, type CardRef } from "../../render/hud/detail";
import { CARD_KEYS } from "../../render/hud/card";
import { baleAt, onBubble, onButton, sends, type Focus } from "../../render/hud/focus";
import { CELL, cellAt, endAt, inRect, type Layout } from "../../render/layout";
import { laneAt } from "../../render/yard/dog";
import { onHelper } from "../../render/yard/friend";
import type { Stage, Ui } from "../../render/scene";
import { play, unlockAudio } from "../../audio/sounds";
import { store } from "../save/store";
import { aimKey, aimTap, type Meant } from "./aims";
import { pocketHand } from "./pocket";
import { fenceHand } from "./fence";
import { trotHand } from "./trot";
import { LEARNT, busyWords, staysWords } from "./friendWords";
import type { Lesson } from "./words";

// What taps, drags, the mouse and keys do to a yard.

export type Phase = "brief" | "play" | "boon" | "paused" | "won" | "lost";

/** A yard on the screen, as the loop that runs it and the player's hand both have it. None of it is React's, so a frame never waits on that. */
export interface LiveYard {
  g: Game;
  stage: Stage;
  ui: Ui;
  layout: Layout;
  phase: Phase;
  /** The two devices kept in step, when there are two, and whether the link between them has gone. */
  lock: Lockstep | null;
  gone: boolean;
  /** Something to say for a moment: why a chicken cannot go where she was put. */
  note: { text: string; until: number };
  /** The last thing said about a run of waves sent early, for a screen reader: see runWords.ts. */
  runSaid?: { text: string; until: number };
  lesson: Lesson;
  /** A card under a still finger or a resting mouse, and when it is due to say what it is. */
  peek: { card: CardRef; due: number; hover: boolean } | null;
  /** How the yard stood when a last stand began, to be set out the same if it is tried again. */
  stood: Act[];
  /** Asks the loop for a fresh picture, and starts it again if it has stopped. */
  redraw(): void;
}

type Point = { x: number; y: number };
type Cell = { row: number; col: number };

/** What is in hand, of which there is only ever one thing. */
const holding = ({ selected, beltPick, sending, tool, shooing, gilding, looking, wheeling, dogging, pocketing, trotting, passing }: Ui) => ({
  selected, beltPick, sending, tool, shooing, gilding, looking, wheeling, dogging, pocketing, trotting, passing,
});

/** A finger that is down, or a mouse button. */
interface Press extends Point {
  /** Which finger. */
  id: number;
  /** What was in hand before it, and the raider whose panel it closed. */
  hand: ReturnType<typeof holding>;
  shut: number;
  /** It came down on a card, and has picked it up. */
  fromCard: boolean;
  /** It picks up the corn it slides over. */
  swiping: boolean;
  /** What it will have tapped, if it lifts where it came down. */
  tap: "" | "yard" | "button";
  /** It came down on the wheelbarrow, and then whether it has set off with it. */
  cart: "" | "down" | "drag";
  /** The same for Fern. */
  dog: "" | "down" | "drag";
  /** And for a Fidget. */
  trot: "" | "down" | "drag";
  /** Whoever it came down on who could be handed over a fence, and then whether it has got there with her. */
  over: number;
  crossed: boolean;
}

/** How far a finger may slide, in the stage's units, and still have tapped. A card has to be dragged a little further than that. */
const SLIP = 24;
const DRAG = 30;
/** How long a card is held, or a mouse rests on one, before it says what it is, in milliseconds. */
const HOLD = 330;
const HOVER = 500;
/** How long a panel stays: one that was asked for with a tap, and one whose card has been let go. */
const READ = 6000;
const LINGER = 3500;
/** A second tap on Undo in this time is a stutter, and not a tap on the Shoo that has taken its place. */
const STUTTER = 450;
/** How long the plate with the other's corn on it is held before more goes over, and how often it does after that. */
const HOLD_ON = 450;
const POUR = 260;
/** How often corn is asked for with two playing: it takes a moment to go, and one asking is enough. */
const ASK = 90;

/** Why a chicken cannot stand there, where it takes saying. */
const NO_ROOM: Partial<Record<ReturnType<typeof whyNot>, string>> = {
  mud: "Too muddy there for a chicken.",
  water: "Only Puddles can go on the water.",
  rail: "Only the wheelbarrow stands on the rail. Put her in that.",
  fire: "Nobody will stand in a fire, but for Ember.",
  cow: `${COW} is standing there.`,
  wall: "There is a wall there. Wait for it to go by.",
  hedge: "There is no room in a hedge. Wait for it to go by.",
  bough: "She would be swept straight off. Only Tom or a little one can go there.",
  still: "Pepper goes off at once. Keep the corn, and call her when they are close.",
  barren: "Nothing grows on your side. A Goldie would find nothing to scratch up.",
};

/** `yard` is filled in and kept up to date by whoever has the yard on the screen. */
export function handFor(yard: LiveYard, { showPause, onFast, showLook, onUsed = () => {} }: {
  /** For one player. With two, pausing goes by turns like everything else. */
  showPause(on: boolean): void;
  onFast(fast: boolean): void;
  /** Tells the other player to look at a square. */
  showLook(at: Cell): void;
  /** What was in the pocket has been used. */
  onUsed?(id: PocketId): void;
}) {
  let pressed: Press | null = null;
  let undone = 0;
  let asked = 0;

  const tell = (text: string, ms = 2200) => {
    yard.note = { text, until: performance.now() + ms };
  };
  const queue = (c: Cmd) => yard.lock!.queue(c);
  /** In a versus night, or one where the player leads the raid, this is the one with the den: the corn, the chickens and the bales are none of theirs to touch. */
  const raiding = () => !!yard.g.lead || (!!yard.g.vs && !!yard.ui.pack);
  /** Does something to the yard: at once, or, with two playing, once both devices have heard about it. */
  const does = (a: Act): boolean => {
    if (!yard.lock) return act(yard.g, a);
    queue(a);
    return true;
  };
  const pause = (on: boolean) => (yard.lock ? queue({ k: "pause", on }) : showPause(on));
  const changeSpeed = () => {
    const n = yard.ui.speed > 1 ? 1 : 2;
    if (yard.lock) return queue({ k: "speed", n });
    yard.ui.speed = n;
    onFast(n > 1);
  };

  // ---- What is in hand ----

  const dropAll = () => {
    Object.assign(yard.ui, {
      selected: null, beltPick: null, sending: null, tool: null, shooing: false, gilding: false, looking: false, wheeling: false, dogging: false, pocketing: false,
      trotting: null, passing: null,
      focus: null, detail: null,
    });
    yard.peek = null;
  };
  const fidget = trotHand(yard, { does, tell, dropAll });
  const pocket = pocketHand(yard, { does, tell, dropAll, onUsed });
  /** Takes Shoo or the golden cob in hand, or puts it back. */
  const take = (tool: "shooing" | "gilding") => {
    const on = !yard.ui[tool];
    dropAll();
    yard.ui[tool] = on;
    if (on && tool === "gilding") yard.lesson.gold = false;
    play("tap");
  };
  const takeFlag = () => {
    const { looking, looks } = yard.ui;
    const on = !looking && looks!.may(looks!.me, performance.now());
    play(on || looking ? "tap" : "guard");
    dropAll();
    yard.ui.looking = on;
  };
  /**
   * Picks a card up, or puts it back if it is in hand `already`. Says whether it is in hand now. One that is not `ready` is
   * refused, unless it may be held to `wait`: then it is taken all the same, and says no only when it is put down too soon.
   */
  const pick = (card: Partial<Ui>, kind: FlockId | RaiderId | ToolId, already: boolean, ready: boolean, wait = false): boolean => {
    if (!already && !ready) {
      yard.stage.refuse(kind);
      play("guard");
      if (!wait) return false;
    }
    dropAll();
    if (already) return false;
    Object.assign(yard.ui, card);
    if (ready) play("tap");
    return true;
  };
  /** A bird in hand gives way to whichever is asked for next, whether or not there is the corn for her yet: the hand goes where the player's eye has. */
  const pickBird = (kind: FlockId) => pick({ selected: kind }, kind, yard.ui.selected === kind, yard.g.recharge[kind] <= 0 && yard.g.corn >= costOf(yard.g, kind), !!yard.ui.selected);
  /** Slink goes once, when it is the player who sends him. */
  const slinkHasBeen = (kind: RaiderId) => !!yard.g.lead && kind === "slink" && yard.g.rival !== "due";
  const pickRaider = (kind: RaiderId) => pick({ sending: kind }, kind, yard.ui.sending === kind, cornFor(yard.g) >= sendPrice(yard.g, kind)! && !slinkHasBeen(kind));
  const pickTool = (kind: ToolId) => {
    const { g, ui } = yard;
    const left = toolsLeft(g, kind) > 0;
    if (!left && ui.tool !== kind) tell(`No more ${TOOLS[kind].name.toLowerCase()}s tonight.`);
    return pick({ tool: kind }, kind, ui.tool === kind, left && g.corn >= toolPrice(g, kind), left && !!(ui.selected || ui.tool));
  };
  const pickSliding = ({ id, kind }: BeltCard) => pick({ selected: kind, beltPick: id }, kind, yard.ui.beltPick === id, true);

  // ---- What it does to the yard ----

  /** Picks up what corn there is about a point, and says whether there was any. */
  const pickUp = (x: number, y: number, r: number): boolean => {
    if (raiding() || !cornNear(yard.g, x, y, r)) return false;
    if (yard.lock) {
      const now = performance.now();
      if (now - asked < ASK) return true;
      asked = now;
    }
    return does({ k: "corn", x, y, r });
  };
  /** Hands the other player some corn. Says whether there was enough to. */
  const giveCorn = (): boolean => {
    if (yard.g.corn < GIFT) {
      tell(`You need ${GIFT} corn to give any.`);
      play("guard");
      return false;
    }
    play("tap");
    return does({ k: "give", n: GIFT });
  };
  /** Goes on handing it over for as long as the finger stays down. */
  const pour = (press: Press, wait: number) => setTimeout(() => pressed === press && yard.phase === "play" && giveCorn() && pour(press, POUR), wait);
  /** Takes back the last chicken, if there is still time. Says whether that dealt with the tap. */
  const takeBack = (): boolean => {
    const now = performance.now();
    if (now < undone) return true;
    if (!undoLeft(yard.g)) return false;
    dropAll();
    undone = now + STUTTER;
    return does({ k: "undo" });
  };
  const setDown = (kind: FlockId, { row, col }: Cell) => {
    const { g, ui } = yard;
    const why = g.belt ? groundFor(g, kind, row, col) : whyNot(g, kind, row, col);
    // Dragged there, since a tap has been seen to already.
    if (why === "fence") return void fence.beckon({ row, col });
    if (why) {
      if (why === "corn" || why === "recharge") return yard.stage.refuse(kind);
      if (why === "rail" && isBarrowAt(g, row, col)) tell("Wait for the wheelbarrow to stop.");
      else if (NO_ROOM[why]) tell(NO_ROOM[why], why === "still" ? 2600 : undefined);
      return play("guard");
    }
    does(g.belt ? { k: "card", id: ui.beltPick!, row, col } : { k: "place", bird: kind, row, col });
    ui.selected = ui.beltPick = null;
  };
  const setTool = (kind: ToolId, { row, col }: Cell) => {
    const { g, ui } = yard;
    const why = whyNotTool(g, kind, row, col);
    if (why === "fence") return void fence.beckon({ row, col });
    if (why) {
      if (why === "corn" || why === "spent") return yard.stage.refuse(kind);
      const name = TOOLS[kind].name.toLowerCase();
      if (why === "mud") tell(`Too muddy there for a ${name}.`);
      if (why === "water") tell(`A ${name} cannot stand on the water.`);
      if (why === "rail") tell("Only the wheelbarrow stands on the rail.");
      if (why === "fire") tell(`A ${name} would only burn there.`);
      if (why === "cow") tell(NO_ROOM.cow!);
      return play("guard");
    }
    does({ k: "tool", tool: kind, row, col });
    ui.tool = null;
    if (kind === "fence") tell(fenceWords(toolAt(g, row, col)), 3200);
  };
  /** Which lane a fence sends them to, and how to change that if it can be. */
  const fenceWords = (t?: Tool) => {
    if (!t) return "";
    const { level } = yard.g;
    const both = isLane(level, t.row - 1) && isLane(level, t.row + 1);
    return `Raiders turn ${t.way > 0 ? "down" : "up"} a lane here.${both ? ` Tap the fence for ${t.way > 0 ? "up" : "down"}.` : ""}`;
  };
  /** A tap on a tool with nothing in hand turns a fence round, and any other says what it is for. */
  const tapTool = (t: Tool) => {
    yard.ui.focus = null;
    if (t.kind !== "fence") {
      play("tap");
      return tell(`${TOOLS[t.kind].name}: ${TOOLS[t.kind].tip}`, 3200);
    }
    if (!does({ k: "turn", row: t.row, col: t.col })) play("tap");
    tell(fenceWords(t), 3200);
  };
  /** Sends the raider in hand, who stays in hand while there is the corn for another. */
  const sendOff = (kind: RaiderId, cell: Cell) => {
    const { g, ui } = yard;
    if (g.vs || g.lead) return raidDown(kind, cell.row);
    if (g.sand) {
      if (!whyNotLet(g, kind, cell.row)) return void does({ k: "send", raider: kind, ...cell });
      tell("A mole cannot tunnel under water.");
      return play("guard");
    }
    const why = whyNotSend(g, kind, cell.row, cell.col);
    if (!why) {
      does({ k: "send", raider: kind, ...cell });
      if (g.corn < SEND_PRICE[kind]!) ui.sending = null;
      return;
    }
    if (why === "line") tell("They start from past the chalk line.");
    if (why === "robbed") tell("Those eggs are gone already.");
    if (why === "corn") yard.stage.refuse(kind);
    play("guard");
  };
  /** The same in a versus night, where it is only the lane that counts. She stays in hand: there will be the corn for another before long. */
  const raidDown = (kind: RaiderId, row: number) => {
    const why = yard.g.lead ? whyNotLead(yard.g, kind, row) : whyNotRaid(yard.g, kind, row);
    if (!why && kind === "slink") yard.ui.sending = null;
    if (!why) return void does({ k: "send", raider: kind, row, col: 0 });
    if (why === "lull") tell("Not yet. Give them a moment to get settled.");
    if (why === "dawn") tell("It is getting light. Nobody else will go.");
    if (why === "water") tell("A mole cannot tunnel under water.");
    if (why === "once") tell("Slink has been, and says once is enough.");
    if (why === "corn") yard.stage.refuse(kind);
    play("guard");
  };
  /** Points at a lane from the keyboard, just as the mouse would, for a raider to be sent down it. */
  const pointAt = (way: 1 | -1) => {
    const { ui, layout: l, g } = yard;
    const was = ui.pointer && cellAt(l, ui.pointer.x, ui.pointer.y);
    const row = was ? Math.max(0, Math.min(rowsOf(g.level) - 1, was.row + way)) : Math.floor(rowsOf(g.level) / 2);
    ui.pointer = { x: l.fx + (l.cols - 0.5) * CELL, y: l.fy + (row + 0.5) * CELL };
  };
  /** Sends the raider in hand down the lane that is pointed at. */
  const sendPointed = () => {
    const { ui, layout } = yard;
    const cell = ui.pointer && cellAt(layout, ui.pointer.x, ui.pointer.y);
    if (ui.sending && cell) return raidDown(ui.sending, cell.row);
    tell(ui.sending ? "Pick a lane with the up and down keys." : "Pick a raider first, by its number.");
    play("guard");
  };
  /** Sends the barrow to a lane, or says no if that is where it is going. */
  const wheelTo = (row: number) => {
    const b = yard.g.barrow;
    yard.ui.wheeling = false;
    if (!b || row < 0 || row >= rowsOf(yard.g.level) || row === boundFor(b)) return;
    does({ k: "wheel", row });
    play("tap");
  };
  /** Puts a bar across the gate, or says why there cannot be one. Whatever is in hand stays there. */
  const barIt = () => {
    const { g } = yard;
    const why = whyNotBar(g);
    if (!why) {
      does({ k: "bar" });
      return tell("Barred. Whoever was coming by the gate has gone home.", 3200);
    }
    if (why === "corn") tell(`A bar across the gate costs ${barPrice(g)} corn.`);
    if (why === "open") tell("Too late to bar it now. It has to shut first.");
    if (why === "barred") tell("There is a bar across it already. It holds once.");
    if (why === "done") tell("The gate will not open again tonight.");
    play("guard");
  };
  /** Takes whoever is helping in hand, or puts them back if they are there already. When they cannot be sent it says why. */
  const takeDog = () => {
    const { g, ui } = yard;
    if (!helperReady(g)) {
      tell(busyWords(g));
      return play("guard");
    }
    const on = !ui.dogging;
    dropAll();
    ui.dogging = on;
    if (on) yard.note.until = 0;
    play("tap");
  };
  /** Sends them down a lane. If there is nothing there for them they stay in hand, and it says so. */
  const dogTo = (row: number) => {
    const { g, ui } = yard;
    const why = whyNotHelper(g, row);
    const stays = staysWords(g, row);
    if (!why) does({ k: "dog", row });
    if (stays) {
      tell(stays);
      return play("guard");
    }
    ui.dogging = false;
    if (why) return;
    const who = whoHelps(g)!;
    if (who !== "fern") yard.lesson.friend = undefined;
    else if (yard.lesson.dog) yard.lesson.dog.learnt = true;
    store(LEARNT[who], "1");
  };
  const sendEarly = () => {
    const { g } = yard;
    if (isStill(g)) {
      yard.stood = g.birds.flatMap(({ kind, row, col, rank }): Act[] => [{ k: "place", bird: kind, row, col }, ...(rank ? [{ k: "promote" as const, row, col, rank }] : [])]);
      dropAll();
    }
    if (canCallEarly(g)) does({ k: "early" });
  };
  /** Gives the cob in hand to whoever is on a square. If she cannot have it, it stays in hand. */
  const gild = (cell: Cell | null) => {
    const { g, ui } = yard;
    const b = cell && birdAt(g, cell.row, cell.col);
    const why = b ? whyNotGild(g, b) : "none";
    ui.gilding = why === "going" || why === "busy";
    if (b && !why) does({ k: "gild", row: b.row, col: b.col });
    if (why === "going") tell("Pepper is going off already.");
    if (b && why === "busy") tell(`${FLOCK[b.kind].name} has had one, and is still at it.`);
  };
  /** Plants a flag in a lane for the other player to see, if it is not too soon after the last. */
  const showLane = (at: Cell) => {
    const looks = yard.ui.looks!;
    if (!looks.add({ who: looks.me, name: "You", ...at, at: performance.now() })) return play("guard");
    showLook(at);
    play("look");
  };
  const fence = fenceHand(yard, { does, tell, dropAll, showLane });
  /** The promoted bird on a square whose power is there to be used, if there is one and it is this player's to use. */
  const readyAt = (cell: Cell | null): Bird | null => {
    const b = cell && !raiding() ? birdAt(yard.g, cell.row, cell.col) : null;
    return b && !whyNotPower(yard.g, b) ? b : null;
  };
  const usePower = ({ row, col }: Bird) => {
    does({ k: "power", row, col });
    yard.ui.focus = null;
    yard.note.until = 0;
    yard.lesson.power = false;
  };
  /** Why a promoted bird will not use her power just now. */
  const notNow = (b: Bird): string => {
    const { name } = POWERS[b.kind]!;
    switch (whyNotPower(yard.g, b)) {
      case "wait": return `${name} is ready in ${Math.ceil(b.power / HZ)} seconds.`;
      case "nobody": return `${name} is ready, but there is nobody to use it on.`;
      case "busy": return `${FLOCK[b.kind].name} is still at it.`;
      case "rolling": return "Not while the wheelbarrow is rolling.";
      default: return "Not until they are on their way.";
    }
  };
  /**
   * What is at a point that corn could be spent on: a bird who can be promoted, or a spent bale. Says why not, for a
   * bird who never can. For one who has been, a tap is about her power, and a key is about the promotion.
   */
  const spendable = (p: Point, byKey = false): Focus | null => {
    const { g, layout } = yard;
    if (raiding()) return null;
    const row = baleAt(g, layout, p.x, p.y);
    if (row >= 0) return { kind: "bale", row };
    const cell = cellAt(layout, p.x, p.y);
    const b = cell && birdAt(g, cell.row, cell.col);
    // Nobody at home, but she can be called back to it.
    const out = cell && !b && outAt(g, cell.row, cell.col);
    if (out) return { kind: "bird", ...cell, sally: { id: out.bird.id, only: true } };
    if (!b) return null;
    const why = whyNotPromote(g, b);
    const goes = !["over", "lane", "pepper"].includes(whyNotSally(g, b));
    if (goes && (why === "" || why === "corn" || !byKey)) return { kind: "bird", row: b.row, col: b.col, sally: { id: b.id, only: why !== "" && why !== "corn" } };
    if (why === "once") tell(`${FLOCK[b.kind].name} goes off once and is gone, so she is not for promoting.`);
    // With no bubble to say it in, what she has done so far goes here.
    const done = doingWords(g, b.kind, b.did);
    if (why === "done") tell(`${!byKey ? notNow(b) : `${FLOCK[b.kind].name} is promoted already, and once is all.`}${done && ` So far: ${done}.`}`, 3200);
    if (why === "belt" && done) tell(`${FLOCK[b.kind].name} so far: ${done}.`);
    return why === "" || why === "corn" ? { kind: "bird", row: b.row, col: b.col } : null;
  };
  /** Sends a chicken up her lane at the den, or calls her home. */
  const sendOut = (id: number) => {
    const { g, ui } = yard;
    const b = g.birds.find((o) => o.id === id);
    const why = b ? whyNotSally(g, b) : "";
    if (!why) {
      does({ k: "sally", id, home: !b });
      ui.focus = null;
      yard.note.until = 0;
      return;
    }
    const { name } = FLOCK[b!.kind];
    const who = his(b!.kind) ? "he" : "she";
    play("guard");
    tell({
      over: "Not just now.", lane: "There is no den at the end of that lane.", pepper: `${name} goes off where she is put. Put her by the door.`,
      digging: `${name} is still digging in.`, tired: `${name} is out of breath. Let ${who === "he" ? "him" : "her"} rest first.`, busy: `${name} is busy just now.`,
      full: `${mostOut(g.level) > 3 ? "Four" : "Three"} are out already. Wait for one to come home.`,
    }[why]);
  };
  /** The R key: for whoever the bubble is about, or is under the pointer, at home or out. */
  const sendKey = () => {
    const { g, ui, layout } = yard;
    const cell = ui.pointer && cellAt(layout, ui.pointer.x, ui.pointer.y);
    const id = (ui.focus?.kind === "bird" && ui.focus.sally?.id) || (cell && (birdAt(g, cell.row, cell.col) ?? outAt(g, cell.row, cell.col)?.bird)?.id);
    if (id) return sendOut(id);
    play("guard");
    tell("Point at a chicken in a lane with a den first.");
  };
  /** Spends the corn. The only ways here are the buttons in the bubble and the U and I keys. `rank` is which of a bird's two promotions. */
  const buy = (f: Focus, rank: 1 | 2) => {
    const { g } = yard;
    let learnt: { name: string; line: string } | null = null;
    const bird = f.kind === "bird" ? birdAt(g, f.row, f.col) : undefined;
    const why = f.kind === "bale" ? whyNotRebuild(g, f.row) : bird ? whyNotPromote(g, bird) : "nobody";
    if (!why) {
      // The first of her kind tonight: say what else it has got her.
      if (bird && !g.birds.some((b) => b.rank && b.kind === bird.kind)) learnt = POWERS[bird.kind]!;
      does(f.kind === "bird" ? { k: "promote", row: f.row, col: f.col, rank } : { k: "rebuild", row: f.row });
      yard.ui.focus = null;
      yard.note.until = 0;
      if (learnt) tell(`A new power, ${learnt.name}: ${learnt.line}`, 5500);
      yard.lesson.learnt = true;
      return;
    }
    play("guard");
    if (bird) tell(`Promoting ${FLOCK[bird.kind].name} costs ${promotePrice(g, bird)} corn.`);
    if (f.kind === "bale") tell(why === "raider" ? "Not while a raider is standing there." : `Another bale costs ${rebuildPrice(g)} corn.`);
  };

  /** Sees to the signpost, the lantern or the basket, where there is one. Says whether that was what was meant. */
  const aim = (meant: Meant): boolean => {
    if (!meant) return false;
    if ("act" in meant) does(meant.act);
    else {
      tell(meant.say);
      play("guard");
    }
    return true;
  };

  // ---- Fingers and the mouse ----

  /** Whether this is another finger than the one that is busy. */
  const notIts = (e: React.PointerEvent) => !!pressed && e.pointerId !== pressed.id;
  /** Where a point is on the grass, in squares, for picking corn up. Corn lies a little above where it is tapped. */
  const onGrass = (at: Point): [number, number] => {
    const { l, p } = endAt(yard.layout, at);
    return [(p.x - l.fx) / CELL, (p.y - l.fy) / CELL + 0.06];
  };

  const down = (e: React.PointerEvent, p: Point) => {
    unlockAudio();
    // The other mouse button is for asking about a card, or for putting down what is in hand: see `menu`.
    if (yard.phase !== "play" || e.button > 0) return;
    // A second finger may pick up corn while the first is busy, and nothing more.
    if (pressed && !e.isPrimary) return void pickUp(...onGrass(p), 0.62);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const { ui } = yard;
    ui.pointer = p;
    pressed = {
      ...p, id: e.pointerId, hand: holding(ui), shut: ui.detail?.kind === "raider" ? ui.detail.id : -1, fromCard: false, swiping: false,
      tap: "", cart: "", dog: "", trot: "", over: 0, crossed: false,
    };
    ui.detail = yard.peek = null;
    // Anything on the tray closes the bubble. On the grass that waits for the finger to lift.
    if (p.y < yard.layout.bar) ui.focus = null;
    if (!onTray(pressed)) onYard(pressed);
  };
  /** Sees to a press on a button or a card. False if there is none there. */
  const onTray = (press: Press): boolean => {
    const { g, ui, layout: l } = yard;
    const over = (r: Parameters<typeof inRect>[0], pad: number) => inRect(r, press.x, press.y, pad);
    if (over(l.pause, 6)) {
      play("tap");
      pause(true);
    } else if (over(l.speed, 6)) {
      play("tap");
      changeSpeed();
    } else if (over(l.early, 4)) sendEarly();
    else if (g.gold > 0 && over(l.gold, 4)) take("gilding");
    else if (pocket.on(l, press.x, press.y)) pocket.take();
    else if (over(l.shoo, 4) && !g.nests && !raiding()) {
      if (ui.shooing || !takeBack()) take("shooing");
    } else if (l.gate && over(l.gate, 0) && !cornNear(g, ...onGrass(press), 0.3)) barIt();
    else if (l.look && over(l.look, 4)) takeFlag();
    else if (l.pass && over(l.pass, 4)) fence.button();
    else if (fence.rope(press.x, press.y)) return true;
    // Unless it was for a cob that has come down at the very edge of the grass.
    else if (l.give && over(l.give, 0) && !cornNear(g, ...onGrass(press), 0.3)) {
      if (giveCorn()) pour(press, HOLD_ON);
    }
    else {
      const card = cardAt(g, l, ui, press.x, press.y);
      // Between two cards on a belt there is still only the belt.
      if (!card) return !!l.belt && over(l.belt, 4);
      const sliding = beltCardAt(g, l, press.x, press.y);
      press.fromCard = ui.dragging = sliding ? pickSliding(sliding) : card.tool ? pickTool(card.tool) : card.raider ? pickRaider(card.raider) : pickBird(card.bird!);
      yard.peek = { card, due: performance.now() + HOLD, hover: false };
    }
    return true;
  };
  const onYard = (press: Press) => {
    const { g, ui, layout: l } = yard;
    const cell = cellAt(l, press.x, press.y);
    // Nobody can stand there, so it is no matter what is in hand. Corn that is lying about is picked up with it.
    if (g.aim && aim(aimTap(g, l, press.x, press.y, Object.values(holding(ui)).some(Boolean)))) return void pickUp(...onGrass(press), 0.62);
    // With the flag in hand, a tap is for that and nothing else.
    if (ui.looking) {
      ui.looking = false;
      if (cell) showLane(cell);
      return;
    }
    if (ui.pocketing) {
      pickUp(...onGrass(press), 0.62);
      return pocket.press(press.x, press.y);
    }
    if ((g.dog || g.friend) && ui.dogging && !onHelper(g, l, press.x, press.y)) {
      // Any part of a lane will do, and corn that happens to be under the finger is picked up as well.
      const row = laneAt(l, press.x, press.y);
      pickUp(...onGrass(press), 0.62);
      if (row >= 0) dogTo(row);
      else ui.dogging = false;
      return;
    }
    if (fence.on()) return fence.press(cell);
    if (ui.trotting) {
      const what = fidget.press(cell);
      if (what === "again") press.tap = "yard";
      // Corn that happens to be under the finger is picked up as well.
      if (what === "sent") pickUp(...onGrass(press), 0.62);
      if (what) return;
    }
    const button = !!ui.focus && onButton(l, ui.focus, press.x, press.y) > 0;
    // The barrow in hand is no reason not to: a second tap on it is about whoever is in it.
    const ready = !Object.values({ ...holding(ui), wheeling: false }).some(Boolean) && !!readyAt(cell);
    // Corn comes first: it is always safe to tap. Over a button too, or a bird with her power ready, but there it has to be right under the finger.
    const dog = onHelper(g, l, press.x, press.y);
    if (pickUp(...onGrass(press), button || ready || dog ? 0.3 : 0.62)) {
      press.swiping = true;
      return;
    }
    // Fern, unless there is something in hand for her lane. While she rests, a bale to be bought where she sits comes before saying so.
    const about = !!ui.focus && onBubble(l, ui.focus, press.x, press.y);
    if (dog && !about && !Object.values({ ...holding(ui), dogging: false, wheeling: false }).some(Boolean) && (helperReady(g) || baleAt(g, l, press.x, press.y) < 0)) {
      const had = ui.dogging;
      takeDog();
      if (ui.dogging || had) press.dog = "down";
      // A second tap puts her back, and is about the bale that stood there if it has gone.
      if (had) press.tap = "yard";
      return;
    }
    if ((ui.selected || ui.tool || ui.shooing || ui.gilding) && fence.beckon(cell)) return;
    const egg = cell && g.eggs?.find((o) => o.row === cell.row && o.col === cell.col);
    if (ui.shooing) {
      if (cell && (birdAt(g, cell.row, cell.col) || toolAt(g, cell.row, cell.col))) does({ k: "shoo", ...cell });
      ui.shooing = false;
    } else if (ui.gilding) gild(cell);
    else if (ui.sending && cell) sendOff(ui.sending, cell);
    else if (ui.selected && cell) setDown(ui.selected, cell);
    else if (ui.tool && cell) setTool(ui.tool, cell);
    else if (egg) does({ k: "crack", id: egg.id });
    else if (cell && !about && !ready && fidget.take(cell)) press.trot = "down";
    else if (cell && !(ui.focus && onBubble(l, ui.focus, press.x, press.y)) && isBarrowAt(g, cell.row, cell.col)) {
      // A first tap takes the barrow in hand. A second lets go of it, and asks about promoting whoever is in it, as a tap on her anywhere else would.
      // While her power is ready the first tap is for that, and the barrow has still to be dragged.
      press.cart = "down";
      if (ui.wheeling || ready) press.tap = "yard";
      else play("tap");
      ui.wheeling = !ui.wheeling && !ready;
      ui.focus = null;
    } else if (cell && ui.wheeling && cell.col === g.barrow?.col) wheelTo(cell.row);
    else {
      ui.wheeling = false;
      if (!Object.values(holding(ui)).some(Boolean) && !button) press.over = fence.could(cell);
      press.swiping = true;
      if (!ui.selected && !ui.tool) press.tap = button ? "button" : "yard";
    }
  };

  /** A mouse resting on a card asks about it. Once one has answered, the next does so at once. */
  const hover = (p: Point) => {
    const { ui } = yard;
    const idle = !ui.selected && !ui.tool && !ui.sending && !ui.shooing && !ui.gilding && !ui.dogging && !ui.pocketing;
    const card = idle ? cardAt(yard.g, yard.layout, ui, p.x, p.y) : null;
    const open = ui.detail?.kind === "card" && ui.detail.hover ? ui.detail : null;
    if (!card) {
      yard.peek = null;
      if (open) ui.detail = null;
    } else if (open?.card.key !== card.key && yard.peek?.card.key !== card.key) yard.peek = { card, due: performance.now() + (open ? 0 : HOVER), hover: true };
  };

  const slid = (from: Point, p: Point) => Math.hypot(p.x - from.x, p.y - from.y);

  const move = (e: React.PointerEvent, p: Point) => {
    if (yard.phase !== "play" || notIts(e)) return;
    const { ui } = yard;
    // A finger only counts while it is down; a mouse always does.
    const mouse = e.pointerType === "mouse";
    if (mouse || e.buttons) ui.pointer = p;
    // At half speed the yard is drawn half as often, which is too seldom to follow a finger with.
    if (ui.slow) yard.redraw();
    if (mouse && !e.buttons) hover(p);
    if (!pressed || !e.buttons) return;
    if (pressed.over && !pressed.crossed && fence.crosses(pressed.over, cellAt(yard.layout, p.x, p.y))) {
      pressed.crossed = true;
      pressed.swiping = false;
      pressed.tap = "";
    }
    // A finger that slides, or finds corn, is sweeping and not tapping.
    if (pressed.swiping && pickUp(...onGrass(p), 0.55)) pressed.tap = "";
    if (slid(pressed, p) <= SLIP) return;
    pressed.tap = "";
    // Off the card with her: that is a drag, and she is all there is to look at.
    yard.peek = null;
    if (ui.detail?.kind === "card") ui.detail = null;
    if (pressed.cart === "down") {
      pressed.cart = "drag";
      ui.wheeling = ui.dragging = true;
    }
    if (pressed.dog === "down") {
      pressed.dog = "drag";
      ui.dogging = ui.dragging = true;
    }
    if (pressed.trot === "down") {
      pressed.trot = "drag";
      ui.dragging = true;
    }
  };

  /** The finger is off a card. If it was held there to be read about, and not to be picked, the hand is as it was, and the panel stays a moment now it can be seen. */
  const letGo = (press: Press): boolean => {
    const { ui } = yard;
    yard.peek = null;
    if (ui.detail?.kind !== "card" || ui.detail.hover) return false;
    ui.detail.until = performance.now() + LINGER;
    Object.assign(ui, press.hand);
    return true;
  };

  const up = (e: React.PointerEvent, p: Point) => {
    if (!pressed || notIts(e)) return;
    const press = pressed;
    const { ui, layout: l } = yard;
    pressed = null;
    const read = letGo(press);
    if (yard.phase === "play") {
      const cell = cellAt(l, p.x, p.y);
      const far = slid(press, p);
      // Dragged off a card and let go over the grass: she goes there. Let go anywhere else and she stays in hand.
      if (press.fromCard && !read && cell && far > DRAG) {
        if (ui.selected) setDown(ui.selected, cell);
        else if (ui.tool) setTool(ui.tool, cell);
        else if (ui.sending) sendOff(ui.sending, cell);
      }
      // Let go over the grass, the barrow goes to that lane, however far to the side the finger has strayed. Anywhere else, nothing has happened.
      if (press.cart === "drag") wheelTo(Math.floor((p.y - l.fy) / CELL));
      // Fern the same, unless she is let go at home.
      if (press.dog === "drag") {
        const row = laneAt(l, p.x, p.y);
        if (row >= 0 && !onHelper(yard.g, l, p.x, p.y)) dogTo(row);
        ui.dogging = false;
      }
      // A Fidget is let go on the square she is to go to. Off the grass, or where she stands, nothing has happened.
      if (press.trot === "drag") {
        if (cell && ui.trotting && far > DRAG) fidget.sendTo(cell);
        ui.trotting = null;
      }
      // So is a chicken who has been taken over a fence.
      if (press.crossed) {
        if (cell && ui.passing) fence.sendTo(cell);
        ui.passing = null;
      }
      if (press.tap && far <= SLIP) tapped(press, p);
    }
    ui.dragging = false;
    if (e.pointerType !== "mouse") ui.pointer = null;
    // The finger that paused the night lifts after the loop has stopped.
    yard.redraw();
  };
  /** A tap on the grass with nothing in hand: on a button of the bubble, on something to spend corn on, or on a raider. */
  const tapped = (press: Press, p: Point) => {
    const { g, ui, layout: l } = yard;
    const f = ui.focus;
    if (press.tap === "button") {
      const n = f ? onButton(l, f, p.x, p.y) : 0;
      if (f && n && sends(f, n)) sendOut((f as Extract<Focus, { kind: "bird" }>).sally!.id);
      else if (f && n) buy(f, n === 2 ? 2 : 1);
      return;
    }
    if (f && onBubble(l, f, p.x, p.y)) return;
    const able = readyAt(cellAt(l, p.x, p.y));
    if (able) return usePower(able);
    const at = cellAt(l, p.x, p.y);
    const tool = at && !raiding() && toolAt(g, at.row, at.col);
    if (tool) return tapTool(tool);
    const next = spendable(p);
    // A second tap on the same one closes the bubble again.
    const same = !!f && !!next && f.kind === next.kind && f.row === next.row && (f.kind === "bale" || next.kind === "bale" || f.col === next.col);
    ui.focus = same ? null : next;
    if (ui.focus) {
      yard.note.until = 0;
      play("tap");
      if (ui.focus.kind === "bird") yard.lesson.learnt = true;
    }
    fidget.sayRest(at);
    // Nothing there to spend corn on, so a raider can be asked about. A second tap on the same one only closes the panel.
    const r = next ? null : raiderAt(g, l, p.x, p.y);
    // Nor a raider. Over a fence there may still be something to point out.
    if (!r) return void (!next && fence.beckon(at));
    yard.note.until = 0;
    if (r.id === press.shut) return;
    ui.detail = { kind: "raider", id: r.id, until: performance.now() + READ };
    play("tap");
  };

  const leave = (e: React.PointerEvent) => {
    if (notIts(e)) return;
    const { ui } = yard;
    if (pressed) letGo(pressed);
    if (pressed?.cart === "drag") ui.wheeling = false;
    if (pressed?.dog === "drag") ui.dogging = false;
    if (pressed?.trot === "drag") ui.trotting = null;
    if (pressed?.crossed) ui.passing = null;
    pressed = yard.peek = ui.pointer = null;
    ui.dragging = false;
    yard.redraw();
  };

  /** The other mouse button. */
  const menu = (e: React.MouseEvent, p: Point) => {
    e.preventDefault();
    // A long press on some phones comes here as well, and there the finger has been seen to already.
    if (yard.peek?.hover === false || (e.nativeEvent as PointerEvent).pointerType === "touch") return;
    const card = yard.phase === "play" ? cardAt(yard.g, yard.layout, yard.ui, p.x, p.y) : null;
    dropAll();
    if (card) yard.ui.detail = { kind: "card", card, hover: true, until: Infinity };
    yard.redraw();
  };

  // ---- Keys ----

  const key = (e: KeyboardEvent) => {
    // The sheet about a lost link has a box to type in.
    if (e.metaKey || e.ctrlKey || e.altKey || yard.gone) return;
    const { g, ui, phase } = yard;
    const k = e.key.toLowerCase();
    // A key held down is one press, but for the wheelbarrow, or the pause would come and go for as long as it was held.
    if (e.repeat && !k.startsWith("arrow")) return;
    if (k === "escape" || k === "p") {
      if (phase === "paused") pause(false);
      else if (phase === "play" && k === "escape" && (ui.focus || ui.detail || Object.values(holding(ui)).some(Boolean))) dropAll();
      else if (phase === "play") pause(true);
      e.preventDefault();
      return;
    }
    if (phase !== "play") return;
    ui.keys = true;
    ui.detail = null;
    if (k.length === 1 && CARD_KEYS.includes(k)) {
      // Two of them open a browser's own search, if they are let.
      e.preventDefault();
      const i = CARD_KEYS.indexOf(k);
      const sliding = g.belt?.[i];
      if (sliding) pickSliding(sliding);
      else if (ui.tools?.[i - yard.layout.cards.length]) pickTool(ui.tools[i - yard.layout.cards.length]);
      else if (!yard.layout.cards[i]) return;
      else if (ui.pack?.[i]) pickRaider(ui.pack[i]);
      else if (ui.flock[i]) pickBird(ui.flock[i]);
      return;
    }
    if (g.lead && ["arrowup", "arrowdown", " ", "e", "enter"].includes(k)) {
      if (k.startsWith("arrow")) pointAt(k === "arrowup" ? -1 : 1);
      else if (!e.repeat) sendPointed();
      return e.preventDefault();
    }
    if (pocket.key(k) || fidget.key(k) || fence.key(k)) e.preventDefault();
    else if (k === "s" && !g.nests && !raiding()) take("shooing");
    else if (k === "z" && !raiding()) takeBack();
    else if (k === "g" && g.gold > 0) take("gilding");
    else if (k === "l" && ui.looks) takeFlag();
    else if (k === "t" && g.fete) {
      const d = handiest(g);
      // Its middle and hardly any more, so that it is that one and no other.
      if (d) pickUp(d.x, d.y, 0.05);
    }
    else if (k === "d" && (g.dog || g.friend)) takeDog();
    else if (k === "r" && g.siege) sendKey();
    else if (k === "b" && g.gate) barIt();
    else if (k === "c" && yard.layout.give) giveCorn();
    else if (k === "f") changeSpeed();
    else if (k === "u" || k === "i") {
      const f = ui.selected || ui.tool || ui.shooing ? null : ui.focus ?? (ui.pointer && spendable(ui.pointer, true));
      if (f && !(f.kind === "bird" && f.sally?.only)) buy(f, k === "i" ? 2 : 1);
    } else if (k === "q" && !raiding() && !ui.selected && !ui.tool && !ui.shooing && !ui.gilding) {
      const cell = ui.pointer && cellAt(yard.layout, ui.pointer.x, ui.pointer.y);
      const b = cell && birdAt(g, cell.row, cell.col);
      const able = readyAt(cell);
      if (able) usePower(able);
      else {
        play("guard");
        tell(b?.rank ? notNow(b) : "Point at a promoted chicken first.");
      }
    } else if ((k === "arrowup" || k === "arrowdown") && g.barrow) {
      // Counted from where it is bound, so two presses are two lanes.
      wheelTo(boundFor(g.barrow) + (k === "arrowup" ? -1 : 1));
      e.preventDefault();
    } else if (g.aim && aim(aimKey(g, k))) e.preventDefault();
    else if (k === " " || k === "e") {
      sendEarly();
      e.preventDefault();
    }
  };

  return { does, pause, dropAll, down, move, up, leave, menu, key };
}
