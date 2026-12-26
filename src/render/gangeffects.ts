import type { ActId, GangNews } from "../game/core/types";
import { CREAM, CREAM_DEEP, STRAW } from "../palette";
import type { Cue } from "./cues";
import type { Particles } from "./yard/particles";

// What is seen, called out and heard as raiders who have arranged something get on with it, or have it broken up: see
// effects.ts, which has all the rest, and game/raiders/together.ts, which has what they do.

interface At {
  P: Particles;
  x: number;
  y: number;
}

const WOOD = ["#c08a4c", "#e0b06a", "#8a5a34"];
const EARTH = ["#7a5233", "#96703f", "#5a3b22"];

export function gangEffect({ what, act }: { what: GangNews; act: ActId }, { P, x, y }: At): Cue | Cue[] | void {
  const word = (s: string, color = CREAM, up = 104) => P.word(x + 40, y - up, s, color, 25);
  switch (what) {
    // Whatever the player has broken up is in yellow, and what they get away with is not.
    case "off":
      word("Off she comes!", STRAW);
      P.stars(x + 40, y - 70, STRAW, 8);
      P.dust(x + 60, y, CREAM_DEEP, 8);
      return ["squeak", "dizzy"];
    case "hop":
      word("Down she gets");
      P.dust(x + 30, y, CREAM_DEEP, 6);
      return "squeak";
    case "vault":
      word("Over she goes!");
      P.dust(x + 20, y, CREAM_DEEP, 8);
      return ["squeak", "land"];
    case "up":
      word("Up she gets!", CREAM, 150);
      P.dust(x + 40, y, CREAM_DEEP, 5);
      return "yip";
    case "prop":
      word("Up with the ladder!", CREAM, 142);
      return ["clank", "yip"];
    case "over":
      word("Over they go!", CREAM, 142);
      return "yip";
    case "left":
      P.shards(x + 60, y - 40, WOOD, 8, 4);
      P.dust(x + 60, y, CREAM_DEEP, 5);
      return "land";
    case "drop":
      word("Dropped it!", STRAW);
      P.shards(x + 40, y - 40, WOOD, 16, 6);
      P.stars(x + 40, y - 50, STRAW, 6);
      return ["crack", "clank"];
    case "sit": return "growl";
    case "howl":
      word("Aroooo!", CREAM, 128);
      return "howl";
    case "shush":
      word("Shushed!", STRAW);
      P.stars(x + 30, y - 90, STRAW, 6);
      return "dizzy";
    case "rise":
      word("All right, all right", STRAW);
      P.dust(x + 60, y, CREAM_DEEP, 8);
      return "growl";
    case "out":
      word("Room for one more!");
      P.shards(x + 34, y - 14, EARTH, 12, 5);
      return ["dirt", "yip"];
    case "cavein":
      word("It fell in on her!", STRAW);
      P.shards(x + 34, y - 10, EARTH, 14, 4);
      P.thump(x + 34, y - 2, 42, act === "hole" ? EARTH[0] : CREAM_DEEP);
      return ["dirt", "thump"];
  }
}
