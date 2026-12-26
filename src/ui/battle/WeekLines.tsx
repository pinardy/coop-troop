import { DAY_NAMES, FLOCK, WEEK_NIGHTS, type FlockId, type Week } from "../../game";
import { Icon } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import { goldieOff, weekWork } from "./weekWords";
import "../../styles/week.css";

// A busy week, where it shows on the sheets before and after a night. The page it is picked on is in WeekPage.tsx.

/** Who has been picked, and what there is in Goldie's place if she has not. With two, `mine` is the hand of whoever is looking: the other's is shown further down. */
export function WeekBrief({ week: { tonight = [] }, mine = tonight }: { week: Week; mine?: readonly FlockId[] }) {
  return (
    <>
      <div className="coming" aria-label={`Working tonight: ${mine.map((k) => FLOCK[k].name).join(", ")}`}>
        <span>{mine === tonight ? "Tonight:" : "You take:"}</span>
        {mine.map((k) => <Portrait key={k} bird={k} size={36} />)}
      </div>
      {!tonight.includes("goldie") && <p className="fine ground">{goldieOff}</p>}
    </>
  );
}

/** The end of a week that has been held right through: every day of it, who did the last of the work, and who did the most. */
export function WeekDone({ week }: { week: Week }) {
  return (
    <div className="week-done">
      <ol aria-label={`All ${WEEK_NIGHTS} nights held`}>{DAY_NAMES.map((d) => <li key={d}><span>{d.slice(0, 3)}</span><Icon name="done" /></li>)}</ol>
      <p className="fine">{weekWork(week)} They may all sleep in now.</p>
    </div>
  );
}
