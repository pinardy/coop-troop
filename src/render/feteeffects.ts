import type { GameEvent } from "../game/core/types";
import { STAR, SUN } from "../game/nights/fete";
import { COLS } from "../game/core/grid";
import { BARN, CARROT, CREAM, CREAM_DEEP, STRAW } from "../palette";
import type { Cue } from "./cues";
import type { Show } from "./effects";
import { CELL } from "./layout";
import { RIBBONS } from "./yard/feteprops";
import { lively } from "./yard/snow";

// What it looks and sounds like when something of the day's happens, on a night that comes round with the calendar: see
// effects.ts, which has the rest.

type At = Show & { x: number; y: number };
type Of<K extends GameEvent["type"]> = Extract<GameEvent, { type: K }>;

const SNOW = ["#fbfdff", "#dbe8f2", "#fbfdff"] as const;
const BATTER = ["#f0c878", "#c67f34"] as const;
const PAINT = ["#f28fa8", "#7fc4e2", "#f3d469", "#9fd08a"] as const;

/** An egg or a pancake has been picked up. */
export function treatTaken(e: Of<"collect">, { l, P, x, y }: Pick<At, "l" | "P" | "x" | "y">): Cue | Cue[] | void {
  // It says for itself that it has gone up.
  if (e.treat === "rocket") return;
  const egg = e.treat === "egg";
  // A gold one has a golden cob in it, and no corn.
  const gold = egg && !e.value;
  P.shards(x, y - 6, egg ? PAINT : BATTER, 8, 4);
  P.ring(x, y - 6, 40, CREAM);
  P.word(Math.max(l.fx + 40, x), y - 40, gold ? "Gold!" : `+${e.value}`, STRAW, 26);
  if (gold) P.stars(x, y - 10, STRAW, 9);
  return egg ? (gold ? ["crack", "tada"] : "crack") : "crate";
}

export function feteEffect(e: Of<"fete">, { g, l, P, x, y, say, jolt }: At): Cue | Cue[] | void {
  switch (e.what) {
    case "built":
      P.dust(x, y - 12, "#f4f9fd", 9);
      P.ring(x, y - 40, 44, CREAM);
      return e.row ? undefined : "gift";
    case "crunch":
      P.shards(x + 16, y - 46, SNOW, 5, 4);
      return "munch";
    case "knocked":
      P.dust(x, y - 20, "#f4f9fd", 14);
      P.shards(x, y - 40, SNOW, 16, 6);
      // Off goes his nose.
      P.shards(x + 10, y - 76, [CARROT], 2, 7);
      P.word(x, y - 96, "Flump!", CREAM, 28);
      return ["thump", "dirt"];
    case "flop":
      P.dust(x, y, CREAM_DEEP, 5);
      return "pat";
    case "munch":
      P.shards(x + 14, y - 16, BATTER, 4, 3);
      return "munch";
    case "eaten":
      P.word(x, y - 88, "Yum", CREAM, 24);
      return;
    case "stale":
      return P.dust(x, y - 8, CREAM_DEEP, 4);
    case "peep":
      return P.dust(x, y, "#8fd56b", 4);
    case "missed":
      return P.dust(x, y, "#8fd56b", 4);
    case "pinched":
      P.word(x, y - 84, "Pinched!", STRAW, 24);
      return "yip";
    case "soon":
      say("The band is tuning up");
      return "whistle";
    case "swap":
      if (e.row < 0) {
        jolt(3);
        return ["tada", "round"];
      }
      P.stars(x + 20, y - 40, RIBBONS[Math.floor(x) % RIBBONS.length], 5);
      return P.dust(x + 20, y, CREAM_DEEP, 5);
    case "light":
      if (g.fete!.n === 1) say(`The sun moves every ${SUN.every} seconds`);
      P.stars(l.fx + COLS * CELL - 20, y - 40, STRAW, 8);
      return "moon";
    case "mark":
      return "spotted";
    case "wish":
      P.boom(x, y - 40, 44, STRAW, false);
      P.stars(x, y - 60, STRAW, 14);
      P.word(x, y - 118, e.n ? "Kept for later" : "Wish!", STRAW, 28);
      return "super";
    case "fizzle":
      P.boom(x, y - 14, 66, "#ffd86a", false);
      P.stars(x, y - 30, CREAM, 10);
      P.word(x, y - 70, `+${STAR.pays}`, STRAW, 26);
      jolt(3);
      return "boom";
    case "husk":
      P.shards(x, y - 40, [STRAW, "#7fb069", "#c9b05a"], 9, 4);
      P.word(Math.max(l.fx + 40, x), y - 92, `+${e.n}`, STRAW, 26);
      return "rustle";
    case "through":
      P.word(x + 20, y - 104, "Whooo", CREAM, 26);
      return "howl";
    case "unsheet":
      // Off it comes, and is left behind on the grass.
      P.feathers(x + 40, y - 40, "#f3f1fa", 9);
      P.dust(x + 40, y, "#f3f1fa", 6);
      return "swish";
    case "left":
      P.dust(x, y, "#b98a5a", 5);
      return "fizz";
    case "rocket":
      return whoosh(x, y, l.fx + COLS * CELL, P, jolt);
  }
}

/** All the way up the lane, in as many colours as there are, and one good bang at the end. */
function whoosh(x: number, y: number, end: number, P: At["P"], jolt: At["jolt"]): Cue[] {
  const colors = [STRAW, "#e5563f", "#6fc3e8", CREAM, "#8fd06f"];
  for (let i = 0, at = x; at < end - 60; at += 110, i++) {
    if (lively()) P.stars(at, y - 46 - (i % 2) * 14, colors[i % colors.length], 6);
    P.dust(at, y - 40, "#8d857c", 2);
  }
  P.boom(Math.max(x + 60, end - 90), y - 44, 62, STRAW, false);
  P.stars(end - 90, y - 60, BARN, 9);
  P.stars(end - 60, y - 40, STRAW, 9);
  P.word(x, y - 92, "Whoosh!", STRAW, 28);
  jolt(5);
  return ["fizz", "bigBoom"];
}
