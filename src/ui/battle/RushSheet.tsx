import { ROUNDS, RUSH, clockWords } from "../../game";
import "../../styles/rush.css";

// What the sheets of a boss rush have that no other night's do: the rounds and the rules before it, and the clock after.

export function RushBrief({ best, far, pair }: { best: number; far: number; pair: boolean }) {
  return (
    <>
      <ol className="rounds">{ROUNDS.map((r) => <li key={r.name}>{r.name}</li>)}</ol>
      <p className="fine ground">
        Each round sets out once the last is seen off, or after {RUSH.gap} seconds. The clock starts with the first, and stops while you are
        paused.{pair && " For two, twice the crowd comes with them, and all three bosses come at the end."}
      </p>
      {best > 0
        ? <p className="fine">{pair ? "Your best for two" : "Your best"}: {clockWords(best, true)}.</p>
        : far > 0 && <p className="fine">{pair ? "Your best for two" : "Your best"}: {far} of {ROUNDS.length} rounds seen off.</p>}
    </>
  );
}

/** The time it was won in, marked if there has been none better. */
export function RushClock({ time, best }: { time: number; best: number }) {
  return <p className={!best || time < best ? "rush-clock best" : "rush-clock"} aria-label={`Won in ${clockWords(time, true)}`}>{clockWords(time, true)}</p>;
}
