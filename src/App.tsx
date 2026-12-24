import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BASKET_ID, DAILY_ID, DEN_ID, DRAFT_ID, DRAFT_YARDS, LEVELS, LONG_ID, ROAD, WAY_STEPS, WINDING_ID, draftAfter, draftPicking, hasDifficulty, isPuzzle, todayKey, wayMove, type WayMove, type Level, type TrickId, type ToolId, traitsOf, takeAlong, type FlockId } from "./game";
import { startMusic } from "./audio/music";
import { setHats } from "./render/figures/hats";
import { play, unlockAudio } from "./audio/sounds";
import { Battle, type Outcome } from "./ui/battle/Battle";
import { DraftPick } from "./ui/battle/DraftSheet";
import { WayMap } from "./ui/battle/WayMap";
import { WayStop } from "./ui/battle/WayStop";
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
import { draftIn, forgetNight, keepBetween, keepNight, nightText, nightWords, waitingNight, wayIn, yardFor, type Night, type Yard } from "./ui/save/resume";
import { Settings, applySettings } from "./ui/pages/Settings";
import { Together } from "./ui/together/Together";
import { FirstPlay, TutorialYard, type Onward } from "./ui/pages/Tutorial";
import {
  PUZZLE_YARDS, afterAny, afterNight, afterPair, bestAt, build, buyBoth, buyUpgrade, canUpgradeAny, farmHere, flockFor, held, isNew, medalsOf, reach, returnUpgrade, toSpend, unbuild, writeSave, tricksOf, teaches, hasTools, opensTools, pickTrait,
  type Save,
} from "./ui/save/save";
import { Viewport } from "./ui/common/stage";
import { useNewHats } from "./ui/flock/Wardrobe";
import { useNewTraits } from "./ui/flock/Traits";
import { useNewChicks } from "./ui/flock/Chicks";
import { yardsText } from "./ui/editor/yardcode";

type Screen =
  /** The settings are open over the title. In a yard it is the pause that opens them. */
  | { at: "title"; settings?: boolean }
  /** `from` is the yard just come away from, if there was one, and `open` a tab that was asked for. */
  | { at: "nights"; from?: number; open?: Tab }
  | { at: "puzzles" | "together" | "flock" | "how" | "goals" | "tutorial" | "sandbox" }
  /** It is come to from the title or from the nights, and goes back to whichever that was. */
  | { at: "farm"; from: "title" | "nights" }
  /** `go` is when a link to one was opened, since the same one may be opened twice. */
  | { at: "yards"; code?: string; go?: number }
  | { at: "reply"; code: string }
  | ({ at: "yard"; from?: Night } & Yard);

/** Corn added to a run of the foxes' yards for each one robbed. */
const RUN_PAY = 50;
/** The yards that come one after another until one is lost. */
const RUNS = [BASKET_ID, DEN_ID, LONG_ID, DRAFT_ID, WINDING_ID];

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
  const toYard = (level: number, more: Partial<Yard> = {}) => go({ at: "yard", level, go: Date.now(), streak: RUNS.includes(level) ? 0 : undefined, ...more });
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
        const run = streak ?? 0;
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
        // The next of the ten in one long night is waiting, but it is this one.
        const itself = waiting?.between && (way ? waiting.yard.way?.seed === way.seed : (level === LONG_ID || level === DRAFT_ID) && waiting.yard.streak === streak);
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
            onChick={(k, along) => setSave((s) => ({ ...s, nest: takeAlong(s.nest, k, along) }))}
            onDone={(yard, o) => {
              const kept = bales + o.bales;
              // Written down at once, so that the run is there to go on with wherever it is left. A loss leaves nothing.
              if (level === LONG_ID && o.won && run + 1 < LEVELS.length) keepBetween({ level, go: Date.now(), streak: run + 1, bales: kept });
              if (level === DRAFT_ID && o.won && run + 1 < DRAFT_YARDS) keepBetween({ level, go: Date.now(), streak: run + 1, draft: draftAfter(draftIn(screen), { spent: o.spent ?? [], score: o.score }) });
              if (way && o.won && way.path.length < WAY_STEPS) keepBetween({ level, go: screen.go, streak: way.held + 1, way: wayMove(way, { k: "held", gone: o.spent ?? [], corn: o.purse ?? 0, score: o.score }) });
              setSave((s) => afterNight(s, yard, o, run, kept));
            }}
            onNext={(corn) => {
              if (level === LONG_ID || level === DRAFT_ID || way) carryOn();
              else if (streak === undefined) toYard(level + 1);
              else toYard(level, { streak: streak + 1, corn: corn + RUN_PAY });
            }}
            onAgain={() => toYard(level)}
            onExit={() => go(level >= BASKET_ID && level !== LONG_ID ? { at: "puzzles" } : { at: "nights", from: level })}
          />
        );
      }
      case "nights":
        return <Nights save={save} from={screen.from} open={screen.open} onPick={toYard} onFarm={() => go({ at: "farm", from: "nights" })} onBack={home} />;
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
            onHeld={(level, o) => setSave((s) => afterPair(s, level, o))}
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
  return <Viewport>{body()}</Viewport>;
}

/** Fixes, for as long as a yard is open, what holding it was worth to begin with. */
function YardScreen({ save, at, settings, waiting, onFast, onTools, onTrick, onChick, onDone, onNext, onAgain, onExit }: {
  save: Save;
  at: Yard & { from?: Night };
  settings(close: () => void): ReactNode;
  waiting?: { words: string; back(): void };
  onFast(fast: boolean): void;
  onTools(tools: ToolId[]): void;
  onTrick(trick: TrickId | null): void;
  onChick(kind: FlockId, along: boolean): void;
  onDone(level: Level, o: Outcome): void;
  onNext(corn: number): void;
  onAgain(): void;
  onExit(): void;
}) {
  const [start] = useState(() => {
    const level = yardFor(at);
    const { id } = level;
    const run = at.streak !== undefined;
    // A night on the main road has another after it, a puzzle the next of its kind, and a run always one more, but for the long night's ten.
    const hasNext = level.way ? level.way.path.length < WAY_STEPS : level.draft ? level.draft.held + 1 < DRAFT_YARDS : level.leg ? level.leg < LEVELS.length : run || (isPuzzle(level) ? PUZZLE_YARDS.some((l) => l.id === id + 1) : id > 0 && id < ROAD.length);
    return {
      level, hasNext, saved: save.loadout, upgrades: save.upgrades, second: save.second, both: save.both, traits: traitsOf(save.memory), money: toSpend(save), best: bestAt(save, level), far: save.rush.rounds, way: save.way,
      // Who joins is worked out from the save as it was when the night began, so the sheet can say so.
      prize: id > 0 && !save.stars[id] ? level.unlock ?? null : null,
      featDone: !!save.feats[id], medals: hasDifficulty(level) ? medalsOf(save, id) : undefined, handicapBest: save.handicaps[id] ?? 0,
      marks: save.marks, tools: hasTools(save) ? save.tools : undefined, newTools: opensTools(save, id), trick: save.trick, tricks: tricksOf(save), newTrick: teaches(save, id),
      held: id > 0 ? !!save.stars[id] : save.endless > 0,
    };
  });
  const { money, ...night } = start;
  const hats = useNewHats(save);
  const traits = useNewTraits(save);
  const chicks = useNewChicks(save);
  return (
    <Battle
      {...night}
      flock={flockFor(save, start.level)}
      farm={farmHere(save, start.level)}
      newHats={hats.fresh}
      newTraits={traits.fresh}
      chicks={save.nest.chicks}
      onChick={onChick}
      newChicks={chicks.fresh}
      rival={save.rival}
      settings={settings}
      first={!hasDifficulty(start.level) ? "normal" : at.hard === undefined ? save.diff : at.hard ? "hard" : "normal"}
      streak={at.streak}
      kept={at.bales}
      auto={save.auto}
      fast={save.fast}
      slow={save.slow}
      spend={toSpend(save) > money && canUpgradeAny(save) ? toSpend(save) : 0}
      from={at.from}
      waiting={waiting}
      onKeep={(now) => (now ? keepNight(at, now) : forgetNight())}
      onFast={onFast}
      onTools={onTools}
      onTrick={onTrick}
      onDone={(o) => {
        hats.before();
        traits.before();
        chicks.before();
        onDone(start.level, o);
      }}
      onNext={onNext}
      onAgain={at.streak !== undefined ? onAgain : undefined}
      onExit={onExit}
    />
  );
}
