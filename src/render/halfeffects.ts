import type { RaiderId } from "../game/core/types";
import type { HalfNews } from "../game/raiders/halfway";
import { CREAM, CREAM_DEEP, STRAW } from "../palette";
import type { Cue } from "./cues";
import { raiderHeight } from "./figures/critters";
import { CLOD } from "./figures/limbs";
import type { Particles } from "./yard/particles";

// What is seen, called out and heard of a boss that is half beaten: see effects.ts, which has all the rest, and
// game/raiders/halfway.ts, which has what they do.

interface At {
  P: Particles;
  say(words: string): void;
  jolt(size: number): void;
  x: number;
  y: number;
}

/** What is said across the yard as each of them turns, and the noise it makes about it. */
const TURNS: Partial<Record<RaiderId, [line: string, cue: Cue]>> = {
  reynard: ["Reynard has an idea", "yip"],
  bruin: ["Bruin is hungry!", "wallop"],
  boreas: ["Boreas calls the winter in!", "growl"],
  tusker: ["Tusker wants a mud bath!", "snort"],
  stilts: ["Stilts has her eye on two!", "kraak"],
  percival: ["Percival wants a bigger audience!", "bell3"],
};

export function halfEffect({ what, kind }: { what: HalfNews; kind: RaiderId }, { P, say, jolt, x, y }: At): Cue | Cue[] | void {
  const top = y - raiderHeight(kind);
  const word = (s: string, color = STRAW) => P.word(x + 50, top - 18, s, color, 26);
  if (what === "turn") {
    for (let i = 0; i < 3; i++) P.ring(x + 60, y - 60, 70 + i * 48, i % 2 ? CREAM : STRAW, 0, 24 + i * 7);
    P.dust(x + 60, y, CREAM_DEEP, 12);
    P.stars(x + 50, top, STRAW, 8);
    jolt(6);
    const [line, cue] = TURNS[kind]!;
    say(line);
    return ["bell", cue];
  }
  // Something that was coming, and now is not.
  if (what === "foiled") {
    word(kind === "reynard" ? "Found out!" : "Spoilt!");
    P.stars(x + 40, top, STRAW, 8);
    return kind === "reynard" ? ["spotted", "yip"] : "dizzy";
  }
  switch (kind) {
    case "reynard":
      if (what === "sign") {
        word("Oh! My heart!", CREAM);
        return "dizzy";
      }
      if (what === "does") {
        P.thump(x + 60, y - 4, 50, CREAM_DEEP);
        return ["down", "thump"];
      }
      word("Much better", CREAM);
      return "yip";
    case "bruin":
      if (what === "sign") {
        word("Sniff, sniff", CREAM);
        return "rustle";
      }
      if (what !== "does") return;
      word("Munch, munch", CREAM);
      return "kernels";
    case "boreas":
      if (what !== "does") return;
      for (let i = 0; i < 4; i++) P.ring(x + 40, y - 90, 70 + i * 70, i % 2 ? "#a9dcef" : CREAM, -3, 26 + i * 7);
      word("Brrr!", "#cfe4f2");
      return "wind";
    case "tusker":
      P.shards(x + 80, y - 50, [CLOD.fill, CLOD.edge, CLOD.wet], what === "sign" ? 8 : 18, 6);
      if (what === "sign") return ["snort", "dirt"];
      if (what === "does") word("Caked in mud!", CREAM);
      return what === "does" ? "dirt" : "crack";
    case "stilts": return "spotted";
  }
}
