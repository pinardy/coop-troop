import type { GameEvent } from "../game/core/types";
import { COW } from "../game/nights/cow";
import { OWL } from "../game/nights/owl";
import { CREAM, CREAM_DEEP, STRAW } from "../palette";
import type { Cue } from "./cues";
import type { Show } from "./effects";

// What it looks and sounds like when a visitor does something: see effects.ts, which has the rest.

type At = Show & { x: number; y: number };
type Of<K extends GameEvent["type"]> = Extract<GameEvent, { type: K }>;

export function cowEffect(e: Of<"cow">, { P, x, y, say }: At): Cue | Cue[] | void {
  switch (e.what) {
    case "coming":
      say(`${COW} is at the hedge`);
      return "cowbell";
    case "in":
      return "moo";
    case "over":
      return "cowbell";
    case "home":
      P.word(x, y - 128, "Moo", CREAM, 24);
      return "moo";
    case "shooed":
      P.word(x, y - 128, "Moo!", STRAW, 28);
      P.dust(x - 40, y, CREAM_DEEP, 8);
      return "moo";
    case "munch":
      P.word(x, y - 116, "Munch", CREAM, 22);
      P.shards(x, y - 30, ["#f0c24f", "#7fb069"], 7, 4);
      return "munch";
    case "pat":
      P.dust(x, y - 46, CREAM, 4);
      return "pat";
    case "bump":
      P.word(x + 30, y - 128, "Bump!", STRAW, 26);
      P.stars(x + 20, y - 70, STRAW, 8);
      return "wallop";
  }
}

export function owlEffect(e: Of<"owl">, { P, x, y, say }: At): Cue | Cue[] | void {
  switch (e.what) {
    case "in":
      say(`${OWL} has come to her post`);
      return ["wings", "hoot"];
    case "near":
      say("Too close for her. Off she goes");
      P.feathers(x, y - 80, CREAM, 5);
      P.feathers(x, y - 80, "#d59a4e", 4);
      return ["screech", "wings"];
    case "big":
      P.feathers(x, y - 80, CREAM, 5);
      P.feathers(x, y - 80, "#d59a4e", 4);
      return ["screech", "wings"];
    case "stoop":
      return "wings";
    case "take":
      P.word(x + 30, y - 110, "Swoop!", CREAM, 26);
      P.dust(x + 30, y, CREAM_DEEP, 7);
      return "hoot";
  }
}
