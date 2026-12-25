import type { Game, Raider } from "../game/core/types";
import { bendOf } from "../game/nights/crossing";
import { HZ, PADDOCK, isFar } from "../game/core/grid";
import { rolling } from "../game/core/ground";
import { charging, gettingUpSpeed } from "../game/raiders/basics";
import { hopTo, inWater } from "../game/raiders/spring";
import { isMending } from "../game/raiders/tricks";
import { isHidden } from "../game/raiders/winter";
import { CREAM_DEEP, STRAW } from "../palette";
import type { Cue } from "./cues";
import { SOIL, WATER } from "./effects";
import { CELL, standX, standY, type Layout } from "./layout";
import type { Particles } from "./yard/particles";

// What can be seen and heard of the yard that is no event of the engine's: earth off a raider's feet as it goes, and the
// sign each of the ones with a trick gives before doing it. What does come as an event is in effects.ts.

/** Shows it for this tick, and returns the sounds. `unseen` is kept from one to the next: the stoats nobody could see, so that the moment one is spotted is noticed. */
export function signs(g: Game, l: Layout, P: Particles, unseen: Set<number>): Cue[] {
  const cues: Cue[] = [];
  // With a hedge at either end this is asked of each by itself.
  const raiders = l.far ? g.raiders.filter((r) => isFar(r.row) === !!l.turned) : g.raiders;
  const snow = g.level.cold ? "#f4f9fd" : CREAM_DEEP;
  /** Where one is, on whatever way across the yard its lane takes. */
  const at = (r: Raider) => ({ x: l.fx + r.x * CELL, y: standY(l, r.row) + bendOf(g.level.terrain, r) * CELL });
  for (const r of raiders) if ((r.slip || r.skid) && g.tick % 4 === 0) P.dust(l.fx + r.x * CELL + 50, standY(l, r.row), "#e6f7ff", 2);
  for (const r of raiders) if (r.kind === "reynard" && r.windup === 1) {
    // Down on his belly: a scuff of earth, to turn an eye that way.
    P.dust(l.fx + r.x * CELL + 90, standY(l, r.row), SOIL, 5);
    cues.push("dirt");
  }
  for (const r of raiders) {
    const { x, y } = at(r);
    if (isHidden(g, r)) unseen.add(r.id);
    else if (unseen.delete(r.id) && r.hp > 0) {
      P.word(x + 40, y - 56, "!", STRAW, 34);
      cues.push("spotted");
    }
    if (r.kind === "sledge" && !r.eating && r.push <= 0 && r.daze <= 0) {
      if (gettingUpSpeed(r) === 1) cues.push("runners");
      if (gettingUpSpeed(r) === 0 && g.tick % 7 === 0) P.dust(x + 118, y, snow, 2);
    }
    if (r.kind === "boreas" && r.windup === 1) {
      P.dust(x + 60, y, snow, 6);
      cues.push("growl");
    }
  }
  for (const r of raiders) if (r.kind === "tusker" && r.hp > 0) {
    // He starts to paw the ground, throws up earth while he does, and more of it as he runs.
    const { x, y } = at(r);
    if (r.windup === 1) cues.push("snort");
    if (r.windup > 0 && r.windup % 26 === 13) P.dust(x + 90, y, SOIL, 5);
    if (charging(r) && g.tick % 2 === 0) P.dust(x + 150, y, SOIL, 3);
  }
  for (const r of raiders) {
    // Stilts draws her neck back, and a toad draws itself in when there is somebody it means to go over.
    if (r.wade && r.windup === 1) cues.push("kraak");
    if (r.kind === "toad" && r.windup === 1 && hopTo(g, r).over === "bird") cues.push("croak");
    // A goat puts its head down, and Percival shakes his tail out. It throws up a feather or two.
    if (r.kind === "goat" && r.windup === 1) cues.push("bleat");
    if (r.kind === "goat" && r.windup > 0 && r.windup % 22 === 11) P.dust(at(r).x + 30, at(r).y, SOIL, 3);
    if (r.kind === "percival" && r.windup === 1) cues.push("rattle");
    if (r.kind === "percival" && r.windup % 30 === 29) P.feathers(at(r).x + 110, at(r).y - 60, "#2f9b52", 2, 1.2);
    // A lizard goes flat out.
    if (r.kind === "lizard" && r.roar > 0 && g.tick % 4 === 0) P.dust(at(r).x + 60, at(r).y, CREAM_DEEP, 2);
    // An otter comes up for air.
    if (r.kind === "otter" && r.shift === 1 && r.x > 0.5 && inWater(g, r.row)) P.drops(at(r).x + 20, at(r).y - 14, WATER, 4);
  }
  for (const r of raiders) if (isMending(r) && (g.tick + r.id * 7) % 16 === 0) {
    const { x, y } = at(r);
    P.mending(x + 60, y - 26, 1);
  }
  if (g.barrow && rolling(g) && g.tick % 5 === 0) P.dust(standX(l, g.barrow.col), l.fy + g.barrow.at * CELL + 86, CREAM_DEEP, 2);
  if (g.gate?.t && g.gate.t % HZ === 0) {
    // It rattles once a second until it goes, and louder at the end.
    P.dust(l.fx + 9.2 * CELL, standY(l, PADDOCK), CREAM_DEEP, 2);
    cues.push(g.gate.t <= 3 * HZ ? "bell" : "clank");
  }
  return cues;
}
