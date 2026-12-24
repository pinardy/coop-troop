import type { AimNews } from "../game/nights/aims";
import type { Game } from "../game/core/types";
import { BASKETS_SPARE } from "../game/nights/basket";
import { CHICKS, CHICKS_NEEDED } from "../game/nights/chickline";
import { LAMP_LOW } from "../game/nights/lamp";
import { BARN, CREAM, CREAM_DEEP, STRAW, STRAW_DEEP } from "../palette";
import type { Cue } from "./cues";
import type { Particles } from "./yard/particles";

// What is seen, called out and heard of the aim of a night: see effects.ts, which has all the rest.

interface At {
  g: Game;
  P: Particles;
  say(words: string): void;
  x: number;
  y: number;
}

const COUNT = ["None", "One", "Two", "Three", "Four", "Five", "Six"];

export function aimEffect(what: AimNews, { g, P, say, x, y }: At): Cue | Cue[] | void {
  const a = g.aim!;
  switch (what) {
    case "post":
      P.dust(x - 60, y, CREAM_DEEP, 5);
      return "swish";
    case "chickWaits":
      if (a.kind === "chicks") say(a.sent === 0 ? "A chick wants to come home!" : a.sent === CHICKS - 1 ? "The last chick!" : "Another chick!");
      return "cheep";
    case "chickOff": return "squeak";
    case "chickHome":
      P.stars(x + 20, y - 40, STRAW, 7);
      P.word(x + 40, y - 60, "Home!", CREAM, 28);
      if (a.kind === "chicks" && a.home === CHICKS) say("All six home!");
      return ["cheep", "gift"];
    case "chickLost":
      P.feathers(x, y - 24, "#ffe27a", 10);
      if (a.kind === "chicks") say(CHICKS - a.lost < CHICKS_NEEDED ? "Too few left" : "A chick is lost");
      return "down";
    case "oil":
      P.ring(x, y - 50, 60, STRAW);
      P.stars(x, y - 60, STRAW, 6);
      return "catch";
    case "knock":
      P.drops(x + 14, y - 40, STRAW_DEEP, 4);
      return "clank";
    case "dims":
      say(a.kind === "lantern" && a.low < LAMP_LOW ? "The lantern is nearly out!" : "The lantern is half empty");
      return "bell";
    case "drawn": return;
    case "basketOut":
      say("Stop, thief!");
      P.dust(x, y, CREAM_DEEP, 7);
      return "whistle";
    case "basketDown":
      P.dust(x, y, CREAM_DEEP, 8);
      P.word(x, y - 86, "Tap it!", STRAW, 28);
      return "land";
    case "basketUp":
      P.word(x, y - 96, "Mine!", "#ffb09c", 26);
      return "yip";
    case "basketHome":
      P.stars(x, y - 40, STRAW, 9);
      P.word(x, y - 70, "Home!", CREAM, 28);
      return "gift";
    case "basketLost": case "eggsCold":
      if (what === "eggsCold") P.ring(x, y - 24, 46, BARN);
      if (a.kind === "basket") say(what === "eggsCold" ? "Those eggs went cold" : a.lost >= BASKETS_SPARE ? "The last we could spare" : `${COUNT[a.lost]} basket${a.lost > 1 ? "s" : ""} gone!`);
      return "dizzy";
  }
}
