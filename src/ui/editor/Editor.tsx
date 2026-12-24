import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { COLS, FLOCK, LOADOUT, RAIDERS, ROAD, ROWS, newGame, type FlockId, type RaiderId, DEALT } from "../../game";
import { startMusic } from "../../audio/music";
import { buildBackdrop, soak, type Backdrop } from "../../render/yard/field";
import { CELL, cellAt, makeLayout, type Layout } from "../../render/layout";
import { Stage, type Ui } from "../../render/scene";
import { play } from "../../audio/sounds";
import { Battle } from "../battle/Battle";
import type { Outcome } from "../battle/outcome";
import { fromAddress } from "../together/handoff";
import { useEscape, useSize, useSure } from "../common/hooks";
import { Icon, type IconName } from "../common/Icon";
import { Page } from "../common/Page";
import { Portrait } from "../common/Portrait";
import { useNewTraits } from "../flock/Traits";
import { useNewChicks } from "../flock/Chicks";
import { flockOf, held, type Save } from "../save/save";
import { useStage } from "../common/stage";
import { linkTo, own as hasAddress } from "../together/Swap";
import {
  BOSSES, BUILDS, CORNS, CROWD, MOST, NAME_LONG, SKIES, TIMES, WAVES, WHY,
  blank, codeOfYard, isPainted, levelOf, painted, readYard, readYards, tidy, tryOut, writeYards, type Brush, type Kept, type Many, type Sketch, type Verdict,
} from "./yardcode";
import "../../styles/puzzles.css";
import "../../styles/editor.css";

// The player's own yards: the ten there is room for, the editor they are made in, and playing one, whoever made it.

const TIME_NAMES = { day: "Afternoon", dusk: "Dusk", night: "Night" } as const;
const MANY_NAMES = ["None", "A few", "Some", "Lots"] as const;
const VERDICTS: Record<Verdict, string> = { easy: "Easy", fair: "Fair", hard: "Hard", nobody: "Nobody has held this yet" };

/** Everything about a yard but its name, for telling whether it is still the same one. */
const playOf = (s: Sketch) => codeOfYard({ ...s, name: "x" });
const same = (a: Sketch, b: Sketch) => codeOfYard(a) === codeOfYard(b);

type View =
  | { at: "list" }
  | { at: "edit"; i: number }
  | { at: "play"; sketch: Sketch; from: "list" | "edit" | "sent"; i: number };

export function Yards({ save, code, settings, onFast, onDone, onBack }: {
  save: Save;
  /** One that came in the address. */
  code?: string;
  settings(close: () => void): ReactNode;
  onFast(fast: boolean): void;
  onDone(o: Outcome): void;
  onBack(): void;
}) {
  const [yards, setYards] = useState(readYards);
  const [sent] = useState(() => (code ? readYard(code) : null));
  const [view, setView] = useState<View>(() => (sent && typeof sent !== "string" ? { at: "play", sketch: sent, from: "sent", i: -1 } : { at: "list" }));
  const [at, setAt] = useState(0);
  const [said, setSaid] = useState(typeof sent === "string" ? WHY[sent] : "");
  const flock = useMemo(() => flockOf(save), [save]);

  useEffect(() => {
    if (view.at !== "play") {
      startMusic("menu");
      // The one in the address has been seen to. Until then it stays there, so that a reload brings it back.
      fromAddress("yard");
    }
  }, [view.at]);

  const put = (list: Kept[]) => {
    setYards(list);
    writeYards(list);
  };
  const go = (next: View) => {
    play("tap");
    setSaid("");
    setView(next);
  };
  const full = yards.length >= MOST;
  const fresh = () => {
    let n = 1;
    while (yards.some((y) => y.sketch.name === `Yard ${n}`)) n++;
    put([...yards, { sketch: blank(`Yard ${n}`), held: false, sent: false }]);
    setAt(yards.length);
    go({ at: "edit", i: yards.length });
  };

  if (view.at === "play") {
    const { sketch, from } = view;
    const i = view.i >= 0 ? view.i : yards.findIndex((y) => same(y.sketch, sketch));
    const theirs = from === "sent" || !!yards[i]?.sent;
    return (
      <PlayYard
        key={playOf(sketch)}
        save={save}
        flock={flock}
        sketch={sketch}
        theirs={theirs}
        back={from === "edit" ? "The editor" : "Your yards"}
        settings={settings}
        keep={from !== "sent" ? undefined : { kept: i >= 0, full, go: () => {
          play("pick");
          put([...yards, { sketch, held: false, sent: true }]);
          setAt(yards.length);
        } }}
        onFast={onFast}
        onDone={(o) => {
          onDone(o);
          if (o.won && i >= 0) put(yards.map((y, j) => (j === i ? { ...y, held: true } : y)));
        }}
        onExit={() => go(from === "edit" ? { at: "edit", i: view.i } : { at: "list" })}
      />
    );
  }
  if (view.at === "edit") {
    const yard = yards[view.i];
    return (
      <EditYard
        yard={yard}
        save={save}
        flock={flock}
        onChange={(sketch) => put(yards.map((y, j) => (j !== view.i ? y : { sketch, held: y.held && playOf(y.sketch) === playOf(sketch), sent: y.sent && same(y.sketch, sketch) })))}
        onTry={() => go({ at: "play", sketch: yard.sketch, from: "edit", i: view.i })}
        onBack={() => go({ at: "list" })}
      />
    );
  }
  return (
    <List
      yards={yards}
      at={Math.min(at, yards.length - 1)}
      flock={flock}
      said={said}
      onAt={setAt}
      onNew={full ? undefined : fresh}
      onPlay={(i) => go({ at: "play", sketch: yards[i].sketch, from: "list", i })}
      onEdit={(i) => go({ at: "edit", i })}
      onDelete={(i) => {
        play("tap");
        put(yards.filter((_, j) => j !== i));
        setAt(Math.max(0, i - 1));
      }}
      onOpen={(sketch) => go({ at: "play", sketch, from: "sent", i: -1 })}
      onBack={onBack}
    />
  );
}

/** A yard of the player's own, or a friend's, being played. It earns nothing, and the main road goes on without it. */
function PlayYard({ save, flock, sketch, theirs, back, keep, settings, onFast, onDone, onExit }: {
  save: Save;
  flock: readonly FlockId[];
  sketch: Sketch;
  theirs: boolean;
  back: string;
  keep?: { kept: boolean; full: boolean; go(): void };
  settings(close: () => void): ReactNode;
  onFast(fast: boolean): void;
  onDone(o: Outcome): void;
  onExit(): void;
}) {
  const [start] = useState(() => ({
    level: levelOf(sketch, theirs ? "Somebody made this one, and thinks it can be held." : "You made it. Now hold it."), flock, loadout: save.loadout,
    upgrades: save.upgrades, second: save.second, both: save.both,
  }));
  const traits = useNewTraits(save);
  const chicks = useNewChicks(save);
  return (
    <Battle
      level={start.level}
      newHats={[]}
      newTraits={traits.fresh}
      newChicks={chicks.fresh}
      settings={settings}
      flock={start.flock}
      saved={start.loadout}
      upgrades={start.upgrades}
      second={start.second}
      both={start.both}
      auto={save.auto}
      fast={save.fast}
      slow={save.slow}
      best={0}
      spend={0}
      featDone={false}
      prize={null}
      hasNext={false}
      own={{
        eyebrow: theirs ? "A yard somebody sent you" : "A yard of your own", back,
        extra: keep && (
          <button className="ghost" disabled={keep.kept || keep.full} onClick={keep.go}>
            <Icon name={keep.kept ? "done" : "yards"} />{keep.kept ? "Kept" : keep.full ? `You have ${MOST} already` : "Keep it"}
          </button>
        ),
      }}
      onFast={onFast}
      onDone={(o) => {
        traits.before();
        chicks.before();
        onDone(o);
      }}
      onNext={onExit}
      onExit={onExit}
    />
  );
}

// ---- The list ----

function List({ yards, at, flock, said, onAt, onNew, onPlay, onEdit, onDelete, onOpen, onBack }: {
  yards: Kept[];
  at: number;
  flock: readonly FlockId[];
  said: string;
  onAt(i: number): void;
  onNew?: () => void;
  onPlay(i: number): void;
  onEdit(i: number): void;
  onDelete(i: number): void;
  onOpen(s: Sketch): void;
  onBack(): void;
}) {
  const [over, setOver] = useState<"" | "share" | "paste">("");
  /** Asked of the yard that is picked, and not of whichever takes its place. */
  const [sure, setSure] = useSure(4000);
  const pick = (i: number) => {
    play("tap");
    setSure(false);
    onAt(i);
  };
  const yard: Kept | undefined = yards[at];
  /** Straight from the clipboard where the browser allows it, and from a box to paste into where it does not. */
  const paste = async () => {
    play("tap");
    try {
      const got = readYard(await navigator.clipboard.readText());
      if (typeof got !== "string") return onOpen(got);
    } catch {
      /* the box, then */
    }
    setOver("paste");
  };
  return (
    <>
      <Page
        title="Your yards"
        icon="yards"
        onBack={onBack}
        aside={
          <div className="row chips">
            <button className="chip" onClick={() => void paste()}><Icon name="paste" />Paste a code</button>
            <button className="chip on" disabled={!onNew} onClick={onNew}><Icon name="edit" />{onNew ? "New yard" : `${MOST} is all there is room for`}</button>
          </div>
        }
      >
        {said && <p className="warn yards-said" role="alert">{said}</p>}
        {!yard ? (
          <div className="yards-none">
            <p>Paint the ground, say who comes, and see if anybody can hold it.</p>
            <p className="fine">Or paste a code somebody sent you. Yards of your own earn no stars.</p>
          </div>
        ) : (
          <div className="yards">
            <ul>
              {yards.map((y, i) => (
                <li key={i}>
                  <button className={`night yard-pick at-${y.sketch.time}${i === at ? " on" : ""}`} aria-pressed={i === at} onClick={() => pick(i)}>
                    <span>{y.sketch.name}</span>
                    {y.held && <span aria-label="Held">✓</span>}
                  </button>
                </li>
              ))}
            </ul>
            <section aria-label={yard.sketch.name}>
              <YardPicture sketch={yard.sketch} />
              <div className="yard-facts">
                <Coming sketch={yard.sketch} />
                <Guide yard={yard} flock={flock} />
              </div>
              <div className="row">
                <button onClick={() => onPlay(at)}><Icon name="play" />Play</button>
                <button className="ghost" onClick={() => onEdit(at)}><Icon name="edit" />Change</button>
                <button className="ghost" onClick={() => { play("tap"); setOver("share"); }}><Icon name="send" />Share</button>
                <button className="ghost" aria-live="polite" onClick={() => { setSure(!sure); if (sure) onDelete(at); }}><Icon name="bin" />{sure ? "Sure?" : "Delete"}</button>
              </div>
            </section>
          </div>
        )}
      </Page>
      {over === "share" && yard && <ShareYard sketch={yard.sketch} onBack={() => setOver("")} />}
      {over === "paste" && <PasteYard onOpen={onOpen} onBack={() => setOver("")} />}
    </>
  );
}

const Coming = ({ sketch }: { sketch: Sketch }) => {
  const who = [...CROWD.filter((k) => sketch.raiders[k]), ...(sketch.boss ? [sketch.boss] : [])];
  return (
    <div className="coming" aria-label={`Coming: ${who.map((k) => RAIDERS[k].name).join(", ")}`}>
      {who.map((k) => <Portrait key={k} raider={k} size={26} />)}
      <span>{sketch.waves} waves</span>
    </div>
  );
};

function ShareYard({ sketch, onBack }: { sketch: Sketch; onBack(): void }) {
  const code = codeOfYard(sketch);
  const link = hasAddress() ? linkTo("yard", code) : "";
  const [state, setState] = useState<"" | "link" | "code" | "refused">("");
  const box = useRef<HTMLTextAreaElement>(null);
  useEscape(onBack);
  const copy = async (text: string, which: "link" | "code") => {
    try {
      await navigator.clipboard.writeText(text);
      setState(which);
    } catch {
      setState("refused");
      box.current?.focus();
      box.current?.select();
    }
  };
  const words = `Can you hold ${sketch.name}?`;
  return (
    <div className="sheet-wrap">
      <div className="sheet" role="dialog" aria-modal="true" aria-label={`Share ${sketch.name}`}>
        <h2>Share {sketch.name}</h2>
        <p className="fine" role="status">
          {state === "refused"
            ? "The browser would not let the game copy that. Select it and copy it by hand."
            : link ? "The link opens the yard. The code can be pasted in under Your yards." : "Whoever gets the code pastes it in under Your yards, on the Puzzles page."}
        </p>
        <textarea ref={box} className="code" readOnly rows={2} value={link || code} aria-label={link ? "A link to the yard" : "The yard, as a code"} onFocus={(e) => e.currentTarget.select()} />
        <div className="row">
          {typeof navigator.share === "function" && <button onClick={() => void navigator.share({ text: `${words} ${link || code}` }).catch(() => {})}><Icon name="send" />Send it</button>}
          {link && <button className="ghost" onClick={() => void copy(link, "link")}><Icon name={state === "link" ? "done" : "copy"} />{state === "link" ? "Copied" : "Copy the link"}</button>}
          <button className="ghost" onClick={() => void copy(code, "code")}><Icon name={state === "code" ? "done" : "copy"} />{state === "code" ? "Copied" : "Copy the code"}</button>
        </div>
        <div className="row"><button className="ghost" onClick={onBack} autoFocus><Icon name="back" />Back</button></div>
      </div>
    </div>
  );
}

function PasteYard({ onOpen, onBack }: { onOpen(s: Sketch): void; onBack(): void }) {
  const [text, setText] = useState("");
  const [said, setSaid] = useState("");
  useEscape(onBack);
  const look = () => {
    const got = readYard(text);
    if (typeof got === "string") setSaid(WHY[got]);
    else onOpen(got);
  };
  return (
    <div className="sheet-wrap">
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Paste a code">
        <h2>Paste a code</h2>
        <textarea
          className="code" rows={2} value={text} placeholder="Paste the code or the link here" aria-label="Paste the code or the link here"
          autoCapitalize="off" autoComplete="off" spellCheck={false} autoFocus onChange={(e) => { setText(e.target.value); setSaid(""); }}
        />
        {said && <p className="fine warn" role="alert">{said}</p>}
        <div className="row">
          <button className="ghost" onClick={onBack}><Icon name="back" />Back</button>
          <button disabled={!text.trim()} onClick={look}><Icon name="look" />Look at it</button>
        </div>
      </div>
    </div>
  );
}

// ---- How hard it is ----

const known = new Map<string, Verdict>();

/** What the stand-in player makes of a yard, or null while it is finding out. A yard that is still being changed is left alone. */
function useVerdict(sketch: Sketch, flock: readonly FlockId[]): Verdict | null {
  const key = `${playOf(sketch)} ${flock.join()}`;
  const [, tell] = useState(0);
  useEffect(() => {
    if (known.has(key)) return;
    let timer = 0;
    const start = () => {
      const go = tryOut(levelOf(sketch), flock);
      // A few milliseconds in every frame or so, so that a finger on the yard is never kept waiting.
      const on = () => {
        const v = go(7);
        if (!v) return void (timer = window.setTimeout(on, 14));
        known.set(key, v);
        tell((n) => n + 1);
      };
      on();
    };
    timer = window.setTimeout(start, 600);
    return () => window.clearTimeout(timer);
  }, [key]);
  return known.get(key) ?? null;
}

function Guide({ yard, flock }: { yard: Kept; flock: readonly FlockId[] }) {
  const v = useVerdict(yard.sketch, flock);
  const words = !v ? "Trying it out" : v === "nobody" && yard.held ? "Hard, but you have held it" : VERDICTS[v];
  return <p className={`yard-guide ${v ?? "wait"}`} role="status" title="A guess, from a stand-in player with your flock who has six goes at it."><span aria-hidden="true" />{words}</p>;
}

// ---- The picture ----

/** How much of the henhouse and of the hedge the picture leaves out, in units, to make more of the grass. */
const TRIM: readonly [number, number] = [55, 60];

interface Hold {
  onDown(e: PointerEvent, l: Layout, left: number): void;
  onMove(e: PointerEvent, l: Layout, left: number): void;
  onUp(): void;
  onKey(e: KeyboardEvent): void;
  cursor: { row: number; col: number } | null;
  label: string;
}

/** The yard as it will look before anybody is in it, drawn by what draws the real one. Given a hold, it can be painted on. */
function YardPicture({ sketch, hold }: { sketch: Sketch; hold?: Hold }) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = useSize(frame);
  const sharp = Math.min(2, window.devicePixelRatio || 1);
  const { l, left } = useMemo(() => {
    // A stage a pixel high is as wide as it need be, and the other way about: this many units, at the least.
    const wide = makeLayout(1, 1e6, 0).sw - TRIM[0] - TRIM[1];
    const high = makeLayout(1e6, 1, 0).sh;
    const u = Math.min(size.w / wide, size.h / high) || 0.1;
    return { l: makeLayout(Math.max(1, size.w + (TRIM[0] + TRIM[1]) * u), Math.max(1, size.h), 0), left: -TRIM[0] * u };
  }, [size.w, size.h]);
  const painted = useRef<{ key: string; b: Backdrop; mud: [number, number][] } | null>(null);
  const level = useMemo(() => levelOf(sketch), [playOf(sketch)]);
  const cursor = hold?.cursor;
  useEffect(() => {
    if (!size.w) return;
    const raf = requestAnimationFrame(() => {
      const mud = level.terrain?.mud ?? [];
      const is = ([r, c]: [number, number]) => ([a, b]: [number, number]) => a === r && b === c;
      const key = JSON.stringify([level.time, { ...level.terrain, mud: 0 }, l.w, l.h, sharp]);
      const old = painted.current;
      // A whole new picture is too slow to keep up with a finger, so more mud on the same ground is added to the old one.
      if (old?.key === key && old.mud.every((m) => mud.some(is(m)))) {
        old.mud = [...old.mud, ...mud.filter((m) => !old.mud.some(is(m)))];
        soak(old.b, l, sharp, old.mud, level.time, false);
      } else painted.current = { key, b: buildBackdrop(l, level.time, sharp, level.terrain), mud };
      const ctx = canvas.current!.getContext("2d")!;
      const ui: Ui = { flock: [], selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: false, focus: null };
      new Stage().draw(ctx, newGame(level, 1), l, ui, painted.current!.b, sharp);
      if (!cursor) return;
      const k = l.u * sharp;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.strokeStyle = "#fff6e3";
      ctx.lineWidth = 6;
      ctx.strokeRect(l.fx + cursor.col * CELL + 5, l.fy + cursor.row * CELL + 5, CELL - 10, CELL - 10);
    });
    return () => cancelAnimationFrame(raf);
  }, [level, l, sharp, cursor?.row, cursor?.col]);
  const own = hold && {
    tabIndex: 0,
    role: "application",
    "aria-label": hold.label,
    onPointerDown: (e: PointerEvent<HTMLCanvasElement>) => {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      hold.onDown(e, l, left);
    },
    onPointerMove: (e: PointerEvent) => hold.onMove(e, l, left),
    onPointerUp: hold.onUp,
    onPointerCancel: hold.onUp,
    onKeyDown: hold.onKey,
  };
  return (
    <div className="yard-picture" ref={frame}>
      <canvas
        ref={canvas} width={Math.max(1, Math.round(l.w * sharp))} height={Math.max(1, Math.round(l.h * sharp))}
        style={{ width: l.w, height: l.h, left }} aria-hidden={hold ? undefined : true} {...own}
      />
    </div>
  );
}

// ---- The editor ----

const BRUSHES: { id: Brush; name: string; icon: IconName; tip: string }[] = [
  { id: "mud", name: "Mud", icon: "mud", tip: "Tap or drag over squares. No chicken stands in mud, and raiders wade." },
  { id: "pond", name: "Water", icon: "pond", tip: "Tap a lane to flood it, and again to dry it. Only Puddles can go on water." },
  { id: "fog", name: "Fog", icon: "fog", tip: "Tap the column it starts at, and again to lift it." },
  { id: "rail", name: "Rail", icon: "rail", tip: "Tap the column the wheelbarrow runs down, and again to take it up." },
];

/** One of a list of choices, with a button to go down it and one to go up. */
function Step<T>({ label, list, at, word = String, onSet }: { label: string; list: readonly T[]; at: number; word?(x: T): string; onSet(x: T, at: number): void }) {
  const by = (d: number) => {
    play("tap");
    onSet(list[at + d], at + d);
  };
  return (
    <div className="yard-step" role="group" aria-label={`${label}: ${word(list[at])}`}>
      <span>{label}</span>
      <button className="ghost" disabled={at <= 0} aria-label={`${label}: less`} onClick={() => by(-1)}>−</button>
      <output>{word(list[at])}</output>
      <button className="ghost" disabled={at >= list.length - 1} aria-label={`${label}: more`} onClick={() => by(1)}>+</button>
    </div>
  );
}

/** A choice between a few. */
const Chip = ({ on, onPick, children }: { on: boolean; onPick(): void; children: ReactNode }) => (
  <button className={on ? "chip on" : "chip"} aria-pressed={on} onClick={() => { play("tap"); onPick(); }}>{children}</button>
);

function EditYard({ yard, save, flock, onChange, onTry, onBack }: { yard: Kept; save: Save; flock: readonly FlockId[]; onChange(s: Sketch): void; onTry(): void; onBack(): void }) {
  const stage = useStage();
  const { sketch } = yard;
  const [tab, setTab] = useState<"ground" | "raiders" | "cards">("ground");
  const [brush, setBrush] = useState<Brush>("mud");
  const [name, setName] = useState(sketch.name);
  const [share, setShare] = useState(false);
  /** Why something could not be done, until the next thing is. */
  const [note, setNote] = useState("");
  /** Who was last tapped, by name, since there is no room for names on the tiles. */
  const [last, setLast] = useState("");
  const [cursor, setCursor] = useState<{ row: number; col: number } | null>(null);
  // A drag can cross two squares between one render and the next, so it works on this and not on what was last drawn.
  const now = useRef(sketch);
  now.current = sketch;
  /** What a press began by doing, which the rest of the drag goes on with, and the square it was last on. */
  const stroke = useRef<{ on: boolean; at: string } | null>(null);

  const change = (s: Partial<Sketch>) => {
    const next = tidy({ ...now.current, ...s });
    now.current = next;
    onChange(next);
  };

  /** Puts the brush to a square, or takes away what it left there. Returns which it did. */
  const paint = (row: number, col: number, on?: boolean): boolean => {
    const s = now.current;
    const was = isPainted(s, brush, row, col);
    const to = on ?? !was;
    if (to === was) return to;
    const got = painted(s, brush, row, col, to);
    const no = typeof got === "string";
    if (!no) change(got);
    setNote(no ? got : "");
    play(no ? "thump" : "tap");
    return to;
  };
  const square = (e: { clientX: number; clientY: number }, l: Layout, left: number) => {
    // The picture is in the stage's own corner.
    const p = stage.local(e);
    return cellAt(l, (p.x - left) / l.u, p.y / l.u);
  };
  const hold: Hold = {
    onDown(e, l, left) {
      setCursor(null);
      const c = square(e, l, left);
      // On another page of the panel, a tap on the yard is most likely meant for the ground all the same.
      setTab("ground");
      if (c) stroke.current = { on: paint(c.row, c.col), at: `${c.row} ${c.col}` };
    },
    onMove(e, l, left) {
      const c = stroke.current && square(e, l, left);
      if (!c || !stroke.current || stroke.current.at === `${c.row} ${c.col}`) return;
      stroke.current.at = `${c.row} ${c.col}`;
      // Fog follows the finger. Once lifted there is nothing more to drag.
      if (stroke.current.on || brush === "mud" || brush === "pond") paint(c.row, c.col, stroke.current.on);
    },
    onUp: () => void (stroke.current = null),
    onKey(e) {
      const by = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
      const c = cursor ?? { row: 2, col: 4 };
      if (by) setCursor(cursor ? { row: Math.max(0, Math.min(ROWS - 1, c.row + by[0])), col: Math.max(0, Math.min(COLS - 1, c.col + by[1])) } : c);
      else if ((e.key === "Enter" || e.key === " ") && cursor) paint(c.row, c.col);
      else return;
      e.preventDefault();
    },
    cursor,
    label: `The yard. Arrow keys choose a square and Enter paints it.${cursor ? ` Lane ${cursor.row + 1}, column ${cursor.col + 1}.` : ""}`,
  };

  // Nobody is given away who has yet to be met, unless a friend's yard has them in it already.
  const seen = useMemo(() => {
    const out = new Set<RaiderId>([...save.met, "fox"]);
    for (const l of ROAD.slice(0, held(save))) for (const k of [...(Object.keys(l.pool) as RaiderId[]), l.boss]) if (k) out.add(k);
    return out;
  }, [save]);
  const crowd = (k: RaiderId) => {
    const n = ((sketch.raiders[k] ?? 0) + 1) % 4;
    const raiders = { ...sketch.raiders, [k]: n as Many };
    const some = CROWD.some((x) => raiders[x]);
    play("tap");
    change({ raiders });
    setLast(some ? `${RAIDERS[k].name}: ${MANY_NAMES[n].toLowerCase()}.` : "Somebody has to come, so the foxes will.");
  };
  const tile = (k: RaiderId, on: boolean, word: string, tap: () => void) => {
    const can = seen.has(k) || on;
    return (
      <button
        key={k} className={on ? "yard-tile on" : "yard-tile"} disabled={!can} aria-label={can ? `${RAIDERS[k].name}: ${word}` : "Not seen yet"}
        title={can ? RAIDERS[k].name : "Not seen yet"} onClick={tap}
      >
        <Portrait raider={k} size={34} dim={!can} />
        <small>{can ? word : "?"}</small>
      </button>
    );
  };
  const deal = (k: FlockId) => {
    const on = sketch.deal.includes(k);
    play("tap");
    change({ deal: on ? sketch.deal.filter((x) => x !== k) : [...sketch.deal, k] });
  };

  return (
    <div className="page yard-editor">
      <div className="yard-canvas">
        <YardPicture sketch={sketch} hold={hold} />
        <div className="yard-top">
          <button className="ghost back" onClick={onBack} aria-label="Back to your yards"><Icon name="back" /></button>
          <input
            value={name}
            maxLength={NAME_LONG}
            aria-label="What the yard is called"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              setName(e.target.value);
              if (tidy({ name: e.target.value }).name !== sketch.name) change({ name: e.target.value });
            }}
            onBlur={() => setName(now.current.name)}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
        </div>
      </div>
      <div className="yard-panel">
        <div className="yard-tabs">
          {([["ground", "Ground", "yards"], ["raiders", "Raiders", "raiders"], ["cards", "Cards", "flock"]] as const).map(([id, text, icon]) => (
            <Chip key={id} on={tab === id} onPick={() => setTab(id)}><Icon name={icon} />{text}</Chip>
          ))}
        </div>
        <div className="yard-form">
          {tab === "ground" && (
            <>
              <div className="yard-brushes">
                {BRUSHES.map((b) => (
                  <Chip key={b.id} on={brush === b.id} onPick={() => { setNote(""); setBrush(b.id); }}><Icon name={b.icon} />{b.name}</Chip>
                ))}
              </div>
              <p className={note ? "fine warn yard-tip" : "fine yard-tip"} role="status">{note || BRUSHES.find((b) => b.id === brush)!.tip}</p>
              <div className="yard-brushes">
                {TIMES.map((time) => <Chip key={time} on={sketch.time === time} onPick={() => change({ time })}>{TIME_NAMES[time]}</Chip>)}
              </div>
              <button
                className="ghost yard-clear" disabled={!sketch.mud.length && !sketch.pond.length && sketch.fog === null && sketch.rail === null}
                onClick={() => { play("tap"); setNote(""); change({ mud: [], pond: [], fog: null, rail: null }); }}
              >
                <Icon name="again" />Back to bare grass
              </button>
            </>
          )}
          {tab === "raiders" && (
            <>
              <div className="yard-tiles five">
                {CROWD.map((k) => tile(k, !!sketch.raiders[k], MANY_NAMES[sketch.raiders[k] ?? 0], () => crowd(k)))}
                {BOSSES.map((k) => tile(k, sketch.boss === k, sketch.boss === k ? "Last" : "No", () => {
                  const on = sketch.boss !== k;
                  play("tap");
                  change({ boss: on ? k : null });
                  setLast(on ? `${RAIDERS[k].name} comes with the last wave.` : "No boss at the end.");
                }))}
              </div>
              <p className="fine yard-tip one" role="status">{last || "Tap for more of them. The last two are bosses."}</p>
              <Step label="Waves" list={WAVES} at={WAVES.indexOf(sketch.waves)} onSet={(waves) => change({ waves })} />
              <Step label="They build" list={BUILDS} at={sketch.build} word={(b) => b.name} onSet={(_, build) => change({ build })} />
            </>
          )}
          {tab === "cards" && (
            <>
              <Step label="Corn to start" list={CORNS} at={CORNS.indexOf(sketch.corn)} onSet={(corn) => change({ corn })} />
              <Step label="Corn falls" list={SKIES} at={sketch.sky} word={(s) => s.name} onSet={(_, sky) => change({ sky })} />
              <button className="switch yard-bales" role="switch" aria-checked={sketch.bales} onClick={() => { play("tap"); change({ bales: !sketch.bales }); }}>
                <span>Bales</span>
                <span className="switch-knob" aria-hidden="true" />
              </button>
              <p className="fine yard-tip one" role="status">{sketch.deal.length
                ? `Dealt these ${sketch.deal.length}, and no others. Six at most.`
                : "Any six the player likes. Tap to deal them instead."}</p>
              <div className="yard-tiles six">
                {DEALT.map((k) => {
                  const on = sketch.deal.includes(k);
                  const met = flock.includes(k) || on;
                  return (
                    <button
                      key={k} className={on ? "yard-tile on" : "yard-tile"} aria-pressed={on}
                      disabled={!met || (!on && sketch.deal.length >= LOADOUT)} aria-label={met ? FLOCK[k].name : "Not met yet"}
                      title={met ? `${FLOCK[k].name}: ${FLOCK[k].role}` : "Not met yet"} onClick={() => deal(k)}
                    >
                      <Portrait bird={k} size={34} dim={!met} />
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
        <div className="yard-go">
          <Guide yard={yard} flock={flock} />
          <div className="row">
            <button className="ghost" onClick={() => { play("tap"); setShare(true); }}><Icon name="send" />Share</button>
            <button onClick={onTry}><Icon name="play" />Try it</button>
          </div>
        </div>
      </div>
      {share && <ShareYard sketch={sketch} onBack={() => setShare(false)} />}
    </div>
  );
}
