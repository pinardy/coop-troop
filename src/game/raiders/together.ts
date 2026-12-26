import type { Bird, Game, GangNews, Raider } from "../core/types";
import { HZ, sec } from "../core/grid";
import { entryOf } from "../core/numbers";
import { ACTS, HOLE, HOWL, HUSH, LADDER, RIDER, isHowling, isRidden, isUp, overBy, partnerOf } from "./acts";
import { isBig, surface } from "./basics";

// How raiders who have arranged it between them go about it. Each act has something that breaks it up, and that matters
// more than how hard anybody hits.
//
//   A rider     a weasel up on a badger. She is a little behind his nose, so what is thrown finds him first and whatever
//               goes on past him finds her. Anything that shoves either of them has her off. When he drops she is down.
//   The ladder  two foxes, one at each end. Stood in front of a chicken they put it up, and then go over her one after
//               the other. If either is seen off before both are down it is dropped, and whoever was on it is back in front.
//   The hole    a fox under the grass behind a mole. He is up first. If he is seen off before she is out, it falls in.
//   The howl    a wolf who sits by the hedge, and has everybody near his lane hurrying until enough has been taken off him. Then he has only half the
//               heart for it.
//
// Whoever goes second has no turn of its own while it lasts, but for wearing off honey and being shoved about.

/** Where a raider's nose is once it has come up against somebody. */
const front = (b: Bird) => b.col + 0.9;
/** And where one that has gone over her is, clear of her behind her. The first of the two leaves room for the other. */
const beyond = (b: Bird, lead: boolean) => Math.max(0.1, b.col + (lead ? -0.25 : 0.12));

const tell = (g: Game, what: GangNews, r: Raider) => g.events.push({ type: "gang", what, act: r.with!.act, row: r.row, x: r.x });

/** The two of them have nothing more to do with each other. */
function untie(r: Raider, o: Raider | undefined) {
  delete r.with;
  if (o) delete o.with;
}

/** Whoever a raider has its nose up against. A Shelly who has dug in is not there to be seen. */
const upAgainst = (g: Game, r: Raider): Bird | undefined =>
  g.birds.filter((b) => b.row === r.row && b.hp > 0 && r.x - (b.col + 0.5) < 0.42 && r.x - (b.col + 0.5) > -0.35 && !(b.kind === "shelly" && b.armed))
    .sort((a, b) => b.col - a.col)[0];

/** One of them is being shoved back, or stands there blinking. */
export function putOff(g: Game, r: Raider) {
  const tie = r.with!;
  const o = partnerOf(g, r);
  if (tie.act === "rider") {
    // Down she comes, on whichever side he was not expecting.
    if (tie.t > 0) tell(g, "off", r);
    untie(r, o);
  } else if (tie.act === "ladder") {
    const on = tie.at !== undefined && g.birds.find((b) => b.id === tie.at);
    // It comes down with whoever was on it, and they have it to put up all over again.
    if (on && tie.lead && overBy(tie.t, true) > 0) r.x = front(on);
    if (tie.lead) startAgain(r);
  } else if (tie.act === "howl" && tie.sat !== undefined) {
    if (tie.t > 0) tell(g, "shush", r);
    tie.t = HUSH;
  }
}

const startAgain = (r: Raider) => {
  r.with!.t = 0;
  delete r.with!.at;
};

/** One tick of whatever a raider has arranged. Says whether that was the whole of its turn. */
export function gangStep(g: Game, r: Raider, stuck: number): boolean {
  const tie = r.with!;
  // Left on her own by something that saw to him without a word to anybody.
  if (!tie.lead && !partnerOf(g, r)) {
    delete r.with;
    if (r.under) surface(g, r);
    return false;
  }
  switch (tie.act) {
    case "rider": return !tie.lead && (isUp(r) || mounts(g, r, stuck));
    case "ladder": return !tie.lead || climbs(g, r);
    case "howl": return sits(g, r);
    case "hole":
      if (tie.lead && !r.under) tie.t++;
      return !tie.lead;
  }
}

/** She runs down the lane after a bear who has nobody on his back, and up she goes. */
function mounts(g: Game, r: Raider, stuck: number): boolean {
  const o = partnerOf(g, r)!;
  r.row = o.row;
  r.eating = false;
  const step = (RIDER.run * stuck) / HZ;
  r.x -= step;
  r.stride += step * 14;
  if (r.x > o.x + ACTS.rider.gap) return true;
  r.with!.t = o.with!.t = 1;
  tell(g, "up", r);
  return true;
}

/** Whoever has the front of the ladder. Until there is somebody to put it up against he walks like any other. */
function climbs(g: Game, r: Raider): boolean {
  const tie = r.with!;
  if (!tie.t) {
    const b = upAgainst(g, r);
    if (!b) return false;
    Object.assign(tie, { t: 1, at: b.id });
    r.eating = false;
    tell(g, "prop", r);
    return true;
  }
  const b = g.birds.find((o) => o.id === tie.at && o.row === r.row);
  if (!b) {
    // She has gone, one way or another. With nobody on it yet there is no harm done, and after that it is down for good.
    if (tie.t > LADDER.prop) dropped(g, r, partnerOf(g, r));
    else startAgain(r);
    return true;
  }
  tie.t++;
  const u = overBy(tie.t, true);
  if (tie.t === LADDER.prop + 1) tell(g, "over", r);
  if (u > 0) r.x = front(b) + (beyond(b, true) - front(b)) * u;
  r.stride += 0.12;
  return true;
}

/** The ladder is down, and whoever is left of the two is on foot. */
function dropped(g: Game, r: Raider, o: Raider | undefined) {
  tell(g, "drop", r);
  untie(r, o);
}

/** A wolf, on his way to where he sits or sat there already. */
function sits(g: Game, r: Raider): boolean {
  const tie = r.with!;
  if (tie.sat === undefined) {
    if (r.x > HOWL.at) return false;
    Object.assign(tie, { sat: 0, at: r.hp });
    tell(g, "sit", r);
  }
  r.eating = false;
  tie.sat!++;
  tie.t++;
  // Nobody sings to an empty yard for long, nor with somebody stood in front of him to eat.
  const alone = tie.sat! > sec(HOWL.least) && !g.queue.length && g.raiders.every((o) => o === r || o.hp <= 0 || o.with?.act === "howl");
  const enough = tie.at! - r.hp >= HOWL.takes;
  if (enough || tie.sat! > sec(HOWL.most) || alone || upAgainst(g, r)) {
    tell(g, "rise", r);
    if (enough) r.hp = Math.ceil(r.hp * HOWL.heart);
    delete r.with;
    return true;
  }
  if (tie.t === HOWL.breath) tell(g, "howl", r);
  if (isHowling(r)) for (const o of g.raiders) if (hears(r, o)) o.keen = Math.max(o.keen ?? 0, HOWL.rings);
  return true;
}

/** Whether somebody would hurry for him: anybody but a boss or another like him, in his lane or one beside it. */
export const hears = (r: Raider, o: Raider) => o !== r && o.hp > 0 && !isBig(o) && o.with?.act !== "howl" && Math.abs(o.row - r.row) <= HOWL.lanes;

/** Once they have all moved, whoever goes where another goes is put there. Whatever has taken the first of a pair into another lane has taken both. */
export function keepTogether(g: Game) {
  for (const r of g.raiders) {
    const tie = r.with;
    if (!tie?.lead || !tie.id) continue;
    const o = partnerOf(g, r);
    if (!o) {
      delete r.with;
      continue;
    }
    if (r.hp <= 0 || o.hp <= 0) continue;
    if (tie.act === "rider" && isRidden(r)) Object.assign(o, { row: r.row, x: r.x + ACTS.rider.gap, eating: false });
    else if (tie.act === "ladder") inStep(g, r, o);
    else if (tie.act === "hole") inTheHole(g, r, o);
  }
}

/** The one behind on a ladder. What slows or shoves one of them does the same to the other, since neither will let go. */
function inStep(g: Game, r: Raider, o: Raider) {
  const tie = r.with!;
  for (const k of ["slow", "thick", "push", "daze"] as const) r[k] = o[k] = Math.max(r[k], o[k]);
  const was = o.x;
  Object.assign(o, { row: r.row, eating: false });
  Object.assign(o.with!, { t: tie.t, at: tie.at });
  if (tie.at === undefined) delete o.with!.at;
  const b = tie.t > LADDER.prop ? g.birds.find((a) => a.id === tie.at) : undefined;
  if (!b) {
    o.x = r.x + ACTS.ladder.gap;
    o.stride += Math.abs(o.x - was) * 14;
    return;
  }
  const u = overBy(tie.t, false), from = front(b) + ACTS.ladder.gap;
  // He comes up to the foot of it while the first is on his way over.
  const foot = from + (front(b) - from) * Math.min(1, (tie.t - LADDER.prop) / LADDER.after);
  o.x = u > 0 ? front(b) + (beyond(b, false) - front(b)) * u : foot;
  o.stride += 0.12;
  // Both down on the other side, and nobody goes back for it.
  if (u < 1) return;
  tell(g, "left", o);
  untie(r, o);
}

/** The fox behind a mole. Something may have had either of them up already. */
function inTheHole(g: Game, r: Raider, o: Raider) {
  if (!o.under) return untie(r, o);
  if (r.under) Object.assign(o, { row: r.row, x: r.x + ACTS.hole.gap });
  else if (r.with!.t >= sec(HOLE.after)) {
    surface(g, o);
    tell(g, "out", o);
    untie(r, o);
  }
}

/** One of a pair has been seen off, and this is what the other does about it. */
export function parted(g: Game, r: Raider) {
  const o = partnerOf(g, r);
  if (!o || o.hp <= 0 || !o.with) return;
  const { act, t } = r.with!;
  if (act === "rider" && !r.with!.lead) delete o.with;
  else if (act === "rider") hopsDown(g, r, o, t > 0);
  else if (act === "ladder") {
    const b = o.with.lead || t > LADDER.prop ? g.birds.find((a) => a.id === o.with!.at) : undefined;
    // Whoever was on it is back where it was put up.
    if (b && overBy(t, o.with.lead) > 0) o.x = front(b);
    o.daze = Math.max(o.daze, sec(LADDER.dropped));
    dropped(g, o, undefined);
  } else if (act === "hole" && o.under) {
    // He was holding it up. She goes back the way they came, and has the whole lane to walk again.
    tell(g, "cavein", r);
    Object.assign(o, { under: false, x: entryOf(g.level) });
    delete o.with;
  }
}

/** He is down, and she is not going to stay and look at him: over whoever stopped him, unless that is Tom, and off. */
function hopsDown(g: Game, r: Raider, o: Raider, up: boolean) {
  if (!up) return void delete o.with;
  const b = upAgainst(g, r);
  const over = b && b.kind !== "tom";
  if (over) Object.assign(o, { x: Math.max(0.1, b.col - RIDER.over) });
  else o.x = r.x;
  tell(g, over ? "vault" : "hop", o);
  delete o.with;
}
