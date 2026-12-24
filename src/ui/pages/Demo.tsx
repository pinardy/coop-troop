import { useEffect, useRef } from "react";
import { FLOCK_ORDER, HZ, LEVELS, botStep, isCold, isHarvestYard, newGame, pickLoadout, step, type FlockId, type Game } from "../../game";
import { buildBackdrop } from "../../render/yard/field";
import { makeLayout } from "../../render/layout";
import { Stage, type Ui } from "../../render/scene";
import { useStage } from "../common/stage";

const UI: Ui = { flock: [], selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: false, focus: null };

/** A night a minute and a half in, with a yard already built. */
function underWay(): { g: Game; cards: FlockId[] } {
  const level = LEVELS[3 + Math.floor(Math.random() * 4)];
  const cards = pickLoadout(FLOCK_ORDER, level);
  const g = newGame(level, (Math.random() * 1e9) | 0);
  for (let i = 0; i < 90 * HZ && g.status === "playing"; i++) {
    botStep(g, cards);
    step(g);
  }
  return { g, cards };
}

/** The yard playing itself, behind the title: a night partway through, held by the stand-in player. */
export function Demo() {
  const { w, h } = useStage();
  const ref = useRef<HTMLCanvasElement>(null);
  const sharp = Math.min(2, window.devicePixelRatio || 1);
  /** The night, which goes on as it was in a window that has changed its size. */
  const night = useRef<ReturnType<typeof underWay>>(null!);
  useEffect(() => {
    night.current = underWay();
  }, []);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    const layout = makeLayout(Math.max(1, w), Math.max(1, h), 0);
    let stage = new Stage();
    let { g, cards } = night.current;
    const paint = () => buildBackdrop(layout, g.level.time, sharp, g.level.terrain, false, isCold(g.level), isHarvestYard(g.level));
    let backdrop = paint();
    let raf = 0;
    let last = performance.now();
    let owed = 0;
    let rest = 0;
    let stale = true;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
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
        } else if (++rest > 240) {
          rest = 0;
          ({ g, cards } = night.current = underWay());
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
