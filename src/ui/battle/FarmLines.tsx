import type { Level } from "../../game";
import { Icon } from "../common/Icon";
import type { FarmHere } from "../save/save";
import "../../styles/farm.css";

// The farm, as the sheets before and after a night speak of it.

/** Why what has been built is no use tonight, for someone who has built something. Where it is of use there is nothing to say. */
export function FarmOff({ farm: { built, off }, level }: { farm: FarmHere; level: Level }) {
  if (!built || level.farm) return null;
  const why = level.hard && !level.eggs ? "on Hard" : level.handicaps ? "with handicaps on" : "here";
  return <p className="fine ground">{off && why === "here" ? "The farm is switched off." : `The farm does not count ${why}.`}</p>;
}

/** Corn that has gone into the barn, and what is in it now. */
export function BarnNews({ corn, all }: { corn?: number; all?: number }) {
  if (!corn) return null;
  return <p className="barn-news"><Icon name="corn" /> {corn} corn into the barn{all !== undefined && all > corn ? `, which has ${all} now` : ""}.</p>;
}
