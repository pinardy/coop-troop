import type { Game, Level } from "../core/types";
import { ownRules } from "../core/grid";
import { fork, next } from "../core/rng";
import { ROAD, SPECIALS } from "./levels";
import { COW, type Cow } from "./cow";
import { cowStep, newCow } from "./graze";
import { OWL, hasPost, newOwl, owlStep, type Owl } from "./owl";

// Somebody who comes by and is on nobody's side: a cow, or an owl. Neither can be hurt, neither counts for winning or
// losing, and neither does anyone a favour on purpose. They are there to be worked round, and made use of.
//
// One comes now and then to a night that has been held before, as the weather and the pedlar do, and never with both of those.
// She is spoken of before the night begins, and can be turned away. What a cow is in the way of is in cow.ts, what
// she does with herself in graze.ts, and the owl is in owl.ts.

export type VisitorId = "cow" | "owl";
export const VISITOR_ORDER: readonly VisitorId[] = ["cow", "owl"];
export type Visitor = Cow | Owl;

export const VISITORS: Record<VisitorId, { name: string; who: string; line: string; long: string }> = {
  cow: {
    name: COW, who: "a cow",
    line: `${COW} the cow may wander in. Nothing on foot and nothing you throw gets past her. She follows corn left on the grass, and goes home for a dog or a goose.`,
    long: "Nothing on foot and nothing thrown gets past her, but boots and hawks go over and moles go under. She never treads on a chicken. Corn left lying near her brings her along and keeps her longer. Fern or Mildred can send her home.",
  },
  owl: {
    name: OWL, who: "an owl",
    line: `${OWL} the owl has her eye on a post. Keep its square and the four beside it free, and she takes a raider now and then.`,
    long: "She comes to her post once its square and the four beside it are free. From there she carries off a small raider now and then. A chicken too near sends her off for a while, and so does a boss.",
  },
};

/** Of the nights that have been held, how many somebody drops by on. */
const SHARE = 1 / 4;
/** Which of the things worked out from the clock a night was opened at this is. */
const CHANCE = 0x6d6f6f;

/**
 * Who might come by on a night: the cow by day and at dusk, the owl at dusk and by night. Nobody on the first three nights, nor in a
 * yard that is dealt, timed, somebody's own, part of a run, a puzzle or without end, nor where there are rules enough
 * already. The cow keeps off lanes that cross, where raiders change over behind her back.
 */
export function visitorKinds(l: Level): VisitorId[] {
  if (l.belt || l.leg || l.draft || l.way || l.daily || l.given || l.own || l.versus || l.rush || l.endless || l.eggs || l.den || l.stand || l.rival || l.showdown || ownRules(l)) return [];
  if (!l.sandbox && !((ROAD.some((o) => o.id === l.id) && l.id > 3) || SPECIALS.some((o) => o.id === l.id))) return [];
  return VISITOR_ORDER.filter((id) => (id === "cow" ? l.time !== "night" && !l.terrain?.cross : l.time !== "day" && hasPost(l)));
}

export const readVisitor = (x: unknown): VisitorId | undefined => VISITOR_ORDER.find((id) => id === x);

/** The same night with somebody dropping by. One she would not come to is as it was, and so is one that has weather and the pedlar already. */
export const visited = (level: Level, id: VisitorId | undefined): Level =>
  id && !(level.weather && level.pedlar) && visitorKinds(level).includes(id) ? { ...level, visitor: id } : level;

/** Who drops by this time on a night that has been held, if anyone. `seed` is anything that is not the same every time. */
export function visitorFor(level: Level, seed: number): VisitorId | undefined {
  const box = { seed: fork(seed, CHANCE) };
  const kinds = visitorKinds(level);
  return next(box) < SHARE ? kinds[Math.floor(next(box) * kinds.length)] : undefined;
}

export const newVisitor = (level: Level, seed: number): Visitor => (level.visitor === "cow" ? newCow(level, seed) : newOwl(level, seed));

/** Once a tick, before anybody moves. */
export function visitorStep(g: Game) {
  const v = g.visitor!;
  if (v.id === "cow") cowStep(g, v);
  else owlStep(g, v);
}

/** All there is to say of her as numbers, for two devices to compare. */
export const visitorSum = (v: Visitor): number[] =>
  v.id === "cow" ? [v.seed / 64, v.calls, v.wave, v.t, v.at.length, v.row, v.x, v.stay, v.bite, +v.quick] : [v.seed / 64, v.row * 9 + v.col, v.at.length, v.t, v.cd, v.prey, v.had];
