import { useEffect, useRef } from "react";
import { FLOCK_ORDER, HZ, LEVELS, botStep, isCold, isHarvestYard, isSpringYard, isSummerYard, newGame, pickLoadout, step, type FlockId, type Game } from "../../game";
import { buildBackdrop } from "../../render/yard/field";
import { makeLayout } from "../../render/layout";
import { Stage, type Ui } from "../../render/scene";
import { useStage } from "../common/stage";

const UI: Ui = { flock: [], selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: false, focus: null };

interface Night {
  g: Game;
  cards: FlockId[];
  /** How many ticks of it are still to be played before it is shown, or 0. */
  early: number;
}

/** A night that will be a minute and a half in, with a yard already built, once it has been caught up. */
function someNight(): Night {
  const level = LEVELS[3 + Math.floor(Math.random() * 4)];
  return { g: newGame(level, (Math.random() * 1e9) | 0), cards: pickLoadout(FLOCK_ORDER, level), early: 90 * HZ };
}

/** Plays a night on towards where it is shown from, for a few milliseconds and no longer: all of it at once would hold up the menu. Says whether it is there. */
function catchUp(n: Night, ms = 6): boolean {
  const until = performance.now() + ms;
  while (n.early > 0 && n.g.status === "playing") {
    for (let i = 0; i < 20 && n.early > 0 && n.g.status === "playing"; i++, n.early--) {
      botStep(n.g, n.cards);
      step(n.g);
    }
    if (performance.now() > until) return false;
  }
  // Lost before it got that far, it is there all the same.
  n.early = 0;
  return true;
}

/** The yard playing itself, behind the title: a night partway through, held by the stand-in player. */
export function Demo() {
  const { w, h } = useStage();
  const ref = useRef<HTMLCanvasElement>(null);
  const sharp = Math.min(2, window.devicePixelRatio || 1);
  /** The night, which goes on as it was in a window that has changed its size. */
  const night = useRef<Night>(null!);
  useEffect(() => {
    night.current = someNight();
  }, []);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    const layout = makeLayout(Math.max(1, w), Math.max(1, h), 0);
    let stage = new Stage();
    let { g, cards } = night.current;
    const paint = () => buildBackdrop(layout, g.level.time, sharp, g.level.terrain, false, isCold(g.level), isHarvestYard(g.level), isSpringYard(g.level), isSummerYard(g.level));
    let backdrop = paint();
    let raf = 0;
    let last = performance.now();
    let owed = 0;
    let rest = 0;
    let stale = true;
    /** The night after this one, which is got ready while this one is over. */
    let next: Night | null = null;
    // The grass is there from the start, and the birds as soon as they can be.
    ctx.drawImage(backdrop.back, 0, 0);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!catchUp(night.current)) {
        last = now;
        return;
      }
      if (next) catchUp(next);
      owed += (Math.min(100, now - last) * HZ) / 1000;
      last = now;
      let n = Math.min(6, Math.floor(owed));
      owed -= Math.floor(owed);
      if (n > 0) stale = true;
      while (n-- > 0) {
        if (g.status === "playing") {
          botStep(g, cards, { dog: true });
          step(g);
          stage.consume(g, layout);
        } else if (++rest === 1) next = someNight();
        else if (rest > 240 && next && !next.early) {
          rest = 0;
          ({ g, cards } = night.current = next);
          next = null;
          stage = new Stage();
          backdrop = paint();
        }
        stage.step(g.status === "playing");
      }
      // Many screens refresh faster than the game ticks: the same picture need not be drawn twice.
      if (!stale) return;
      stale = false;
      stage.draw(ctx, g, layout, UI, backdrop, sharp);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [w, h, sharp]);
  return <canvas ref={ref} className="demo" width={Math.max(1, Math.round(w * sharp))} height={Math.max(1, Math.round(h * sharp))} style={{ width: w, height: h }} aria-hidden="true" />;
}
