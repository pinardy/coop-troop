import type { Bird, Corn, FlockId, Game, Raider, RaiderId, Shot, Tool, ToolId } from "../game/core/types";
import { RAIDERS } from "../game/raiders/raiders";
import { COLS, HZ, isFar, isWater } from "../game/core/grid";
import { STILTS, charging, hasLeaves, hopOf, isBig, isDucked, isHopping, isReeling, isSwimming, windupOf } from "../game/raiders/basics";
import { scheme } from "../game/raiders/bosses";
import { birdAt, groundFor, toolAt, inBarrow, isWet } from "../game/core/ground";
import { WET_TICKS } from "../game/nights/storm";
import { feelsCold, isCold, isShivering, isSnap, isWarm, snapComing } from "../game/nights/cold";
import { feelsFlood, floodComing, isKeptDry, isFlooded, isSodden } from "../game/nights/flood";
import { POP_LIES } from "../game/nights/popcorn";
import { whyNotGild } from "../game/nights/golden";
import { whyNotStop } from "../game/birds/fidget";
import { wayFrom, whyNotTool } from "../game/nights/tools";
import { BALM, TIN, hasPlaster } from "../game/birds/helpers";
import { LINE } from "../game/puzzles/puzzles";
import { cannotSend } from "../game/together/versus";
import { STRAW } from "../palette";
import { bendOf } from "../game/nights/crossing";
import { isMending } from "../game/raiders/tricks";
import { ROWDY, isEgged } from "../game/raiders/marks";
import { isHidden } from "../game/raiders/winter";
import { lostInCorn } from "../game/nights/harvest";
import { RACCOON, type Haul } from "../game/raiders/harvest";
import { barrowNow, drawBarrowBack, drawBarrowFront, feetY, liftOf, markBarrow } from "./yard/barrow";
import { coldPalette, drawChicken, flashPalette, hotPalette } from "./figures/chicken";
import { drawnIn } from "./figures/chicks";
import { wornBy } from "./figures/hats";
import { lookOn } from "./figures/looks";
import type { Detail } from "./hud/detail";
import { SLINK, planOf } from "../game/raiders/rival";
import { STILL, drawRaider, hopHeight, raiderHeight, raiderLength } from "./figures/critters";
import { drawMark } from "./figures/marks";
import { FOG_DRIFT, type Backdrop } from "./yard/field";
import { canRebuild, drawBaleTag, drawFocus, markFocus, rosetteInFog, type Focus } from "./hud/focus";
import { Hud } from "./hud/hud";
import { drawPower, drawPreview, glowPower } from "./hud/power";
import { CELL, cellAt, grassTop, rowsIn, signsOf, standX, standY, turnedTo, type Layout } from "./layout";
import { face } from "./hud/coming";
import { Hedge } from "./yard/hedge";
import { Mist } from "./yard/mist";
import { Pictures, type Subject } from "./pictures";
import { Country, cornOf, drawBoards, drawMoves, drawWarnings, overBy, slid, upBy } from "./yard/cart";
import { drawFeteLane, drawFeteOver, drawFeteUnder, drawPinched, drawRibbon, drawSheet, drawTreat } from "./yard/fete";
import { PAIL, effectOf, isAway, type Flyer, type Gone, type Pail, type Show } from "./effects";
import type { Cue } from "./cues";
import { signs } from "./signs";
import { Particles } from "./yard/particles";
import { drawLooks, type Look, type Looks } from "./yard/ping";
import { idlePose, poseOf } from "./figures/pose";
import { drawReach, reachOf, type Reached } from "./yard/reach";
import { drawBoosted, markPairs } from "./yard/pairs";
import { boostsOn } from "../game/birds/neighbours";
import { drawCaller } from "./yard/pedlar";
import { drawPopcorn } from "./yard/popcorn";
import { drawAimLane, drawAimUnder, drawCarried } from "./yard/aims";
import { LampFog } from "./yard/lampfog";
import { drawLean, drawYardBell, inPass, lightMine, markPass } from "./yard/duo";
import { whyNotLand } from "../game/together/fence";
import { drawRest, drawTrot, inHand, laneOf, markTrots } from "./yard/trot";
import { laneAt, yardDog } from "./yard/dog";
import { helperInHand, markHelper, markPrey, yardFriend } from "./yard/friend";
import { drawFirework, markPocket } from "./yard/pocket";
import { drawWon, labelTreats, ringTreats } from "./yard/won";
import { drawRain, drawWet } from "./yard/rain";
import { drawGawping, drawPlaster } from "./yard/fuss";
import { drawCorn as drawTallCorn, drawCut, drawEmbers, drawFires } from "./yard/harvest";
import { drawDens, drawOut, markAway } from "./yard/dens";
import { drawGate } from "./yard/gate";
import { drawChill, drawCold, drawSnow, drawWarmth, lively } from "./yard/snow";
import { coveredBy, drawTool, standTool } from "./yard/tools";
import { River, bobOf, drawBreath, drawLapping, drawSodden, drawTub, sitsItOut } from "./yard/flood";
import { drawSideArrow } from "./hud/sides";
import { drawGlass, drawHaze, drawHot, drawShade, drawShadow, showsSun, sunOver, wilted } from "./yard/heat";
import { isHot, sunIn } from "../game/nights/heat";
import { isSipping } from "../game/birds/minty";
import { drawBent, drawMoonlight, drawWind } from "./yard/weather";
import { drawVisitorLane, drawVisitorOver, drawVisitorPost, drawVisitorUnder } from "./yard/visitor";
import { drawWake, markSpring, neckOut, overHead, stabAt } from "./yard/spring";
import { WRIGGLES, drawDropped, markSummer, summerPose, winced, winces, type Dropped } from "./yard/summer";
import { actPose, barOver, barUnder, besideAct, drawBehind, drawInHole, overActs, stanceOf } from "./yard/gang";
import { halfPose, markHalfway, overHalfway, sway } from "./yard/halfway";
import { isMoonlit, spellComing, windOf } from "../game/nights/weather";
import { airOf, isOutdone, type AirId } from "../game/nights/vane";
import { fogAt } from "../game/core/sight";
import { Airs } from "./yard/vane";
import { text, turnWords } from "./text";
import { drawBale, drawBar, drawCorn, drawEgg, drawGoldCob, drawMound, drawPad, drawPail, drawRipple, drawShot, oval, roundRect } from "./yard/things";

// One frame of the yard: the painted backdrop, then lane by lane from the back, then whatever
// is in the air, then the tray along the top.

type Ctx = CanvasRenderingContext2D;

/** Draws something of the signs' size: with a sixth lane that is bigger than the yard is, and otherwise just the same. See layout.ts. */
function asSign(ctx: Ctx, l: Layout, draw: (signs: Layout, z: number) => void) {
  const { signs, z } = signsOf(l);
  if (z === 1) return draw(signs, z);
  ctx.save();
  ctx.scale(z, z);
  draw(signs, z);
  ctx.restore();
}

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
  /** Fern, or whoever is along in her place, is in hand, waiting for a lane. While she is dragged, `dragging` too. */
  dogging?: boolean;
  /** What was in the pocket is in hand, waiting for a lane. */
  pocketing?: boolean;
  /** The weather that is pointed at, by a mouse or the keys, while a weathervane is in hand: see yard/vane.ts. */
  air?: AirId | null;
  /** Who the keys have picked for a treat, for as long as nothing else is pointed at: see yard/won.ts. */
  treating?: { id: number; at: { x: number; y: number } };
  /** The Fidget in hand, by her number, waiting for a square: see yard/trot.ts. While she is dragged, `dragging` too. */
  trotting?: number | null;
  /** On a night with a fence, handing somebody over it is what is in hand: her number, or `ANYONE` until one is picked: see yard/duo.ts. */
  passing?: number | null;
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
  /** The night's challenge has been met before, so how it stands is said more quietly. */
  featDone?: boolean;
}

/** How big a bird is drawn in the yard. Pecking Order's rig is about a hundred tall; a cell is a hundred too. */
const BIRD = 0.78;
/** And a promoted one, on top of that. */
const PROUD = 1.14;
/** The light on a square something could go in, and on one it could not. */
const YES = "rgba(255,246,227,0.38)";
const NO = "rgba(181,57,44,0.38)";
const GOLD = "#ffd24a";
/** The room their pictures take up. */
const BALE_ROOM = { left: 32, right: 32, up: 62, down: 2 };
/** How many ways a cob on the grass is drawn, as it rocks. */
const ROCKS = 9;
const COB_ROOM = { left: 29, right: 29, up: 29, down: 29 };

/** How long Slink is seen running for. */
const RUNS_FOR = 96;

/** Ticks a bucket is in the air for. */
const PAIL_FLIES = 18;

/** Whether the yard may shake, which is a setting. It is the same for every yard on the page, the one behind the title too. */
let shakes = true;
export const setShake = (on: boolean) => void (shakes = on);

/** What is there only to be looked at: feathers and dust, and whoever is on the way out. */
interface Bits {
  particles: Particles;
  gone: Gone[];
  /** Slink, running for it: he is out of the yard already, and only has to be seen to go. */
  runs: Flyer[];
  /** Buckets on their way to a Maggie. */
  pails: Pail[];
}
const noBits = (): Bits => ({ particles: new Particles(), gone: [], runs: [], pails: [] });

export class Stage {
  private near = noBits();
  /** And the same at the far end, on a night with a hedge at both. */
  private far = noBits();
  private pictures = new Pictures();
  /** Where the yard is drawn, in pixels: how many to a unit, and how far it is shaken; and, while the far end is drawn, twice how far along the henhouse is, which is what it is turned about. */
  private at = { k: 1, x: 0, y: 0, turned: 0 };
  private flyers: Flyer[] = [];
  private banner: { text: string; t: number } | null = null;
  private shake = 0;
  /** Tails that lizards have left behind. */
  private tails: Dropped[] = [];
  private fans = new Map<number, number>();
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
  private lampFog = new LampFog();
  private hedge = new Hedge();
  /** How cold the yard looks, from 0 to 1. It comes on and goes off over about a second. */
  private chill = 0;
  /** How hard the wind looks to be blowing, and which way by its sign, and how bright the moon is, from 0 to 1. A little of either is the sign of one on its way. */
  private blow = 0;
  private moon = 0;
  /** And whatever a weathervane has brought. */
  private airs = new Airs();
  /** How far up the river looks to be in each lane. */
  private river = new River();
  /** What goes by, on the nights the henhouse is on a cart. */
  private country = new Country();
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
    this.mist.step(g);
    this.hedge.step(g);
    this.chill = Math.max(0, Math.min(1, this.chill + (isSnap(g) ? 0.02 : -0.02)));
    if (g.weather || g.pocket) this.weather(g);
    if (g.pocket) this.airs.step(g, (row) => fogAt(g, row) >= COLS);
    // As she comes out of the hedge, and not over the top of the first square she marks.
    if (g.raiders.some((r) => r.wade && r.x <= STILTS.out)) this.announce("stilts");
    this.river.step(g);
    const show: Show = {
      g, l, P: this.near.particles, ...this.near, flyers: this.flyers, tails: this.tails,
      say: (words) => this.say(words),
      jolt: (size) => this.jolt(size),
      turned: (to) => this.airs.turned(to),
      announce: (kind) => this.announce(kind),
      hear: (e) => this.hud.team.hear(e, g, l, this.near.particles),
      at: (row) => (l.far && isFar(row) ? { l: l.far, P: this.far.particles } : { l, P: this.near.particles }),
    };
    const away: Show | null = l.far ? { ...show, l: l.far, P: this.far.particles, ...this.far } : null;
    return [...signs(g, l, this.near.particles, this.unseen), ...(away ? signs(g, away.l, away.P, this.unseen) : []), ...g.events.flatMap((e) => effectOf(e, away && isAway(e) ? away : show))];
  }

  /** The wind getting up and dropping, and the moon coming out and going in, each over about a second. */
  private weather(g: Game) {
    const soon = spellComing(g) && !isOutdone(g) ? 0.35 : 0;
    const wind = windOf(g) || (g.level.weather === "wind" ? soon * g.weather!.way : 0);
    const moon = isMoonlit(g) ? 1 : g.level.weather === "moon" ? soon : 0;
    this.blow += Math.max(-0.02, Math.min(0.02, wind - this.blow));
    this.moon += Math.max(-0.02, Math.min(0.02, moon - this.moon));
  }

  /** Moves the bits that are only for show. Call once per tick; `running` is whether the yard itself moved. */
  step(running = true) {
    this.clock++;
    if (!running) this.after++;
    if (this.shake > 0) this.shake *= 0.86;
    if (this.shake < 0.3) this.shake = 0;
    this.made?.step();
    if (this.banner && ++this.banner.t > 170) this.banner = null;
    for (const f of this.flyers) f.t++;
    const before = this.flyers.length;
    this.flyers = this.flyers.filter((f) => f.t < 26);
    if (this.flyers.length < before) this.hud.swell();
    for (const d of this.tails) d.t++;
    this.tails = this.tails.filter((d) => d.t < WRIGGLES);
    for (const bits of [this.near, this.far]) {
      bits.particles.step();
      for (const f of [...bits.pails, ...bits.gone, ...bits.runs]) f.t++;
      bits.pails = bits.pails.filter((p) => p.t < PAIL_FLIES);
      bits.gone = bits.gone.filter((d) => d.t < 34);
      bits.runs = bits.runs.filter((d) => d.t < RUNS_FOR);
    }
  }

  draw(ctx: Ctx, g: Game, l: Layout, ui: Ui, backdrop: Backdrop, sharp: number) {
    const k = l.u * sharp;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(backdrop.back, 0, 0);
    const shake = shakes ? this.shake : 0;
    const sx = shake && (Math.random() - 0.5) * shake;
    const sy = shake && (Math.random() - 0.5) * shake;
    this.pictures.begin(k);
    this.at = { k, x: sx * k, y: sy * k, turned: 0 };
    ctx.setTransform(k, 0, 0, k, sx * k, sy * k);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const now = ui.looks ? performance.now() : 0;
    const looks = ui.looks?.live(now) ?? [];
    const hover = ui.pointer ? cellAt(l, ui.pointer.x, ui.pointer.y) : null;
    // Each end of the yard by itself, where it has two.
    const ends = l.far ? [l, l.far] : [l];
    for (const e of ends) this.atEnd(ctx, e, ui, (mine) => this.inYard(ctx, g, e, mine, hover, looks, now));
    if (this.ys.size > g.raiders.length + 24) {
      const live = new Set(g.raiders.map((r) => r.id));
      for (const id of this.ys.keys()) if (!live.has(id)) this.ys.delete(id);
    }

    for (const e of ends) this.atEnd(ctx, e, ui, (mine) => this.overYard(ctx, g, e, mine, hover, looks, now, backdrop));
    // It is not for turning round, so where there are two ends it waits for both of them.
    if (ui.focus && l.mid) asSign(ctx, l, (s) => drawFocus(ctx, g, s, ui.focus!));

    ctx.setTransform(k, 0, 0, k, 0, 0);
    this.airs.flourish(ctx, l);
    this.callOut(ctx, l);
    if (ui.hud) drawYardBell(ctx, g, l, g.who, this.clock, ui.keys);
    if (ui.hud) asSign(ctx, l, (s, z) => this.hud.draw(ctx, g, s, ui, k * z, this.clock));
    for (const f of this.flyers) {
      const u = f.t / 26;
      const e = u * u * (3 - 2 * u);
      const tx = l.corn.x + 30;
      const ty = l.corn.y + l.corn.h / 2;
      drawCorn(ctx, f.x + (tx - f.x) * e, f.y + (ty - f.y) * e - Math.sin(u * Math.PI) * 40, 19 - u * 5, -0.5 + u * 3);
    }
    if (ui.hud && g.team) this.hud.team.flying(ctx, l);
  }

  /** Has something drawn at one end of the yard, or in all of it where it has only the one. The far end is drawn as any yard is, and turned round. */
  private atEnd(ctx: Ctx, l: Layout, ui: Ui, draw: (ui: Ui) => void) {
    if (!l.mid) return draw(ui);
    this.at.turned = l.turned ? 2 * l.mid : 0;
    this.base(ctx);
    ctx.save();
    // Whoever is at the other end has a place here too, a long way up or down, and is not to be seen there.
    ctx.beginPath();
    ctx.rect(l.mid - l.sw, grassTop(l) - 250, l.sw * 2, l.rows * CELL + 500);
    ctx.clip();
    turnWords(!!l.turned);
    draw(l.turned ? { ...ui, pointer: ui.pointer && turnedTo(l, ui.pointer) } : ui);
    turnWords(false);
    ctx.restore();
    this.at.turned = 0;
    this.base(ctx);
  }

  /** Has the pen draw in the yard's units, from wherever it was. */
  private base(ctx: Ctx) {
    const { k, x, y, turned } = this.at;
    ctx.setTransform(turned ? -k : k, 0, 0, k, turned * k + x, y);
  }

  /** What is there only to be looked at, at one end or the other. */
  private of(l: Layout): Bits {
    return l.turned ? this.far : this.near;
  }

  /** The grass and all who are on it, lane by lane. */
  private inYard(ctx: Ctx, g: Game, l: Layout, ui: Ui, hover: { row: number; col: number } | null, looks: Look[], now: number) {
    if (g.cart) {
      this.country.ground(ctx, g, l, this.at.k, (x, y, show) => this.copy(ctx, x, y, show));
      this.country.wheels(ctx, g, l);
    }
    if (g.nests) this.line(ctx, l);
    if (ui.hud && g.ends) drawSideArrow(ctx, g, l, this.clock);
    drawHaze(ctx, g, l, this.clock);
    drawShade(ctx, g, l, this.clock);
    drawWarmth(ctx, g, l, this.clock);
    if (g.aim) drawAimUnder(ctx, g, l, this.clock);
    if (g.harvest) drawCut(ctx, g, l);
    if (g.harvest) drawEmbers(ctx, g, l, this.clock);
    if (g.fete) drawFeteUnder(ctx, g, l, this.clock);
    this.airs.under(ctx, l, this.clock);
    drawBent(ctx, g, l, this.clock, this.blow);
    this.river.draw(ctx, g, l, this.clock);
    if (g.wet) drawWet(ctx, l, g.wet[0], g.wet[1], 1 - g.stormClock / WET_TICKS);
    if (g.visitor) drawVisitorUnder(ctx, g, l, this.clock, !!(ui.selected || ui.tool));
    this.marks(ctx, g, l, ui, hover);
    markSpring(ctx, g, l, this.clock);
    if (g.friend && ui.hud) markPrey(ctx, g, l, this.clock);
    if (g.level.halfway) markHalfway(ctx, g, l);
    markSummer(ctx, g, l, this.clock);
    for (const d of this.tails) drawDropped(ctx, d);
    if (g.siege) for (const s of g.siege.out) if (!birdAt(g, s.bird.row, s.from)) markAway(ctx, l, s);
    if (ui.selected) markPairs(ctx, g, l, ui.selected, hover, this.clock);
    if (ui.focus) markFocus(ctx, l, ui.focus);
    if (ui.focus) drawPreview(ctx, g, l, ui.focus, ui.pointer, false);
    if (looks?.length) drawLooks(ctx, l, looks, now, false);

    const mood = g.status === "playing" ? "play" : g.status;
    const tick = g.tick + this.after;
    for (const row of rowsIn(l)) {
      const bale = g.bales[row];
      const y = standY(l, row);
      if (bale.state === "ready") this.bale(ctx, l.fx - 62, y + 4);
      else if (ui.hud && canRebuild(g, row)) asSign(ctx, l, (s) => drawBaleTag(ctx, g, s, row));
      if (g.nests?.[row]) this.robbed(ctx, l, row);
      if (g.eggs) for (const e of g.eggs) if (e.row === row) {
        // Now and then one rocks, as if somebody inside had turned over.
        const t = (this.clock + e.id * 97) % 420;
        drawEgg(ctx, standX(l, e.col), y, e.sure, t < 40 ? Math.sin(t * 0.5) * 0.1 * (1 - t / 40) : 0);
      }
      this.glow(ctx, g, l, row);
      if (g.fete) drawFeteLane(ctx, g, l, row, this.still(ctx));
      if (g.cart) this.country.lane(ctx, g, l, row, false, this.still(ctx));
      if (g.visitor) drawVisitorPost(ctx, g, l, row, this.clock);
      if (g.harvest) {
        this.tallCorn(ctx, g, l, row, false);
        drawFires(ctx, g, l, row, this.clock, false);
      }
      if (g.kit) for (const t of g.kit.out) if (t.row === row) {
        standTool(ctx, l, t, tick);
        if (this.river.deep(row)) drawLapping(ctx, standX(l, t.col), y, 74, tick);
      }
      const cart = g.barrow?.row === row ? barrowNow(g, l) : null;
      if (cart) drawBarrowBack(ctx, cart.x, cart.y);
      if (ui.hud) for (const b of g.birds) if (b.row === row) glowPower(ctx, g, l, b, this.clock);
      for (const b of g.birds) if (b.row === row) this.bird(ctx, g, l, b, mood, tick);
      if (g.siege) for (const s of g.siege.out) if (s.bird.row === row) {
        const { kind, rank, by } = s.bird;
        drawOut(ctx, g, l, s, BIRD * drawnIn(g, kind).size * (rank ? PROUD : 1), wornBy(kind, by !== g.who), tick);
      }
      if (g.trots) for (const t of g.trots) if (laneOf(t) === row) drawTrot(ctx, g, l, t, BIRD * (t.bird.rank ? PROUD : 1), tick);
      if (cart) drawBarrowFront(ctx, cart.x, cart.y, cart.turn, cart.rested);
      if (g.dog && Math.round(g.dog.at) === row) yardDog(ctx, g, l, !!ui.dogging, ui.hud, this.clock);
      if (g.friend && Math.round(g.friend.at) === row) yardFriend(ctx, g, l, !!ui.dogging, ui.hud, this.clock);
      if (g.aim) drawAimLane(ctx, g, l, row, this.clock);
      if (g.visitor) drawVisitorLane(ctx, g, l, row, this.clock);
      // Furthest back first, so the one in front is drawn over the one behind.
      const here = g.raiders.filter((r) => r.row === row).sort((a, b) => b.x - a.x);
      for (const r of here) this.raider(ctx, g, l, r, tick);
      if (g.won) for (const w of g.won) if (w.row === row) drawWon(ctx, g, l, w, this.clock, this.after);
      if (g.harvest) {
        this.tallCorn(ctx, g, l, row, true);
        drawFires(ctx, g, l, row, this.clock, true);
      }
      if (g.cart) this.country.lane(ctx, g, l, row, true, this.still(ctx));
      if (bale.state === "rolling") drawBale(ctx, l.fx + bale.x * CELL, y + 4, 34, (bale.x * CELL) / 34);
      for (const s of g.shots) if (s.row === row) this.shot(ctx, l, s, y, g.tick);
      if (g.pocket?.fly) drawFirework(ctx, g, l, row, this.clock);
    }

    for (const d of this.of(l).gone) {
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

    for (const d of this.of(l).runs) {
      // Up on his toes for a moment, and then as fast as he can go, without whatever it was he came with.
      const far = Math.max(0, d.t - 14);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (RUNS_FOR - d.t) / 12);
      ctx.translate(d.x + raiderLength("slink") + far * 9, d.y - (far ? Math.abs(Math.sin(far * 0.32)) * 12 : Math.sin((d.t / 14) * Math.PI) * 34));
      drawRaider(ctx, "slink", { ...STILL, stride: d.t * 0.75, tick: d.t, away: true });
      ctx.restore();
    }

    for (const p of this.of(l).pails) {
      const u = p.t / PAIL_FLIES;
      drawPail(ctx, p.x + (p.tx - p.x) * u, p.y + (p.ty - p.y) * u - Math.sin(u * Math.PI) * 46, 1, (1 - u) * 5);
    }
  }

  /** The hedge, and what goes over everybody. */
  private overYard(ctx: Ctx, g: Game, l: Layout, ui: Ui, hover: { row: number; col: number } | null, looks: Look[], now: number, backdrop: Backdrop) {
    const { k } = this.at;
    const { front, fog } = backdrop;
    if (l.turned) ctx.setTransform(-1, 0, 0, 1, Math.round(2 * l.mid! * k), 0);
    else ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(front.canvas, front.x, front.y);
    // The fog drifts a little, so it does not look painted on. Whole pixels only, or the browser resamples it every frame.
    if (fog) this.mist.draw(ctx, l, k, this.lampFog.layer(g, l, fog, k), fog.x + Math.round(Math.sin(this.clock * 0.012) * FOG_DRIFT * k));
    this.base(ctx);
    this.airs.fog(ctx, g, l, k, this.clock);
    drawMoonlight(ctx, l, this.clock, this.moon);
    if (g.siege) drawDens(ctx, g, l, this.clock, (x, y, what) => this.copy(ctx, x, y, (px, py) => this.pictures.show(ctx, px, py, what)));
    if (g.cart && ui.hud) {
      drawBoards(ctx, g, l, this.still(ctx));
      drawMoves(ctx, g, l);
    }
    // Over the fog, which is as thick there as anywhere.
    if (ui.hud) this.hedge.draw(ctx, g, l, this.clock, (x, y, what) => this.copy(ctx, x, y, (px, py) => this.pictures.show(ctx, px, py, what)));
    if (g.level.duo?.leans && ui.hud) drawLean(ctx, g, l, this.clock);
    if (g.gate && l.gate) asSign(ctx, l, (s) => drawGate(ctx, g, s, this.clock, ui.hud));
    const dim = fog || this.airs.foggy;
    if (dim) drawReach(ctx, l, this.reached, true);
    if (dim && ui.focus) drawPreview(ctx, g, l, ui.focus, ui.pointer, true);
    for (const b of g.birds) rosetteInFog(ctx, g, l, b, BIRD * PROUD * drawnIn(g, b.kind).size);
    if (ui.hud) for (const b of g.birds) drawPower(ctx, g, l, b, this.clock);
    if (g.pocket?.id === "treats" && ui.pocketing) labelTreats(ctx, g, l, ui);
    overHead(ctx, g, l, this.clock);
    if (g.level.halfway) overHalfway(ctx, g, l, this.clock);
    if (g.level.gang) overActs(ctx, g, l, this.clock);
    if (ui.hud && g.team) this.hud.team.yard(ctx, g, l, this.clock);
    // The bubble goes over the birds and under the corn, which is always there to be picked up.
    if (ui.focus && !l.mid) asSign(ctx, l, (s) => drawFocus(ctx, g, s, ui.focus!));
    drawCaller(ctx, g, l);
    if (g.visitor) drawVisitorOver(ctx, g, l, this.clock, ui.hud, !!(ui.selected || ui.tool));
    if (g.fete) drawFeteOver(ctx, g, l, this.clock);
    if (g.cart && ui.hud) drawWarnings(ctx, g, l, this.clock);
    for (const d of g.drops) this.drop(ctx, l, d, g.tick, g.level.fete === "snowmen");
    if (g.level.storm && airOf(g) !== "wind") drawRain(ctx, l, this.clock);
    this.airs.over(ctx, g, l, this.clock);
    if (isCold(g.level)) {
      drawChill(ctx, l, this.chill);
      if (airOf(g) !== "rain") drawSnow(ctx, l, this.clock, this.chill);
    }
    drawWind(ctx, g, l, this.clock, this.blow);
    this.of(l).particles.draw(ctx, signsOf(l).z);
    if (looks?.length) drawLooks(ctx, l, looks, now, true);
    if (!l.mid || !ui.pointer || ui.pointer.x >= l.mid) this.ghost(ctx, g, l, ui, hover);
  }

  /** Half of the tall corn in a lane, which goes by with the rest of the ground on the nights that does. */
  private tallCorn(ctx: Ctx, g: Game, l: Layout, row: number, front: boolean) {
    if (!g.cart) return drawTallCorn(ctx, g, l, row, this.clock, front);
    ctx.save();
    ctx.translate(-slid(g) * CELL, 0);
    drawTallCorn(ctx, cornOf(g), l, row, this.clock, front);
    ctx.restore();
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
  private drop(ctx: Ctx, l: Layout, d: Corn, tick: number, wrapped = false) {
    if (d.treat) return drawTreat(ctx, l, d, tick, this.clock, this.still(ctx));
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
        // At Midwinter it is all presents.
        if (wrapped) drawRibbon(pen, 0, 0);
      };
      if (this.blow || !this.copy(ctx, x, y - 6 + bob, (px, py) => this.pictures.show(ctx, px, py, { key: "cob", room: COB_ROOM, at: rock, many: ROCKS, draw: cob }), false)) {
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
    ctx.translate(l.mid ?? l.fx + (l.cols * CELL) / 2, l.fy + l.rows * CELL * 0.42);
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
      ctx.fillRect(l.fx, l.fy + (hover ? hover.row : l.first) * CELL, l.cols * CELL, hover ? CELL : l.rows * CELL);
    }
    if ((ui.selected || ui.tool) && !hover) {
      // Nothing pointed at yet (a finger is up): light the whole grid a little, to say "somewhere here".
      ctx.fillStyle = `rgba(255,246,227,${0.07 + Math.sin(this.clock * 0.1) * 0.03})`;
      if (g.duo) lightMine(ctx, g, l);
      else ctx.fillRect(l.fx, grassTop(l), l.cols * CELL, l.rows * CELL);
    }
    if (g.barrow) {
      // Dragged, it is only how far down the rail the finger is that counts.
      const over = ui.wheeling && ui.pointer ? cellAt(l, ui.dragging ? l.fx + (g.barrow.col + 0.5) * CELL : ui.pointer.x, ui.pointer.y) : null;
      this.reached = markBarrow(ctx, g, l, !!ui.wheeling, over?.col === g.barrow.col ? over : null, this.clock);
      drawReach(ctx, l, this.reached, false);
    }
    if (ui.trotting || g.trots?.length) {
      this.reached = markTrots(ctx, g, l, inHand(g, ui.trotting), hover, this.clock);
      drawReach(ctx, l, this.reached, false);
    }
    if (g.duo && ui.passing) markPass(ctx, g, l, ui.passing, hover, this.clock);
    if ((g.dog || g.friend) && ui.dogging) markHelper(ctx, g, l, ui.pointer ? laneAt(l, ui.pointer.x, ui.pointer.y) : -1, this.clock);
    if (g.pocket?.id === "treats" && ui.pocketing) ringTreats(ctx, g, l, ui);
    else if (g.pocket && ui.pocketing) markPocket(ctx, g, l, ui.pointer ? laneAt(l, ui.pointer.x, ui.pointer.y) : -1, this.clock);
    if (ui.gilding) {
      // Everyone who could have it, lit.
      ctx.fillStyle = `rgba(255,210,74,${0.3 + Math.sin(this.clock * 0.12) * 0.1})`;
      for (const b of g.birds) if (!whyNotGild(g, b)) ctx.fillRect(l.fx + b.col * CELL, l.fy + b.row * CELL, CELL, CELL);
    }
    if (ui.sending) {
      ctx.fillStyle = `rgba(255,246,227,${0.12 + Math.sin(this.clock * 0.1) * 0.04})`;
      // In a versus night they come in at the hedge, and any square of a lane will do to say which.
      const from = g.nests ? LINE : l.cols - 1;
      for (const row of rowsIn(l)) if (!g.nests?.[row]) ctx.fillRect(l.fx + from * CELL, l.fy + row * CELL, (l.cols - from) * CELL, CELL);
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
    ctx.lineTo(l.fx + LINE * CELL, l.fy + l.rows * CELL - 4);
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
    if (ui.sending && hover && (g.nests || g.vs || g.lead || g.sand) && !cannotSend(g, ui.sending, hover.row, hover.col)) {
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.translate(l.fx + ((g.nests ? hover.col : l.cols - 1) + 0.3) * CELL, standY(l, hover.row));
      drawRaider(ctx, ui.sending, { ...STILL, flying: ui.sending === "hawk", tick: this.clock });
      ctx.restore();
    }
    if (ui.wheeling && ui.dragging && ui.pointer && g.barrow) {
      // The barrow and whoever is in it, held to the rail and following the finger.
      const x = standX(l, g.barrow.col);
      const y = Math.max(standY(l, 0), Math.min(standY(l, l.rows - 1), ui.pointer.y + 30));
      const rider = inBarrow(g);
      ctx.save();
      ctx.globalAlpha = 0.7;
      drawBarrowBack(ctx, x, y);
      if (rider) {
        const size = BIRD * drawnIn(g, rider.kind).size;
        ctx.save();
        ctx.translate(x, y - liftOf(g, rider));
        ctx.scale(size, size);
        drawChicken(ctx, drawnIn(g, rider.kind, rider.by !== g.who), idlePose(this.clock, 3), undefined, rider.rank);
        ctx.restore();
      }
      drawBarrowFront(ctx, x, y, ui.pointer.y * 0.07, 1);
      ctx.restore();
    }
    if (ui.trotting && ui.pointer && (hover || ui.dragging)) return this.sending(ctx, g, l, ui.pointer, hover, inHand(g, ui.trotting));
    if (ui.passing && ui.pointer) return this.passing(ctx, g, l, ui.pointer, hover, inPass(g, ui.passing), ui.dragging);
    if (ui.dogging && ui.dragging && ui.pointer) return helperInHand(ctx, g, ui.pointer, this.clock);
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
    if (free) sunOver(ctx, g, l, ui.selected, hover);
  }

  /** A Fidget in hand, see-through: on the square she would go to, or under the finger that has her. */
  private sending(ctx: Ctx, g: Game, l: Layout, at: { x: number; y: number }, hover: { row: number; col: number } | null, b: Bird | null) {
    if (!b || (hover?.row === b.row && hover.col === b.col)) return;
    const free = hover && !whyNotStop(g, hover.row, hover.col);
    const size = BIRD * drawnIn(g, b.kind).size * (b.rank ? PROUD : 1);
    ctx.save();
    ctx.globalAlpha = free ? 0.6 : 0.4;
    if (free) ctx.translate(standX(l, hover.col), standY(l, hover.row));
    else ctx.translate(at.x, at.y + 30);
    ctx.scale(size, size);
    drawChicken(ctx, drawnIn(g, b.kind, b.by !== g.who), idlePose(this.clock, 3), undefined, b.rank);
    ctx.restore();
    if (free) sunOver(ctx, g, l, b.kind, hover);
  }

  /** Whoever is being handed over the fence, see-through, on the square she would come down in. */
  private passing(ctx: Ctx, g: Game, l: Layout, at: { x: number; y: number }, hover: { row: number; col: number } | null, b: Bird | null, dragging: boolean) {
    const free = b && hover && !whyNotLand(g, b, hover.row, hover.col);
    if (!b || (!free && !dragging)) return;
    const def = drawnIn(g, b.kind, b.by !== g.who);
    const size = BIRD * def.size * (b.rank ? PROUD : 1);
    ctx.save();
    ctx.globalAlpha = free ? 0.6 : 0.85;
    if (free) ctx.translate(standX(l, hover.col), standY(l, hover.row));
    else ctx.translate(at.x, at.y + 30);
    ctx.scale(size, size);
    drawChicken(ctx, def, idlePose(this.clock, 3), undefined, b.rank);
    ctx.restore();
  }

  private bird(ctx: Ctx, g: Game, l: Layout, b: Bird, mood: "play" | "won" | "lost", tick: number) {
    const pal = b.by !== g.who;
    const def = drawnIn(g, b.kind, pal);
    const size = def.size * (b.rank ? PROUD : 1);
    const x = standX(l, b.col);
    const feet = feetY(g, l, b) - (g.cart ? upBy(g, b) : 0);
    // In the barrow she sits up out of the grass, behind its near side.
    const aboard = g.barrow?.col === b.col;
    // In a flood she goes up and down with whatever she is sitting in.
    const swept = this.river.deep(b.row) || isWet(g, b.row, b.col), sits = swept && sitsItOut(b);
    const y = aboard ? barrowNow(g, l).y - liftOf(g, b) : sits ? feet + bobOf(b, tick) : feet;
    let pose = poseOf(b, tick, mood);
    if (mood === "play" && winces(g, b)) pose = winced(pose, tick, b.id);
    const cold = mood === "play" && isShivering(g, b);
    if (cold && lively()) pose = { ...pose, bx: pose.bx + Math.sin(tick * 1.9 + b.id) * 1.3 };
    const hot = mood === "play" && isHot(g, b);
    if (hot && !b.hurt) pose = wilted(pose, tick, b.id);
    const flash = b.hurt > 4 || (b.kind === "pepper" && tick % 8 < 4);
    const pad = isWater(g.level, b.row);
    const afloat = pad || (swept && b.kind === "puddles");
    if (pad) drawPad(ctx, x, y + 2);
    else if (sits) drawTub(ctx, x, y, b, false);
    else if (swept) drawRipple(ctx, x, y - 3, 62, tick + b.id * 11);
    else if (!aboard) drawShadow(ctx, g, b, x, y, size);
    const worn = wornBy(b.kind, pal);
    const look = `${b.kind} ${def.young ?? 0} ${b.rank} ${worn} ${lookOn(b.kind, pal)}`;
    const plain = !flash && !cold && !hot && !afloat && !this.blow && b.kind !== "shelly";
    if (!plain || !this.copy(
      ctx, x, y,
      (px, py) => this.pictures.bird(ctx, look, pose, BIRD * size, px, py, (pen) => drawChicken(pen, def, pose, undefined, b.rank, worn))
    )) {
      ctx.save();
      if ((b.kind === "shelly" && !sits) || afloat) {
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
      drawChicken(ctx, def, pose, flash ? flashPalette(def) : cold ? coldPalette(def) : hot ? hotPalette(def) : undefined, b.rank, worn);
      ctx.restore();
    }
    if (sits) {
      drawTub(ctx, x, y, b, true);
      drawLapping(ctx, x, feet + 6, 78, tick);
    } else if (swept && b.kind === "brolly") drawLapping(ctx, x, feet - 4, 52, tick);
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
    if (b.legs) drawRest(ctx, g, l, b);
    if (hasPlaster(g, b)) drawPlaster(ctx, x - 32, y - (def.breed === "chick" ? 48 : 62) * size, b.balm / BALM);
    const sodden = mood === "play" && isSodden(g, b);
    if (sodden || (mood === "play" && floodComing(g, b.row) && feelsFlood(b) && !isKeptDry(g, b.row, b.col))) drawSodden(ctx, x + 36, y - 74 * size, sodden);
    if (mood === "play" && showsSun(g, b)) drawHot(ctx, x + 36, y - 74 * size, sunIn(b));
    if (b.kind === "shelly" && !sits) drawMound(ctx, x, y, b.armed && !swept, tick);
    if (b.kind === "shelly" && swept && !sits) drawBreath(ctx, x, y, tick);
    // Not until it has got there.
    if (b.tin > 0 && !this.of(l).pails.some((p) => p.tx === x + PAIL && p.ty === standY(l, b.row) + 2)) drawPail(ctx, x + PAIL, y + 2, b.tin / TIN);
    if (b.hp < b.maxHp && b.kind !== "pepper") drawBar(ctx, x, feet + 8, 46, b.hp / b.maxHp, "ours");
  }

  /** Copies a picture on to the yard at a place in its units: on whole pixels, unless it is something that drifts, which would be seen to jump. Says whether there was one. */
  private copy(ctx: Ctx, x: number, y: number, show: (px: number, py: number) => boolean, whole = true): boolean {
    const { k, x: sx, y: sy, turned } = this.at;
    if (turned) ctx.setTransform(-1, 0, 0, 1, Math.round(turned * k), 0);
    else ctx.setTransform(1, 0, 0, 1, 0, 0);
    const px = x * k + (turned ? -sx : sx), py = y * k + sy;
    const shown = whole ? show(Math.round(px), Math.round(py)) : show(px, py);
    this.base(ctx);
    return shown;
  }

  /** The same, for a file of its own that has things standing still to draw. */
  private still(ctx: Ctx) {
    return (x: number, y: number, what: Subject) => this.copy(ctx, x, y, (px, py) => this.pictures.show(ctx, px, py, what));
  }

  /** A bale waiting at the end of a lane. */
  private bale(ctx: Ctx, x: number, y: number) {
    const draw = (pen: Ctx) => drawBale(pen, 0, 0, 30, 0);
    if (!this.copy(ctx, x, y, (px, py) => this.pictures.show(ctx, px, py, { key: "bale", room: BALE_ROOM, draw }))) drawBale(ctx, x, y, 30, 0);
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
      ctx.rect(l.fx, l.fy, (l.cols + 1) * CELL, l.rows * CELL);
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
      drawChicken(ctx, drawnIn(g, bird.kind, bird.by !== g.who), idlePose(tick, bird.id), undefined, bird.rank, wornBy(bird.kind, bird.by !== g.who));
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
    const wet = (isWater(g.level, r.row) || (isFlooded(g, r.row) && !r.under && r.x < l.cols && this.river.deep(r.row)) || isWet(g, r.row, Math.floor(r.x))) && !r.flying && !isHopping(r);
    const every = Math.max(1, def.biteEvery * HZ);
    // Reynard stretches out to change lane as well as to dash, and while he is down he looks where he means to go.
    const sly = r.kind === "reynard";
    const plan = sly && r.windup > 0 ? scheme(g, r) : null;
    const look = plan && "row" in plan ? (plan.row < r.row ? -1 : 1) : 0;
    const hidden = isHidden(g, r);
    if (r.kind === "stoat" && g.level.cold && !wet) this.prints(ctx, x + len * 0.8, y, r);
    // Behind a mole, or in the hole he came out of, where there is only so much of her to be seen.
    if (r.with && r.under && r.kind !== "mole") return drawInHole(ctx, g, r, x, y, tick);
    const stance = stanceOf(g, r, tick);
    const up = hopHeight(r) + (stance?.up ?? 0) + (g.cart ? overBy(g, r) : 0);
    if (r.with) drawBehind(ctx, g, r, x, y);
    const ducked = isDucked(r);
    if (isSwimming(r)) drawWake(ctx, x, y, len, tick + r.id * 7, ducked);
    if (!r.under && !wet && !stance?.off) oval(ctx, mid, y + 1, len * (0.4 - up * 0.0012), 7 - up * 0.03, `rgba(20,8,2,${hidden ? 0.07 : 0.22})`);
    if (r.keen) this.streaks(ctx, x + len + 6, y - raiderHeight(r.kind) * 0.55, tick + r.id * 7);
    ctx.save();
    if (wet) {
      // Wading: legs under the water, a ring round the body.
      ctx.beginPath();
      ctx.rect(x - len, y - 300, len * 3, 296);
      ctx.clip();
      ctx.translate(x, y + 9);
    } else ctx.translate(x + (stance?.along ?? 0), y - up);
    if (stance?.lean) ctx.rotate(stance.lean);
    if (r.half) ctx.rotate(sway(r, tick));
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
      windup: windupOf(r, r.kind === "raccoon" ? RACCOON.tug * HZ : r.kind === "slink" ? SLINK.pause : undefined),
      dash: charging(r) || (sly && (r.landAt !== null || (Math.abs(want - y) > 8 && !r.windup && !r.daze))),
      laden: !!r.haul, reel: isReeling(r), swim: isSwimming(r), ducked, hop: isHopping(r) ? hopOf(r) : undefined,
      ...(r.wade && { does: r.wade.does, far: stabAt(r), out: neckOut(r), dash: Math.abs(want - y) > 8 && !r.windup && !r.daze }),
      look, whole: r.kind === "newt" || r.kind === "sledge" ? r.hp / r.maxHp : 1, hidden, leaf: hasLeaves(r), ...halfPose(r), ...summerPose(r, this.fans), ...actPose(r),
    });
    drawSheet(ctx, r, tick + r.id * 13);
    ctx.restore();
    if (g.aim) drawCarried(ctx, g, l, r, y, tick + r.id * 7);
    if (r.loot) drawPinched(ctx, g, r, mid + 10, y - raiderHeight(r.kind) - 6);
    if (r.haul) this.haul(ctx, g, r.haul, mid, y - raiderHeight(r.kind) - 4, tick + r.id * 7);
    if (wet && !ducked) drawRipple(ctx, mid, y - 4, len * 0.8, tick + r.id * 7);
    if (isSipping(r)) drawGlass(ctx, x - 2, y - raiderHeight(r.kind) * 0.42);
    else if ((r.daze > 0 || isReeling(r)) && !r.under) {
      // Crowed at: stars round its head.
      for (let i = 0; i < 3; i++) {
        const a = tick * 0.16 + (i * Math.PI * 2) / 3;
        // Round Stilts's, wherever that has got to.
        const far = r.wade && isReeling(r) ? x - (r.x - r.wade.col - 0.5) * CELL + 40 : x + 22;
        oval(ctx, far + Math.cos(a) * 18, y - (r.wade && isReeling(r) ? 84 : raiderHeight(r.kind) + 6) + Math.sin(a) * 6, 3.4, 3.4, STRAW);
      }
    }
    if (r.gold) drawGoldCob(ctx, mid, y - raiderHeight(r.kind) - 20 - (r.flying ? 34 : up) + Math.sin(this.clock * 0.09) * 3, 15, this.clock + r.id * 11);
    const barred = ["badger", "wolf", "coat", "newt", "sledge", "raccoon", "slink", "toad", "goat"].includes(r.kind) && r.hp < r.maxHp && !isBig(r);
    if (r.mark) this.mark(ctx, l, r, mid, y, tick, barred);
    drawGawping(ctx, g, r, x, y - up, tick);
    if (isEgged(g, r)) drawMark(ctx, "rowdy", mid + 20, y - raiderHeight(r.kind) - 2, 5.5);
    // While a newt grows back the bar is going the wrong way. A raccoon's is by its feet, with its arms full over its head.
    if (r.with) besideAct(ctx, g, r, x, y, tick);
    if (barred) drawBar(ctx, mid, r.haul || barUnder(r) ? y + 8 : y - up - raiderHeight(r.kind) - 16 - barOver(r), 54, r.hp / r.maxHp, isMending(r) ? "mending" : "theirs");
  }
}
