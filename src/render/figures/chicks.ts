import type { FlockDef, FlockId, Game } from "../../game/core/types";
import { CHICK_GROWN } from "../../game/birds/chicks";
import { FLOCK } from "../../game/birds/flock";
import { mixHex } from "./chicken";
import { dressed, lookOn, sameDress } from "./looks";

// A chick out of the nest is drawn as the grown one of her kind is, by the same hand, from a description of her as she is
// now: smaller, paler and rounder, with a big head and no comb to speak of. Each night she grows there is less of all that,
// until she is described just as any other. The rest of the drawing never asks how old anybody is.

/** Down is this yellow, and that much of it shows through on the day she hatches. */
const DOWN = "#ffe27a";
const YELLOW = 0.55;
/** How big she is then, on top of being built smaller: see `rigOf`. */
const SMALL = 0.86;

const kept = new Map<string, FlockDef>();

/** How to draw a chicken of a kind who has grown for `size` nights out of CHICK_GROWN, in her own look if she has it on. */
export function drawnAt(kind: FlockId, size: number = CHICK_GROWN, look = lookOn(kind)): FlockDef {
  const def = look ? dressed(kind) : FLOCK[kind];
  if (size >= CHICK_GROWN) return def;
  const key = `${kind}${size}${look}`;
  let out = kept.get(key);
  if (!out) {
    const young = 1 - size / CHICK_GROWN;
    const { colors: c, look } = def;
    const downy = (colour: string) => mixHex(colour, DOWN, young * YELLOW);
    out = {
      ...def, young, size: def.size * (1 - (1 - SMALL) * young),
      colors: { ...c, body: downy(c.body), belly: downy(c.belly), wing: downy(c.wing), tail: downy(c.tail) },
      look: { ...look, comb: size ? look.comb * (1 - young) : 0, wattle: look.wattle * (1 - young) ** 2, tail: look.tail === "none" || !size ? "none" : young > 0.4 ? "tuft" : look.tail },
    };
    sameDress(def, out);
    kept.set(key, out);
  }
  return out;
}

/** How a kind of chicken is to be drawn tonight. `pal` is for one of the other player's. */
export const drawnIn = (g: Pick<Game, "chicks">, kind: FlockId, pal = false): FlockDef => drawnAt(kind, g.chicks[kind]?.size, lookOn(kind, pal));
