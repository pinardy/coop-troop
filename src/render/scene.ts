import type { Bird, Corn, FlockId, Game, GameEvent, Raider, RaiderId, Shot, Tool, ToolId } from "../game/core/types";
import { FLOCK } from "../game/birds/flock";
import { RAIDERS } from "../game/raiders/raiders";
import { COLS, HZ, ROWS, isWater } from "../game/nights/levels";
import { BRUIN, REYNARD, isBig, scheme } from "../game/raiders/bosses";
import { birdAt, groundFor } from "../game/core/engine";
import { toolAt } from "../game/core/yard";
import { WET_TICKS } from "../game/nights/storm";
import { feelsCold, isCold, isShivering, isSnap, isWarm, snapComing } from "../game/nights/cold";
import { POP_LIES } from "../game/nights/popcorn";
import { GOLDEN_NAME, whyNotGild } from "../game/nights/golden";
import { JOINTS } from "../game/together/team";
import { POWERS } from "../game/birds/powers";
import { wayFrom, whyNotTool } from "../game/nights/tools";
import { TIN } from "../game/birds/helpers";
import { LINE } from "../game/puzzles/puzzles";
import { cannotSend } from "../game/together/versus";
import { BARN, CREAM, CREAM_DEEP, LEAF, STRAW, STRAW_DEEP } from "../palette";
import { inBarrow, rolling } from "../game/nights/barrow";
import { bendAt, bendOf } from "../game/nights/crossing";
import { ROUNDS } from "../game/nights/rush";
import { HEDGEHOG, isMending } from "../game/raiders/tricks";
import { ROWDY, isEgged } from "../game/raiders/marks";
import { BOREAS, isHidden } from "../game/raiders/winter";
import { lostInCorn } from "../game/nights/harvest";
import { RACCOON, TUSKER, charging, type Haul } from "../game/raiders/harvest";
import { barrowNow, drawBarrowBack, drawBarrowFront, feetY, liftOf, markBarrow } from "./yard/barrow";
import { coldPalette, drawChicken, flashPalette } from "./figures/chicken";
import { drawnIn } from "./figures/chicks";
import { wornBy } from "./figures/hats";
import type { Detail } from "./hud/detail";
import { SLINK, planOf, type RivalPlan } from "../game/raiders/rival";
import { STILL, drawRaider, raiderHeight, raiderLength } from "./figures/critters";
import { drawMark } from "./figures/marks";
import { FOG_DRIFT, type Backdrop } from "./yard/field";
import { canRebuild, drawBaleTag, drawFocus, markFocus, rosetteInFog, type Focus } from "./hud/focus";
import { Hud } from "./hud/hud";
import { drawPower, drawPreview, glowPower } from "./hud/power";
import { CELL, cellAt, standX, standY, type Layout } from "./layout";
import { face } from "./hud/coming";
import { Mist } from "./yard/mist";
import { Pictures } from "./pictures";
import { Particles } from "./yard/particles";
import { drawLooks, type Looks } from "./yard/ping";
import { idlePose, poseOf } from "./figures/pose";
import { drawReach, reachOf, type Reached } from "./yard/reach";
import { drawBoosted, markPairs } from "./yard/pairs";
import { boostsOn } from "../game/birds/neighbours";
import { drawPopcorn } from "./yard/popcorn";
import { dogInHand, laneAt, markDog, yardDog } from "./yard/dog";
import { drawRain, drawWet } from "./yard/rain";
import { drawCorn as drawTallCorn, drawCut, drawEmbers, drawFires } from "./yard/harvest";
import { drawChill, drawCold, drawSnow, drawWarmth, lively } from "./yard/snow";
import { coveredBy, drawTool, standTool } from "./yard/tools";
import { drawBent, drawMoonlight, drawWind } from "./yard/weather";
import { isMoonlit, spellComing, windOf } from "../game/nights/weather";
import { text } from "./text";
import { drawBale, drawBar, drawCorn, drawEgg, drawGoldCob, drawMound, drawPad, drawPail, drawRipple, drawShot, oval, roundRect } from "./yard/things";

// One frame of the yard: the painted backdrop, then lane by lane from the back, then whatever
// is in the air, then the tray along the top.

type Ctx = CanvasRenderingContext2D;

/** What the player is doing, which the yard itself knows nothing about. */
export interface Ui {
  flock: readonly FlockId[];
  selected: FlockId | null;
  /** On a night with a belt, which card on it is the one selected. */
  beltPick?: number | null;
  shooing: boolean;
  /** Where the pointer is, in the stage's units, or null when there is none (a lifted finger). */
  pointer: { x: number; y: number } | null;
  dragging: boolean;
  speed: number;
  hint: string;
  /** Number keys on the cards, for a keyboard. */
  keys: boolean;
  /** False on the title screen, where the yard plays itself behind the menu. */
  hud: boolean;
  /** A bird or a spent bale that has been tapped, with what can be done about it showing. */
  focus: Focus | null;
  /** A golden cob is in hand, waiting for a chicken to be tapped. */
  gilding?: boolean;
  /** The bird under the pointer while shooing or giving a cob away, for the line of advice. */
  shoos?: Bird | null;
  gilds?: FlockId | null;
  /** The foxes' turn: the raiders on the cards, and the one picked. */
  pack?: readonly RaiderId[];
  sending?: RaiderId | null;
  /** The tools that have been taken along, the one in hand, and the one under the pointer while shooing. */
  tools?: readonly ToolId[];
  tool?: ToolId | null;
  shoosTool?: Tool | null;
  /** The yard is running at half speed, because something is in hand. */
  slow?: boolean;
  /** The wheelbarrow is in hand, waiting for a lane. While it is dragged, `dragging` too. */
  wheeling?: boolean;
  /** Fern is in hand, waiting for a lane. While she is dragged, `dragging` too. */
  dogging?: boolean;
  /** With two playing, the other one. */
  pal?: string;
  /** The raider or the card there is a panel up about. */
  detail?: Detail | null;
  /** What the square under the bird in hand would do for her or for a neighbour, for the line of advice. */
  pairs?: string;
  /** The flags the two have planted for each other, and whether one is in hand. */
  looks?: Looks;
  looking?: boolean;
  /** In a boss rush, the best time there is to beat, in ticks. */
  best?: number;
}

/** How big a bird is drawn in the yard. Pecking Order's rig is about a hundred tall; a cell is a hundred too. */
const BIRD = 0.78;
/** And a promoted one, on top of that. */
const PROUD = 1.14;
/** The light on a square something could go in, and on one it could not. */
const YES = "rgba(255,246,227,0.38)";
const NO = "rgba(181,57,44,0.38)";
const SOIL = "#7a5233";
/** What happens to a raider, and so where it is drawn, even half way over a crossing. The rest happens in the middle of a lane. */
const BENDS: ReadonlySet<GameEvent["type"]> = new Set<GameEvent["type"]>(["hit", "raiderDown", "bucketOff", "split", "leaves", "leaf", "howl", "hush", "lure", "unpad", "bounty", "charge", "crash", "madeOff"]);
const GOLD = "#ffd24a";
/** The room their pictures take up. */
const BALE_ROOM = { left: 32, right: 32, up: 62, down: 2 };
/** How many ways a cob on the grass is drawn, as it rocks. */
const ROCKS = 9;
const COB_ROOM = { left: 29, right: 29, up: 29, down: 29 };

interface Gone {
  kind: RaiderId;
  x: number;
  y: number;
  t: number;
}

/** How long Slink is seen running for, and what is said as he comes. */
const RUNS_FOR = 96;
const COMES: Record<RivalPlan, string> = { bucket: "with a bucket", edge: "round by the edge", spade: "with a spade", sack: "with a sack", mask: "in a mask" };

interface Flyer {
  x: number;
  y: number;
  t: number;
}

/** A bucket in the air: from where, to where, and how long it has been. */
interface Pail {
  x: number;
  y: number;
  tx: number;
  ty: number;
  t: number;
}
/** Ticks one is in the air for, and how far in front of her it stands. */
const PAIL_FLIES = 18;
const PAIL = 40;

/** The sounds a tick's events call for, so the caller can play them (or not). */
export type Cue =
  | "throw" | "egg" | "splat" | "guard" | "peck" | "down" | "pop" | "boom" | "bigBoom" | "thump" | "crow" | "cheep" | "crate" | "land" | "tick" | "wallop"
  | "mend" | "clank" | "nail" | "cooee" | "power" | "ready" | "bell3" | "bell" | "flap" | "crack" | "dig" | "dirt" | "dizzy" | "round" | "swingHeavy" | "yip" | "super" | "roll" | "kernels" | "popcorn" | "squeak" | "leaves" | "howl" | "growl" | "runners" | "spotted" | "wind" | "slide" | "singe" | "bark" | "whistle" | "gift" | "call" | "joint" | "rustle" | "swish" | "smoke" | "catch" | "hiss" | "scorch" | "snort" | "gallop" | "gust" | "moon";

/** Whether the yard may shake, which is a setting. It is the same for every yard on the page, the one behind the title too. */
let shakes = true;
export const setShake = (on: boolean) => void (shakes = on);

export class Stage {
  private particles = new Particles();
  private pictures = new Pictures();
  /** Where the yard is drawn, in pixels: how many to a unit, and how far it is shaken. */
  private at = { k: 1, x: 0, y: 0 };
  private gone: Gone[] = [];
  /** Slink, running for it: he is out of the yard already, and only has to be seen to go. */
  private runs: Flyer[] = [];
  private flyers: Flyer[] = [];
  private banner: { text: string; t: number } | null = null;
  private shake = 0;
  /** Buckets on their way to a Maggie. */
  private pails: Pail[] = [];
  /** Counts every step, for the tray and the bird in hand. */
  private clock = 0;
  /** Counts steps since the yard stopped, so the winners can go on hopping. */
  private after = 0;
  /** How far down the screen each raider is drawn, so one that changes lane walks across rather than jumping. */
  private ys = new Map<number, number>();
  /** Stoats nobody could see a tick ago, so that the moment one is spotted is noticed. */
  private unseen = new Set<number>();
  /** Bosses that have had their name called out. */
  private named = new Set<RaiderId>();
  /** Made the first time it is wanted: the yard in the editor, which is new for every picture, never has one. */
  private made: Hud | null = null;
  private mist = new Mist();
  /** How cold the yard looks, from 0 to 1. It comes on and goes off over about a second. */
  private chill = 0;
  /** How hard the wind looks to be blowing, and which way by its sign, and how bright the moon is, from 0 to 1. A little of either is the sign of one on its way. */
  private blow = 0;
  private moon = 0;
  /** The squares the bird in hand would reach, or none. */
  private reached: Reached[] = [];

  private get hud(): Hud {
    return (this.made ??= new Hud());
  }

  /** A card says no. */
  refuse(kind: FlockId | RaiderId | ToolId) {
    this.hud.refuse(kind);
  }

  private say(words: string) {
    this.banner = { text: words, t: 0 };
  }

  private jolt(size: number) {
    this.shake = Math.max(this.shake, size);
  }

  /** Calls out a boss's name, the first time he does something. */
  private announce(kind: RaiderId) {
    if (!this.named.has(kind)) this.say(`${RAIDERS[kind].name}!`);
    this.named.add(kind);
  }

  /** Turns what happened this tick into things to look at, and returns the sounds that go with them. */
  consume(g: Game, l: Layout): Cue[] {
    const cues: Cue[] = [];
    const P = this.particles;
    this.mist.step(g);
    this.chill = Math.max(0, Math.min(1, this.chill + (isSnap(g) ? 0.02 : -0.02)));
    if (g.weather) this.weather(g);
    for (const r of g.raiders) if ((r.slip || r.skid) && g.tick % 4 === 0) P.dust(l.fx + r.x * CELL + 50, standY(l, r.row), "#e6f7ff", 2);
    for (const r of g.raiders) {
      if (r.kind !== "reynard" || r.windup !== 1) continue;
      // Down on his belly: a scuff of earth, to turn an eye that way.
      P.dust(l.fx + r.x * CELL + 90, standY(l, r.row), SOIL, 5);
      cues.push("dirt");
    }
    for (const r of g.raiders) this.winter(g, l, r, cues);
    for (const r of g.raiders) this.harvest(g, l, r, cues);
    for (const r of g.raiders) if (isMending(r) && (g.tick + r.id * 7) % 16 === 0) P.mending(l.fx + r.x * CELL + 60, standY(l, r.row) + bendOf(g.level.terrain, r) * CELL - 26, 1);
    if (g.barrow && rolling(g) && g.tick % 5 === 0) P.dust(standX(l, g.barrow.col), l.fy + g.barrow.at * CELL + 86, CREAM_DEEP, 2);
    for (const e of g.events) {
      // Where it happened: on a square, somewhere along a lane, or, for corn, anywhere on the grass.
      const x = "col" in e ? standX(l, e.col) : "x" in e ? l.fx + e.x * CELL : 0;
      const y = "row" in e ? standY(l, e.row) + (BENDS.has(e.type) && "x" in e ? bendAt(g.level.terrain, e.row, e.x) * CELL : 0) : "y" in e ? l.fy + e.y * CELL : 0;
      switch (e.type) {
        case "throw":
          cues.push(e.kind === "boot" ? "throw" : e.kind === "nail" ? "nail" : "egg");
          break;
        case "hit":
          if (e.kind === "honey") P.drops(x + 8, y - 44, "#f0b840", 6);
          else if (e.kind === "quill" || e.kind === "nail") P.spark(x + 8, y - 44, 9);
          else if (e.armor) {
            P.spark(x + 8, y - 52, 10);
            P.shards(x + 8, y - 52, [CREAM, CREAM_DEEP], 3);
          } else if (e.kind === "clod") P.shards(x + 8, y - 44, [SOIL, "#5a3b22"], 6);
          else {
            P.splat(x + 14, y - 44, 7);
            P.shards(x + 8, y - 44, [CREAM, CREAM_DEEP], 3);
          }
          cues.push(e.armor ? "guard" : e.kind === "clod" ? "dirt" : "splat");
          break;
        case "bite": {
          const b = birdAt(g, e.row, Math.floor(e.x));
          if (!b && toolAt(g, e.row, Math.floor(e.x))) {
            P.shards(x + 14, y - 34, [SOIL, CREAM_DEEP], 3);
            cues.push("dirt");
            break;
          }
          P.feathers(x + 14, y - 40, b ? drawnIn(g, b.kind).colors.body : CREAM, 2, 1.6);
          cues.push("peck");
          break;
        }
        case "birdDown":
          P.feathers(x, y - 40, drawnIn(g, e.kind).colors.body, 12);
          P.feathers(x, y - 40, drawnIn(g, e.kind).colors.wing, 5);
          P.dust(x, y, CREAM_DEEP, 6);
          cues.push("down");
          break;
        case "raiderDown":
          if (e.kind === "slink" && g.rival === "beaten") break;
          this.gone.push({ kind: e.kind, x, y: y - (e.flying ? 60 : 0), t: 0 });
          P.dust(x + 40, y, CREAM_DEEP, 5);
          P.stars(x + 40, y - 30, STRAW, 5);
          cues.push("pop");
          break;
        case "bucketOff":
          P.shards(x + 20, y - 62, ["#9aa3ab", "#c3cad0", "#6d767e"], 8, 5);
          P.ring(x + 20, y - 62, 30, "#c3cad0");
          cues.push("crack");
          break;
        case "blast":
          if (e.size === 0) {
            P.thump(x, y - 4, 46, SOIL);
            this.jolt(4);
            cues.push("thump");
          } else if (e.size === 1) {
            P.boom(x, y - 20, 84, SOIL, true);
            this.jolt(8);
            cues.push("boom");
          } else {
            P.boom(x, y - 20, 150, "#dc5038", false);
            for (const [dx, dy] of [[-90, 60], [90, 60], [-90, -100], [90, -100]]) P.boom(x + dx, y + dy, 60, "#f2a03d", false);
            this.jolt(14);
            cues.push("bigBoom");
          }
          break;
        case "crow":
          for (let i = 0; i < 4; i++) P.ring(x + 30 + i * 26, y - 80, 50 + i * 34, i % 2 ? CREAM : STRAW, 5 + i * 1.5, 26 + i * 4);
          cues.push("crow");
          break;
        case "clear":
          // Shreds of it, blown back the way the raiders came.
          for (const row of e.rows) for (let i = 0; i < 3; i++) P.ring(l.fx + (6.3 + i * 0.9) * CELL, standY(l, row) - 34, 34, "#cdd6ec", 5, 22);
          break;
        case "lay":
          P.stars(x, y, STRAW, 4);
          cues.push("cheep");
          break;
        case "collect":
          this.flyers.push({ x, y, t: 0 });
          if (e.pop) {
            P.shards(x, y - 6, [CREAM, CREAM_DEEP], 9, 4);
            P.stars(x, y - 6, STRAW, 7);
            P.ring(x, y - 6, 46, CREAM);
            P.word(Math.max(l.fx + 40, x), y - 44, `+${e.value}`, STRAW, 28);
          }
          cues.push(e.pop ? "popcorn" : "crate");
          break;
        case "place":
          P.dust(x, y, CREAM_DEEP, 7);
          cues.push("land");
          break;
        case "shoo":
          P.feathers(x, y - 40, CREAM, 6);
          P.dust(x, y, CREAM_DEEP, 5);
          if (e.back > 0) P.word(x, y - 70, `+${e.back}`, STRAW, 24);
          cues.push("flap");
          break;
        case "undo":
          // Off the way she came: up, and no harm done.
          P.dust(x, y, CREAM_DEEP, 7);
          if (e.back > 0) P.word(x, y - 70, `+${e.back}`, STRAW, 24);
          cues.push("flap");
          break;
        case "tool":
          P.dust(x, y, CREAM_DEEP, 7);
          cues.push("land");
          break;
        case "toolDown":
          P.shards(x, y - 34, [SOIL, "#b98552", CREAM_DEEP], 12, 4);
          P.dust(x, y, CREAM_DEEP, 6);
          cues.push("crack");
          break;
        case "turn":
          P.ring(x, y - 66, 34, STRAW, 0, 16);
          cues.push("land");
          break;
        case "turned":
          P.dust(x + 30, y, CREAM_DEEP, 6);
          P.word(x + 30, y - 62, "This way?", CREAM, 18);
          cues.push("squeak");
          break;
        case "spook":
          P.feathers(x + 10, y - 60, "#1d1b22", 5, 1.6);
          cues.push("flap");
          break;
        case "goldDrop":
          P.stars(x, y, GOLD, 9);
          cues.push("crate");
          break;
        case "bounty":
          P.stars(x + 30, y - 24, GOLD, 8);
          P.word(Math.max(l.fx + 60, x + 30), y - 66, "Bounty!", GOLD, 24);
          cues.push("crate");
          break;
        case "unpad":
          P.feathers(x + 40, y - 40, CREAM, 14);
          P.shards(x + 40, y - 40, ["#3f7fc0", "#7fb0de"], 6, 4);
          cues.push("flap");
          break;
        case "sneak":
          P.dust(x + 40, standY(l, e.from), CREAM_DEEP, 7);
          P.stars(x + 40, y - 40, "#c79be2", 4);
          cues.push("swingHeavy");
          break;
        case "popcorn":
          // Down with a bounce to turn an eye that way, or gone off with nobody there to have it.
          P.ring(x, y - 4, e.gone ? 30 : 62, CREAM, 0, e.gone ? 14 : 24);
          P.shards(x, y - 8, [CREAM, CREAM_DEEP], e.gone ? 12 : 4, e.gone ? 5 : 3);
          cues.push(e.gone ? "pop" : "kernels");
          break;
        case "golden":
          P.ring(x, y - 40, 70, GOLD, 0, 26);
          P.ring(x, y - 40, 110, CREAM, 0, 32);
          P.stars(x, y - 40, GOLD, 14);
          P.word(Math.max(l.fx + 90, x), y - 102, GOLDEN_NAME[e.kind], GOLD, 26);
          cues.push("super");
          break;
        case "mend":
          // A nurse's is all at once, and a mother hen's a little at a time.
          if (e.big) {
            P.mending(x, y - 34, 5);
            P.ring(x, y - 36, 40, "#cfe08a", 0, 18);
            cues.push("mend");
          } else P.stars(x, y - 46, "#9ed58a", 1);
          break;
        case "pull":
          this.pails.push({ x: l.fx + e.x * CELL + 20, y: standY(l, e.from) - 34, tx: x + PAIL, ty: y + 2, t: 0 });
          P.ring(l.fx + e.x * CELL + 20, standY(l, e.from) - 56, 30, "#c3cad0");
          for (let i = 0; i < 3; i++) P.ring(x + 24, y - 62, 24 + i * 16, i % 2 ? "#c3cad0" : BARN, 3 + i, 16 + i * 3);
          cues.push("clank");
          break;
        case "lure":
          P.stars(x + 46, standY(l, e.from) - 60, "#f0a3b8", 5);
          P.dust(x + 30, standY(l, e.from), CREAM_DEEP, 5);
          cues.push("cooee");
          break;
        case "power":
          P.ring(x, y - 40, 62, STRAW, 0, 20);
          P.stars(x, y - 40, STRAW, 6);
          P.word(Math.max(l.fx + 70, x), y - 98, POWERS[e.kind]!.name, STRAW, 21);
          // His goes out over the whole yard, and hers over three lanes of it.
          if (e.kind === "rusty") for (let i = 0; i < 4; i++) P.ring(x + 40, y - 60, 170 + i * 130, i % 2 ? CREAM : STRAW, 2, 26 + i * 6);
          if (e.kind === "dot" || e.kind === "clover") for (const r of g.raiders) if (Math.abs(r.row - e.row) <= 1 && !r.under) {
            if (e.kind === "dot") P.dust(l.fx + r.x * CELL + 30, standY(l, r.row) - 14, SOIL, 6);
            else P.drops(l.fx + r.x * CELL + 24, standY(l, r.row) - 34, "#f0b840", 7);
          }
          cues.push("power");
          break;
        case "powerUp":
          P.stars(x - 34, y - 64, GOLD, 4);
          cues.push("ready");
          break;
        case "give":
        case "call":
          cues.push(...this.hud.team.hear(e, g, l, P));
          break;
        case "joint":
          cues.push(...this.hud.team.hear(e, g, l, P));
          this.say(`${JOINTS[e.joint].name}!`);
          if (e.joint === "volley" || e.joint === "chorus") this.jolt(6);
          break;
        case "hatch":
          P.shards(x, y - 30, [CREAM, CREAM_DEEP], 12, 4);
          P.stars(x, y - 30, e.bird ? STRAW : "#c9582c", 6);
          if (e.bird) P.word(x, y - 70, FLOCK[e.bird].name, STRAW, 22);
          cues.push("crack", e.bird ? "cheep" : "yip");
          break;
        case "send":
          P.dust(x + 30, y, CREAM_DEEP, 8);
          cues.push("yip");
          break;
        case "wheel":
          cues.push("roll");
          break;
        case "parked":
          P.dust(x, y, CREAM_DEEP, 5);
          cues.push("land");
          break;
        case "nest":
          P.stars(l.fx - 130, y - 20, STRAW, 10);
          P.word(l.fx - 60, y - 50, "Eggs!", STRAW, 26);
          cues.push("round");
          break;
        case "inside":
          P.dust(l.fx - 120, y, CREAM_DEEP, 6);
          P.word(l.fx - 70, y - 50, "Got in!", CREAM, 24);
          this.jolt(5);
          cues.push("dizzy");
          break;
        case "armed":
          P.spark(x + 22, y - 9, 9);
          cues.push("tick");
          break;
        case "land":
          P.dust(x + 30, y, CREAM_DEEP, 5);
          cues.push("flap");
          break;
        case "bale":
          P.dust(l.fx - 50, y, STRAW, 8);
          this.jolt(5);
          cues.push("wallop");
          break;
        case "wave":
          if (g.rush) this.say(`${ROUNDS[e.n - 1].name}!`);
          else if (e.last) this.say("The last of them!");
          else if (e.big) this.say("A big raid is coming!");
          else if (e.n === 1) this.say("Here they come!");
          cues.push(e.big || e.last ? "bell3" : e.n === 1 ? "bell" : "dig");
          break;
        case "early":
          if (e.bonus > 0) P.word(l.early.x + l.early.w / 2, l.early.y + l.early.h + 84, `+${e.bonus}`, STRAW, 24);
          cues.push("bell");
          break;
        case "deal":
          cues.push("tick");
          break;
        case "mud":
          P.drops(x, y - 30, "#80593a", 9);
          P.ring(x, y - 26, 40, "#946c47");
          cues.push("dirt");
          break;
        case "steal":
          P.feathers(x, y - 50, "#1d1b22", 3, 1.4);
          P.word(x + 10, y - 60, e.fromStore ? "From the store!" : "Stolen!", CREAM, 18);
          cues.push("dizzy");
          break;
        case "surface":
          P.thump(x + 20, y, 34, SOIL);
          cues.push("dirt");
          break;
        case "roar": {
          // Only the bosses do, and there is never more than one of them.
          const fox = g.raiders.some((r) => r.kind === "reynard");
          for (let i = 0; i < (fox ? 3 : 4); i++) P.ring(x + 20 - i * 26, y - 80, 60 + i * 40, i % 2 ? CREAM : "#c9a27a", -5 - i * 1.5, 26 + i * 4);
          this.announce(fox ? "reynard" : "bruin");
          if (!fox) this.jolt(8);
          cues.push(fox ? "yip" : "wallop");
          break;
        }
        case "dash":
          P.dust(x + 110, y, CREAM_DEEP, 9);
          P.ring(x + 110, y - 30, 34, CREAM_DEEP, 3, 14);
          this.announce("reynard");
          cues.push("swingHeavy");
          break;
        case "swat":
          P.spark(x, y - 40, 18);
          this.jolt(7);
          cues.push("wallop");
          break;
        case "promote":
          P.ring(x, y - 40, 58, STRAW, 0, 22);
          P.stars(x, y - 40, STRAW, 9);
          P.stars(x, y - 40, CREAM, 5);
          P.feathers(x, y - 40, drawnIn(g, e.kind).colors.body, 5, 1.8);
          P.word(x, y - 96, "Promoted", STRAW, 22);
          cues.push("round");
          break;
        case "rebuild":
          P.thump(l.fx - 62, y, 40, STRAW_DEEP);
          P.shards(l.fx - 62, y - 24, [STRAW, STRAW_DEEP], 9);
          cues.push("thump", "land");
          break;
        case "offer":
          cues.push("bell");
          break;
        case "getUp":
          P.stars(x, y - 60, CREAM, 6);
          P.dust(x, y, CREAM_DEEP, 6);
          cues.push("flap");
          break;
        case "split":
          // Whoever was in it, out all ways at once.
          P.ring(x + 40, y - 30, 40, CREAM_DEEP);
          if (e.kind === "coat") P.shards(x + 40, y - 50, [STRAW, STRAW_DEEP], 8);
          if (e.kind === "sledge") P.shards(x + 50, y - 30, [BARN, "#8a5a34", CREAM], 12, 4);
          cues.push(e.kind === "coat" ? "flap" : e.kind === "sledge" ? "crack" : "squeak");
          if (e.kind === "sledge") cues.push("yip");
          break;
        case "howl":
          for (let i = 0; i < (e.short ? 2 : 5); i++) P.ring(x + 40, y - 120, (e.short ? 50 : 90) + i * 62, i % 2 ? "#cfe4f2" : CREAM, 2, 28 + i * 6);
          for (const r of g.raiders) if (r.keen) P.stars(l.fx + r.x * CELL + 30, standY(l, r.row) - 40, "#bfe3f5", 3);
          this.announce("boreas");
          if (e.short) P.word(x + 40, y - 150, "Cut short!", STRAW, 24);
          else this.jolt(6);
          cues.push(e.short ? "growl" : "howl");
          break;
        case "hush":
          P.word(x + 40, y - 150, "Spoilt!", STRAW, 26);
          P.stars(x + 40, y - 110, STRAW, 5);
          cues.push("dizzy");
          break;
        case "leaves":
          P.ring(x + 40, y - 30, HEDGEHOG.reach * CELL, "#cfe08a", 0, 26);
          cues.push("leaves");
          break;
        case "leaf":
          P.mending(x + raiderLength(e.kind) / 2, y - raiderHeight(e.kind) * 0.7, 3);
          break;
        case "slide":
          P.ring(x + 40, y - 4, 34, "#e6f7ff", e.back ? 4 : -4, 16);
          cues.push("slide");
          break;
        case "snap":
          if (e.what === "over") this.say("Milder again");
          else if (e.what === "on") this.say("A cold snap!");
          cues.push(e.what === "over" ? "ready" : "wind");
          break;
        case "weather":
          if (e.id === "wind") {
            this.say(e.what === "coming" ? "The wind is getting up" : e.what === "over" ? "The wind has dropped" : e.way > 0 ? "Wind at your back!" : "Wind in your face!");
            cues.push(e.what === "coming" ? "wind" : e.what === "on" ? "gust" : "ready");
          } else {
            this.say(e.what === "coming" ? "The clouds are parting" : e.what === "over" ? "Dark again" : "A clear moon!");
            cues.push(e.what === "over" ? "ready" : "moon");
          }
          break;
        case "singe":
          P.dust(x + 34, y - 30, "#5b4a45", 2);
          P.drops(x + 34, y - 24, "#ff9a4a", 3);
          cues.push("singe");
          break;
        case "dogOff":
          P.dust(l.fx + (g.dog?.x ?? 0) * CELL, y + 4, CREAM_DEEP, 6);
          cues.push("whistle");
          break;
        case "bark":
          for (let i = 0; i < 3; i++) P.ring(x + 44 + i * 20, y - 34, 26 + i * 24, i % 2 ? CREAM : STRAW, 5 + i, 18 + i * 4);
          P.word(x + 4, y - 74, "Woof!", STRAW, 24);
          cues.push("bark");
          break;
        case "dogUp":
          P.stars(l.fx - 24, y - 44, STRAW, 4);
          cues.push("ready");
          break;
        case "rustle":
          // Bits of leaf off the tops, whoever it is.
          P.shards(x, y - 74, ["#98a53c", "#c9b24a"], 3, 3);
          cues.push("rustle");
          break;
        case "cut":
          P.shards(x, y - 34, ["#98a53c", "#6f7d2a", STRAW], 9, 5);
          cues.push("swish");
          break;
        case "smoulder":
          P.ring(x, y - 18, 58, "#8f8780", 0, 26);
          P.dust(x, y - 20, "#8f8780", 5);
          cues.push("smoke");
          break;
        case "alight":
          P.ring(x, y - 24, 60, "#f58a2e", 0, 18);
          P.drops(x, y - 30, "#ffb347", 8);
          cues.push("catch");
          break;
        case "scorch":
          P.drops(x + ("col" in e ? 0 : 6), y - 26, "#ff9a4a", 2);
          if (g.tick % HZ < HZ / 2) cues.push("scorch");
          break;
        case "fireOut":
          if (e.doused) P.ring(x, y - 20, 50, "#dfe9ee", 0, 20);
          P.dust(x, y - 14, e.doused ? "#e6eef2" : "#5d5250", e.doused ? 9 : 4);
          if (e.doused) cues.push("hiss");
          break;
        case "lift":
          P.dust(x + 20, y, CREAM_DEEP, 6);
          P.word(x + 20, y - 90, "Stolen!", CREAM, 22);
          cues.push("squeak", "flap");
          break;
        case "letGo":
          P.dust(x, y, CREAM_DEEP, 8);
          P.ring(x, y - 20, 40, STRAW, 0, 18);
          cues.push("land");
          break;
        case "madeOff":
          P.word(Math.min(x - 60, l.fx + 8.4 * CELL), y - 70, "Made off with it!", CREAM, 22);
          cues.push("dizzy");
          break;
        case "charge":
          P.dust(x + 130, y, SOIL, 12);
          P.ring(x + 100, y - 40, 60, CREAM_DEEP, 3, 18);
          this.announce("tusker");
          cues.push("gallop");
          break;
        case "crash":
          P.ring(x + 10, y - 60, 70, CREAM, 0, 22);
          P.stars(x + 30, y - 90, STRAW, 12);
          if (e.into === "mud") P.drops(x, y - 20, "#80593a", 14);
          if (e.into === "honey") P.drops(x + 30, y - 16, "#f0b840", 12);
          P.word(x + 60, y - 140, e.into === "honey" ? "Tripped!" : "Crash!", STRAW, 26);
          this.jolt(e.into === "honey" ? 5 : 9);
          cues.push("wallop", "dizzy");
          break;
        case "shove":
          P.spark(x, y - 40, 14);
          P.dust(x + 20, y, CREAM_DEEP, 8);
          this.jolt(6);
          cues.push("wallop");
          break;
        case "slink":
          if (e.what === "comes") this.say(`Slink, ${COMES[e.plan]}!`);
          else if (e.what === "beaten") {
            this.runs.push({ x, y, t: 0 });
            this.say(g.level.showdown && g.wave === g.plan.length ? "Slink has had enough!" : "Slink is off!");
            P.dust(x + 40, y, CREAM_DEEP, 9);
            P.stars(x + 40, y - 40, STRAW, 8);
          } else if (e.what === "away") this.say("Slink got away with it!");
          else if (e.what === "dig") P.dust(x + 30, y, SOIL, 12);
          cues.push(e.what === "dig" ? "dig" : e.what === "away" ? "dizzy" : "yip");
          break;
        case "won":
          for (let i = 0; i < 8; i++) P.stars(l.fx + (0.5 + i * 1.1) * CELL, l.fy + 120 + (i % 3) * 110, i % 2 ? STRAW : CREAM, 6);
          break;
        case "lost":
          this.shake = 10;
          break;
      }
    }
    return cues;
  }

  /** The wind getting up and dropping, and the moon coming out and going in, each over about a second. */
  private weather(g: Game) {
    const soon = spellComing(g) ? 0.35 : 0;
    const wind = g.level.weather === "wind" ? windOf(g) || soon * g.weather!.way : 0;
    const moon = isMoonlit(g) ? 1 : g.level.weather === "moon" ? soon : 0;
    this.blow += Math.max(-0.02, Math.min(0.02, wind - this.blow));
    this.moon += Math.max(-0.02, Math.min(0.02, moon - this.moon));
  }

  /** What the winter raiders do that is no event of the yard's: a stoat is spotted, a sledge gets up speed, and Boreas starts to put his head back. */
  private winter(g: Game, l: Layout, r: Raider, cues: Cue[]) {
    const x = l.fx + r.x * CELL;
    const y = standY(l, r.row) + bendOf(g.level.terrain, r) * CELL;
    if (isHidden(g, r)) this.unseen.add(r.id);
    else if (this.unseen.delete(r.id) && r.hp > 0) {
      this.particles.word(x + 40, y - 56, "!", STRAW, 34);
      cues.push("spotted");
    }
    if (r.kind === "sledge" && !r.eating && r.push <= 0 && r.daze <= 0) {
      if (r.shift === 1) cues.push("runners");
      if (r.shift === 0 && g.tick % 7 === 0) this.particles.dust(x + 118, y, g.level.cold ? "#f4f9fd" : CREAM_DEEP, 2);
    }
    if (r.kind === "boreas" && r.windup === 1) {
      this.particles.dust(x + 60, y, g.level.cold ? "#f4f9fd" : CREAM_DEEP, 6);
      cues.push("growl");
    }
  }

  /** And the harvest ones: Tusker starts to paw the ground, throws up earth while he does, and more of it as he runs. */
  private harvest(g: Game, l: Layout, r: Raider, cues: Cue[]) {
    if (r.kind !== "tusker" || r.hp <= 0) return;
    const x = l.fx + r.x * CELL;
    const y = standY(l, r.row) + bendOf(g.level.terrain, r) * CELL;
    if (r.windup === 1) cues.push("snort");
    if (r.windup > 0 && r.windup % 26 === 13) this.particles.dust(x + 90, y, SOIL, 5);
    if (charging(r) && g.tick % 2 === 0) this.particles.dust(x + 150, y, SOIL, 3);
  }

  /** Moves the bits that are only for show. Call once per tick; `running` is whether the yard itself moved. */
  step(running = true) {
    this.clock++;
    if (!running) this.after++;
    this.particles.step();
    if (this.shake > 0) this.shake *= 0.86;
    if (this.shake < 0.3) this.shake = 0;
    this.made?.step();
    if (this.banner && ++this.banner.t > 170) this.banner = null;
    for (const f of this.flyers) f.t++;
    const before = this.flyers.length;
    this.flyers = this.flyers.filter((f) => f.t < 26);
    if (this.flyers.length < before) this.hud.swell();
    for (const p of this.pails) p.t++;
    this.pails = this.pails.filter((p) => p.t < PAIL_FLIES);
    for (const d of this.gone) d.t++;
    this.gone = this.gone.filter((d) => d.t < 34);
    for (const d of this.runs) d.t++;
    this.runs = this.runs.filter((d) => d.t < RUNS_FOR);
  }

  draw(ctx: Ctx, g: Game, l: Layout, ui: Ui, backdrop: Backdrop, sharp: number) {
    const k = l.u * sharp;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(backdrop.back, 0, 0);
    const shake = shakes ? this.shake : 0;
    const sx = shake && (Math.random() - 0.5) * shake;
    const sy = shake && (Math.random() - 0.5) * shake;
    this.pictures.begin(k);
    this.at = { k, x: sx * k, y: sy * k };
    ctx.setTransform(k, 0, 0, k, sx * k, sy * k);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (g.nests) this.line(ctx, l);
    drawWarmth(ctx, g, l, this.clock);
    if (g.harvest) drawCut(ctx, g, l);
    if (g.harvest) drawEmbers(ctx, g, l, this.clock);
    drawBent(ctx, g, l, this.clock, this.blow);
    if (g.wet) drawWet(ctx, l, g.wet[0], g.wet[1], 1 - g.stormClock / WET_TICKS);
    const hover = ui.pointer ? cellAt(l, ui.pointer.x, ui.pointer.y) : null;
    this.marks(ctx, g, l, ui, hover);
    if (ui.selected) markPairs(ctx, g, l, ui.selected, hover, this.clock);
    if (ui.focus) markFocus(ctx, l, ui.focus);
    if (ui.focus) drawPreview(ctx, g, l, ui.focus, ui.pointer, false);
    const now = ui.looks ? performance.now() : 0;
    const looks = ui.looks?.live(now);
    if (looks?.length) drawLooks(ctx, l, looks, now, false);

    const mood = g.status === "playing" ? "play" : g.status;
    const tick = g.tick + this.after;
    for (let row = 0; row < ROWS; row++) {
      const bale = g.bales[row];
      const y = standY(l, row);
      if (bale.state === "ready") this.bale(ctx, l.fx - 62, y + 4);
      else if (ui.hud && canRebuild(g, row)) drawBaleTag(ctx, g, l, row);
      if (g.nests?.[row]) this.robbed(ctx, l, row);
      if (g.eggs) for (const e of g.eggs) if (e.row === row) {
        // Now and then one rocks, as if somebody inside had turned over.
        const t = (this.clock + e.id * 97) % 420;
        drawEgg(ctx, standX(l, e.col), y, e.sure, t < 40 ? Math.sin(t * 0.5) * 0.1 * (1 - t / 40) : 0);
      }
      this.glow(ctx, g, l, row);
      if (g.harvest) {
        drawTallCorn(ctx, g, l, row, this.clock, false);
        drawFires(ctx, g, l, row, this.clock, false);
      }
      if (g.kit) for (const t of g.kit.out) if (t.row === row) standTool(ctx, l, t, tick);
      const cart = g.barrow?.row === row ? barrowNow(g, l) : null;
      if (cart) drawBarrowBack(ctx, cart.x, cart.y);
      if (ui.hud) for (const b of g.birds) if (b.row === row) glowPower(ctx, g, l, b, this.clock);
      for (const b of g.birds) if (b.row === row) this.bird(ctx, g, l, b, mood, tick);
      if (cart) drawBarrowFront(ctx, cart.x, cart.y, cart.turn, cart.rested);
      if (g.dog && Math.round(g.dog.at) === row) yardDog(ctx, g, l, !!ui.dogging, ui.hud, this.clock);
      // Furthest back first, so the one in front is drawn over the one behind.
      const here = g.raiders.filter((r) => r.row === row).sort((a, b) => b.x - a.x);
      for (const r of here) this.raider(ctx, g, l, r, tick);
      if (g.harvest) {
        drawTallCorn(ctx, g, l, row, this.clock, true);
        drawFires(ctx, g, l, row, this.clock, true);
      }
      if (bale.state === "rolling") drawBale(ctx, l.fx + bale.x * CELL, y + 4, 34, (bale.x * CELL) / 34);
      for (const s of g.shots) if (s.row === row) this.shot(ctx, l, s, y, g.tick);
    }

    for (const d of this.gone) {
      // Seen off: up, back the way it came, and gone.
      const u = d.t / 34;
      ctx.save();
      ctx.globalAlpha = 1 - u * u;
      ctx.translate(d.x + raiderLength(d.kind) / 2 + u * 120, d.y - Math.sin(u * Math.PI) * 70 - raiderHeight(d.kind) / 2);
      ctx.rotate(u * 3.4);
      ctx.translate(-raiderLength(d.kind) / 2, raiderHeight(d.kind) / 2);
      drawRaider(ctx, d.kind, { ...STILL, stride: d.t * 0.8, bucket: 0, tick: d.t, empty: true });
      ctx.restore();
    }

    for (const d of this.runs) {
      // Up on his toes for a moment, and then as fast as he can go, without whatever it was he came with.
      const far = Math.max(0, d.t - 14);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (RUNS_FOR - d.t) / 12);
      ctx.translate(d.x + raiderLength("slink") + far * 9, d.y - (far ? Math.abs(Math.sin(far * 0.32)) * 12 : Math.sin((d.t / 14) * Math.PI) * 34));
      drawRaider(ctx, "slink", { ...STILL, stride: d.t * 0.75, tick: d.t, away: true });
      ctx.restore();
    }

    for (const p of this.pails) {
      const u = p.t / PAIL_FLIES;
      drawPail(ctx, p.x + (p.tx - p.x) * u, p.y + (p.ty - p.y) * u - Math.sin(u * Math.PI) * 46, 1, (1 - u) * 5);
    }

    if (this.ys.size > g.raiders.length + 24) {
      const live = new Set(g.raiders.map((r) => r.id));
      for (const id of this.ys.keys()) if (!live.has(id)) this.ys.delete(id);
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const { front, fog } = backdrop;
    ctx.drawImage(front.canvas, front.x, front.y);
    // The fog drifts a little, so it does not look painted on. Whole pixels only, or the browser resamples it every frame.
    if (fog) this.mist.draw(ctx, l, k, fog, fog.x + Math.round(Math.sin(this.clock * 0.012) * FOG_DRIFT * k));
    ctx.setTransform(k, 0, 0, k, sx * k, sy * k);
    drawMoonlight(ctx, l, this.clock, this.moon);
    if (fog) drawReach(ctx, l, this.reached, true);
    if (fog && ui.focus) drawPreview(ctx, g, l, ui.focus, ui.pointer, true);
    for (const b of g.birds) rosetteInFog(ctx, g, l, b, BIRD * PROUD * drawnIn(g, b.kind).size);
    if (ui.hud) for (const b of g.birds) drawPower(ctx, g, l, b, this.clock);
    if (ui.hud && g.team) this.hud.team.yard(ctx, g, l, this.clock);
    // The bubble goes over the birds and under the corn, which is always there to be picked up.
    if (ui.focus) drawFocus(ctx, g, l, ui.focus);

    for (const d of g.drops) this.drop(ctx, l, d, g.tick);
    if (g.level.storm) drawRain(ctx, l, this.clock);
    if (isCold(g.level)) {
      drawChill(ctx, l, this.chill);
      drawSnow(ctx, l, this.clock, this.chill);
    }
    drawWind(ctx, g, l, this.clock, this.blow);
    this.particles.draw(ctx);
    if (looks?.length) drawLooks(ctx, l, looks, now, true);
    this.ghost(ctx, g, l, ui, hover);

    ctx.setTransform(k, 0, 0, k, 0, 0);
    this.callOut(ctx, l);
    if (ui.hud) this.hud.draw(ctx, g, l, ui, k, this.clock);
    for (const f of this.flyers) {
      const u = f.t / 26;
      const e = u * u * (3 - 2 * u);
      const tx = l.corn.x + 30;
      const ty = l.corn.y + l.corn.h / 2;
      drawCorn(ctx, f.x + (tx - f.x) * e, f.y + (ty - f.y) * e - Math.sin(u * Math.PI) * 40, 19 - u * 5, -0.5 + u * 3);
    }
    if (ui.hud && g.team) this.hud.team.flying(ctx, l);
  }

  private shot(ctx: Ctx, l: Layout, s: Shot, y: number, tick: number) {
    const x = l.fx + s.x * CELL;
    ctx.save();
    if (s.lob) {
      const up = Math.sin((s.lob.t / s.lob.dur) * Math.PI);
      oval(ctx, x, y + 2, 14 - up * 6, 5 - up * 2, "rgba(20,8,2,0.25)");
      ctx.translate(x, y - 50 - up * 170);
      drawShot(ctx, s.kind, 12, tick);
    } else {
      ctx.translate(x, y - 46);
      drawShot(ctx, s.kind, s.kind === "quill" ? 7 : 8.5, tick + s.id * 7);
    }
    ctx.restore();
  }

  /** Corn on the grass, or on its way there. It flickers when it is about to go. */
  private drop(ctx: Ctx, l: Layout, d: Corn, tick: number) {
    const x = l.fx + d.x * CELL;
    const y = l.fy + d.y * CELL;
    if (d.pop) {
      oval(ctx, x, l.fy + d.restY * CELL + 14, 18, 5, "rgba(20,8,2,0.22)");
      drawPopcorn(ctx, x, y - 6, 22, d.landed ? d.life / POP_LIES : 1, tick);
      return;
    }
    const bob = d.landed ? Math.sin((tick + d.id * 9) * 0.08) * 3 : 0;
    ctx.globalAlpha = d.landed && d.life < 2.5 * HZ ? 0.35 + 0.65 * Math.abs(Math.sin(d.life * 0.16)) : 1;
    oval(ctx, x, y + 14, 16, 5, "rgba(20,8,2,0.22)");
    const glow = (pen: Ctx, gx: number, gy: number) => {
      oval(pen, gx, gy, 27, 27, "rgba(255,246,200,0.5)");
      oval(pen, gx, gy, 21, 21, "rgba(255,250,225,0.65)");
    };
    if (d.gold) {
      glow(ctx, x, y - 6 + bob);
      drawGoldCob(ctx, x, y - 6 + bob, 23, this.clock);
    } else {
      // It rocks by steps too small to see, so there is a picture for each of them. In a wind it rolls about, and is drawn.
      const rock = Math.round(((Math.sin((tick + d.id * 5) * 0.05) + 1) / 2) * (ROCKS - 1));
      const tilt = -0.5 + ((rock * 2) / (ROCKS - 1) - 1) * 0.12;
      const cob = (pen: Ctx) => {
        glow(pen, 0, 0);
        drawCorn(pen, 0, 0, 19, tilt);
      };
      if (this.blow || !this.copy(ctx, x, y - 6 + bob, (px, py) => this.pictures.show(ctx, "cob", ROCKS, rock, COB_ROOM, 1, px, py, cob), false)) {
        glow(ctx, x, y - 6 + bob);
        drawCorn(ctx, x, y - 6 + bob, 19, tilt + (d.landed ? (x - l.fx) * 0.04 * Math.abs(this.blow) : 0));
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Whatever there is to say, in large letters across the yard. */
  private callOut(ctx: Ctx, l: Layout) {
    if (!this.banner) return;
    const { t } = this.banner;
    const size = 0.7 + Math.min(1, t / 10) * 0.3;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (170 - t) / 30);
    ctx.translate(l.fx + (COLS * CELL) / 2, l.fy + ROWS * CELL * 0.42);
    ctx.scale(size, size);
    ctx.rotate(-0.03);
    text(ctx, this.banner.text, 0, 0, 62, STRAW, "center", 700, 5);
    ctx.restore();
  }

  /** The light of any lantern in a lane, on the grass under everybody's feet. By day it would not show. */
  private glow(ctx: Ctx, g: Game, l: Layout, row: number) {
    if (g.level.time === "day") return;
    for (const b of g.birds) if (b.kind === "dot" && b.row === row) oval(ctx, standX(l, b.col) + 46, feetY(g, l, b) - 4, 118, 26, "rgba(255,226,140,0.26)");
  }

  /** Which square a bird would go in, or be shooed from, and what she would reach from it. */
  private marks(ctx: Ctx, g: Game, l: Layout, ui: Ui, hover: { row: number; col: number } | null) {
    this.reached = [];
    if (ui.looking) {
      // The lane that would be shown, or a hint of all of them.
      ctx.fillStyle = `rgba(255,232,150,${hover ? 0.3 : 0.12 + Math.sin(this.clock * 0.1) * 0.04})`;
      ctx.fillRect(l.fx, l.fy + (hover ? hover.row * CELL : 0), COLS * CELL, hover ? CELL : ROWS * CELL);
    }
    if ((ui.selected || ui.tool) && !hover) {
      // Nothing pointed at yet (a finger is up): light the whole grid a little, to say "somewhere here".
      ctx.fillStyle = `rgba(255,246,227,${0.07 + Math.sin(this.clock * 0.1) * 0.03})`;
      ctx.fillRect(l.fx, l.fy, COLS * CELL, ROWS * CELL);
    }
    if (g.barrow) {
      // Dragged, it is only how far down the rail the finger is that counts.
      const over = ui.wheeling && ui.pointer ? cellAt(l, ui.dragging ? l.fx + (g.barrow.col + 0.5) * CELL : ui.pointer.x, ui.pointer.y) : null;
      this.reached = markBarrow(ctx, g, l, !!ui.wheeling, over?.col === g.barrow.col ? over : null, this.clock);
      drawReach(ctx, l, this.reached, false);
    }
    if (g.dog && ui.dogging) markDog(ctx, g, l, ui.pointer ? laneAt(l, ui.pointer.x, ui.pointer.y) : -1, this.clock);
    if (ui.gilding) {
      // Everyone who could have it, lit.
      ctx.fillStyle = `rgba(255,210,74,${0.3 + Math.sin(this.clock * 0.12) * 0.1})`;
      for (const b of g.birds) if (!whyNotGild(g, b)) ctx.fillRect(l.fx + b.col * CELL, l.fy + b.row * CELL, CELL, CELL);
    }
    if (ui.sending) {
      ctx.fillStyle = `rgba(255,246,227,${0.12 + Math.sin(this.clock * 0.1) * 0.04})`;
      // In a versus night they come in at the hedge, and any square of a lane will do to say which.
      const from = g.nests ? LINE : COLS - 1;
      for (let row = 0; row < ROWS; row++) if (!g.nests?.[row]) ctx.fillRect(l.fx + from * CELL, l.fy + row * CELL, (COLS - from) * CELL, CELL);
    }
    if (!hover) return;
    const here = birdAt(g, hover.row, hover.col);
    const light = (color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(l.fx + hover.col * CELL, l.fy + hover.row * CELL, CELL, CELL);
    };
    if (ui.gilding) {
      if (here && !whyNotGild(g, here)) light("rgba(255,210,74,0.5)");
    } else if (ui.sending) light(cannotSend(g, ui.sending, hover.row, hover.col) ? NO : YES);
    else if (ui.shooing) {
      if (here || toolAt(g, hover.row, hover.col)) light("rgba(181,57,44,0.4)");
    } else if (ui.tool) {
      const free = !whyNotTool(g, ui.tool, hover.row, hover.col);
      if (free) this.reached = coveredBy(g, ui.tool, hover.row, hover.col);
      drawReach(ctx, l, this.reached, false);
      light(free ? YES : NO);
    } else if (ui.selected) {
      const free = !groundFor(g, ui.selected, hover.row, hover.col);
      if (free) this.reached = reachOf(g, ui.selected, hover.row, hover.col);
      drawReach(ctx, l, this.reached, false);
      light(free ? YES : NO);
    }
  }

  /** The chalk line the foxes start behind. */
  private line(ctx: Ctx, l: Layout) {
    ctx.strokeStyle = "rgba(255,246,227,0.75)";
    ctx.lineWidth = 5;
    ctx.setLineDash([22, 16]);
    ctx.beginPath();
    ctx.moveTo(l.fx + LINE * CELL, l.fy + 8);
    ctx.lineTo(l.fx + LINE * CELL, l.fy + ROWS * CELL - 4);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** A nest the foxes have been to: dark, and signed. */
  private robbed(ctx: Ctx, l: Layout, row: number) {
    const x = l.fx - 135;
    const y = l.fy + row * CELL + 66;
    oval(ctx, x, y, 21, 21, "#2b1a12");
    face(ctx, "fox", x, y - 4);
  }

  /** The bird in hand: see-through, in the square under the pointer, or following a dragging finger. */
  private ghost(ctx: Ctx, g: Game, l: Layout, ui: Ui, hover: { row: number; col: number } | null) {
    if (ui.sending && hover && (g.nests || g.vs || g.sand) && !cannotSend(g, ui.sending, hover.row, hover.col)) {
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.translate(l.fx + ((g.nests ? hover.col : COLS - 1) + 0.3) * CELL, standY(l, hover.row));
      drawRaider(ctx, ui.sending, { ...STILL, flying: ui.sending === "hawk", tick: this.clock });
      ctx.restore();
    }
    if (ui.wheeling && ui.dragging && ui.pointer && g.barrow) {
      // The barrow and whoever is in it, held to the rail and following the finger.
      const x = standX(l, g.barrow.col);
      const y = Math.max(standY(l, 0), Math.min(standY(l, ROWS - 1), ui.pointer.y + 30));
      const rider = inBarrow(g);
      ctx.save();
      ctx.globalAlpha = 0.7;
      drawBarrowBack(ctx, x, y);
      if (rider) {
        const size = BIRD * drawnIn(g, rider.kind).size;
        ctx.save();
        ctx.translate(x, y - liftOf(g, rider));
        ctx.scale(size, size);
        drawChicken(ctx, drawnIn(g, rider.kind), idlePose(this.clock, 3), undefined, rider.rank);
        ctx.restore();
      }
      drawBarrowFront(ctx, x, y, ui.pointer.y * 0.07, 1);
      ctx.restore();
    }
    if (ui.dogging && ui.dragging && ui.pointer) return dogInHand(ctx, ui.pointer, this.clock);
    if (ui.tool && ui.pointer) {
      const fits = hover && !whyNotTool(g, ui.tool, hover.row, hover.col);
      if (!fits && !ui.dragging) return;
      ctx.save();
      ctx.globalAlpha = fits ? 0.7 : 0.85;
      if (fits) ctx.translate(standX(l, hover.col), standY(l, hover.row));
      else ctx.translate(ui.pointer.x, ui.pointer.y + 30);
      drawTool(ctx, ui.tool, { way: fits ? wayFrom(g, hover.row) : 1 });
      ctx.restore();
      return;
    }
    if (!ui.selected || !ui.pointer) return;
    const def = drawnIn(g, ui.selected);
    const free = hover && !groundFor(g, ui.selected, hover.row, hover.col);
    if (!free && !ui.dragging) return;
    ctx.save();
    ctx.globalAlpha = free ? 0.6 : 0.85;
    if (free) ctx.translate(standX(l, hover.col), standY(l, hover.row));
    else ctx.translate(ui.pointer.x, ui.pointer.y + 30);
    ctx.scale(BIRD * def.size, BIRD * def.size);
    drawChicken(ctx, def, idlePose(this.clock, 3));
    ctx.restore();
  }

  private bird(ctx: Ctx, g: Game, l: Layout, b: Bird, mood: "play" | "won" | "lost", tick: number) {
    const def = drawnIn(g, b.kind);
    const size = def.size * (b.rank ? PROUD : 1);
    const x = standX(l, b.col);
    const feet = feetY(g, l, b);
    // In the barrow she sits up out of the grass, behind its near side.
    const aboard = g.barrow?.col === b.col;
    const y = aboard ? barrowNow(g, l).y - liftOf(g, b) : feet;
    let pose = poseOf(b, tick, mood);
    const cold = mood === "play" && isShivering(g, b);
    if (cold && lively()) pose = { ...pose, bx: pose.bx + Math.sin(tick * 1.9 + b.id) * 1.3 };
    const flash = b.hurt > 4 || (b.kind === "pepper" && tick % 8 < 4);
    const afloat = isWater(g.level, b.row);
    if (afloat) drawPad(ctx, x, y + 2);
    else if (!aboard) oval(ctx, x, y + 2, 30 * size, 8, "rgba(20,8,2,0.22)");
    const worn = wornBy(b.kind, b.by !== g.who);
    const plain = !flash && !cold && !afloat && !this.blow && b.kind !== "shelly";
    if (!plain || !this.copy(ctx, x, y, (px, py) => this.pictures.bird(ctx, `${b.kind} ${def.young ?? 0} ${b.rank} ${worn}`, pose, BIRD * size, px, py, (pen) => drawChicken(pen, def, pose, undefined, b.rank, worn)))) {
      ctx.save();
      if (b.kind === "shelly" || afloat) {
        // Shelly sinks into the earth as she digs, and only the shell shows once she is in. On water, a bird sits down on her pad.
        const sink = afloat ? 13 : b.armed ? 17 : Math.min(12, b.age / 16);
        ctx.beginPath();
        ctx.rect(x - 70, y - 160, 140, 163);
        ctx.clip();
        ctx.translate(x, y + sink);
      } else ctx.translate(x, y);
      // Leaning with the wind, and shaken by it.
      if (this.blow) ctx.rotate(this.blow * (0.07 + (lively() ? Math.sin(this.clock * 0.5 + b.id * 2) * 0.02 : 0)));
      ctx.scale(BIRD * size, BIRD * size);
      drawChicken(ctx, def, pose, flash ? flashPalette(def) : cold ? coldPalette(def) : undefined, b.rank, worn);
      ctx.restore();
    }
    if (b.proof > 0 || b.fury > 0) this.halo(ctx, x, y - 36 * size, 46 * size, b.proof > 0 ? Math.min(1, b.proof / 60) : 1);
    if (b.blaze) this.halo(ctx, x, y - 36 * size, 46 * size, Math.min(1, b.blaze / 60));
    if (b.rally > 0) for (let i = 0; i < 2; i++) {
      // Hurried along: two small dashes off her tail.
      const u = ((tick + i * 9) % 18) / 18;
      ctx.fillStyle = `rgba(240,194,79,${0.8 * (1 - u)})`;
      ctx.fillRect(x - 34 - u * 16, y - 46 + i * 16, 13, 4);
    }
    const helped = boostsOn(g, b).length;
    if (helped) drawBoosted(ctx, x - 37, y - 2, helped, tick);
    if (cold || (mood === "play" && snapComing(g) && feelsCold(b) && !isWarm(g, b.row, b.col))) drawCold(ctx, x + 36, y - 74 * size, cold);
    if (b.kind === "shelly") drawMound(ctx, x, y, b.armed, tick);
    // Not until it has got there.
    if (b.tin > 0 && !this.pails.some((p) => p.tx === x + PAIL && p.ty === standY(l, b.row) + 2)) drawPail(ctx, x + PAIL, y + 2, b.tin / TIN);
    if (b.hp < b.maxHp && b.kind !== "pepper") drawBar(ctx, x, feet + 8, 46, b.hp / b.maxHp, b.hp / b.maxHp > 0.4 ? LEAF : BARN);
  }

  /** Copies a picture on to the yard at a place in its units: on whole pixels, unless it is something that drifts, which would be seen to jump. Says whether there was one. */
  private copy(ctx: Ctx, x: number, y: number, show: (px: number, py: number) => boolean, whole = true): boolean {
    const { k, x: sx, y: sy } = this.at;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const px = x * k + sx, py = y * k + sy;
    const shown = whole ? show(Math.round(px), Math.round(py)) : show(px, py);
    ctx.setTransform(k, 0, 0, k, sx, sy);
    return shown;
  }

  /** A bale waiting at the end of a lane. */
  private bale(ctx: Ctx, x: number, y: number) {
    const draw = (pen: Ctx) => drawBale(pen, 0, 0, 30, 0);
    if (!this.copy(ctx, x, y, (px, py) => this.pictures.show(ctx, "bale", 1, 0, BALE_ROOM, 1, px, py, draw))) drawBale(ctx, x, y, 30, 0);
  }

  /** The shine on a bird with a golden cob in her. */
  private halo(ctx: Ctx, x: number, y: number, r: number, a: number) {
    ctx.globalAlpha = a;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 9]);
    ctx.lineDashOffset = -this.clock * 1.2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  /** A line of footprints in the snow, which is how to find who made them. They stay where they were put while it goes on. */
  private prints(ctx: Ctx, from: number, y: number, r: Raider) {
    const gap = 19;
    const walked = ((COLS + 1 - r.x) * CELL) % gap;
    for (let i = 0; i < 9; i++) {
      const x = from + i * gap - gap + walked;
      if (x < from) continue;
      const side = Math.floor(((COLS + 1 - r.x) * CELL) / gap) - i;
      ctx.globalAlpha = 0.75 * (1 - i / 9);
      for (const dx of [0, 7]) oval(ctx, x + dx, y + (side % 2 ? 1 : -5), 3.1, 2, "#7f97ad");
    }
    ctx.globalAlpha = 1;
  }

  /** The wind a howl has put behind a raider. */
  private streaks(ctx: Ctx, x: number, y: number, tick: number) {
    ctx.strokeStyle = "rgba(120,175,210,0.85)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const u = ((tick * 2.4 + i * 17) % 40) / 40;
      ctx.moveTo(x + u * 22, y - 14 + i * 15);
      ctx.lineTo(x + u * 22 + 24 * (1 - u) + 6, y - 14 + i * 15);
    }
    ctx.stroke();
  }

  /** The badge over a marked raider, clear of a bar if it has one, and a line on the grass round a rowdy one as far as it can be heard. */
  private mark(ctx: Ctx, l: Layout, r: Raider, mid: number, y: number, tick: number, barred: boolean) {
    if (r.mark === "rowdy" && r.daze <= 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(l.fx, l.fy, (COLS + 1) * CELL, ROWS * CELL);
      ctx.clip();
      ctx.strokeStyle = "rgba(181,57,44,0.55)";
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 9]);
      ctx.lineDashOffset = -tick * 0.25;
      roundRect(ctx, mid - ROWDY.reach * CELL, l.fy + (r.row - ROWDY.lanes) * CELL + 6, ROWDY.reach * 2 * CELL, (ROWDY.lanes * 2 + 1) * CELL - 12, 40);
      ctx.stroke();
      ctx.restore();
    }
    drawMark(ctx, r.mark!, mid, y - raiderHeight(r.kind) - (barred ? 34 : 18) + Math.sin(tick * 0.08 + r.id) * 2, 12, !!r.spent);
  }

  /** What a raccoon has over its head, kicking if it can. */
  private haul(ctx: Ctx, g: Game, { bird, tool }: Haul, x: number, y: number, tick: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(tick * 0.22) * (bird ? 0.14 : 0.05));
    ctx.scale(0.62, 0.62);
    if (tool) drawTool(ctx, tool.kind, { whole: tool.hp / tool.maxHp, way: tool.way });
    else if (bird) {
      ctx.scale(BIRD * drawnIn(g, bird.kind).size, BIRD * drawnIn(g, bird.kind).size);
      drawChicken(ctx, drawnIn(g, bird.kind), idlePose(tick, bird.id), undefined, bird.rank, wornBy(bird.kind, bird.by !== g.who));
    }
    ctx.restore();
  }

  private raider(ctx: Ctx, g: Game, l: Layout, r: Raider, tick: number) {
    const def = RAIDERS[r.kind];
    const x = l.fx + r.x * CELL;
    const want = standY(l, r.row) + 2 + bendOf(g.level.terrain, r) * CELL;
    let y = this.ys.get(r.id) ?? want;
    y = Math.abs(want - y) < 0.6 ? want : y + (want - y) * 0.12;
    this.ys.set(r.id, y);
    const len = raiderLength(r.kind);
    const mid = r.fleeing ? x - len / 2 : x + len / 2;
    const wet = isWater(g.level, r.row) && !r.flying;
    const every = Math.max(1, def.biteEvery * HZ);
    // Reynard stretches out to change lane as well as to dash, and while he is down he looks where he means to go.
    const sly = r.kind === "reynard";
    const plan = sly && r.windup > 0 ? scheme(g, r) : null;
    const look = plan && "row" in plan ? (plan.row < r.row ? -1 : 1) : 0;
    const hidden = isHidden(g, r);
    if (r.kind === "stoat" && g.level.cold && !wet) this.prints(ctx, x + len * 0.8, y, r);
    if (!r.under && !wet) oval(ctx, mid, y + 1, len * 0.4, 7, `rgba(20,8,2,${hidden ? 0.07 : 0.22})`);
    if (r.keen) this.streaks(ctx, x + len + 6, y - raiderHeight(r.kind) * 0.55, tick + r.id * 7);
    ctx.save();
    if (wet) {
      // Wading: legs under the water, a ring round the body.
      ctx.beginPath();
      ctx.rect(x - len, y - 300, len * 3, 296);
      ctx.clip();
      ctx.translate(x, y + 9);
    } else ctx.translate(x, y);
    // In the shade of the corn: there to be seen by whoever is playing, though not by whoever is throwing.
    if (lostInCorn(g, r)) ctx.globalAlpha = 0.62;
    drawRaider(ctx, r.kind, {
      stride: r.stride,
      bite: r.eating && r.kind !== "bruin" && !(r.kind === "raccoon" && r.windup) ? 1 - Math.min(1, r.biteCd / every) : -1,
      flash: r.hurt > 4, stuck: r.slow > 0 && !r.flying && !wet, flying: r.flying,
      // Late in the endless night a bucket starts out thicker than a whole one, and is drawn whole until it is worn down to that.
      bucket: def.armor ? Math.min(1, r.armor / def.armor) : r.kind === "slink" ? r.armor / SLINK.bucket : 0,
      gear: r.kind === "slink" ? planOf(g, r) : undefined, scarf: !!g.level.showdown,
      tick: tick + r.id * 13, under: r.under, loot: r.loot > 0, away: r.fleeing,
      windup: r.windup / (sly ? REYNARD.crouch : r.kind === "boreas" ? BOREAS.windup : r.kind === "tusker" ? TUSKER.paw : r.kind === "raccoon" ? RACCOON.tug * HZ : r.kind === "slink" ? SLINK.pause : BRUIN.swat),
      dash: charging(r) || (sly && (r.landAt !== null || (Math.abs(want - y) > 8 && !r.windup && !r.daze))),
      laden: !!r.haul, reel: r.kind === "tusker" && r.shift > 0,
      look, whole: r.kind === "newt" || r.kind === "sledge" ? r.hp / r.maxHp : 1, hidden, leaf: r.kind === "hedgehog" && r.shift < HZ && !r.daze,
    });
    ctx.restore();
    if (r.haul) this.haul(ctx, g, r.haul, mid, y - raiderHeight(r.kind) - 4, tick + r.id * 7);
    if (wet) drawRipple(ctx, mid, y - 4, len * 0.8, tick + r.id * 7);
    if ((r.daze > 0 || (r.kind === "tusker" && r.shift > 0)) && !r.under) {
      // Crowed at: stars round its head.
      for (let i = 0; i < 3; i++) {
        const a = tick * 0.16 + (i * Math.PI * 2) / 3;
        oval(ctx, x + 22 + Math.cos(a) * 18, y - raiderHeight(r.kind) - 6 + Math.sin(a) * 6, 3.4, 3.4, STRAW);
      }
    }
    if (r.gold) drawGoldCob(ctx, mid, y - raiderHeight(r.kind) - 20 - (r.flying ? 34 : 0) + Math.sin(this.clock * 0.09) * 3, 15, this.clock + r.id * 11);
    const barred = ["badger", "wolf", "coat", "newt", "sledge", "raccoon", "slink"].includes(r.kind) && r.hp < r.maxHp && !isBig(r);
    if (r.mark) this.mark(ctx, l, r, mid, y, tick, barred);
    if (isEgged(g, r)) drawMark(ctx, "rowdy", mid + 20, y - raiderHeight(r.kind) - 2, 5.5);
    // While a newt grows back the bar is green, and going the wrong way. A raccoon's is by its feet, with its arms full over its head.
    if (barred) drawBar(ctx, mid, r.haul ? y + 8 : y - raiderHeight(r.kind) - 16, 54, r.hp / r.maxHp, isMending(r) ? LEAF : BARN);
  }
}
