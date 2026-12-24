import { HANDICAPS, handicapPoints, type HandicapId } from "../../game";
import "../../styles/handicaps.css";

// Handicaps, as the sheets before and after a night show them: what they are
// chosen on, and the lines that say which are on and what holding the night with them was worth.

/** The sign for handicap points, wherever they are shown. */
export const HANDICAP_SIGN = "✚";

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

/** The handicaps a night takes, to be turned on and off. */
export function HandicapChoice({ on, open, best, onToggle }: {
  on: readonly HandicapId[];
  /** Those this night takes. */
  open: readonly HandicapId[];
  best: number;
  onToggle(id: HandicapId): void;
}) {
  return (
    <>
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
      <p className="fine" role="status">{HANDICAP_SIGN} {handicapPoints(on)} of {handicapPoints(open)} on{best ? ` · best here ${best}` : ""}</p>
    </>
  );
}
