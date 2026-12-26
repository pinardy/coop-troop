import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  DAILY_ID, DRAFT_ID, ROAD, setOf, WEEK_ID, WINDING_ID, takeHand, weekYard, draftPicking, hasHard, isPuzzle, nearestTo, todayKey, wayMove, traitsOf, takeAlong, type WayMove, type Level, type SetId,
  herOf, type FriendId, type TrickId, type ToolId, type FlockId, type PocketId,
} from "./game";
import { startMusic } from "./audio/music";
import { setHats } from "./render/figures/hats";
import { play, unlockAudio } from "./audio/sounds";
import { Battle } from "./ui/battle/Battle";
import { BriefHereCtx } from "./ui/battle/briefHere";
import type { Outcome } from "./ui/battle/outcome";
import { DraftPick } from "./ui/battle/DraftSheet";
import { WayMap } from "./ui/battle/WayMap";
import { WayStop } from "./ui/battle/WayStop";
import { SetPage } from "./ui/pages/SetPage";
import { WeekPage } from "./ui/battle/WeekPage";
import { Almanac, Nights, Title } from "./ui/pages/Menus";
import { CarryOn } from "./ui/save/CarryOn";
import { Goals } from "./ui/pages/GoalsPage";
import type { Start } from "./ui/pages/goals";
import { offerOf, type Group, type Tab } from "./ui/pages/places";
import { Yards } from "./ui/editor/Editor";
import { inAddress } from "./ui/together/handoff";
import { FarmPage } from "./ui/pages/Farm";
import { HowTo } from "./ui/pages/HowTo";
import { MoveSave } from "./ui/save/MoveSave";
import { useInstallPrompt } from "./ui/common/pwa";
import { Puzzles } from "./ui/pages/Puzzles";
import { Sandbox } from "./ui/sandbox/Sandbox";
import { ReplyTab } from "./ui/together/ReplyTab";
import { flagsFor } from "./ui/save/again";
import { forgetNight, keepBetween, keepNight, nightText, nightWords, waitingNight, wayIn, weekIn, yardFor, type Night, type Yard } from "./ui/save/resume";
import { RUNS } from "./ui/save/runs";
import { Settings, applySettings } from "./ui/pages/Settings";
import { Together } from "./ui/together/Together";
import { FirstPlay, TutorialYard, type Onward } from "./ui/pages/Tutorial";
import {
  PUZZLE_YARDS, afterAny, afterNight, afterPair, bestAt, build, buyBoth, buyUpgrade, canUpgradeAny, farmHere, flockFor, held, isNew, isSecondOpen, medalsOf, reach,
  returnUpgrade, toSpend, unbuild, writeSave, tricksOf, teaches, friendsOf, befriends, hasTools, opensTools, pickTrait, type Save, hasPockets, stock, unstock, useUp, wearLook,
} from "./ui/save/save";
import { Viewport } from "./ui/common/stage";
import { useNewHats } from "./ui/flock/Wardrobe";
import { setNext } from "./ui/pages/setPages";
import { setLooks } from "./render/figures/looks";
import { useNewTraits } from "./ui/flock/Traits";
import { useNewChicks } from "./ui/flock/Chicks";
import { yardsText } from "./ui/editor/yardcode";

type Screen =
  /** The settings are open over the title. In a yard it is the pause that opens them. */
  | { at: "title"; settings?: boolean }
  /** `from` is the yard just come away from, if there was one, and `open` a tab that was asked for. */
  | { at: "nights"; from?: number; open?: Tab }
  | { at: "set"; set: SetId }
  | { at: "puzzles" | "together" | "flock" | "how" | "goals" | "tutorial" | "sandbox" }
  /** It is come to from the title or from the nights, and goes back to whichever that was. */
  | { at: "farm"; from: "title" | "nights" }
  /** `go` is when a link to one was opened, since the same one may be opened twice. */
  | { at: "yards"; code?: string; go?: number }
  | { at: "reply"; code: string }
  /** `picking` is that tonight's cards, though they have been picked, are to be looked at again. */
  | ({ at: "yard"; from?: Night; picking?: boolean } & Yard);

/** Corn added to a run of the foxes' yards for each one robbed. */
const RUN_PAY = 50;

/** Where a link that was opened leads: to a yard somebody made, to the screen for two with an invite, or to passing a reply on to the tab the invite is in. */
function linked(): Screen | null {
  const reply = inAddress("reply");
  if (reply) return { at: "reply", code: reply };
  const yard = inAddress("yard");
  if (yard) return { at: "yards", code: yard, go: Date.now() };
  return inAddress("join") ? { at: "together" } : null;
}

/** The page's host can hand state back after it reloads the page for a new version. */
interface Hot {
  snapshot?(take: () => unknown): void;
}

export default function App({ first }: { first: Save }) {
  const [save, setSave] = useState<Save>(first);
  const change = (s: Partial<Save>) => setSave((s0) => ({ ...s0, ...s }));
  // Before anything below is drawn, and not after, or the portraits would be a hat behind.
  setHats(save.hats);
  setLooks(save.looks);
  const [screen, setScreen] = useState<Screen>(() => linked() ?? { at: "title" });

  // Listened for all the while, because the browser only offers once.
  const install = useInstallPrompt();

  useEffect(() => {
    writeSave(save);
    applySettings(save);
    (window as { claude?: { hot?: Hot } }).claude?.hot?.snapshot?.(() => ({ ...save, night: nightText(), yards: yardsText() }));
  }, [save]);

  useEffect(() => {
    if (!["yard", "yards", "tutorial", "sandbox"].includes(screen.at)) startMusic("menu");
  }, [screen.at]);

  // The same, opened in a tab with the game already in it. The screen for two sees to its own.
  useEffect(() => {
    if (screen.at === "together") return;
    const onHash = () => {
      const next = linked();
      if (next) setScreen(next);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [screen.at]);

  // Sound may only start from a tap or a key.
  useEffect(() => {
    const wake = () => unlockAudio();
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);

  /** The places that are open on the title. They stay so while the player goes in and out of them, and are put away by a yard. */
  const [group, setGroup] = useState<Group | null>(null);

  const go = (next: Screen) => {
    play("tap");
    if (next.at === "yard") setGroup(null);
    setScreen(next);
  };
  const home = () => go({ at: "title" });
  const toYard = (level: number, more: Partial<Yard> = {}) => go({ at: "yard", level, go: Date.now(), streak: RUNS[level] ? 0 : undefined, ...more });
  const start = (s: Start) => (s.level === null ? go({ at: "together" }) : toYard(s.level, { hard: s.hard }));
  const settingsOver = (close: () => void) => <Settings save={save} onChange={change} onBack={close} />;

  /** A night left part way through. Looked for again on every change of screen, since a daily yard only waits until midnight. */
  const waiting = useMemo(waitingNight, [screen, save]);
  const carryOn = () => {
    const from = waitingNight();
    if (!from) home();
    // Between two nights of one long one there is nothing to go back to but the choosing of cards.
    else go(from.between ? { at: "yard", ...from.yard, go: Date.now() } : { at: "yard", ...from.yard, from });
  };

  /** Where the tutorial leads: back to a night that is waiting, or on to the next there is to hold. */
  const onward = (): Onward | undefined => {
    if (waiting) return { label: "Carry on", line: nightWords(waiting), go: carryOn };
    const next = reach(save);
    return held(save) < ROAD.length ? { label: `Night ${next}`, line: ROAD[next - 1].name, go: () => toYard(next) } : undefined;
  };
  const taught = () => setSave((s) => (s.taught ? s : { ...s, taught: true }));

  const body = () => {
    switch (screen.at) {
      case "yard": {
        const { level, streak, bales = 0 } = screen;
        const run = RUNS[level];
        // A scratch flock that has held a yard picks who or what goes on with it before the next.
        if (level === DRAFT_ID && screen.draft && draftPicking(screen.draft)) {
          const taken = (draft: typeof screen.draft) => {
            const next = { level, go: Date.now(), streak, draft };
            keepBetween(next);
            go({ at: "yard", ...next });
          };
          return <DraftPick key={screen.go} draft={screen.draft} best={save.draft.score} onPick={taken} onExit={() => go({ at: "nights", from: level })} />;
        }
        const way = level === WINDING_ID ? wayIn(screen) : undefined;
        // The next yard of a run is waiting, but it is this one.
        const itself = waiting?.between && waiting.yard.level === level && run?.same?.(waiting.yard, screen);
        const other = waiting && !screen.from && !itself ? { words: nightWords(waiting), back: carryOn } : undefined;
        // The winding road has a map to pick a way over between two places, and things to pick at most of them.
        if (way && way.at !== "yard") {
          const move = (m: WayMove) => {
            const next = { level, go: screen.go, streak: way.held, way: wayMove(way, m) };
            if (next.way === way) return;
            // Written down as each thing is done, so that there is no going back on it. A night that is waiting is only given up once the first yard starts.
            if (!other) keepBetween(next);
            setScreen({ at: "yard", ...next });
          };
          const leave = () => go({ at: "nights", from: level });
          return way.at === "stop"
            ? <WayStop key={way.path.length} way={way} onMove={move} onExit={leave} />
            : <WayMap key={way.path.length} way={way} best={save.way} waiting={other} onGo={(to) => { play("tap"); move({ k: "go", to }); }} onBack={leave} />;
        }
        // A busy week has a page to look ahead on and to pick tonight's cards, since who is taken tonight is who is tired tomorrow.
        const week = level === WEEK_ID ? weekIn(screen) : undefined;
        if (week && (!week.tonight || screen.picking)) {
          return (
            <WeekPage
              key={week.held} week={week} flock={flockFor(save, weekYard(week))} upgrades={save.upgrades} best={save.week} waiting={other}
              onTake={(cards) => go({ at: "yard", level, go: screen.go, streak: week.held, week: takeHand(week, cards) })}
              onBack={() => go({ at: "nights", from: level })}
            />
          );
        }
        return (
          <YardScreen
            key={`${level}-${screen.go}`}
            save={save}
            at={screen}
            settings={settingsOver}
            waiting={other}
            onFast={(fast) => change({ fast })}
            onTools={(tools) => change({ tools })}
            onTrick={(trick) => change({ trick })}
            onFriend={(friend) => change({ friend })}
            onPocket={(pocket) => change({ pocket })}
            onUsed={(id) => setSave((s) => useUp(s, id))}
            onChick={(k, along) => setSave((s) => ({ ...s, nest: takeAlong(s.nest, k, along) }))}
            onDone={(yard, o) => {
              // Written down at once, so that the run is there to go on with wherever it is left. A loss leaves nothing.
              if (o.won && run?.next && run.more(screen)) keepBetween(run.next(screen, o));
              setSave((s) => afterNight(s, yard, o, streak ?? 0, bales + o.bales));
            }}
            onLook={(k, on) => setSave((s) => wearLook(s, k, on))}
            onNext={(corn) => {
              if (run?.next) carryOn();
              else if (streak === undefined) toYard(level + 1);
              else toYard(level, { streak: streak + 1, corn: corn + RUN_PAY });
            }}
            onAgain={() => toYard(level)}
            onRepick={week && (() => go({ at: "yard", level, go: screen.go, streak, week, picking: true }))}
            onExit={() => go(setOf(yardFor(screen)) ? { at: "set", set: setOf(yardFor(screen))! } : isPuzzle(yardFor(screen)) ? { at: "puzzles" } : { at: "nights", from: level })}
          />
        );
      }
      case "nights":
        return <Nights save={save} from={screen.from} open={screen.open} onPick={toYard} onSet={(set) => go({ at: "set", set })} onFarm={() => go({ at: "farm", from: "nights" })} onBack={home} />;
      case "set":
        return <SetPage set={screen.set} save={save} onPick={toYard} onBack={() => go({ at: "nights", open: "special" })} />;
      case "farm":
        return (
          <FarmPage
            save={save}
            onBuild={(id) => {
              setSave((s) => build(s, id));
              play("pick");
            }}
            onUnbuild={(id) => {
              setSave((s) => unbuild(s, id));
              play("tap");
            }}
            onStock={(id) => {
              setSave((s) => stock(s, id));
              play("pick");
            }}
            onUnstock={(id) => {
              setSave((s) => unstock(s, id));
              play("tap");
            }}
            onUse={(farming) => {
              change({ farming });
              play("tap");
            }}
            onBack={() => go({ at: screen.from })}
          />
        );
      case "puzzles":
        return <Puzzles save={save} onPick={toYard} onYards={() => go({ at: "yards" })} onSand={() => go({ at: "sandbox" })} onBack={home} />;
      case "sandbox":
        return <Sandbox save={save} settings={settingsOver} onFast={(fast) => change({ fast })} onExit={() => go({ at: "puzzles" })} />;
      case "yards":
        return (
          <Yards
            key={screen.go}
            save={save}
            code={screen.code}
            settings={settingsOver}
            onFast={(fast) => change({ fast })}
            onDone={(o) => setSave((s) => afterAny(s, o))}
            onBack={() => go({ at: "puzzles" })}
          />
        );
      case "together":
        return (
          <Together
            save={save}
            settings={(close) => <Settings save={save} pair onChange={change} onBack={close} />}
            onName={(name) => change({ name })}
            onHeld={(level, o, week) => setSave((s) => afterPair(s, level, o, week))}
            onBack={home}
          />
        );
      case "reply":
        return <ReplyTab key={screen.code} code={screen.code} onHome={home} />;
      case "flock":
        return (
          <Almanac
            save={save}
            onBuy={(k, second) => {
              setSave((s) => buyUpgrade(s, k, second));
              play("pick");
            }}
            onBoth={(k) => {
              setSave((s) => buyBoth(s, k));
              play("pick");
            }}
            onReturn={(k, second) => {
              setSave((s) => returnUpgrade(s, k, second));
              play("tap");
            }}
            onTrait={(k, id) => {
              setSave((s) => pickTrait(s, k, id));
              play("pick");
            }}
            onNest={(turn) => setSave((s) => ({ ...s, nest: turn(s) }))}
            onWear={(k, hat) => setSave((s) => ({ ...s, hats: { ...s.hats, [k]: hat } }))}
            onLook={(k, on) => setSave((s) => wearLook(s, k, on))}
            onBack={home}
          />
        );
      case "goals":
        return <Goals save={save} onStart={start} onBack={home} />;
      case "tutorial": {
        // Someone who has yet to hold a night and does not want to be taught wants to get on with it.
        const skip = () => {
          taught();
          if (waiting || held(save)) home();
          else toYard(1);
        };
        return <TutorialYard onward={onward()} onDone={taught} onSkip={skip} onExit={home} />;
      }
      case "how":
        return <HowTo onBack={home} onTutorial={() => go({ at: "tutorial" })} />;
      case "title": {
        const giveUp = () => {
          forgetNight();
          home();
        };
        const offer = offerOf(save, todayKey(), !!waiting);
        return (
          <>
            <Title
              save={save}
              offer={offer}
              carryOn={
                waiting ? <CarryOn night={waiting} onGo={carryOn} onGiveUp={giveUp} />
                  : offer.kind === "first" ? <FirstPlay fresh={isNew(save)} onTutorial={() => go({ at: "tutorial" })} onNight={() => toYard(1)} />
                  : undefined
              }
              group={group}
              onGroup={(open) => {
                play("tap");
                setGroup(open);
              }}
              onPlay={() => offer.kind === "next" && start(offer.start)}
              onOpen={(at) => (at === "daily" ? toYard(DAILY_ID) : go(at === "special" ? { at: "nights", open: "special" } : at === "farm" ? { at, from: "title" } : { at }))}
              onSettings={() => go({ at: "title", settings: true })}
              under={screen.settings}
            />
            {screen.settings && (
              <Settings save={save} onChange={change} onInstall={install} onBack={home}>
                <MoveSave save={save} onImport={setSave} />
              </Settings>
            )}
          </>
        );
      }
    }
  };
  const here = { met: save.met, lineups: save.lineups, heldWith: save.heldWith, onLineups: (lineups: Save["lineups"]) => change({ lineups }) };
  return <Viewport large={save.large}><BriefHereCtx.Provider value={here}>{body()}</BriefHereCtx.Provider></Viewport>;
}

/** Fixes, for as long as a yard is open, what holding it was worth to begin with. */
function YardScreen({ save, at, settings, waiting, onFast, onTools, onTrick, onFriend, onPocket, onUsed, onChick, onDone, onLook, onNext, onAgain, onRepick, onExit }: {
  save: Save;
  at: Yard & { from?: Night };
  settings(close: () => void): ReactNode;
  waiting?: { words: string; back(): void };
  onFast(fast: boolean): void;
  onTools(tools: ToolId[]): void;
  onTrick(trick: TrickId | null): void;
  onFriend(friend: FriendId): void;
  onPocket(id: PocketId | null): void;
  onUsed(id: PocketId): void;
  onChick(kind: FlockId, along: boolean): void;
  onDone(level: Level, o: Outcome): void;
  onLook(kind: FlockId, on: boolean): void;
  onNext(corn: number): void;
  onAgain(): void;
  onRepick?(): void;
  onExit(): void;
}) {
  const [start] = useState(() => {
    const level = yardFor(at);
    const { id } = level;
    // A night on the main road has another after it, and a puzzle the next of its kind. A run knows for itself.
    const hasNext = RUNS[at.level]?.more(at)
      ?? (setOf(level) ? setNext(save, level) : isPuzzle(level) ? PUZZLE_YARDS.some((l) => l.id === id + 1) : level.second ? isSecondOpen(save, id + 1) : id > 0 && id < ROAD.length);
    return {
      level, hasNext, saved: save.loadout, upgrades: save.upgrades, second: save.second, both: save.both, traits: traitsOf(save.memory),
      money: toSpend(save), best: bestAt(save, level), far: save.rush.rounds, way: save.way, week: save.week,
      // Who joins is worked out from the save as it was when the night began, so the sheet can say so.
      prize: id > 0 && !save.stars[id] ? level.unlock ?? null : null,
      featDone: !!save.feats[id], medals: hasHard(level) ? medalsOf(save, id) : undefined, handicapBest: save.handicaps[id] ?? 0,
      marks: save.marks, tools: hasTools(save) ? save.tools : undefined, newTools: opensTools(save, id), trick: save.trick, tricks: tricksOf(save), newTrick: teaches(save, id),
      friend: save.friend, friends: friendsOf(save), newFriend: befriends(save, id),
      held: id > 0 ? !!save.stars[id] || !!save.dates[id] || (!!level.set && !!save[level.set][id]) : save.endless > 0,
    };
  });
  const { money, ...night } = start;
  const hats = useNewHats(save);
  const her = start.level.set === "hers" ? herOf(start.level) : undefined;
  const traits = useNewTraits(save);
  const chicks = useNewChicks(save);
  return (
    <Battle
      {...night}
      flock={start.level.week?.tonight ?? flockFor(save, start.level)}
      farm={farmHere(save, start.level)}
      newHats={hats.fresh}
      look={her && !start.held ? { kind: her, on: save.looks.includes(her), onLook: (on) => onLook(her, on) } : undefined}
      newTraits={traits.fresh}
      chicks={save.nest.chicks}
      onChick={onChick}
      newChicks={chicks.fresh}
      rival={save.rival}
      settings={settings}
      first={nearestTo(start.level, at.hard === undefined ? save.diff : at.hard ? "hard" : "normal")}
      streak={at.streak}
      kept={at.bales}
      auto={save.auto}
      fast={save.fast}
      slow={save.slow}
      spend={toSpend(save) > money && canUpgradeAny(save) ? toSpend(save) : 0}
      from={at.from}
      waiting={waiting}
      onKeep={(now) => (now ? keepNight(at, now) : forgetNight())}
      flags={flagsFor(at, start.level)}
      onFast={onFast}
      onTools={onTools}
      onTrick={onTrick}
      onFriend={onFriend}
      pocket={hasPockets(save) ? { on: save.pocket, shelf: save.barn.shelf ?? {} } : undefined}
      onPocket={onPocket}
      onUsed={onUsed}
      onDone={(o) => {
        hats.before();
        traits.before();
        chicks.before();
        onDone(start.level, o);
      }}
      onNext={onNext}
      onAgain={at.streak !== undefined ? onAgain : undefined}
      onRepick={onRepick}
      onExit={onExit}
    />
  );
}
