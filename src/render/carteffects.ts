import type { GameEvent } from "../game/core/types";
import { COLS } from "../game/core/grid";
import { CREAM, CREAM_DEEP, STRAW } from "../palette";
import type { Cue } from "./cues";
import type { Show } from "./effects";
import { CELL } from "./layout";
import { lively } from "./yard/snow";

// What it looks and sounds like when the road brings something, on the nights the henhouse is on a cart: see effects.ts,
// which has the rest.

type At = Show & { x: number; y: number };
type Of<K extends GameEvent["type"]> = Extract<GameEvent, { type: K }>;

const LEAVES = ["#5fa24f", "#3f7d43", "#5a3b22"] as const;
const STONES = ["#c0b6a6", "#978d7f", "#6f675d"] as const;
/** Times a small thing is put into words before the picture can speak for itself. */
const TELLS = 3;

export function cartEffect(e: Of<"cart">, { l, P, x, y, jolt }: At): Cue | Cue[] | void {
  const word = (s: string, color: string = CREAM, up = 96, size = 25) => P.word(Math.max(l.fx + 46, Math.min(l.fx + COLS * CELL - 40, x)), y - up, s, color, size);
  const told = (e.n ?? 0) <= TELLS;
  switch (e.what) {
    case "soon": return "roll";
    case "on":
      if (lively()) for (const dx of [-40, -140]) P.dust(l.fx + dx, l.fy + l.rows * CELL + 22, CREAM_DEEP, 3);
      return "clank";
    case "afloat":
      P.drops(x, y - 6, "#7dbfd8", 7);
      if (told) word("Afloat");
      return "splash";
    case "bogged":
      P.shards(x, y - 4, ["#80593a", "#5f4228"], 5, 3);
      if (told) word("Half speed");
      return "dirt";
    case "up":
      P.dust(x, y, CREAM_DEEP, 4);
      if (told) word("Up she goes", CREAM, 128);
      return "flap";
    case "duck":
      if (told) word("Ducked", CREAM, 78);
      return "swish";
    case "caught":
      P.shards(x, y - 40, LEAVES, 6, 4);
      if (told) word("In the hedge", CREAM, 118);
      return "rustle";
    case "swept":
      P.feathers(x, y - 40, CREAM, 14, 4);
      P.shards(x, y - 60, LEAVES, 8, 5);
      word("Swept off!", STRAW, 104, 28);
      jolt(4);
      return ["swish", "down"];
    case "snap":
      P.shards(x, y - 70, LEAVES, 16, 7);
      word("Crack!", STRAW, 112, 28);
      jolt(3);
      return "crack";
    case "climb": return P.dust(x, y, CREAM_DEEP, 3);
    case "over": return P.dust(x - 10, y, CREAM_DEEP, 3);
    case "flat":
      // One of those was a hedge.
      P.shards(x, y - 24, e.n ? LEAVES : STONES, 16, 7);
      P.dust(x, y, CREAM_DEEP, 8);
      jolt(6);
      return "thump";
    case "bonk":
      P.shards(x, y - 70, LEAVES, 8, 5);
      P.stars(x, y - 80, STRAW, 5);
      word("Bonk", CREAM, 104);
      return "wallop";
    case "gap": return;
    case "thud": return P.shards(x, y - 46, LEAVES, 3, 3);
  }
}
