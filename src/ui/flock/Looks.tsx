import { FLOCK, HER_NIGHTS, herOf, his, type FlockId } from "../../game";
import { play } from "../../audio/sounds";
import { Icon } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import "../../styles/looks.css";

// The look each of the flock wins by a night of her own: what it is called, putting it on, and being told of it. How they
// are drawn is in render/figures/looks.ts.

export const LOOK_NAMES: Readonly<Record<FlockId, string>> = {
  goldie: "Dungarees", henrietta: "Spotted neckerchief", tom: "Tartan waistcoat", shelly: "Painted egg", pepper: "Daredevil's cape", clover: "Bee costume",
  puddles: "Rubber ring", rusty: "Town crier's coat", pip: "Hand-me-down jumper", ziggy: "Leather jacket", duke: "Champion's belt", dot: "Lighthouse oilskin",
  ember: "Very long scarf", flo: "Matron's cape", maggie: "Tool belt", dolly: "Feather boa", olive: "Mirror on a stick", fidget: "Number one",
  brolly: "Pinstripes", minty: "Parlour pinny",
};

/** What is to be done for a look that has not been won. */
export const lookHow = (k: FlockId) => `Hold ${his(k) ? "his" : "her"} own night, “${HER_NIGHTS.find((l) => herOf(l) === k)!.name}”.`;

/** A look that a night has just won, whether it is on, and the way to put it on. */
export interface LookWon {
  kind: FlockId;
  on: boolean;
  onLook(on: boolean): void;
}

/** On the sheet at the end of the night. */
export function LookNews({ kind, on, onLook }: LookWon) {
  const { name } = FLOCK[kind];
  return (
    <div className="look-news">
      <Portrait bird={kind} look size={54} />
      <p><strong>A look of {his(kind) ? "his" : "her"} own: {LOOK_NAMES[kind].toLowerCase()}.</strong> {on ? `${name} has it on.` : "It is kept with the hats, in The flock."}</p>
      <button className="ghost" onClick={() => { play(on ? "tap" : "pick"); onLook(!on); }}><Icon name="hat" />{on ? "Take it off" : "Put it on"}</button>
    </div>
  );
}
