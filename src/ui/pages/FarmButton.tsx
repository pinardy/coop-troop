import { PERK_ORDER } from "../../game";
import { Icon } from "../common/Icon";
import { canBuild, inBarn, type Save } from "../save/save";
import "../../styles/farm.css";

/** The way to the farm, for the head of the Nights page. It says what is in the barn once there is enough of it to build something. */
export function FarmButton({ save, onOpen }: { save: Save; onOpen(): void }) {
  const can = PERK_ORDER.some((id) => canBuild(save, id));
  return (
    <button className="chip farm-chip" onClick={onOpen}>
      <Icon name="farm" />Farm{can && <span className="farm-dot" aria-label={`, ${inBarn(save)} corn to build with`}>{inBarn(save)}</span>}
    </button>
  );
}
