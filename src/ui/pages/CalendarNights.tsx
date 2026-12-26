import { useRef } from "react";
import { CALENDAR, dayWords, nextNight, nightOn, untilWords, type Day, type Level } from "../../game";
import { PICTURE_H, paintFete } from "../../render/yard/fetepicture";
import { sharpness, usePainted } from "../common/Picture";
import { Stars } from "../common/Stars";
import type { Save } from "../save/save";
import "../../styles/calendar.css";

// The nights that come round with the calendar, at the top of the Special tab: the one that is on, large, then whichever
// have been held before, and a line on what comes next. There is no list of the ones that are shut.

/** What is in the yard, as wide as its card. */
export function FetePicture({ level }: { level: Level }) {
  const ref = useRef<HTMLCanvasElement>(null);
  usePainted(ref, [level.id], (canvas, w, h) => {
    const sharp = sharpness();
    canvas.width = Math.round(w * sharp);
    canvas.height = Math.round(h * sharp);
    const k = (h * sharp) / PICTURE_H;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(k, k);
    paintFete(ctx, level.fete!, level.time, (w * sharp) / k);
  });
  return <canvas ref={ref} className="fete-picture" aria-hidden="true" />;
}

export function CalendarNights({ save, today, onPick }: { save: Save; today: Day; onPick(id: number): void }) {
  const on = nightOn(today);
  const next = nextNight(today);
  const before = CALENDAR.filter((l) => save.dates[l.id] && l.id !== on?.level.id);
  const stars = on && (save.dates[on.level.id] ?? 0);
  return (
    <section className="calendar" aria-label="By the calendar">
      <h3 className="specials-head">By the calendar</h3>
      {on && (
        <button className="fete-now" onClick={() => onPick(on.level.id)}>
          <FetePicture level={on.level} />
          <span className="fete-words">
            <span className="fete-name">{on.level.name}{!!stars && <Stars n={stars} />}</span>
            <span className="fete-line">{on.level.line}</span>
            <span className="fete-until">{untilWords(today, on.to)}{stars ? "" : ". Hold it, and it is yours to go back to."}</span>
          </span>
        </button>
      )}
      {before.length > 0 && (
        <div className="fetes-held">
          {before.map((l) => (
            <button key={l.id} className="fete-held" onClick={() => onPick(l.id)}>
              <FetePicture level={l} />
              <span>{l.name}</span>
              <Stars n={save.dates[l.id]!} />
            </button>
          ))}
        </div>
      )}
      <p className="fete-next">Next: {next.level.name}, from {dayWords(next.from)}.</p>
    </section>
  );
}
