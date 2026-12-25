import type { Bird, Game, Raider, Spawn } from "../core/types";
import { COLS, HZ, colsOf, isLane, lanesOf, rowsOf, sec } from "../core/grid";
import { HEADS_UP, headsUp } from "./harvest";
import { RAIDERS } from "../raiders/raiders";
import { CLEAR_TICKS, SHELLY_DIG, THROWS } from "../core/numbers";
import { credit, spoil } from "../core/doings";
import { BLAZE, BONFIRE, burn } from "../birds/ember";
import { cloudburst } from "../birds/brolly";
import { gardenParty } from "../birds/minty";
import { coolAll } from "./heat";
import { charm, matron, pullOff, tinned } from "../birds/helpers";
import { birdAt, groundFor } from "../core/ground";
import { dropCorn } from "../core/corn";
import { hurt, loose, settle, wake } from "../core/yard";
import { goldAt } from "./plan";
import { mayAt } from "./duo";

// Golden cobs. One raider in every third wave has one on it, and a chicken given one does one big thing,
// once: her signature shot from Cluck & Cover, or as near as a yard allows.

/** How long one lies on the grass, in ticks: longer than corn does. */
export const GOLD_LIES = 25 * HZ;

export const GOLDEN_NAME: Record<Bird["kind"], string> = {
  goldie: "Golden goose", henrietta: "Sunday brunch", tom: "Barn door", shelly: "Shell scatter", pepper: "", clover: "Honey flood",
  puddles: "Duck and drake", rusty: "Wake-up call", pip: "Chirp chain", ziggy: "Quill volley", duke: "Hayloft drop", dot: "Dust devil", ember: "Bonfire",
  flo: "Matron's orders", maggie: "Scrap heap", dolly: "Belle of the ball", olive: "The whole jar", fidget: "Egg and spoon race", brolly: "Cloudburst",
  minty: "Garden party",
};
export const GOLDEN_LINE: Record<Bird["kind"], string> = {
  goldie: "Six cobs of corn, at once.",
  henrietta: "Sixteen big eggs down her lane, one after another.",
  tom: "Healed, and nothing can hurt him for ten seconds.",
  shelly: "Three more Shellys in front of her, dug in and ready.",
  pepper: "",
  clover: "Thick honey on every raider in the yard.",
  puddles: "A heavy stone down every lane, skipping all the way.",
  rusty: "One crow, heard down every lane and right to the hedge, however often they have heard him.",
  pip: "Twelve big eggs down her lane and the lanes either side.",
  ziggy: "A great quill through every raider in every lane.",
  duke: "Boots on the four biggest raiders in the yard.",
  dot: "Clears the fog, and brings down or stops whatever is out there.",
  ember: "Burns every raider in the yard, and keeps the whole flock warm for 25 seconds.",
  flo: "Everyone in the yard is mended, all the way, and nothing can hurt them for three seconds.",
  maggie: "Every bucket in front of her in three lanes, and sixteen big nails down her own.",
  dolly: "Nothing hurts her for six seconds. Every raider on foot ahead comes over, and trips.",
  olive: "Eight big olives back down her lane and the lanes either side.",
  fidget: "Five big eggs down every lane, and she can be sent off again at once.",
  brolly: "Rain on every raider in the yard. They are washed back up their lanes, and any flood goes down.",
  minty: "Every raider on foot in the yard stops for a long glass, and nobody feels the heat for a while.",
};

/** The spawns of a wave that is starting, with a golden cob on one of them if it is time for one. It takes no luck, so it changes nothing else about the night. */
export function carrier(g: Game, spawns: readonly Spawn[]): Spawn[] {
  const at = goldAt(g.level, g.wave, spawns);
  return spawns.map((s, i) => (i === at ? { ...s, gold: true } : s));
}

/** The cob falls where whoever had it was seen off. */
export function dropGold(g: Game, r: Raider) {
  const x = Math.max(0.4, Math.min(colsOf(g.level) - 0.4, r.x + 0.3));
  Object.assign(dropCorn(g, x, r.row + 0.3, r.row + 0.78, 0, 1.6 / HZ), { gold: true, value: 0, life: GOLD_LIES });
  g.events.push({ type: "goldDrop", x, y: r.row + 0.5 });
}

/** Why a bird cannot have a golden cob, or "" when she can. */
export function whyNotGild(g: Game, b: Bird): "" | "over" | "none" | "going" | "busy" {
  if (g.status !== "playing" || b.hp <= 0 || !mayAt(g, b.row, b.col)) return "over";
  if (g.gold <= 0) return "none";
  if (b.kind === "pepper") return "going";
  return b.fury > 0 || b.proof > 0 ? "busy" : "";
}

/** Gives the bird on a square a golden cob. */
export function gild(g: Game, row: number, col: number): boolean {
  const b = birdAt(g, row, col);
  if (!b || whyNotGild(g, b)) return false;
  g.gold--;
  spoil(g, b.id);
  b.act = 0;
  g.events.push({ type: "golden", row, col, kind: b.kind });
  const lanes = lanesOf(g.level);
  const about = g.raiders.filter((r) => r.hp > 0 && r.kind !== "magpie");
  switch (b.kind) {
    case "goldie":
      for (let i = 0; i < 6; i++) dropCorn(g, b.col + 0.5, b.row + 0.35, b.row + 0.6 + (i % 3) * 0.12, (i - 2.5) * 0.28 / HZ, -2.6 / HZ, b);
      break;
    case "henrietta":
      b.fury = 16 * GAP;
      break;
    case "pip":
      b.fury = 12 * GAP;
      break;
    case "tom":
      b.hp = b.maxHp;
      b.proof = 10 * HZ;
      break;
    case "shelly": {
      b.armed = true;
      const round = [[row, col + 1], [row - 1, col + 1], [row + 1, col + 1], [row, col + 2], [row - 1, col], [row + 1, col]];
      for (const [r, c] of round.filter(([r, c]) => !groundFor(g, "shelly", r, c)).slice(0, 3)) {
        Object.assign(settle(g, "shelly", r, c), { armed: true, age: sec(SHELLY_DIG) });
        // They come with the cob, so they are nobody's extra chickens.
        g.tally.placed--;
      }
      break;
    }
    case "clover":
      for (const r of about) {
        if (r.slow <= 0) credit(g, b, "helped");
        r.slow = r.thick = 12 * HZ;
        hurt(g, r, 50, false, b);
      }
      break;
    case "puddles":
      for (const r of lanes) loose(g, b, 150, r, { skips: 9 });
      break;
    case "ziggy":
      for (const r of lanes) loose(g, b, 200, r, { bust: true });
      break;
    case "duke":
      for (const r of about.filter((o) => !o.under).sort((x, y) => y.hp + y.armor - x.hp - x.armor).slice(0, 4)) {
        const from = b.col + 0.6;
        const to = r.x + 0.1 - (r.eating ? 0 : RAIDERS[r.kind].speed * 0.9);
        g.shots.push({ id: g.nextId++, kind: "boot", row: r.row, x: from, dmg: 380, hit: [], lob: { from, to, t: 0, dur: sec(0.9) }, from: b.id, thrower: b.kind });
      }
      break;
    case "rusty":
      for (const r of about) wake(g, r, 2.4, 3);
      for (const r of g.raiders) if (r.kind === "magpie") r.fleeing = true;
      g.clear = g.clear.map(() => CLEAR_TICKS * 2);
      headsUp(g, lanes, HEADS_UP * 2);
      g.events.push({ type: "crow", row, col });
      break;
    case "dot":
      for (const r of about) {
        hurt(g, r, 60, false, b);
        wake(g, r, 0, 2.5);
      }
      for (const r of g.raiders) if (r.kind === "magpie") r.fleeing = true;
      g.clear = g.clear.map(() => CLEAR_TICKS * 4);
      headsUp(g, lanes, HEADS_UP * 4);
      g.events.push({ type: "clear", rows: lanes });
      break;
    case "ember":
      burn(g, b, about.filter((r) => !r.under), BONFIRE);
      b.blaze = BLAZE;
      break;
    case "flo":
      matron(g, b);
      break;
    case "maggie":
      for (const r of tinned(g, b, COLS)) pullOff(g, b, r);
      b.fury = 16 * GAP;
      break;
    case "dolly":
      b.hp = b.maxHp;
      b.proof = 6 * HZ;
      charm(g, b, rowsOf(g.level));
      break;
    case "olive":
      b.fury = 8 * GAP;
      break;
    case "fidget":
      b.fury = 5 * GAP;
      b.legs = 0;
      break;
    case "brolly":
      cloudburst(g, b, about);
      break;
    case "minty":
      gardenParty(g, b, about);
      coolAll(g);
      break;
  }
  return true;
}

/** Ticks between one throw of a barrage and the next. */
const GAP = 6;
const BIG_EGG = 45;

/** One tick of a bird throwing as fast as she can, at whatever is there or nothing at all. */
export function barrage(g: Game, b: Bird) {
  if (--b.fury % GAP) return;
  b.act = 0;
  b.cd = sec(THROWS[b.kind]!.every);
  // A Fidget's go down every lane, and Pip's and Olive's down the lanes either side as well.
  const rows = b.kind === "fidget" ? lanesOf(g.level) : b.kind === "pip" || b.kind === "olive" ? [b.row, b.row - 1, b.row + 1] : [b.row];
  for (const row of rows) if (isLane(g.level, row)) loose(g, b, BIG_EGG, row, b.kind === "olive" ? { back: true } : {});
}

