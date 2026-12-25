import { DIFFICULTIES, DIFFICULTY_NAMES, type Difficulty, type Level } from "../../game";
import type { Medals } from "../save/save";
import "../../styles/difficulty.css";

// Easy, Normal and Hard, as the sheets before and after a night show them, and the medal there is for each.

const METAL: Record<Difficulty, string> = { easy: "Bronze", normal: "Silver", hard: "Gold" };

/** One medal: bright once it has been won, and only its rim before that. */
export const Medal = ({ of, won }: { of: Difficulty; won: boolean }) => <i className={won ? `medal ${of} won` : `medal ${of}`} aria-hidden="true" />;

/** All three for a night, small, in the order bronze, silver, gold. */
export function MedalRow({ medals }: { medals: Medals }) {
  const won = DIFFICULTIES.filter((d) => medals[d]);
  const words = won.length ? `Medals: ${won.map((d) => `${METAL[d].toLowerCase()} for ${DIFFICULTY_NAMES[d]}`).join(", ")}` : "No medals yet";
  return <span className="medals" role="img" title={words} aria-label={words}>{DIFFICULTIES.map((d) => <Medal key={d} of={d} won={medals[d]} />)}</span>;
}

/** What there is to choose from before a night, each with its medal. */
export function DifficultyPick({ on, medals, which = DIFFICULTIES, onPick }: {
  on: Difficulty;
  /** A night that comes round with the calendar has none. */
  medals?: Medals;
  /** Those there are to pick from. */
  which?: readonly Difficulty[];
  onPick(d: Difficulty): void;
}) {
  return (
    <div className="difficulty" role="group" aria-label="Difficulty">
      {which.map((d) => (
        <button
          key={d} className={d === on ? "chip on" : "chip"} aria-pressed={d === on}
          aria-label={`${DIFFICULTY_NAMES[d]}${medals?.[d] ? `, held, ${METAL[d].toLowerCase()} medal won` : ""}`} onClick={() => onPick(d)}
        >
          {medals && <Medal of={d} won={medals[d]} />}{DIFFICULTY_NAMES[d]}
        </button>
      ))}
    </div>
  );
}

/** What is different about a night on Easy or on Hard, before it starts. */
export function DifficultyLine({ level, hard }: { level: Level; hard: boolean }) {
  if (level.easy)
    return <p className="fine ground">Easy: {level.belt ? "the belt is quicker" : "more corn, cheaper cards"}, and the first bale spent in each lane is put back. It earns one star at most.</p>;
  if (!hard) return null;
  return <p className="fine ground">
    Hard: no
    bales, {level.belt ? "a slower belt" : "dearer cards"}, and raids that start smaller but grow bigger and tougher.
    The first raider through ends the night.
  </p>;
}

/** On the sheet for a night that has just won a medal. */
export const MedalNews = ({ of }: { of: Difficulty }) => <p className="medal-news"><Medal of={of} won />{METAL[of]} medal, for holding it on {DIFFICULTY_NAMES[of]}.</p>;
