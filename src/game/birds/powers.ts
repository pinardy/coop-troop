import type { Bird, FlockId, Game, Raider } from "../core/types";
import { BOOT_REACH, USED_TO, CLEAR_TICKS, THROWS, RALLY_TICKS } from "../core/numbers";
import { credit } from "../core/doings";
import { seesTo } from "../core/sight";
import { modsFor } from "../core/stats";
import { birdAt, inBarrow, rolling } from "../core/ground";
import { dropCorn } from "../core/corn";
import { loose, wake } from "../core/yard";
import { COLS, HZ, NOWHERE, colsOf, isLane, lanesOf, sec } from "../core/grid";
import { fogOf } from "../nights/vane";
import { isStill } from "../puzzles/stand";
import { usedPower } from "../together/team";
import { RAIDERS } from "../raiders/raiders";
import { isHidden } from "../raiders/winter";
import { headsUp, lostInCorn } from "../nights/harvest";
import { SPARKS, burn } from "./ember";
import { pressing, takeCover } from "./brolly";
import { onTheHouse, thirstyBy } from "./minty";
import { charm, charmed, pullOff, rounds, tinned, wardOf } from "./helpers";
import { keenly } from "./traits";
import { workOf } from "./chicks";
import { isPast, overThere } from "./olive";
import { mayAt } from "../nights/duo";
import { NEW_TUNE, hasSecond } from "./upgrades";

// Powers. A promoted chicken has one, whichever way she was promoted, and it goes off when she is tapped. Each is
// a small relation of what a golden cob does for her: about a sixth on top of what she would do in the time it
// takes to come back, so that a good moment for it matters more than using it the instant it is there.

export interface Power {
  name: string;
  /** What it does, in a sentence. */
  line: string;
  /** Seconds before she can do it again. */
  every: number;
}

/** Everyone who can be promoted is here, and nobody else. */
export const POWERS: Partial<Record<FlockId, Power>> = {
  goldie: { name: "Lucky scratch", line: "A cob of corn, at once.", every: 60 },
  henrietta: { name: "Half a dozen", line: "Six big eggs down her lane, one after another.", every: 40 },
  tom: { name: "Stand firm", line: "Nothing can hurt him for four seconds.", every: 45 },
  clover: { name: "Spilt honey", line: "Honey on every raider in her lane and the lanes either side.", every: 45 },
  puddles: { name: "Big skimmer", line: "One heavy stone down her lane, skipping all the way.", every: 40 },
  rusty: { name: "Yard crow", line: "One crow, heard down every lane and right to the hedge.", every: 60 },
  pip: { name: "All together", line: "Four eggs down her lane and four down each lane beside it.", every: 40 },
  ziggy: { name: "Long quill", line: "One great quill through every raider in the lane.", every: 40 },
  duke: { name: "Boot sale", line: "Three boots, on the three raiders nearest the henhouse.", every: 45 },
  dot: { name: "Dust cloud", line: "Clears the fog from three lanes, and stops or brings down whoever is in them.", every: 40 },
  ember: { name: "Shower of sparks", line: "Sparks on every raider in her lane and the lanes either side.", every: 45 },
  flo: { name: "Doing her rounds", line: "A big mend for everyone in her lane and the lanes either side.", every: 45 },
  maggie: { name: "Clean sweep", line: "Every bucket out of three lanes, and six nails down her own.", every: 45 },
  dolly: { name: "Coo-ee!", line: "Every raider on foot in the lanes beside hers comes over, and trips.", every: 45 },
  olive: { name: "Mind your heads", line: "A great olive back down her lane and the lanes either side, through everything.", every: 40 },
  fidget: { name: "Once round the yard", line: "Two big eggs down every lane, and she can be sent off again at once.", every: 45 },
  brolly: { name: "Everybody under", line: "Nothing can hurt her or anyone in the squares round her for three seconds.", every: 45 },
  minty: { name: "On the house", line: "Raiders on foot in her lane and the ones beside stop for a glass, had one or not.", every: 45 },
};

/** The power a bird has now, if she has one. */
export const powerOf = (b: Bird): Power | undefined => (b.rank ? POWERS[b.kind] : undefined);
/** In a yard it goes by her trait too, and by how much there is of her. */
const coolsFor = (kind: FlockId, g?: Game) => sec((POWERS[kind]?.every ?? 0) * (g ? keenly(g, kind) / workOf(g, kind) : 1));
/** How long one just promoted waits for her first: half of what she will wait between them. */
export const firstPower = (kind: FlockId, g?: Game) => Math.round(coolsFor(kind, g) / 2);
/** How far along she is to the next, from 0 to 1. */
export const powerUp = (b: Bird, g?: Game) => 1 - Math.min(1, b.power / Math.max(1, coolsFor(b.kind, g)));

/** Those who throw one after another: how many throws, how hard, and ticks between them. */
const VOLLEY: Partial<Record<FlockId, { n: number; dmg: number }>> = { henrietta: { n: 6, dmg: 35 }, pip: { n: 4, dmg: 28 }, maggie: { n: 6, dmg: 25 }, fidget: { n: 2, dmg: 28 } };
const GAP = 6;
const STONE = 120;
const QUILL = 110;
const BOOT = 100;
const GREAT_OLIVE = 110;
const BOOTS = 3;
/** A power's crow, in squares and seconds, before how much of it gets through and how often they have heard one. */
const PUSH = 1.6;
const DAZE = 1.5;
/** How long a cloud of dust stops a raider for, in seconds. */
const DUST = 1.2;
/** How long spilt honey lasts, and for how long nothing hurts Tom, in ticks. */
const SPILT = 7 * HZ;
const FIRM = 4 * HZ;
/** Any further out than this and a raider is still in the hedge. */
const onGrass = (g: Game) => colsOf(g.level) + 0.4;

const about = (g: Game, b: Bird) => [b.row, b.row - 1, b.row + 1].filter((r) => isLane(g.level, r));
/** Whose go down every lane, or hers and the two beside it. */
const downs = (g: Game, b: Bird) => (b.kind === "pip" ? about(g, b) : b.kind === "fidget" ? lanesOf(g.level) : [b.row]);
/** Raiders on the grass in some lanes, on the wing or on foot, and not underground. */
const inLanes = (g: Game, rows: readonly number[]) => g.raiders.filter((r) => rows.includes(r.row) && r.hp > 0 && !r.under && r.x < onGrass(g));
const noPie = (r: Raider) => r.kind !== "magpie";

/** Who a bird's power would do something to just now. She does not waste it on nobody. */
function marks(g: Game, b: Bird): Raider[] {
  switch (b.kind) {
    case "tom": return inLanes(g, [b.row]).filter((r) => noPie(r) && r.x > b.col && r.x < b.col + 3);
    case "clover":
    case "ember": return inLanes(g, about(g, b)).filter(noPie);
    // He is heard under the ground and in the fog, and by magpies too.
    case "rusty": return g.raiders.filter((r) => r.hp > 0 && r.x < onGrass(g));
    case "dot": return g.raiders.filter((r) => r.hp > 0 && Math.abs(r.row - b.row) <= 1 && r.x < onGrass(g));
    // Out of the fog, or he would be throwing at nothing he could see.
    case "duke": return inLanes(g, lanesOf(g.level))
      .filter((r) => noPie(r) && r.x <= seesTo(g, r.row, b.col, false, true) && !isHidden(g, r) && !lostInCorn(g, r)).sort((x, y) => x.x - y.x).slice(0, BOOTS);
    case "dolly": return charmed(g, b);
    case "flo": return [];
    case "brolly": return pressing(g, b);
    case "minty": return thirstyBy(g, b);
    case "olive": return g.raiders.filter((r) => (Math.abs(r.row - b.row) <= 1 && isPast(g, r, b.col)) || overThere(g, r, b.row, 1));
    default: return inLanes(g, downs(g, b)).filter((r) => r.x > b.col + 0.15 && r.x <= seesTo(g, r.row, b.col) && !isHidden(g, r) && !lostInCorn(g, r));
  }
}

/** Those a Maggie's power would pull a bucket off. */
const buckets = (g: Game, b: Bird) => (b.kind === "maggie" ? tinned(g, b, COLS) : []);
/** Whether there is anything for her to do. Flo's and Goldie's have nothing to do with raiders. */
const called = (g: Game, b: Bird) => b.kind === "goldie" || (b.kind === "flo" ? wardOf(g, b) : [...marks(g, b), ...buckets(g, b)]).length > 0;

/** Why a bird cannot use her power, or "" when she can. */
export function whyNotPower(g: Game, b: Bird): "" | "over" | "none" | "still" | "rolling" | "busy" | "wait" | "nobody" {
  if (g.status !== "playing" || b.hp <= 0 || g.nests || !mayAt(g, b.row, b.col)) return "over";
  if (!powerOf(b)) return "none";
  // Nobody gets ahead in a last stand by waiting to say go.
  if (isStill(g)) return "still";
  if (b.power > 0) return "wait";
  if (rolling(g) && inBarrow(g) === b) return "rolling";
  if (b.fury > 0 || b.proof > 0) return "busy";
  return called(g, b) ? "" : "nobody";
}

/** Has the bird on a square use her power. */
export function doPower(g: Game, row: number, col: number): boolean {
  const b = birdAt(g, row, col);
  if (!b || whyNotPower(g, b)) return false;
  const on = marks(g, b);
  b.power = coolsFor(b.kind, g);
  b.act = 0;
  g.events.push({ type: "power", row, col, kind: b.kind });
  switch (b.kind) {
    case "goldie":
      dropCorn(g, b.col + 0.5, b.row + 0.35, b.row + 0.72, 0.3 / HZ, -2.4 / HZ, b);
      break;
    case "tom":
      b.proof = FIRM;
      break;
    case "clover":
      for (const r of on) {
        if (r.slow <= 0) credit(g, b, "helped");
        r.slow = Math.max(r.slow, SPILT);
        if (b.rank === 2) r.thick = Math.max(r.thick, SPILT);
      }
      break;
    case "puddles":
      loose(g, b, STONE, b.row, { skips: 9 });
      break;
    case "ziggy":
      loose(g, b, QUILL, b.row, { bust: b.rank === 2 });
      break;
    case "duke":
      on.forEach((r, i) => {
        // One after another, each to where its raider will have got to.
        const dur = sec(0.8 + i * 0.15);
        const walks = r.eating || r.daze > 0 ? 0 : (RAIDERS[r.kind].speed * (r.slow > 0 ? 0.5 : 1) * dur) / HZ;
        const from = b.col + 0.6;
        loose(g, b, BOOT, r.row, { x: from, lob: { from, to: r.x - 0.1 - walks, t: 0, dur }, reach: BOOT_REACH + modsFor(g, "duke", b).reach });
      });
      break;
    case "rusty":
      credit(g, b, "helped", on.length);
      for (const r of on) {
        if (r.kind === "magpie") r.fleeing = true;
        // They get used to this one as they do to any other, or a yard full of Rustys would hold them still.
        else wake(g, r, PUSH, DAZE, RAIDERS[r.kind].give * Math.pow(hasSecond(g, "rusty") ? NEW_TUNE : USED_TO, r.heard++));
      }
      if (b.rank === 2) for (const o of g.birds) if (Math.abs(o.row - b.row) <= 1 && THROWS[o.kind]) o.rally = RALLY_TICKS;
      g.events.push({ type: "crow", row, col });
      lift(g, lanesOf(g.level));
      break;
    case "dot":
      for (const r of on) {
        if (r.kind === "magpie") r.fleeing = true;
        else wake(g, r, 0, DUST);
      }
      lift(g, about(g, b));
      break;
    case "ember":
      burn(g, b, on, SPARKS);
      break;
    case "flo":
      rounds(g, b);
      break;
    case "maggie":
      for (const r of buckets(g, b)) pullOff(g, b, r);
      break;
    case "dolly":
      charm(g, b);
      break;
    case "olive":
      for (const r of about(g, b)) loose(g, b, GREAT_OLIVE, r, { back: true, skips: 9, keep: 1 });
      break;
    case "fidget":
      b.legs = 0;
      break;
    case "brolly":
      takeCover(g, b);
      break;
    case "minty":
      onTheHouse(g, b, on);
      break;
    // Henrietta, Pip, Maggie and Fidget throw theirs one at a time: see powerStep.
  }
  usedPower(g, b);
  return true;
}

/** Takes the fog off some lanes for as long as a crow does, and shows who is in the tall corn. */
function lift(g: Game, rows: readonly number[]) {
  headsUp(g, rows);
  if (fogOf(g) >= NOWHERE) return;
  for (const r of rows) g.clear[r] = Math.max(g.clear[r], CLEAR_TICKS);
  g.events.push({ type: "clear", rows: [...rows] });
}

/** One tick of a promoted bird's wait, and of the throws from a power still going off, which are counted from when it began. */
export function powerStep(g: Game, b: Bird) {
  if (b.power <= 0 || isStill(g)) return;
  b.power--;
  const volley = VOLLEY[b.kind];
  const since = coolsFor(b.kind, g) - b.power;
  if (volley && since <= volley.n * GAP && since % GAP === 0) {
    b.act = 0;
    for (const row of downs(g, b)) loose(g, b, volley.dmg, row);
  }
  if (!b.power) g.events.push({ type: "powerUp", row: b.row, col: b.col });
}
