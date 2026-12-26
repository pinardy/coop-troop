import {
  HZ, as, isAsking, birdAt, gotIn, helperReady, isBoss, isCold, isHarvestYard, isSpringYard, isSummerYard, playTick, pocketLeft, timeToPromote, toolAt, vsWinner, whyNotGild,
  type RaiderId, type Lockstep,
} from "../../game";
import { airBoardAt } from "../../render/yard/vane";
import { startMusic } from "../../audio/music";
import { play } from "../../audio/sounds";
import { cardAt } from "../../render/hud/detail";
import { stillThere } from "../../render/hud/focus";
import { cellAt, type Layout } from "../../render/layout";
import { inHand } from "../../render/yard/trot";
import { dressCart } from "../../render/yard/cart";
import { dressFront, dressYard } from "../../render/yard/fetedress";
import { ANYONE, inPass, paintSides } from "../../render/yard/duo";
import { buildBackdrop, soak, type Backdrop } from "../../render/yard/field";
import { cuePlayer } from "./canvas";
import type { LiveYard, Phase } from "./hand";
import { tellRun } from "./runWords";
import { hintFor, meetAct, meetFeat, meetMark, pairsUnder } from "./words";

// The loop that runs a yard and draws it. It draws only when a tick has run or something has asked for it, since many
// screens refresh faster than the game ticks, and it stops altogether while the yard rests.

export const TUNE = { day: "barnyard", dusk: "cornfield", night: "henhouse" } as const;
/** Nothing in the yard moves before a night, while it is paused or while there is a boon or a bargain to pick, so nothing needs drawing. */
const resting = (phase: Phase) => phase === "brief" || phase === "paused" || phase === "boon";
/** How often the night is written down as it is played, in milliseconds. */
const KEEP_EVERY = 4000;
/** How long the other device may be silent before that is said, in milliseconds. */
const DEAF = 900;
/** Ticks to take in how it ended before the sheet comes up. */
const WON_FOR = 110;
const LOST_FOR = 80;

export interface Runs {
  /** How many of the canvas's pixels there are to one of the page's. */
  sharp: number;
  /** Filled in with everybody who comes. */
  met: Set<RaiderId>;
  /** With two playing: which of them this is, and whether the other device has said it is there. */
  pair?: { me: 0 | 1; heard(): boolean };
  /** Whether the yard is to go at half speed while there is something in hand. */
  slow(): boolean;
  setPhase(phase: Phase): void;
  /** Whether nothing has come from the other device for a while. */
  setQuiet(quiet: boolean): void;
  /** Writes the night down. */
  keep(): void;
  /** Told after every tick, on a night that can be taken up again from a flag. */
  remember?(): void;
  /** The night is over, and the sheet about it is to come up. */
  onOver(): void;
}

/** Sets the yard going on its canvas. Returns what stops it. */
export function runYard(canvas: HTMLCanvasElement, yard: LiveYard, { sharp, met, pair, slow, setPhase, setQuiet, keep, remember, onOver }: Runs): () => void {
  const ctx = canvas.getContext("2d")!;
  const { g, stage, ui } = yard;
  const { level } = g;
  /** There is a boon to pick, or the pedlar is waiting to be told. */
  const asks = () => !!g.offer || isAsking(g);
  const hear = cuePlayer();
  let raf = 0;
  let stale = true;
  /** When the last frame was, or null after a rest: the time spent resting is not owed to the game. */
  let last: number | null = null;
  let owed = 0;
  /** Ticks since the night was over. */
  let over = 0;
  let keptAt = performance.now();
  /** When the other device was first not heard from, or 0. */
  let deaf = 0;
  let backdrop: Backdrop | null = null;
  let paintedFor: Layout | null = null;
  /** How often mud had dried when it was painted. */
  let dried = 0;

  const advance = (now: number) => {
    // What was tapped since the last tick is in the list, and step is about to clear it.
    if (g.events.length) {
      tellRun(yard, now);
      hear(stage.consume(g, yard.layout), now);
    }
    as(g, 0, () => playTick(g));
    remember?.();
    if (asks()) setPhase("boon");
    for (const { kind } of g.raiders) {
      met.add(kind);
      if (isBoss(kind) || level.showdown) startMusic("boss");
    }
    if (g.sand && !g.raiders.length) startMusic(TUNE[level.time]);
    tellRun(yard, now);
    hear(stage.consume(g, yard.layout), now);
    // All seen to. Anything in the list next time is from a tap.
    g.events.length = 0;
  };

  const finish = () => {
    const won = g.status === "won";
    // In a versus night one of them has lost it, whichever way it went.
    const glad = g.lead ? gotIn(g) : pair && g.vs ? vsWinner(g) === pair.me : won || (level.endless && g.wave > 1);
    play(glad ? "win" : "lose");
    // Said at once as well, so that a page closed this instant does not keep a night that is over.
    yard.phase = won ? "won" : "lost";
    setPhase(yard.phase);
    onOver();
  };

  /** One tick, of the yard or of waiting for the other device. False if that has not been heard from. */
  const tick = (now: number, phase: Phase, lock: Lockstep | null): boolean => {
    let running = phase === "play" && g.status === "playing";
    let waiting = false;
    if (lock && g.status === "playing") {
      const how = lock.tick(() => advance(now));
      running = how === "ran" && !asks();
      waiting = how === "waiting";
      if (waiting) {
        deaf ||= now;
        if (now - deaf > DEAF) setQuiet(true);
      } else if (deaf) {
        deaf = 0;
        setQuiet(false);
      }
      if (lock.paused !== (phase === "paused")) setPhase(lock.paused ? "paused" : asks() ? "boon" : "play");
      // Whichever of them it was has picked.
      else if (phase === "boon" && !asks()) {
        play("pick");
        setPhase("play");
      }
    } else if (running) advance(now);
    stage.step(running);
    if (phase === "play" && g.status !== "playing") {
      // Written down as lost at once, so that closing the page now is no way out of it.
      if (!over && g.status === "lost") keep();
      if (++over === (g.status === "won" ? WON_FOR : LOST_FOR)) finish();
    }
    return !waiting;
  };

  /** Opens the panel about a card once it has been held for long enough, and closes one that has had its time or lost what it was about. */
  const seeToPanel = (now: number) => {
    if (yard.peek && now >= yard.peek.due) {
      const { card, hover } = yard.peek;
      ui.detail = { kind: "card", card, hover, until: Infinity };
      ui.focus = yard.peek = null;
      stale = true;
    }
    const d = ui.detail;
    if (!d) return;
    // On a belt the card may have moved on from under the mouse.
    const under = () => ui.pointer && cardAt(g, yard.layout, ui, ui.pointer.x, ui.pointer.y)?.key;
    const there = d.kind === "raider" ? g.raiders.some((r) => r.id === d.id && r.hp > 0) : !d.hover || under() === d.card.key;
    if (there && now <= d.until) return;
    ui.detail = null;
    stale = true;
  };

  const draw = (now: number, phase: Phase) => {
    const l = yard.layout;
    const season = [isCold(level), isHarvestYard(level), isSpringYard(level), isSummerYard(level)] as const;
    // Mud that has come since the backdrop was painted goes on square by square.
    const muddy = !!level.storm || !!g.kit;
    if (!backdrop || paintedFor !== l || dried !== (g.kit?.dried ?? 0) || (muddy && !soak(backdrop, l, sharp, g.mud, level.time, !!level.storm, ...season))) {
      backdrop = buildBackdrop(l, level.time, sharp, muddy ? { ...level.terrain, mud: g.mud } : level.terrain, !!level.storm, ...season,
        level.cart ? (pen) => dressCart(pen, l, level) : level.fete ? (pen) => dressYard(pen, l, level) : g.duo && ((pen) => paintSides(pen, g, l, g.who, yard.ui.pal ?? "")));
      if (level.fete) dressFront(backdrop, l, sharp, level);
      paintedFor = l;
      dried = g.kit?.dried ?? 0;
    }
    if (ui.focus && !stillThere(g, ui.focus)) ui.focus = null;
    if (g.gold <= 0) ui.gilding = false;
    if (g.status !== "playing") ui.wheeling = false;
    // Eaten, or sent by the other player.
    if (ui.trotting && !inHand(g, ui.trotting)) ui.trotting = null;
    if (ui.passing && ui.passing !== ANYONE && !inPass(g, ui.passing)) ui.passing = null;
    // With two, the other may have sent her first.
    if (!helperReady(g)) ui.dogging = false;
    if (!pocketLeft(g.pocket)) ui.pocketing = false;
    if (ui.pocketing && ui.pointer) ui.air = airBoardAt(l, ui.pointer.x, ui.pointer.y);
    const under = ui.pointer && (ui.shooing || ui.gilding) ? cellAt(l, ui.pointer.x, ui.pointer.y) : null;
    const bird = under ? birdAt(g, under.row, under.col) : undefined;
    ui.shoos = bird ?? null;
    ui.shoosTool = (under && ui.shooing && toolAt(g, under.row, under.col)) || null;
    ui.gilds = bird && !whyNotGild(g, bird) ? bird.kind : null;
    ui.pairs = pairsUnder(g, ui, l);
    const { lesson, note } = yard;
    if (lesson.from < 0 && (level.id === 2 || level.id === 3) && timeToPromote(g)) lesson.from = g.tick;
    meetMark(g, lesson);
    meetAct(g, lesson);
    meetFeat(g, lesson, ui.featDone);
    ui.hint = phase !== "play" || ui.detail?.kind === "card" ? "" : now < note.until ? note.text : hintFor(g, ui, lesson, l);
    stage.draw(ctx, g, l, ui, backdrop, sharp);
  };

  const frame = (now: number) => {
    const { phase } = yard;
    // With two playing the turns go on while the yard rests, or neither would hear the other ask to go on.
    const cut = yard.gone && g.status === "playing";
    const lock = (phase === "paused" || phase === "play" || phase === "boon") && pair?.heard() && !cut ? yard.lock : null;
    const still = cut || (resting(phase) && !lock);
    raf = still ? 0 : requestAnimationFrame(frame);
    ui.slow = phase === "play" && slow() && !!(ui.selected || ui.tool || ui.shooing || ui.gilding || ui.wheeling || ui.dogging || ui.pocketing || ui.trotting || ui.passing);
    if (still) last = null;
    else {
      if (lock) ui.speed = lock.speed;
      const pace = phase !== "play" ? 1 : ui.slow ? 0.5 : ui.speed;
      owed += (Math.min(100, now - (last ?? now)) * pace * HZ) / 1000;
      last = now;
      const due = Math.floor(owed);
      owed -= due;
      if (due > 0) stale = true;
      for (let i = 0; i < Math.min(8, due); i++) {
        if (tick(now, phase, lock)) continue;
        owed = 0;
        break;
      }
    }
    if (yard.phase === "play" && now - keptAt > KEEP_EVERY) {
      keptAt = now;
      keep();
    }
    if (phase === "play") seeToPanel(now);
    else ui.detail = yard.peek = null;
    if (!stale) return;
    stale = false;
    draw(now, phase);
  };
  yard.redraw = () => {
    stale = true;
    if (!raf) raf = requestAnimationFrame(frame);
  };
  yard.redraw();
  return () => {
    cancelAnimationFrame(raf);
    yard.redraw = () => {};
  };
}
