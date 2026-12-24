import { ROUNDS, RUSH, RUSH_ID, clockWords } from "../../game";
import { Icon } from "../common/Icon";
import type { Save } from "../save/save";
import "../../styles/rush.css";

/** The boss rush on the Nights page: a row to itself, whatever grid it is put in. */
export function RushTile({ save: { rush }, onPick }: { save: Save; onPick(id: number): void }) {
  return (
    <button className="night night-special rush" onClick={() => onPick(RUSH_ID)}>
      <span className="night-no"><Icon name="rush" /></span>
      <span className="night-name">{RUSH.name}</span>
      <span className="night-foot">
        <span>One boss after another, against the clock.</span>
        {rush.rounds > 0 && <span>{rush.time ? `Best: ${clockWords(rush.time, true)}` : `Best: ${rush.rounds} of ${ROUNDS.length} rounds`}</span>}
      </span>
    </button>
  );
}
