import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import {
  FLOCK_ORDER, SAND_YARDS, canCallEarly, isOut, layOut, nextWave, standTools, takesTools, nightLabel, pickWave, sandWaves, sandboxLevel, whoComes,
  markedName, weatherKinds, weathered, WEATHER, visitorKinds, visited, VISITORS, traitsOf, FRIENDS, FRIEND_ORDER, bringFriend, takesFriend, whoHelps, type Act, type Game, type Level,
} from "../../game";
import { play } from "../../audio/sounds";
import { Battle, type SandAt, type Swapped } from "../battle/Battle";
import { groundNotes } from "../battle/words";
import { Icon } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import type { Save } from "../save/save";
import { asItStands, keepSetup, readSetup, type Setup } from "./setup";
import "../../styles/puzzles.css";
import "../../styles/sandbox.css";

// The sandbox: the yard itself is played like any other, with a strip of buttons under it for what only this one
// has, and a sheet to pick the night and the wave on. The rules of it are in game/puzzles/sandbox.ts.

/** Room for the strip, in pixels: buttons a thumb can hit, and a little round them. */
const STRIP = 50;

/** What the endless night is called where there is no room for its own name, which says nothing about it. */
const nameOf = (l: Level) => (l.endless ? "Endless" : nightLabel(l));

export function Sandbox({ save, settings, onFast, onExit }: {
  save: Save;
  settings(close: () => void): ReactNode;
  onFast(fast: boolean): void;
  onExit(): void;
}) {
  const [setup, setSetup] = useState(readSetup);
  const { from, bare, weather, friend = "fern", visitor } = setup;
  const source = SAND_YARDS.find((l) => l.id === from)!;
  const level = useMemo(() => visited(weathered(sandboxLevel(source), weather), visitor), [from, bare, weather, friend, visitor]);
  /** What there is to pick from here. The night as it is comes first. */
  const skies = [undefined, ...weatherKinds(level)];
  const callers = [undefined, ...visitorKinds(level)];
  const game = useRef<Game | null>(null);
  const latest = useRef(setup);
  latest.current = setup;

  // Kept when it is left, however that is: a phone may close a hidden page without another word.
  useEffect(() => {
    const keep = () => keepSetup(asItStands(latest.current, game.current));
    window.addEventListener("pagehide", keep);
    document.addEventListener("visibilitychange", keep);
    return () => {
      window.removeEventListener("pagehide", keep);
      document.removeEventListener("visibilitychange", keep);
      keep();
    };
  }, []);

  /** Another night, or the flock with or without its upgrades: a new yard, with the same flock standing in it. */
  const change = (more: Partial<Setup>) => {
    play("tap");
    setSetup((s) => ({ ...asItStands(s, game.current), ...more }));
  };
  const traits = traitsOf(save.memory);
  const upgraded = save.upgrades.length > 0;
  const better = upgraded || Object.keys(traits).length > 0;
  /** The chicks who have been going along. */
  const chicks = bare ? [] : save.nest.chicks;
  return (
    <Battle
      level={level}
      flock={FLOCK_ORDER}
      saved={FLOCK_ORDER}
      upgrades={bare ? [] : save.upgrades}
      second={bare ? [] : save.second}
      both={bare ? [] : save.both}
      traits={bare ? {} : traits}
      chicks={chicks}
      auto={save.auto}
      fast={save.fast}
      slow={save.slow}
      settings={settings}
      best={0}
      spend={0}
      marks={save.marks}
      featDone={false}
      prize={null}
      newHats={[]}
      hasNext={false}
      sand={{
        height: STRIP,
        begin(g) {
          bringFriend(g, friend);
          layOut(g, setup.flock);
          standTools(g, setup.tools);
          // The one before may have had more waves than this one.
          pickWave(g, Math.max(1, Math.min(sandWaves(level), setup.pick)));
          game.current = g;
        },
        show: (at) => (
          <>
            <Strip key={from} at={at} name={nameOf(source)} />
            {at.choosing && <Choose
              at={at} source={source} bare={bare} upgraded={upgraded} onBare={better ? () => change({ bare: !bare }) : undefined}
              onSky={skies.length > 1 ? () => change({ weather: skies[(skies.indexOf(level.weather) + 1) % skies.length] }) : undefined}
              onFriend={takesFriend(level) ? () => change({ friend: FRIEND_ORDER[(FRIEND_ORDER.indexOf(friend) + 1) % FRIEND_ORDER.length] }) : undefined}
              onVisitor={callers.length > 1 ? () => change({ visitor: callers[(callers.indexOf(level.visitor) + 1) % callers.length] }) : undefined}
              onPick={(id) => change({ from: id })}
            />}
          </>
        ),
      }}
      onFast={onFast}
      onDone={() => {}}
      onNext={onExit}
      onExit={onExit}
    />
  );
}

/** Does something to the yard, and has it drawn again even if it is standing still. */
function useDoes({ hand, yard }: SandAt) {
  return (a: Act) => {
    const did = hand.does(a);
    play(did ? "tap" : "guard");
    yard.redraw();
    return did;
  };
}

/** The buttons under the yard. */
function Strip({ at, name }: { at: SandAt; name: string }) {
  const { yard, phase, tray, onTray, onChoose } = at;
  const { g } = yard;
  const does = useDoes(at);
  const s = g.sand!;
  const waves = sandWaves(g.level);

  // The yard is not React's, so it is looked at a few times a second, and drawn again only when something here has changed.
  const [, again] = useReducer((n: number) => n + 1, 0);
  const seen = () => `${yard.g.sand!.pick} ${canCallEarly(yard.g)} ${isOut(yard.g)} ${yard.g.birds.length > 0 || yard.g.kit?.out.length}`;
  const shown = useRef("");
  shown.current = seen();
  useEffect(() => {
    const t = window.setInterval(() => seen() !== shown.current && again(), 150);
    return () => window.clearInterval(t);
  }, []);

  const turn = (by: number) => {
    const n = yard.g.sand!.pick + by;
    if (n >= 1 && n <= waves) does({ k: "wave", n });
    again();
  };
  const swap = (what: Swapped) => {
    play("tap");
    // Half of the raiders, then the other half, and then the flock again.
    onTray(what === "raiders" && tray === "raiders" ? "rest" : tray === what || (what === "raiders" && tray === "rest") ? "" : what);
  };
  const tools = takesTools(g.level);
  const keys = useRef({ turn, swap, tools });
  keys.current = { turn, swap, tools };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (yard.phase !== "play" || e.metaKey || e.ctrlKey || e.altKey) return;
      // With a Fidget in hand the arrows are for where she is to go.
      if (yard.ui.trotting && e.key.startsWith("Arrow")) return;
      if (e.key === "ArrowLeft") keys.current.turn(-1);
      else if (e.key === "ArrowRight") keys.current.turn(1);
      else if (e.key.toLowerCase() === "r" && !e.repeat) keys.current.swap("raiders");
      else if (e.key.toLowerCase() === "t" && !e.repeat && keys.current.tools) keys.current.swap("tools");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const sending = tray === "raiders" || tray === "rest";
  const can = canCallEarly(g);
  /** A button that has been tapped lets go of the keyboard, or the space bar would press it again as well as sending a wave. */
  const tap = (run: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    run();
    again();
  };
  return (
    <div className="sand-strip" style={{ top: at.bottom, height: STRIP }} role="toolbar" aria-label="Sandbox" {...(phase === "play" ? {} : { inert: "" })}>
      <div className="sand-buttons">
        <button className="ghost sand-turn" aria-label="The wave before" disabled={s.pick <= 1} onClick={tap(() => turn(-1))}>−</button>
        <button className="ghost sand-pick" aria-label={`${name}, wave ${s.pick} of ${waves}. Pick another`} onClick={tap(() => { play("tap"); onChoose(); })}>
          {name}<b>Wave {s.pick}</b>
        </button>
        <button className="ghost sand-turn" aria-label="The wave after" disabled={s.pick >= waves} onClick={tap(() => turn(1))}>+</button>
        <button className="sand-send" disabled={!can} onClick={tap(() => does({ k: "early" }))}><Icon name="play" />{can ? "Send them" : "On their way"}</button>
        <button className={sending ? "chip on" : "chip"} aria-pressed={sending} onClick={tap(() => swap("raiders"))}>
          <Icon name="raiders" />{tray === "raiders" ? "The other raiders" : tray === "rest" ? "Back to the flock" : "One at a time"}
        </button>
        {tools && <button className={tray === "tools" ? "chip on" : "chip"} aria-pressed={tray === "tools"} onClick={tap(() => swap("tools"))}>Tools</button>}
        <span className="sand-gap" />
        <button className="chip" disabled={!isOut(g)} onClick={tap(() => does({ k: "clear", all: false }))}><Icon name="bin" />Clear raiders</button>
        <button className="chip" disabled={!isOut(g) && !g.birds.length && !g.kit?.out.length} onClick={tap(() => does({ k: "clear", all: true }))}><Icon name="bin" />Clear yard</button>
      </div>
    </div>
  );
}

/** Which night, and which wave of it. */
function Choose({ at, source, bare, upgraded, onBare, onSky, onFriend, onVisitor, onPick }: {
  at: SandAt; source: Level; bare: boolean; upgraded: boolean; onBare?: () => void; onSky?: () => void; onFriend?: () => void; onVisitor?: () => void; onPick(id: number): void
}) {
  const { yard: { g }, hand, phase, onStart, onExit } = at;
  const does = useDoes(at);
  const [, again] = useReducer((n: number) => n + 1, 0);
  const waves = sandWaves(g.level);
  const { pick } = g.sand!;
  const wave = nextWave(g)!;
  const who = whoComes(wave);
  const begun = phase !== "brief";
  // On a phone the nights are a list that scrolls, which opens where the one picked is.
  const yards = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = yards.current!, on = list.querySelector<HTMLElement>(".on");
    if (on) list.scrollTop = on.offsetTop - list.offsetTop - (list.clientHeight - on.offsetHeight) / 2;
  }, []);
  const turn = (n: number) => {
    if (n !== pick && n >= 1 && n <= waves) does({ k: "wave", n });
    again();
  };
  return (
    <div className="sheet-wrap">
      <div className="sheet brief wide sand-sheet" role="dialog" aria-label="Sandbox">
        <div className="brief-main">
          <p className="eyebrow">Sandbox</p>
          <h2>The dust bath</h2>
          <p>{g.level.line}</p>
          <p className="fine ground">Nobody comes until you send them, and one that gets in ends nothing. Send any wave, as often as you like. It earns no stars.</p>
          <div className="sand-wave">
            <p className="pick-head">{nameOf(source)}, wave {pick}{g.level.endless ? "" : ` of ${waves}`}{wave.big && ", a big one"}</p>
            <div className="sand-dial">
              <button className="ghost sand-turn" aria-label="The wave before" disabled={pick <= 1} onClick={() => turn(pick - 1)}>−</button>
              <input type="range" min={1} max={waves} value={pick} aria-label="Wave" onChange={(e) => turn(Number(e.currentTarget.value))} />
              <button className="ghost sand-turn" aria-label="The wave after" disabled={pick >= waves} onClick={() => turn(pick + 1)}>+</button>
            </div>
            <div className="sand-who" aria-label={`Coming: ${who.map(({ kind, n, mark }) => `${n} ${markedName(kind, mark).toLowerCase()}`).join(", ")}`}>
              {who.map(({ kind, n, mark }) => <span key={kind + (mark ?? "")}><Portrait raider={kind} mark={mark} size={28} />{n}</span>)}
            </div>
          </div>
        </div>
        <div className="brief-pick">
          <p className="pick-head">The ground and the raids of</p>
          <div className="sand-yards" ref={yards}>
            {SAND_YARDS.map((l) => (
              <button key={l.id} className={`night yard-pick at-${l.time}${l === source ? " on" : ""}`} aria-pressed={l === source} onClick={() => l !== source && onPick(l.id)}>
                <span>{nightLabel(l) === l.name ? "" : <b>{l.id}</b>}{l.name}{l.endless && ", without end"}</span>
              </button>
            ))}
          </div>
          <div className="sand-notes">{groundNotes(source).slice(0, 2).map((n) => <p key={n} className="fine ground">{n}</p>)}</div>
        </div>
        <div className="row brief-go">
          <button className="ghost" onClick={onExit}><Icon name={begun ? "leave" : "back"} />{begun ? "Leave the yard" : "Back"}</button>
          {onBare && <button className={bare ? "chip" : "chip on"} aria-pressed={!bare} onClick={onBare}>
            <Icon name="star" />{bare ? "Without" : "With your"} {upgraded ? "upgrades" : "traits"}
          </button>}
          {onSky && <button
            className={g.level.weather ? "chip on" : "chip"} title="With every wave you send" onClick={onSky}
          >Weather: {g.level.weather ? WEATHER[g.level.weather].name : "none"}</button>}
          {onFriend && <button className={g.friend ? "chip on" : "chip"} title={FRIENDS[whoHelps(g) ?? "fern"].line} onClick={onFriend}>Helper: {FRIENDS[whoHelps(g) ?? "fern"].name}</button>}
          {onVisitor && <button className={g.level.visitor ? "chip on" : "chip"} title="With every wave you send" onClick={onVisitor}>
            Visitor: {g.level.visitor ? VISITORS[g.level.visitor].name : "none"}
          </button>}
          <button onClick={begun ? () => hand.pause(false) : onStart} autoFocus><Icon name="play" />{begun ? "Carry on" : "Start"}</button>
        </div>
      </div>
    </div>
  );
}
