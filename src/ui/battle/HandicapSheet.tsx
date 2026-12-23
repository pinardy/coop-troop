import { HANDICAPS, handicapPoints, type HandicapId } from "../../game";
import { Icon } from "../common/Icon";
import "../../styles/handicaps.css";

// Handicaps, as the sheets before and after a night show them: the button that opens them, the sheet they are
// chosen on, and the lines that say which are on and what holding the night with them was worth.

/** The sign for handicap points, wherever they are shown. */
export const HANDICAP_SIGN = "✚";

/** The button on the sheet before a night. It says what is on, or the best there has been. */
export function HandicapChip({ on, best, onOpen }: { on: readonly HandicapId[]; best: number; onOpen(): void }) {
  const points = handicapPoints(on);
  return (
    <button className={on.length ? "chip handicap-chip on" : "chip handicap-chip"} aria-haspopup="dialog" aria-label={`Handicaps: ${on.length ? `${on.length} on, worth ${points}` : "none on"}`} onClick={onOpen}>
      <span aria-hidden="true">{HANDICAP_SIGN}</span> Handicaps{on.length ? `: ${points}` : best ? `, best ${best}` : ""}
    </button>
  );
}

/** Which are on, in a line. Nothing at all with none. */
export function HandicapLine({ on = [] }: { on?: readonly HandicapId[] }) {
  if (!on.length) return null;
  return <p className="fine ground handicap-line"><span aria-hidden="true">{HANDICAP_SIGN}</span> {handicapPoints(on)} in handicaps: {on.map((id) => HANDICAPS[id].name).join(", ")}.</p>;
}

/** On the sheet for a night that was held with some on. */
export function HandicapsHeld({ points, best }: { points: number; best: number }) {
  if (!points) return null;
  const beside = points > best ? (best ? `, up from ${best}` : "") : points === best ? ", as before" : `. Your best here is ${best}`;
  return <p className="handicap-held"><span aria-hidden="true">{HANDICAP_SIGN}</span> Held with {points} in handicaps{beside}.</p>;
}

export function HandicapSheet({ on, open, best, onToggle, onDone }: {
  on: readonly HandicapId[];
  /** Those this night takes. */
  open: readonly HandicapId[];
  best: number;
  onToggle(id: HandicapId): void;
  onDone(): void;
}) {
  const most = handicapPoints(open);
  return (
    <div className="sheet-wrap">
      <div className="sheet handicaps" role="dialog" aria-label="Handicaps">
        <h2>Handicaps</h2>
        <p className="fine">Take on as many as you like. Hold the night and they score, and the most you have held it for is kept.</p>
        <div className="handicap-grid">
          {open.map((id) => {
            const { name, line, points } = HANDICAPS[id];
            const is = on.includes(id);
            return (
              <button key={id} className={is ? "handicap on" : "handicap"} aria-pressed={is} onClick={() => onToggle(id)}>
                <strong>{name}<span aria-label={`worth ${points}`}>{HANDICAP_SIGN} {points}</span></strong>
                <small>{line}</small>
              </button>
            );
          })}
        </div>
        <div className="row handicap-foot">
          <p className="fine" role="status">{HANDICAP_SIGN} {handicapPoints(on)} of {most} on{best ? ` · best here ${best}` : ""}</p>
          <button onClick={onDone} autoFocus><Icon name="done" />Done</button>
        </div>
      </div>
    </div>
  );
}
