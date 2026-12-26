import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  FLOCK_ORDER, RAIDER_ORDER, handicapsFor, PAIR_TOOLS, boonPicker, takesTools, takesTrick, takesFriend, bringFriend, TOOL_ORDER, weathered, visited, bringChicks, chicksOut,
  takesTraits, type BoonId, type Difficulty, type FlockId, type HandicapId, type HatId, type Level, type RaiderId, type Game, type TrickId, type FriendId,
  type ToolId, type MarkId, type Traits, type Chick, type RivalRecord, type BargainId, aimRules, checkPocket, fillPocket, takesPocket, type PocketId,
} from "../../game";
import { holdMusic, startMusic } from "../../audio/music";
import { play, unlockAudio } from "../../audio/sounds";
import { BoonSheet } from "./BoonSheet";
import { PedlarSheet } from "./PedlarSheet";
import { useYardCanvas } from "./canvas";
import { handFor, type LiveYard, type Phase } from "./hand";
import { SEND_LINE, SendLine } from "./SendLine";
import { useFreshPicture, useStepAway } from "./listen";
import { TUNE, runYard } from "./loop";
import { firstLoadout, layoutOf, mostCards, openYard, packOf, showYard } from "./opening";
import { bettered, outcomeOf, takesCards, type Outcome } from "./outcome";
import { useNight } from "./useNight";
import { usePairing, type Pair } from "./usePairing";
import { LinkLine } from "../together/Rejoin";
import { VersusBrief, VersusOver } from "../together/VersusSheets";
import { LeadBrief, LeadOver } from "./LeadSheets";
import { ChicksHereCtx } from "../flock/chicksHere";
import type { Flags } from "../save/again";
import type { Going, Night } from "../save/resume";
import { fenceLabel } from "./duoWords";
import type { FarmHere, Shelf } from "../save/save";
import { Brief, Lost, Paused, Won, type Before } from "./Sheets";
import type { LookWon } from "../flock/Looks";
import type { TraitTold } from "../flock/Traits";
import "../../styles/resume.css";

// A night in the yard: the canvas, what the player has chosen to take, and which sheet is up. The night itself is put
// together in useNight.ts, set out in opening.ts and run by loop.ts. What taps and keys do is in hand.ts, keeping two
// devices together is in usePairing.ts, the sheets are in Sheets.tsx, and what they say is in words.ts.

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
export type Swapped = "" | "raiders" | "rest" | "tools";
/** The raiders are too many for one tray, so they come in two goes. */
const HALF = Math.ceil(RAIDER_ORDER.length / 2);
const GOES: Partial<Record<Swapped, readonly RaiderId[]>> = { raiders: RAIDER_ORDER.slice(0, HALF), rest: RAIDER_ORDER.slice(HALF) };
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

/** Who faces what, for a reader of the screen. */
const WHO_FACES = {
  lead: "You send the raiders in from the right. Somebody else keeps the chickens, on the left.",
  one: "Chickens on the left hold off raiders coming from the right.",
  ends: "The henhouse is in the middle. Chickens at each end of a lane hold off raiders coming from the hedge there, on the left and on the right.",
};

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
  /** Who came along to help last time, who there is, and what to do when another is picked. */
  friend?: FriendId;
  friends?: readonly FriendId[];
  onFriend?(id: FriendId): void;
  /** What is on the shelf for the pocket and what was picked last time, for anyone playing one of the game's own nights alone, and what to do when another is picked or one is used. */
  pocket?: { on: PocketId | null; shelf: Shelf };
  onPocket?(id: PocketId | null): void;
  onUsed?(id: PocketId): void;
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
  /** The look of her own that holding this night wins, if it has not been held before. */
  look?: LookWon;
  /** And whoever has a trait to pick for it, or one that has grown. */
  newTraits?: readonly TraitTold[];
  hasNext: boolean;
  /** A night left part way through, to go on with. */
  from?: Night;
  /** Keeps the night as it stands, or, given nothing, forgets it. Not there with two playing. */
  onKeep?(now: Going | null): void;
  /** The yard as it was before each flagged raid, on a night that can be taken up again from there once it is lost. */
  flags?: Flags;
  /** Another night that has been left and is waiting, which starting this one gives up. */
  waiting?: { words: string; back(): void };
  onFast(fast: boolean): void;
  onDone(o: Outcome): void;
  /** On to the next night, or the next yard of a run. */
  onNext(corn: number): void;
  /** The same again, where that is not up to this screen: a run starts over, and a pair starts together. */
  onAgain?(): void;
  /** Back to where the cards for tonight were picked, for a run that has a page for that. */
  onRepick?(): void;
  onExit(): void;
}

export function Battle({
  level: plain, medals, first = "normal", settings, streak, kept = 0, pair, own, sand, flock: joined, upgrades, second, both, traits, chicks = [],
  onChick, newChicks = [], spend, saved, farm, tools, onTools, trick: asked = null, tricks = [], onTrick, friend: wanted = "fern", friends = [], onFriend, pocket,
  onPocket, onUsed, marks, held = false, rival, auto, fast,
  slow,
  best, far, way, featDone, handicapBest, newHats, newTraits, newTools, newTrick, newFriend, prize, hasNext, from, onKeep, flags, waiting, onFast, onDone, onNext, onAgain, onRepick, onExit, week,
  look,
}: Props) {
  const { w, h, top, sharp, size, at } = useYardCanvas(sand?.height);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>(from || pair?.kept ? "paused" : "brief");
  const [setting, setSetting] = useState(false);
  const [choosingSand, setChoosingSand] = useState(false);
  const [swapped, setSwapped] = useState<Swapped>("");
  const night = useNight({ plain, first, from, farm: farm?.farm, held, rival, alone: !pair && !own });
  const { level, diff, handicaps, sky, calm } = night;
  const hard = diff === "hard";
  // A handicap may keep somebody at home.
  const flock = useMemo(() => joined.filter((k) => !level.barred?.includes(k)), [joined, level]);
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<Outcome | null>(null);
  /** The night as it was at a flag or two, there to go back to now that it is lost, and the one that has been. */
  const [offers, setOffers] = useState<readonly Night[]>([]);
  const [back, setBack] = useState<Night>();
  /** It has only just been gone back to. */
  const [fresh, setFresh] = useState(false);
  // The props are as they were when the yard was opened, and there may have been other goes at it since.
  const [before, setBefore] = useState<Before>({ best, far, way, week, featDone, medals, handicapBest, prize, newTools, newTrick, newFriend });
  /** The most cards that can be taken. The sandbox has room for everybody. */
  const mostIn = (level: Level) => (sand ? flock.length : mostCards(level, pair));
  const most = mostIn(level);
  const pack = packOf(level, pair) ?? GOES[swapped];
  const [loadout, setLoadout] = useState<FlockId[]>(() => from?.loadout ?? pair?.kept?.cards[pair.me] ?? ((level.versus || level.lead) && pack ? [] : firstLoadout(level, flock, saved, most)));
  const choosing = takesCards(level) && flock.length > most;
  /** The tools taken along. */
  const [packed, setPacked] = useState<readonly ToolId[]>(from ? from.tools ?? [] : pair ? pair.kept?.tools[pair.me] ?? (tools ?? []).slice(0, PAIR_TOOLS) : tools ?? []);
  const [mine, setMine] = useState<TrickId | null>(asked && tricks.includes(asked) ? asked : null);
  const [mate, setMate] = useState<FriendId>(friends.includes(wanted) ? wanted : "fern");
  const met = useRef(new Set<RaiderId>(from?.met ?? pair?.kept?.met)).current;

  // The rest of it is filled in just below.
  const yard = useRef({ note: { text: "", until: 0 }, lock: null, peek: null, stood: [], redraw() {} } as Partial<LiveYard> as LiveYard).current;
  const begin = () => {
    play("fight");
    setPhase("play");
  };
  const { other, ready, quiet, setQuiet, heard, flipReady } = usePairing(pair, { yard, phase, cards: loadout, tools: packed, trick: mine, friend: mate, most, met, onBegin: begin });
  /** The tools on the tray. With two, whatever either has brought is there for both. In the sandbox all of them are to hand, on a tray of their own. */
  const kit: ToolId[] = !takesTools(level) ? [] : sand ? (swapped === "tools" ? [...TOOL_ORDER] : []) : TOOL_ORDER.filter((k) => packed.includes(k) || other.tools.includes(k));
  /** Fern's trick for tonight. With two it is the one who invited that has the say. */
  const trick = pair?.me ? other.trick : mine;
  /** And the same for who comes along. */
  const friend = pair?.me ? other.friend : mate;
  /** The other player has only just come back, and the pause is so that both can find their feet. */
  const reunited = useRef(!!pair?.kept);
  // What the loop and the listeners need of the latest render.
  const live = useRef({ onDone, onFast, onKeep, onUsed, keep: () => {}, flags, loadout, slow, hard, packed });
  live.current = { ...live.current, onDone, onFast, onKeep, onUsed, flags, loadout, slow, hard, packed };
  const [hand] = useState(() => handFor(yard, {
    showPause: (on) => setPhase(on ? "paused" : "play"),
    onFast: (on) => live.current.onFast(on),
    showLook: ({ row, col }) => pair!.link.send({ k: "look", s: pair!.seed, row, col }),
    // The night is written down again at once, so that it cannot be left and come back to with the thing still in the pocket.
    onUsed: (id) => {
      live.current.onUsed?.(id);
      live.current.keep();
    },
  }));

  const tray = { flock: loadout, pack, tools: kit };
  // A new night, or the same one again.
  useMemo(() => {
    openYard(yard, { level, run, from: run === 0 ? from : back, pair, sand, flock: { upgrades, second, both, traits, chicks }, tray, fast, best: before.best, marks });
    if (run === 0 && from) checkPocket(yard.g, pocket?.shelf ?? {});
    if (run > 0) met.clear();
    if (!back && !(run === 0 && from)) flags?.forget();
    back?.met.forEach((k) => met.add(k));
  }, [level, run]);
  useMemo(() => void (yard.layout = layoutOf(level, w, h, tray, pair, !!sand)), [w, h, loadout.length, level, swapped, kit.length]);
  yard.phase = phase;
  yard.gone = !!pair?.gone;
  yard.ui.flock = loadout;
  yard.ui.tools = kit;
  yard.ui.featDone = before.featDone;
  if (sand) yard.ui.pack = pack;
  // Where somebody else keeps the yard, it is no business of theirs how the player likes corn picked up.
  yard.g.autoCollect = auto && !level.lead;
  // Until the night begins. The sandbox sees to who is there itself.
  if (phase === "brief" && !sand) bringFriend(yard.g, friend, trick);
  // One a night, and only while there is one on the shelf.
  const filled = pocket && takesPocket(level) ? { shelf: pocket.shelf, on: pocket.on && pocket.shelf[pocket.on] ? pocket.on : null } : undefined;
  if (phase === "brief") fillPocket(yard.g, filled?.on);
  if (phase === "brief" && takesTraits(level)) bringChicks(yard.g, traits, chicksOut(chicks));

  useEffect(() => {
    startMusic((level.endless && !sand) || level.rush ? "boss" : level.den ? "henhouse" : TUNE[level.time]);
  }, [level, run]);
  useEffect(() => {
    // With the settings open the tune plays on, or there would be nothing to set its volume by.
    holdMusic(phase === "paused" && !setting);
    if (phase === "play") reunited.current = false;
    if (phase === "play") setChoosingSand(false);
    if (phase === "play") setFresh(false);
    return () => holdMusic(false);
  }, [phase, setting]);
  // With two, the other player can end the pause while they are open.
  useEffect(() => setSetting(false), [phase]);

  /** Writes the night down, if it is under way. */
  const keep = () => {
    if (yard.phase === "play" || yard.phase === "boon" || yard.phase === "paused") live.current.onKeep?.(going());
  };
  const going = (): Going => {
    const { hard, loadout, packed } = live.current;
    return { g: yard.g, hard, handicaps: yard.g.level.handicaps, loadout, tools: [...packed], met: [...met] };
  };
  live.current.keep = keep;
  // It is written as it starts and whenever it stops, and by the loop every few seconds between.
  useEffect(keep, [phase]);
  useStepAway(() => {
    keep();
    if (yard.phase === "play") hand.pause(true);
  }, keep, !pair);
  useEffect(() => {
    window.addEventListener("keydown", hand.key);
    return () => window.removeEventListener("keydown", hand.key);
  }, []);

  // It is a layout effect so that the loop is never a render behind the canvas it draws on.
  useLayoutEffect(() => runYard(canvasRef.current!, yard, {
    sharp, met, setPhase, setQuiet, keep,
    pair: pair && { me: pair.me, heard },
    slow: () => live.current.slow,
    remember: flags && (() => live.current.flags?.remember(yard.g, going)),
    onOver() {
      const { hard, loadout, onKeep, onDone } = live.current;
      const out = outcomeOf(yard.g, { hard, loadout, met, fillsBarn: !!farm?.fills });
      setResult(out);
      setOffers(out.won ? [] : live.current.flags?.offers(yard.g) ?? []);
      // Forgotten first, because being done with one night may be the start of keeping the next.
      onKeep?.(null);
      onDone(out);
    },
  }), [run, level, sharp]);

  // What changes the picture from outside the ticks. A new width or height also wipes the canvas, so this
  // too is a layout effect: the fresh picture is asked for before the wiped one can be shown.
  useLayoutEffect(() => yard.redraw(), [phase, run, w, h, sharp, loadout, swapped, kit.length, pair?.gone]);
  useFreshPicture(canvasRef, yard);
  if (import.meta.env.DEV) showYard(yard, top, loadout);

  const again = () => {
    onKeep?.(null);
    if (onAgain) return onAgain();
    if (result) setBefore((b) => bettered(b, result, level, diff));
    // A night that was lost is there to be tried again as it was. Once it has been held, or for one that never is, there is a new sky.
    const next = night.again(!!result && (result.won || (held && !!level.endless)));
    // Somebody may have joined since. Where there is no choosing of cards, she comes along.
    const room = mostIn(next);
    if (!choosing || room !== most) setLoadout(firstLoadout(next, flock, room === most ? saved : loadout, room));
    setResult(null);
    setBack(undefined);
    setPhase("brief");
    setRun((n) => n + 1);
  };
  /** Takes the night up again from a flag. It waits, as one left part way does, so there is time to think what to do about it. */
  const goBack = (night: Night) => {
    play("tap");
    setResult(null);
    setBack(night);
    setFresh(true);
    setPhase("paused");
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
    const next = night.change(diff, ids);
    const room = mostIn(next);
    if (!level.barred && !next.barred && room === most) return;
    // Whoever is let back out goes to the front, or with six cards taken already she would be left behind.
    const back = (level.barred ?? []).filter((k) => !next.barred?.includes(k));
    setLoadout(firstLoadout(next, joined.filter((k) => !next.barred?.includes(k)), [...back, ...loadout], room));
  };
  const start = () => {
    unlockAudio();
    if (!pair) return begin();
    play("tap");
    flipReady();
  };
  const picked = (a: { k: "boon"; id: BoonId } | { k: "bargain"; id: BargainId | null }) => {
    // With two it is seen to by the loop, once both devices have heard.
    if (!hand.does(a) || pair) return;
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
        aria-describedby={sand ? undefined : SEND_LINE}
        aria-label={`${level.name}: a yard of five lanes${level.gate ? ", and a sixth behind a gate, which B bars" : ""}. ${
          WHO_FACES[level.lead ? "lead" : level.ends ? "ends" : "one"]}${pair ? fenceLabel(g, pair.me, pair.pal) : ""}${level.aim ? ` ${aimRules(level.aim.kind)}` : ""}`}
      />

      {phase === "play" && !sand && <SendLine yard={yard} />}
      {phase === "brief" && level.versus && pair && (
        <VersusBrief about={told.about} game={g} flock={flock} loadout={loadout} other={other} ready={ready} onToggle={toggle} onStart={start} onExit={onExit} />
      )}
      {phase === "brief" && level.lead && <LeadBrief level={level} best={before.best} waiting={run === 0 ? waiting : undefined} onStart={start} onExit={onExit} />}
      {phase === "brief" && !level.versus && !level.lead && !sand && (
        <Brief
          {...told}
          onExit={onRepick ?? onExit}
          flock={flock}
          loadout={loadout}
          most={most}
          choosing={choosing}
          upgraded={upgrades.length > 0}
          setOut={yard.stood.length > 0}
          other={other}
          ready={ready}
          waiting={run === 0 ? waiting : undefined}
          handicaps={night.takesHandicaps && !level.easy ? { on: handicaps, open: handicapsFor(plain) } : undefined}
          farm={farm}
          onHandicap={(id) => change(diff, handicaps.includes(id) ? handicaps.filter((x) => x !== id) : [...handicaps, id])}
          tools={tools && takesTools(level) ? packed : undefined}
          sky={pair
            ? level.weather && { id: level.weather, on: true, onFlip: pair.onCalm }
            : sky && weathered(level, sky).weather && { id: sky, on: !calm, onFlip: () => { play("tap"); night.flipCalm(); } }}
          caller={pair
            ? level.pedlar && { on: true, onFlip: pair.onAlone }
            : night.calls ? { on: !night.turned, onFlip: () => { play("tap"); night.flipCaller(); } } : undefined}
          guest={pair
            ? level.visitor && { id: level.visitor, on: true, onFlip: pair.onNobody }
            : night.guest && visited(level, night.guest).visitor && { id: night.guest, on: !night.shooed, onFlip: () => { play("tap"); night.flipGuest(); } }}
          onTool={togglePacked}
          friend={takesFriend(level) && (friends.length > 1 || friend !== "fern") ? { on: friend, open: friends } : undefined}
          onFriend={(id) => {
            play("tap");
            setMate(id);
            onFriend?.(id);
          }}
          trick={takesTrick(level) && friend === "fern" && (tricks.length > 0 || trick) ? { on: trick, open: tricks } : undefined}
          onTrick={(id) => {
            setMine(id);
            onTrick?.(id);
          }}
          pocket={filled}
          onPocket={(id) => { play("tap"); onPocket?.(id); }}
          onToggle={toggle}
          onTake={(cards) => { play("tap"); setLoadout(cards); }}
          onDifficulty={(d) => change(d, handicaps)}
          onStart={start}
        />
      )}
      {phase === "paused" && setting && settings?.(() => setSetting(false))}
      {phase === "paused" && !setting && !choosingSand && (
        <Paused {...told} fresh={fresh} reunited={reunited.current} stays={!!onKeep} onGo={() => hand.pause(false)} onSettings={settings && (() => { play("tap"); setSetting(true); })} />
      )}
      {sand?.show({
        yard, hand, phase, bottom: top + h, tray: swapped, choosing: phase === "brief" || (phase === "paused" && choosingSand), onStart: start, onExit,
        onTray: (what) => { hand.dropAll(); setSwapped(what); },
        onChoose: () => { hand.pause(true); setChoosingSand(true); },
      })}
      {phase === "boon" && g.offer && <BoonSheet offer={g.offer} wave={g.wave} held={g.boons} pal={pair?.pal} theirs={!!pair && boonPicker(g) !== pair.me}
        onPick={(id) => picked({ k: "boon", id })} />}
      {phase === "boon" && g.pedlar?.offer && <PedlarSheet game={g} pal={pair?.pal} theirs={!!pair && g.pedlar.turn !== pair.me} onStrike={(id) => picked({ k: "bargain", id })} />}
      {(phase === "won" || phase === "lost") && result && level.versus && pair && <VersusOver about={told.about} game={g} onAgain={again} onExit={onExit} />}
      {(phase === "won" || phase === "lost") && result && level.lead && <LeadOver game={g} onAgain={again} onNext={hasNext ? () => onNext(0) : undefined} onExit={onExit} />}
      {phase === "won" && result && !level.versus && !level.lead && (
        <Won
          {...told} result={result} newHats={newHats} look={look} newTraits={newTraits} rival={rival} spend={spend} barn={farm?.corn} hasNext={hasNext}
          onNext={onNext}
        />
      )}
      {phase === "lost" && result && !level.versus && !level.lead && (
        <Lost
          {...told} result={result} newHats={newHats} newTraits={newTraits} rival={rival} barn={farm?.corn} offers={offers} onBack={goBack}
          hand={level.belt ? FLOCK_ORDER.filter((k) => level.belt!.deal[k]) : [...loadout, ...other.cards]}
        />
      )}

      {pair && !pair.gone && phase !== "won" && phase !== "lost" && (pair.shaky || quiet) && <LinkLine pal={pair.pal} shaky={pair.shaky} onStop={pair.onStop} />}
      {pair?.gone && g.status === "playing" && pair.sheet}
    </div>
    </ChicksHereCtx.Provider>
  );
}
