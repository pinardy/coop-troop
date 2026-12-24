import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import {
  COLS, acted, actsFor, FLOCK_ORDER, HZ, LOADOUT, Lockstep, PAIR_CARDS, RAIDER_ORDER, ROWS, act, as, atDifficulty, birdAt, botStep, challengeMet, handicapPoints, handicapped, handicapsFor, isBoss, keptBales, makeRaider, moveIn, newGame, pickLoadout, place, roundsDown, rushTime, scoreOf, sitAs, spentBales, stars, step, takesHandicaps, teamsUp, timeToPromote, intoPurse, VS_PACK, vsWinner, wholeYard, whyNotGild, PAIR_TOOLS, boonPicker, readTools, type BoonId, type Difficulty, type FlockId, type HandicapId, type HatId, type Level, type RaiderId, type Game, isCold, isHarvestYard, farmed, intoBarn, morePerches, type Farm, takesTools, readTrick, takesTrick, teachDog, type TrickId, toolAt, TOOL_ORDER, dogReady, type ToolId, type MarkId, nightWork, type NightWork, type Traits, weathered, weatherFor, bringChicks, chicksOut, takesTraits, type Chick, rivalFor, rivalNight, rivalled, type RivalNight, type RivalRecord,
} from "../../game";
import { beltLayout } from "../../render/hud/belt";
import { cardAt } from "../../render/hud/detail";
import { buildBackdrop, soak, type Backdrop } from "../../render/yard/field";
import { stillThere } from "../../render/hud/focus";
import { sandLayout } from "../../render/hud/sand";
import { cellAt, makeLayout, type Layout } from "../../render/layout";
import { Looks, lookRect } from "../../render/yard/ping";
import { Stage } from "../../render/scene";
import { holdMusic, startMusic } from "../../audio/music";
import { play, unlockAudio } from "../../audio/sounds";
import type { Kept, NetLink } from "../../net/net";
import { BoonSheet } from "./BoonSheet";
import { cuePlayer, fine, useYardCanvas } from "./canvas";
import { handFor, type LiveYard, type Phase } from "./hand";
import { coarse } from "../common/stage";
import { LinkLine } from "../together/Rejoin";
import { VersusBrief, VersusOver } from "../together/VersusSheets";
import { ChicksHereCtx } from "../flock/chicksHere";
import type { Going, Night } from "../save/resume";
import type { FarmHere } from "../save/save";
import { Brief, Lost, Paused, Won, type Before } from "./Sheets";
import { stored } from "../save/store";
import { DOG_LEARNT, hintFor, meetMark, pairsUnder } from "./words";
import type { TraitTold } from "../flock/Traits";
import "../../styles/resume.css";

// A night in the yard: the canvas, the loop that runs it, keeping two devices together, and which sheet is up.
// What taps and keys do is in hand.ts, the sheets are in Sheets.tsx, and what they say is in words.ts.

export interface Outcome {
  won: boolean;
  stars: number;
  bales: number;
  waves: number;
  met: RaiderId[];
  /** And the marks some of them had. */
  marks?: MarkId[];
  /** The night's challenge was met. */
  feat: boolean;
  /** The night was played on Hard, or on Easy. */
  hard: boolean;
  easy?: boolean;
  /** What the handicaps it was held with are worth, if it was held with any. */
  handicaps?: number;
  /** Corn left, which a run of the foxes' yards carries on with. */
  corn: number;
  /** For the daily yard. */
  score: number;
  /** The cards that were taken, to offer again next time. */
  loadout: FlockId[];
  /** The lanes left with no bale, which a scratch flock goes on without. */
  spent?: number[];
  /** Corn a yard on the winding road puts in the purse, before what a hard one has on top. */
  purse?: number;
  /** In a boss rush: the time on its clock, in ticks, and the rounds seen off. */
  time?: number;
  rounds?: number;
  /** Corn for the barn. */
  barn?: number;
  /** What the chickens the player called out will remember it by, if it was held. */
  work?: NightWork;
  /** And what Slink will, whether he was there or not. */
  rival?: RivalNight;
}

/** What the other of two has said they are taking, and whether they are ready. */
export interface Theirs {
  cards: FlockId[];
  tools: ToolId[];
  trick: TrickId | null;
  ready: boolean;
}

/** What a night for two needs to know about the other player. */
export interface Pair {
  link: NetLink;
  /** 0 for the host, who picks the nights, and 1 for the guest. */
  me: 0 | 1;
  /** The other's name. */
  pal: string;
  seed: number;
  /** The link has gone, and what to show about it. The yard is kept as it is until the other is back. */
  gone: boolean;
  sheet: ReactNode;
  /** The link has gone quiet, and may come back by itself. `onStop` is not to wait for that. */
  shaky: boolean;
  onStop(): void;
  /** A night to carry on with, from before the link went. */
  kept: Kept | null;
  /** Filled in here: what there is to carry on with, should the link go. Null once the night is over, and `kept` is null before it has begun. */
  hold: MutableRefObject<(() => { kept: Kept | null } | null) | null>;
  /** On a night with weather, and for the host alone: the same night without. */
  onCalm?(): void;
  /** Told what this player is taking, so that it is still taken if the same night is dealt again before it is over. */
  onKit?(kit: { cards: readonly FlockId[]; tools: readonly ToolId[]; trick: TrickId | null }): void;
  /** In a versus night: nights won so far by the host and by the guest, and how the host asks for another with the sides swapped. */
  vs?: { score: readonly [number, number]; onSwap(): void };
}

/** A yard somebody made: what it is called over its name, the way out of it, and a button to go beside the others. */
export interface Own {
  eyebrow: string;
  back: string;
  extra?: ReactNode;
}

/** The sandbox: what it does to a yard as that opens, how much room its strip of buttons wants under the yard, and that strip, with the sheet that is its own. */
export interface SandYard {
  height: number;
  begin(g: Game): void;
  show(at: SandAt): ReactNode;
}
export type Swapped = "" | "raiders" | "tools";
export interface SandAt {
  yard: LiveYard;
  hand: ReturnType<typeof handFor>;
  phase: Phase;
  /** How far down the stage the yard ends. */
  bottom: number;
  /** What is on the tray in place of the flock, if anything is. */
  tray: Swapped;
  onTray(what: Swapped): void;
  /** The sheet is up over a pause. Before the yard has been started it always is. */
  choosing: boolean;
  onChoose(): void;
  onStart(): void;
  onExit(): void;
}

interface Props extends Before {
  level: Level;
  /** The difficulty offered to begin with, on a night that has them. */
  first?: Difficulty;
  /** The settings sheet, to go over the pause. It is told how to close itself. */
  settings?(close: () => void): ReactNode;
  /** Which yard this is of a run that does not end, from 0. */
  streak?: number;
  /** Bales kept over the nights before this one, in a run at all ten. */
  kept?: number;
  pair?: Pair;
  own?: Own;
  sand?: SandYard;
  /** Every bird that has joined. More than six, and the player picks which to take. */
  flock: readonly FlockId[];
  /** Those with their upgrade. */
  upgrades: readonly FlockId[];
  /** Those of them whose upgrade is the second of her two. */
  second?: readonly FlockId[];
  /** And those who have the other as well. */
  both?: readonly FlockId[];
  /** The traits of those who have one. */
  traits?: Traits;
  /** The chicks out of the nest, as they are just now, what to do when one is to come along or to stay at home, and whoever has hatched or grown up tonight. */
  chicks?: readonly Chick[];
  onChick?(kind: FlockId, along: boolean): void;
  newChicks?: readonly Chick[];
  /** Stars to spend on the flock, once this night has brought in enough for an upgrade, or 0. */
  spend: number;
  /** The cards taken last time. */
  saved: readonly FlockId[];
  /** The farm, for anyone playing one of the game's own yards alone. */
  farm?: FarmHere;
  /** The tools taken last time, once there are any to be had, and what to do when others are picked. */
  tools?: readonly ToolId[];
  onTools?(ids: ToolId[]): void;
  /** The trick Fern did last time, those she has learnt, and what to do when another is picked. */
  trick?: TrickId | null;
  tricks?: readonly TrickId[];
  onTrick?(id: TrickId | null): void;
  /** The marks seen before tonight, which need no telling about. */
  marks?: readonly MarkId[];
  /** It has been held before, so it may have weather this time: see weather.ts. */
  held?: boolean;
  /** What Slink knows by now, for anyone playing one of the game's own nights alone: see raiders/rival.ts. */
  rival?: RivalRecord | null;
  auto: boolean;
  fast: boolean;
  /** Half speed while there is something in hand. */
  slow: boolean;
  /** Hats this night has won, once it is over. */
  newHats: readonly HatId[];
  /** And whoever has a trait to pick for it, or one that has grown. */
  newTraits?: readonly TraitTold[];
  hasNext: boolean;
  /** A night left part way through, to go on with. */
  from?: Night;
  /** Keeps the night as it stands, or, given nothing, forgets it. Not there with two playing. */
  onKeep?(now: Going | null): void;
  /** Another night that has been left and is waiting, which starting this one gives up. */
  waiting?: { words: string; back(): void };
  onFast(fast: boolean): void;
  onDone(o: Outcome): void;
  /** On to the next night, or the next yard of a run. */
  onNext(corn: number): void;
  /** The same again, where that is not up to this screen: a run starts over, and a pair starts together. */
  onAgain?(): void;
  onExit(): void;
}

const TUNE = { day: "barnyard", dusk: "cornfield", night: "henhouse" } as const;
/** Nothing in the yard moves before a night, while it is paused or while there is a boon to pick, so nothing needs drawing. */
const resting = (phase: Phase) => phase === "brief" || phase === "paused" || phase === "boon";
/** How often the night is written down as it is played, in milliseconds. */
const KEEP_EVERY = 4000;
/** How long the other device may be silent before that is said, in milliseconds. */
const DEAF = 900;
/** Ticks to take in how it ended before the sheet comes up. */
const WON_FOR = 110;
const LOST_FOR = 80;

/** Whether the player brings cards of their own. */
const takesCards = (level: Level) => !level.given && !level.belt && !level.den;

/** The cards to start the picker with: last time's, as far as they are still to be had, topped up with sensible ones. */
function firstLoadout(level: Level, flock: readonly FlockId[], saved: readonly FlockId[], most: number): FlockId[] {
  if (!takesCards(level)) return [...(level.given ?? [])];
  if (flock.length <= most) return [...flock];
  const out = saved.filter((k) => flock.includes(k));
  for (const k of pickLoadout(flock, level)) if (out.length < most && !out.includes(k)) out.push(k);
  return FLOCK_ORDER.filter((k) => out.slice(0, most).includes(k));
}

export function Battle({
  level: plain, medals, first = "normal", settings, streak, kept = 0, pair, own, sand, flock: joined, upgrades, second, both, traits, chicks = [], onChick, newChicks = [], spend, saved, farm, tools, onTools, trick: asked = null, tricks = [], onTrick, marks, held = false, rival, auto, fast, slow,
  best, far, way, featDone, handicapBest, newHats, newTraits, newTools, newTrick, prize, hasNext, from, onKeep, waiting, onFast, onDone, onNext, onAgain, onExit,
}: Props) {
  const { w, h, top, sharp, size, at } = useYardCanvas(sand?.height);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>(from || pair?.kept ? "paused" : "brief");
  const [setting, setSetting] = useState(false);
  const [choosingSand, setChoosingSand] = useState(false);
  const [swapped, setSwapped] = useState<Swapped>("");
  const [diff, setDiff] = useState<Difficulty>(!from ? first : from.hard ? "hard" : from.g.level.easy ? "easy" : "normal");
  const hard = diff === "hard";
  /** The handicaps that are on, where the night takes them. */
  const handicaps = !pair && !own && takesHandicaps(plain);
  const [handi, setHandi] = useState<readonly HandicapId[]>(from?.handicaps ?? []);
  /** What has been built on the farm, or for a night carried on with, what had been when it began. */
  const [built, setBuilt] = useState(from ? from.g.level.farm : farm?.farm);
  /** The weather a night that has been held is to have this time, if any, and whether the player would rather it had none. Two playing, and the sandbox, have theirs on the level already. */
  const roll = () => weatherFor(plain, Date.now() & 0x7fffffff);
  const [sky, setSky] = useState(() => (from ? from.g.level.weather : held ? roll() : undefined));
  const [calm, setCalm] = useState(false);
  /** Whether Slink comes, and how. Not on a night that has weather already. */
  const comes = (sky: unknown) => (rival === undefined || sky ? undefined : rivalFor(plain, rival, Date.now() & 0x7fffffff));
  const [slink, setSlink] = useState(() => (from ? from.g.level.rival : comes(sky)));
  /** On his own night, the order he does his tricks in. It is the same until he has been beaten. */
  const order = () => (plain.showdown && !pair ? actsFor(plain, rival ?? null, Date.now() & 0x7fffffff) : undefined);
  const [acts, setActs] = useState(() => (from ? from.g.level.showdown : order()));
  const made = (diff: Difficulty, handi: readonly HandicapId[], built: Farm | undefined) => farmed(handicapped(atDifficulty(plain, diff), handi), built);
  const level = useMemo(() => acted(rivalled(weathered(made(diff, handi, built), calm ? undefined : sky), slink), acts), [plain, diff, handi, built, calm, sky, slink, acts]);
  // A handicap may keep somebody at home.
  const flock = useMemo(() => joined.filter((k) => !level.barred?.includes(k)), [joined, level]);
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<Outcome | null>(null);
  // The props are as they were when the yard was opened, and there may have been other goes at it since.
  const [before, setBefore] = useState<Before>({ best, far, way, featDone, medals, handicapBest, prize, newTools, newTrick });
  /** In a versus night the keeper has the yard alone, and takes a full hand. Whoever has the den takes no chickens, and has the pack on the tray. */
  const mostIn = (level: Level) => (sand ? flock.length : pair && !level.versus ? PAIR_CARDS : LOADOUT + morePerches(level));
  const most = mostIn(level);
  const pack = level.den?.pack ?? (pair && level.versus && pair.me !== level.versus.keeper ? VS_PACK : swapped === "raiders" ? RAIDER_ORDER : undefined);
  const [loadout, setLoadout] = useState<FlockId[]>(() => from?.loadout ?? pair?.kept?.cards[pair.me] ?? (level.versus && pack ? [] : firstLoadout(level, flock, saved, most)));
  const choosing = takesCards(level) && flock.length > most;
  /** The tools taken along. In the sandbox all of them are to hand, on a tray of their own. */
  const [packed, setPacked] = useState<readonly ToolId[]>(from ? from.tools ?? [] : pair ? pair.kept?.tools[pair.me] ?? (tools ?? []).slice(0, PAIR_TOOLS) : tools ?? []);
  /** With two: whether this player is ready, and what the other has said. */
  const [ready, setReady] = useState(false);
  const [other, setOther] = useState<Theirs>({ cards: pair?.kept?.cards[pair.me ? 0 : 1] ?? [], tools: pair?.kept?.tools[pair.me ? 0 : 1] ?? [], trick: null, ready: false });
  /** The tools on the tray. With two, whatever either has brought is there for both. */
  const kit = !takesTools(level) ? [] : sand ? (swapped === "tools" ? TOOL_ORDER : []) : TOOL_ORDER.filter((k) => packed.includes(k) || other.tools.includes(k));
  /** Nothing has come from the other device for a while. */
  const [quiet, setQuiet] = useState(false);

  // What the loop and the listeners need of the latest render.
  /** Fern's trick for tonight. With two it is the one who invited that has the say. */
  const [mine, setMine] = useState<TrickId | null>(asked && tricks.includes(asked) ? asked : null);
  const trick = pair?.me ? other.trick : mine;
  const live = useRef({ onDone, onFast, onKeep, loadout, slow, hard, ready, packed, mine, theirs: other });
  live.current = { onDone, onFast, onKeep, loadout, slow, hard, ready, packed, mine, theirs: other };
  const met = useRef(new Set<RaiderId>());
  /** With a night carried on with: whether the other device has said it is there. Turns sent before that would be lost. */
  const heard = useRef(!pair?.kept);
  /** The other player has only just come back, and the pause is so that both can find their feet. */
  const reunited = useRef(!!pair?.kept);

  // The rest of it is filled in just below.
  const yard = useRef({ note: { text: "", until: 0 }, lock: null, peek: null, stood: [], redraw() {} } as Partial<LiveYard> as LiveYard).current;
  const [hand] = useState(() => handFor(yard, {
    showPause: (on) => setPhase(on ? "paused" : "play"),
    onFast: (on) => live.current.onFast(on),
    showLook: ({ row, col }) => pair!.link.send({ k: "look", s: pair!.seed, row, col }),
  }));
  // A new night, or the same one again.
  useMemo(() => {
    const old = run === 0 ? from : undefined;
    const g = old ? Object.assign(old.g, { level }) : newGame(level, pair ? pair.seed : (Date.now() & 0x7fffffff) ^ (run * 7919), { upgrades, second, both, traits, chicks: chicksOut(chicks) });
    if (level.stand && !old) for (const a of yard.stood) act(g, a);
    sand?.begin(g);
    if (pair) {
      sitAs(g, pair.me);
      yard.lock = new Lockstep(g, pair.me, pair.seed, (m) => pair.link.send(m));
      if (pair.kept && moveIn(g, pair.kept.g, pair.me)) {
        yard.lock.paused = true;
        yard.lock.speed = pair.kept.speed;
      }
    }
    yard.g = g;
    yard.stage = new Stage();
    yard.ui = {
      flock: loadout, pack, tools: kit, selected: null, shooing: false, pointer: null, dragging: false, focus: null,
      speed: fast ? 2 : 1, hint: "", keys: fine(), hud: true, pal: pair?.pal, looks: pair && new Looks(pair.me), best: level.rush && before.best,
    };
    yard.lesson = { from: -1, learnt: !!old?.g.tally.promoted, gold: level.id < 5, power: level.id < 5, dog: { from: -1, learnt: stored(DOG_LEARNT) !== null }, marks: [...(yard.lesson?.marks ?? marks ?? []), ...(g.marks?.met ?? [])], mark: null };
    met.current = new Set(old?.met ?? pair?.kept?.met);
  }, [level, run]);
  useMemo(() => {
    const l = makeLayout(w, h, pack?.length ?? loadout.length, sand ? 0 : kit.length, teamsUp(level));
    // Whoever has the den has no use for Shoo, so the flag goes where that would be.
    if (pair) l.look = level.versus && pack ? l.shoo : lookRect(l);
    yard.layout = level.belt ? beltLayout(l, level.belt.holds) : sand ? sandLayout(l, kit.length || l.cards.length, kit.length > 0) : l;
  }, [w, h, loadout.length, level, swapped, kit.length]);
  yard.phase = phase;
  yard.gone = !!pair?.gone;
  yard.ui.flock = loadout;
  yard.ui.tools = kit;
  if (sand) yard.ui.pack = pack;
  yard.g.autoCollect = auto;
  // Until the night begins. In the sandbox she does whatever she was last asked to.
  if (phase === "brief") teachDog(yard.g, trick);
  if (phase === "brief" && takesTraits(level)) bringChicks(yard.g, traits, chicksOut(chicks));

  useEffect(() => {
    startMusic((level.endless && !sand) || level.rush ? "boss" : level.den ? "henhouse" : TUNE[level.time]);
  }, [level, run]);
  useEffect(() => {
    // With the settings open the tune plays on, or there would be nothing to set its volume by.
    holdMusic(phase === "paused" && !setting);
    if (phase === "play") reunited.current = false;
    if (phase === "play") setChoosingSand(false);
    return () => holdMusic(false);
  }, [phase, setting]);
  // With two, the other player can end the pause while they are open.
  useEffect(() => setSetting(false), [phase]);

  /** Writes the night down, if it is under way. */
  const keep = () => {
    const { onKeep, hard, loadout, packed } = live.current;
    if (yard.phase === "play" || yard.phase === "boon" || yard.phase === "paused") onKeep?.({ g: yard.g, hard, handicaps: yard.g.level.handicaps, loadout, tools: [...packed], met: [...met.current] });
  };
  // It is written as it starts and whenever it stops, and by the loop every few seconds between.
  useEffect(keep, [phase]);
  useEffect(() => {
    // Stepping away pauses the night. Neither of these can be counted on alone: a phone may close a hidden page without another word.
    const away = () => {
      keep();
      if (yard.phase === "play") hand.pause(true);
    };
    const hide = () => document.hidden && away();
    // A phone's notifications pulled down over the page do not hide it, but they do take its focus. On a desk that may
    // only be a click in another window, with the yard still in view. The strip the phone's bars take off the page at the
    // same time is no sign of it: a swipe at the edge brings those back by itself, in the middle of play.
    const blur = () => !pair && coarse() && !document.hasFocus() && away();
    window.addEventListener("pagehide", keep);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("blur", blur);
    window.addEventListener("keydown", hand.key);
    return () => {
      window.removeEventListener("pagehide", keep);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("blur", blur);
      window.removeEventListener("keydown", hand.key);
    };
  }, []);

  // The loop. It draws only when a tick has run or something has asked for it, since many screens refresh
  // faster than the game ticks, and it stops altogether while the yard rests. It is a layout effect so that
  // it is never a render behind the canvas it draws on.
  useLayoutEffect(() => {
    const ctx = canvasRef.current!.getContext("2d")!;
    const { g, stage, ui } = yard;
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
      if (g.events.length) hear(stage.consume(g, yard.layout), now);
      as(g, 0, () => step(g));
      if (g.offer) setPhase("boon");
      for (const { kind } of g.raiders) {
        met.current.add(kind);
        if (isBoss(kind) || level.showdown) startMusic("boss");
      }
      if (g.sand && !g.raiders.length) startMusic(TUNE[level.time]);
      hear(stage.consume(g, yard.layout), now);
      // All seen to. Anything in the list next time is from a tap.
      g.events.length = 0;
    };

    const finish = () => {
      const won = g.status === "won";
      const out: Outcome = {
        won, stars: won ? stars(g) : 0, bales: keptBales(g), waves: Math.max(0, g.wave - 1), met: [...met.current], marks: g.marks?.met,
        feat: challengeMet(g), hard, easy: level.easy, handicaps: won ? handicapPoints(level.handicaps) : 0, corn: g.corn, score: scoreOf(g), loadout: takesCards(level) ? live.current.loadout : [], spent: spentBales(g), barn: farm?.fills ? intoBarn(g) : 0, work: nightWork(g), rival: rivalNight(g),
        ...(level.way && { purse: intoPurse(g) }),
        ...(g.rush && { time: rushTime(g), rounds: roundsDown(g) }),
      };
      // In a versus night one of them has lost it, whichever way it went.
      const glad = pair && g.vs ? vsWinner(g) === pair.me : won || (level.endless && out.waves > 0);
      play(glad ? "win" : "lose");
      setResult(out);
      // Said at once as well, so that a page closed this instant does not keep a night that is over.
      yard.phase = won ? "won" : "lost";
      setPhase(yard.phase);
      // Forgotten first, because being done with one night may be the start of keeping the next.
      live.current.onKeep?.(null);
      live.current.onDone(out);
    };

    /** One tick, of the yard or of waiting for the other device. False if that has not been heard from. */
    const tick = (now: number, phase: Phase, lock: Lockstep | null): boolean => {
      let running = phase === "play" && g.status === "playing";
      let waiting = false;
      if (lock && g.status === "playing") {
        const how = lock.tick(() => advance(now));
        running = how === "ran" && !g.offer;
        waiting = how === "waiting";
        if (waiting) {
          deaf ||= now;
          if (now - deaf > DEAF) setQuiet(true);
        } else if (deaf) {
          deaf = 0;
          setQuiet(false);
        }
        if (lock.paused !== (phase === "paused")) setPhase(lock.paused ? "paused" : g.offer ? "boon" : "play");
        // Whichever of them it was has picked.
        else if (phase === "boon" && !g.offer) {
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
      // Mud that has come since the backdrop was painted goes on square by square.
      const muddy = !!level.storm || !!g.kit;
      if (!backdrop || paintedFor !== l || dried !== (g.kit?.dried ?? 0) || (muddy && !soak(backdrop, l, sharp, g.mud, level.time, !!level.storm, isCold(level), isHarvestYard(level)))) {
        backdrop = buildBackdrop(l, level.time, sharp, muddy ? { ...level.terrain, mud: g.mud } : level.terrain, !!level.storm, isCold(level), isHarvestYard(level));
        paintedFor = l;
        dried = g.kit?.dried ?? 0;
      }
      if (ui.focus && !stillThere(g, ui.focus)) ui.focus = null;
      if (g.gold <= 0) ui.gilding = false;
      if (g.status !== "playing") ui.wheeling = false;
      // With two, the other may have sent her first.
      if (!dogReady(g)) ui.dogging = false;
      const under = ui.pointer && (ui.shooing || ui.gilding) ? cellAt(l, ui.pointer.x, ui.pointer.y) : null;
      const bird = under ? birdAt(g, under.row, under.col) : undefined;
      ui.shoos = bird ?? null;
      ui.shoosTool = (under && ui.shooing && toolAt(g, under.row, under.col)) || null;
      ui.gilds = bird && !whyNotGild(g, bird) ? bird.kind : null;
      ui.pairs = pairsUnder(g, ui, l);
      const { lesson, note } = yard;
      if (lesson.from < 0 && (level.id === 2 || level.id === 3) && timeToPromote(g)) lesson.from = g.tick;
      meetMark(g, lesson);
      ui.hint = phase !== "play" || ui.detail?.kind === "card" ? "" : now < note.until ? note.text : hintFor(g, ui, lesson, l);
      stage.draw(ctx, g, l, ui, backdrop, sharp);
    };

    const frame = (now: number) => {
      const { phase } = yard;
      // With two playing the turns go on while the yard rests, or neither would hear the other ask to go on.
      const cut = yard.gone && g.status === "playing";
      const lock = (phase === "paused" || phase === "play" || phase === "boon") && heard.current && !cut ? yard.lock : null;
      const still = cut || (resting(phase) && !lock);
      raf = still ? 0 : requestAnimationFrame(frame);
      ui.slow = phase === "play" && live.current.slow && !!(ui.selected || ui.tool || ui.shooing || ui.gilding || ui.wheeling || ui.dogging);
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
  }, [run, level, sharp]);

  // What changes the picture from outside the ticks. A new width or height also wipes the canvas, so this
  // too is a layout effect: the fresh picture is asked for before the wiped one can be shown.
  useLayoutEffect(() => yard.redraw(), [phase, run, w, h, sharp, loadout, swapped, kit.length, pair?.gone]);
  useEffect(() => {
    const fresh = () => yard.redraw();
    // Words drawn before the font arrives are in the wrong one.
    void document.fonts.ready.then(fresh);
    document.fonts.addEventListener("loadingdone", fresh);
    // Some browsers drop what is on a canvas while the page is hidden, or when the graphics card is reset.
    const canvas = canvasRef.current!;
    document.addEventListener("visibilitychange", fresh);
    canvas.addEventListener("contextrestored", fresh);
    return () => {
      document.fonts.removeEventListener("loadingdone", fresh);
      document.removeEventListener("visibilitychange", fresh);
      canvas.removeEventListener("contextrestored", fresh);
    };
  }, []);

  // For looking at the yard while working on it: skip ahead with the stand-in player at the cards.
  if (import.meta.env.DEV) {
    (window as unknown as { yard: unknown }).yard = {
      place,
      makeRaider,
      get game() { return yard.g; },
      get ui() { return yard.ui; },
      get layout() { return { ...yard.layout, top }; },
      skip(ticks: number, who: readonly FlockId[] = loadout) {
        for (let i = 0; i < ticks && yard.g.status === "playing"; i++) {
          botStep(yard.g, who);
          step(yard.g);
          yard.stage.consume(yard.g, yard.layout);
          yard.stage.step();
        }
        yard.redraw();
      },
    };
  }

  // With two: the other's cards, whatever keeps the two yards in step, and what there is to carry on with should the link go.
  useEffect(() => {
    if (!pair) return;
    const { link, seed, me, pal, hold } = pair;
    const say = (ask: boolean) => link.send({ k: "cards", s: seed, cards: live.current.loadout, tools: [...live.current.packed], trick: live.current.mine, ready: live.current.ready, ask });
    const off = link.subscribe((m) => {
      if (m.k === "t" || m.k === "sum" || m.k === "yard") yard.lock!.receive(m);
      else if (m.k === "look" && m.s === seed && yard.phase === "play") {
        const row = Math.floor(m.row), col = Math.floor(m.col);
        const on = row >= 0 && row < ROWS && col >= 0 && col < COLS;
        if (on && yard.ui.looks!.add({ who: me ? 0 : 1, name: pal, row, col, at: performance.now() })) play("look");
      } else if (m.k === "cards" && m.s === seed) {
        if (!heard.current) {
          heard.current = true;
          yard.redraw();
        }
        setOther({ cards: FLOCK_ORDER.filter((k) => Array.isArray(m.cards) && m.cards.includes(k)).slice(0, most), tools: readTools(m.tools).slice(0, PAIR_TOOLS), trick: readTrick(m.trick), ready: m.ready === true });
        if (m.ask) say(false);
      }
    });
    say(true);
    hold.current = () => {
      const { g } = yard;
      if (g.status !== "playing") return null;
      if (yard.phase === "brief") return { kept: null };
      const { loadout: mine, packed, theirs } = live.current;
      const both = <T,>(mine: T, theirs: T) => (me ? [theirs, mine] : [mine, theirs]);
      // Through JSON at once: the yard may not be moved again, but nothing says it will not.
      return { kept: JSON.parse(JSON.stringify({ g: wholeYard(g), speed: yard.lock!.speed, met: [...met.current], cards: both(mine, theirs.cards), tools: both(packed, theirs.tools) })) as Kept };
    };
    return () => {
      off();
      hold.current = null;
    };
  }, []);
  useEffect(() => {
    pair?.onKit?.({ cards: loadout, tools: packed, trick: mine });
    pair?.link.send({ k: "cards", s: pair.seed, cards: loadout, tools: [...packed], trick: mine, ready, ask: false });
  }, [loadout, packed, mine, ready]);
  useEffect(() => {
    if (!pair || !ready || !other.ready || phase !== "brief") return;
    play("fight");
    setPhase("play");
  }, [ready, other.ready]);

  const again = () => {
    onKeep?.(null);
    if (onAgain) return onAgain();
    if (result) {
      setBefore((b) => ({
        best: !level.rush ? Math.max(b.best, level.endless ? result.waves : result.score) : result.won && !(b.best && b.best < result.time!) ? result.time! : b.best,
        far: Math.max(b.far ?? 0, result.rounds ?? 0),
        featDone: b.featDone || result.feat, medals: b.medals && result.won ? { ...b.medals, [diff]: true } : b.medals, prize: result.won ? null : b.prize, newTools: b.newTools && !result.won, newTrick: result.won ? null : b.newTrick,
        handicapBest: Math.max(b.handicapBest ?? 0, result.handicaps ?? 0),
      }));
    }
    // Somebody may have joined since. Where there is no choosing of cards, she comes along. And a night carried on with may have been begun with another farm than there is now.
    const next = made(diff, handi, farm?.farm);
    const room = mostIn(next);
    if (!choosing || room !== most) setLoadout(firstLoadout(next, flock, room === most ? saved : loadout, room));
    setBuilt(farm?.farm);
    // A night that was lost is there to be tried again as it was. Once it has been held, or for one that never is, there is a new sky.
    if (result && (result.won || (held && level.endless))) {
      const next = roll();
      setSky(next);
      setCalm(false);
      setSlink(comes(next));
      setActs(order());
    }
    setResult(null);
    setPhase("brief");
    setRun((n) => n + 1);
  };
  const toggle = (k: FlockId) => {
    play("tap");
    setLoadout((cur) => FLOCK_ORDER.filter((x) => cur.includes(x) !== (x === k)));
  };
  const togglePacked = (id: ToolId) => {
    play("tap");
    // One each, so another takes its place. What is taken alone is left as it was.
    if (pair) return setPacked(packed.includes(id) ? [] : [id]);
    const next = TOOL_ORDER.filter((k) => packed.includes(k) !== (k === id));
    setPacked(next);
    onTools?.(next);
  };
  /** Sets the difficulty and the handicaps. The cards are looked at again, since Goldie may be staying in or coming back out. */
  const change = (diff: Difficulty, ids: readonly HandicapId[]) => {
    play("tap");
    const next = made(diff, ids, built);
    const room = mostIn(next);
    setDiff(diff);
    // Easy takes none, and they are off for good.
    setHandi(next.handicaps ?? []);
    if (!level.barred && !next.barred && room === most) return;
    // Whoever is let back out goes to the front, or with six cards taken already she would be left behind.
    const back = (level.barred ?? []).filter((k) => !next.barred?.includes(k));
    setLoadout(firstLoadout(next, joined.filter((k) => !next.barred?.includes(k)), [...back, ...loadout], room));
  };
  const start = () => {
    unlockAudio();
    play(pair ? "tap" : "fight");
    if (pair) setReady(!ready);
    else setPhase("play");
  };
  const pickBoon = (id: BoonId) => {
    // With two it is seen to by the loop, once both devices have heard.
    if (!hand.does({ k: "boon", id }) || pair) return;
    play("pick");
    setPhase("play");
  };

  const { g } = yard;
  const told = { about: { level, hard, streak, kept, own, pair }, game: g, before, onAgain: again, onExit };
  return (
    <ChicksHereCtx.Provider value={{ out: yard.g.chicks, all: chicks, onAlong: onChick, news: newChicks }}>
    <div className="battle">
      <canvas
        ref={canvasRef}
        {...size}
        onPointerDown={(e) => hand.down(e, at(e, yard.layout.u))}
        onPointerMove={(e) => hand.move(e, at(e, yard.layout.u))}
        onPointerUp={(e) => hand.up(e, at(e, yard.layout.u))}
        onPointerCancel={hand.leave}
        onPointerLeave={hand.leave}
        onContextMenu={(e) => hand.menu(e, at(e, yard.layout.u))}
        aria-label={`${level.name}: a yard of five lanes. Chickens on the left hold off raiders coming from the right.`}
      />

      {phase === "brief" && level.versus && pair && (
        <VersusBrief about={told.about} game={g} flock={flock} loadout={loadout} other={other} ready={ready} onToggle={toggle} onStart={start} onExit={onExit} />
      )}
      {phase === "brief" && !level.versus && !sand && (
        <Brief
          {...told}
          flock={flock}
          loadout={loadout}
          most={most}
          choosing={choosing}
          upgraded={upgrades.length > 0}
          setOut={yard.stood.length > 0}
          other={other}
          ready={ready}
          waiting={run === 0 ? waiting : undefined}
          handicaps={handicaps && !level.easy ? { on: handi, open: handicapsFor(plain) } : undefined}
          farm={farm}
          onHandicap={(id) => change(diff, handi.includes(id) ? handi.filter((x) => x !== id) : [...handi, id])}
          tools={tools && takesTools(level) ? packed : undefined}
          sky={pair ? level.weather && { id: level.weather, on: true, onFlip: pair.onCalm } : sky && weathered(level, sky).weather && { id: sky, on: !calm, onFlip: () => { play("tap"); setCalm(!calm); } }}
          onTool={togglePacked}
          trick={takesTrick(level) && (tricks.length > 0 || trick) ? { on: trick, open: tricks } : undefined}
          onTrick={(id) => {
            setMine(id);
            onTrick?.(id);
          }}
          onToggle={toggle}
          onDifficulty={(d) => change(d, handi)}
          onStart={start}
        />
      )}
      {phase === "paused" && setting && settings?.(() => setSetting(false))}
      {phase === "paused" && !setting && !choosingSand && (
        <Paused {...told} reunited={reunited.current} stays={!!onKeep} onGo={() => hand.pause(false)} onSettings={settings && (() => { play("tap"); setSetting(true); })} />
      )}
      {sand?.show({
        yard, hand, phase, bottom: top + h, tray: swapped, choosing: phase === "brief" || (phase === "paused" && choosingSand), onStart: start, onExit,
        onTray: (what) => { hand.dropAll(); setSwapped(what); },
        onChoose: () => { hand.pause(true); setChoosingSand(true); },
      })}
      {phase === "boon" && g.offer && <BoonSheet offer={g.offer} wave={g.wave} held={g.boons} pal={pair?.pal} theirs={!!pair && boonPicker(g) !== pair.me} onPick={pickBoon} />}
      {(phase === "won" || phase === "lost") && result && level.versus && pair && <VersusOver about={told.about} game={g} onAgain={again} onExit={onExit} />}
      {phase === "won" && result && !level.versus && <Won {...told} result={result} newHats={newHats} newTraits={newTraits} rival={rival} spend={spend} barn={farm?.corn} hasNext={hasNext} onNext={onNext} />}
      {phase === "lost" && result && !level.versus && <Lost {...told} result={result} newHats={newHats} newTraits={newTraits} rival={rival} barn={farm?.corn} hand={level.belt ? FLOCK_ORDER.filter((k) => level.belt!.deal[k]) : [...loadout, ...other.cards]} />}

      {pair && !pair.gone && phase !== "won" && phase !== "lost" && (pair.shaky || quiet) && <LinkLine pal={pair.pal} shaky={pair.shaky} onStop={pair.onStop} />}
      {pair?.gone && g.status === "playing" && pair.sheet}
    </div>
    </ChicksHereCtx.Provider>
  );
}
