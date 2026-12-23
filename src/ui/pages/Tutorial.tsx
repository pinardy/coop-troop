import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  HZ, LESSONS, LEVELS, TUTORIAL, TUTORIAL_FLOCK, askOf, birdAt, doIt, dropIn, isOver, isReading, lessonOf, newTutorial, paceOfTutorial,
  pickCardIn, pickUpIn, promoteIn, readOn, sendIn, tapCell, tutorialTick, type Answer, type Mark, type Tutorial,
} from "../../game";
import { startMusic } from "../../audio/music";
import { buildBackdrop, type Backdrop } from "../../render/yard/field";
import { baleAt, bubbleAt, onBubble, onButton } from "../../render/hud/focus";
import { BAR_H, CELL, cellAt, inRect, makeLayout, type Layout, type Rect } from "../../render/layout";
import { Stage, type Ui } from "../../render/scene";
import { play, unlockAudio } from "../../audio/sounds";
import { cuePlayer, fine, useYardCanvas } from "../battle/canvas";
import { Icon } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import "../../styles/resume.css";
import "../../styles/tutorial.css";

// The tutorial on the screen: the yard as it always is, with the part of the tray that is not needed yet
// covered by a line of advice, and a ring round the next thing to tap. What to say and what a tap does are
// decided in game/tutorial.ts.

/** How long an answer to a wrong tap stays up, in milliseconds. */
const SAY = 2600;
/** Ticks to take in the end before the sheet comes up. */
const LINGER = 100;

/** Where a mark is, in the stage's units, and which side of it the arrow goes. */
function spot(l: Layout, m: Mark, alone: boolean): Rect & { arrow: "over" | "under" | "left" | "right" | ""; round?: boolean } {
  switch (m.k) {
    case "corn": return { x: l.fx + m.x * CELL - 38, y: l.fy + m.y * CELL - 44, w: 76, h: 76, arrow: "over", round: true };
    case "sweep": return { x: l.fx + m.from * CELL - 44, y: l.fy + m.y * CELL - 46, w: (m.to - m.from) * CELL + 88, h: 92, arrow: "", round: true };
    case "card": {
      const r = l.cards[TUTORIAL_FLOCK.indexOf(m.kind)];
      return { x: r.x - 5, y: r.y - 4, w: r.w + 10, h: r.h + 10, arrow: "under" };
    }
    // Two lanes to choose from may be next to each other, and there an arrow from above would cover the other square.
    case "cell": return { x: l.fx + m.col * CELL + 4, y: l.fy + m.row * CELL + 4, w: CELL - 8, h: CELL - 8, arrow: alone ? (m.row ? "over" : "under") : "left" };
    case "bale": return { x: l.fx - 108, y: l.fy + m.row * CELL + 6, w: 98, h: CELL - 6, arrow: "right" };
    case "rank": return { ...bubbleAt(l, { kind: "bird", row: m.row, col: m.col }).buttons[m.n - 1], arrow: "" };
    case "early": return { x: l.early.x + 4, y: l.early.y + 4, w: l.early.w - 8, h: l.early.h - 8, arrow: "under" };
  }
}

/** What the player goes on to, worked out by whoever opened this: a night, as a rule. */
export interface Onward {
  label: string;
  line?: string;
  go(): void;
}

export function TutorialYard({ onward, onDone, onSkip, onExit }: {
  onward?: Onward;
  /** It has been played to the end. */
  onDone(): void;
  onSkip(): void;
  onExit(): void;
}) {
  const { w, h, top, sharp, size, at } = useYardCanvas();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layout = useMemo(() => makeLayout(w, h, TUTORIAL_FLOCK.length), [w, h]);
  const [t] = useState<Tutorial>(newTutorial);
  const [stage] = useState(() => new Stage());
  const [ui] = useState<Ui>(() => ({ flock: TUTORIAL_FLOCK, selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: fine(), hud: true, focus: null }));
  const [shown, setShown] = useState(() => ({ ask: askOf(t), lesson: 0 }));
  const [note, setNote] = useState("");
  /** Goes up with each tap that came to nothing, to make the ring jump. */
  const [missed, setMissed] = useState(0);
  const [keyed, setKeyed] = useState(false);
  const [over, setOver] = useState(false);
  const live = useRef({ onDone, over });
  live.current = { onDone, over };
  const held = useRef({ swiping: false, fromCard: false, x: 0, y: 0 });
  const quiet = useRef(0);

  useEffect(() => startMusic("barnyard"), []);
  useEffect(() => () => window.clearTimeout(quiet.current), []);

  useLayoutEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let backdrop: Backdrop | null = null;
    let raf = 0;
    let last: number | null = null;
    let owed = 0;
    let ending = 0;
    let key = "";
    let stale = true;
    const noises = cuePlayer();
    const sound = (now: number) => {
      if (!t.g.events.length) return;
      noises(stage.consume(t.g, layout), now);
      t.g.events.length = 0;
    };
    const frame = (now: number) => {
      const dt = last === null ? 0 : Math.min(100, now - last);
      last = now;
      // While the yard waits, the show goes on: the birds shuffle and the dust settles.
      owed += (dt * (paceOfTutorial(t) || 1) * HZ) / 1000;
      let n = Math.min(10, Math.floor(owed));
      owed -= Math.floor(owed);
      if (n > 0) stale = true;
      while (n-- > 0) {
        sound(now);
        const moving = paceOfTutorial(t) > 0;
        tutorialTick(t);
        sound(now);
        stage.step(moving);
        if (isOver(t) && ++ending === LINGER) {
          play("win");
          setOver(true);
          live.current.onDone();
        }
      }
      if (stale) {
        stale = false;
        backdrop ??= buildBackdrop(layout, TUTORIAL.time, sharp, undefined, false);
        ui.selected = t.hand;
        ui.focus = t.focus && { kind: "bird", ...t.focus };
        stage.draw(ctx, t.g, layout, ui, backdrop, sharp);
        const next = { ask: askOf(t), lesson: lessonOf(t) };
        const k = JSON.stringify(next);
        if (k !== key) {
          key = k;
          setShown(next);
        }
      }
      // Once the sheet is up there is nothing left to move.
      raf = live.current.over ? 0 : requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [layout, sharp]);

  if (import.meta.env.DEV) (window as unknown as { lesson: unknown }).lesson = { t, layout: { ...layout, top } };

  /** Says what a tap came to. One that did something needs no words. */
  const hear = (a: Answer, card?: (typeof TUTORIAL_FLOCK)[number]) => {
    window.clearTimeout(quiet.current);
    setNote(a.say ?? "");
    if (a.say) quiet.current = window.setTimeout(() => setNote(""), SAY);
    if (a.ok) return;
    setMissed((n) => n + 1);
    if (card) stage.refuse(card);
    if (a.say) play("guard");
  };
  const pick = (i: number): boolean => {
    const a = pickCardIn(t, TUTORIAL_FLOCK[i]);
    if (a.ok) play("tap");
    hear(a, TUTORIAL_FLOCK[i]);
    return a.ok && t.hand !== null;
  };
  const cell = (row: number, col: number) => {
    const was = t.focus;
    const a = tapCell(t, row, col);
    if (t.focus !== was) play("tap");
    hear(a);
  };

  /** Picks up any corn under a point. */
  const corn = (p: { x: number; y: number }, r: number) => pickUpIn(t, (p.x - layout.fx) / CELL, (p.y - layout.fy) / CELL + 0.06, r).ok;

  const onDown = (e: React.PointerEvent) => {
    unlockAudio();
    if (isOver(t) || e.button > 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = at(e, layout.u);
    ui.pointer = p;
    held.current = { swiping: false, fromCard: false, x: p.x, y: p.y };
    const card = layout.cards.findIndex((r) => inRect(r, p.x, p.y, 2));
    if (card >= 0) {
      if (pick(card)) held.current.fromCard = ui.dragging = true;
      return;
    }
    if (p.y < BAR_H) {
      if (inRect(layout.early, p.x, p.y, 4)) hear(sendIn(t));
      return;
    }
    if (isReading(t)) return hear(readOn(t));
    const f = t.focus && ({ kind: "bird", ...t.focus } as const);
    const button = f ? onButton(layout, f, p.x, p.y) : 0;
    if (button) return hear(promoteIn(t, button === 2 ? 2 : 1));
    if (f && onBubble(layout, f, p.x, p.y)) return;
    if (corn(p, 0.62)) {
      held.current.swiping = true;
      return hear({ ok: true });
    }
    const c = cellAt(layout, p.x, p.y);
    if (c) {
      // Nothing where the finger came down, but it may be on its way to some corn.
      held.current.swiping = !t.hand;
      return cell(c.row, c.col);
    }
    hear({ ok: false, say: baleAt(t.g, layout, p.x, p.y) >= 0 ? "Another bale can wait. Chickens first." : undefined });
  };

  const onMove = (e: React.PointerEvent) => {
    const p = at(e, layout.u);
    if (e.pointerType === "mouse" || e.buttons) ui.pointer = p;
    if (held.current.swiping && e.buttons > 0) corn(p, 0.55);
  };

  const onUp = (e: React.PointerEvent) => {
    const p = at(e, layout.u);
    if (held.current.fromCard && t.hand) {
      const c = cellAt(layout, p.x, p.y);
      if (c && Math.hypot(p.x - held.current.x, p.y - held.current.y) > 30) cell(c.row, c.col);
    }
    onLeave(e);
  };
  const onLeave = (e: React.PointerEvent) => {
    held.current.swiping = held.current.fromCard = ui.dragging = false;
    if (e.pointerType !== "mouse" || e.type !== "pointerup") ui.pointer = null;
  };

  // The keys a night has, and Enter for whatever the ring is round.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isOver(t)) return;
      const press = e.key === "Enter" || e.key === " ";
      if (press && e.target instanceof HTMLButtonElement) return;
      setKeyed(true);
      ui.keys = true;
      const key = e.key.toLowerCase();
      if (e.key === "Enter" && !e.repeat) {
        const { hand, focus } = t;
        const a = doIt(t);
        if (t.hand !== hand || t.focus !== focus) play("tap");
        hear(a);
      } else if (key === "1" || key === "2") pick(Number(key) - 1);
      else if (key === "escape") dropIn(t);
      else if (key === "u" || key === "i") {
        const c = ui.pointer && cellAt(layout, ui.pointer.x, ui.pointer.y);
        if (!t.focus && c && birdAt(t.g, c.row, c.col)) tapCell(t, c.row, c.col);
        hear(promoteIn(t, key === "i" ? 2 : 1));
      } else if (key === " " || key === "e") {
        hear(sendIn(t));
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [layout]);

  const { ask, lesson } = shown;
  const { u } = layout;
  // The tray past the cards is covered, as far as "Send them" once that is what the lesson is about.
  const cards = layout.cards[layout.cards.length - 1];
  const from = cards.x + cards.w + 8;
  const sending = lesson >= LESSONS - 1;
  const to = (sending ? layout.early.x : layout.speed.x) - 18;
  const skipTo = layout.pause.x + layout.pause.w;
  const px = (r: Rect) => ({ left: r.x * u, top: top + r.y * u, width: r.w * u, height: r.h * u });

  return (
    <div className="battle tutorial">
      <canvas
        ref={canvasRef}
        {...size}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onLeave}
        onPointerLeave={onLeave}
        onContextMenu={(e) => {
          e.preventDefault();
          if ((e.nativeEvent as PointerEvent).pointerType !== "touch") dropIn(t);
        }}
        aria-label="The tutorial: a yard of five lanes. Enter does whatever is being asked for."
      />

      {!over && ask.at.map((m, i) => {
        const s = spot(layout, m, ask.at.length === 1);
        return (
          <div key={`${m.k}${i}${"row" in m ? m.row : ""}-${missed}`} className={`point${s.round ? " round" : ""}${missed ? " again" : ""}`} style={px(s)} aria-hidden="true">
            {s.arrow && <svg className={`arrow ${s.arrow}`} viewBox="0 0 40 46" style={{ width: 52 * u, height: 60 * u }}><path d="M20 44 2 24h10V4q0-2 2-2h12q2 0 2 2v20h10z" /></svg>}
            {m.k === "sweep" && <i style={{ width: 40 * u, height: 40 * u }} />}
          </div>
        );
      })}

      <div className="tutor-tray" style={{ ...px({ x: from, y: 0, w: to - from, h: BAR_H - 5 }), fontSize: Math.min(27, 29 * u) }}>
        <Portrait bird="tom" size={Math.round(82 * u)} />
        <div className={note ? "tutor-says aside" : "tutor-says"}>
          <p role="status">{note || ask.say}</p>
          <div className="tutor-dots" role="img" aria-label={`Lesson ${Math.min(LESSONS, lesson + 1)} of ${LESSONS}`}>
            {Array.from({ length: LESSONS }, (_, i) => <span key={i} className={i < lesson ? "was" : i === lesson ? "now" : ""} />)}
            {keyed && ask.at.length > 0 && ask.at[0].k !== "bale" && <small>Enter does it for you</small>}
          </div>
        </div>
      </div>
      <div className="tutor-tray" style={{ ...px({ x: layout.speed.x, y: 0, w: skipTo - layout.speed.x + 4, h: BAR_H - 5 }), fontSize: Math.min(24, 28 * u) }}>
        {!over && <button className="ghost tutor-skip" onClick={onSkip}>Skip</button>}
      </div>

      {over && (
        <div className="sheet-wrap">
          <div className="sheet tutor-end" role="dialog" aria-label="Tutorial done">
            <p className="eyebrow">Tutorial done</p>
            <h2>Well done</h2>
            <p>Pick up every cob, and have a thrower in each lane a fox comes down. The rest you will meet a night at a time.</p>
            <div className="row">
              <button className="ghost" onClick={onExit}><Icon name="back" />Title</button>
              {onward && <button onClick={onward.go} autoFocus><Icon name="play" />{onward.label}{onward.line && `: ${onward.line}`}</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * The title's big button for someone who has yet to hold a night. If they have not played at all it leads with
 * the tutorial, and Night 1 is under it. If they have had a go at Night 1, it is the other way about.
 */
export function FirstPlay({ fresh, onTutorial, onNight }: { fresh: boolean; onTutorial(): void; onNight(): void }) {
  return (
    <div className="carry-on">
      <button className="big" onClick={fresh ? onTutorial : onNight}>
        <span><Icon name="play" />Play</span>
        <small>{fresh ? "Two-minute tutorial first" : `Night 1: ${LEVELS[0].name}`}</small>
      </button>
      <button className="aside" onClick={fresh ? onNight : onTutorial}>{fresh ? "Skip to Night 1" : "Play the tutorial"}</button>
    </div>
  );
}
