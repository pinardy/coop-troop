import type { FlockDef, FlockId, Game, RaiderId, ToolId } from "../../game/core/types";
import { RAIDERS } from "../../game/raiders/raiders";
import { HZ, ROWS } from "../../game/core/grid";
import { nightLabel } from "../../game/nights/levels";
import { isBig, isBoss } from "../../game/raiders/basics";
import { RIVAL_PLANS } from "../../game/raiders/rival";
import { isCold } from "../../game/nights/cold";
import { upgradesOf } from "../../game/birds/upgrades";
import { costOf, rechargeOf } from "../../game/core/stats";
import { isStill } from "../../game/puzzles/stand";
import { isOut } from "../../game/puzzles/sandbox";
import { canCallEarly, earlyBonus, lullLeft, nextWave, progress } from "../../game/core/engine";
import { UNDO_TICKS, undoLeft } from "../../game/core/undo";
import { byEnd } from "../../game/nights/ends";
import { ROUNDS, clockWords, rushTime } from "../../game/nights/rush";
import { densLeft } from "../../game/nights/siege";
import { TOOLS, toolPrice, toolsLeft } from "../../game/nights/tools";
import { dawnWords, sendPrice } from "../../game/together/versus";
import { cornFor, henWords, lightWords } from "../../game/raiders/lead";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, INK, STRAW, STRAW_DEEP } from "../../palette";
import { Ahead } from "./ahead";
import { AimSign } from "./aim";
import { drawBell } from "./bell";
import { BeltView } from "./belt";
import { BoonRow } from "./boons";
import { BargainRow } from "./pedlar";
import { RunTag, drawTag, tagFor, withTag } from "./run";
import { CARD_KEYS, cardBird, cardKey } from "./card";
import { Coming } from "./coming";
import { STILL, drawRaider, raiderHeight, raiderLength } from "../figures/critters";
import { DetailView } from "./detail";
import { Feat } from "./feat";
import { drawnIn } from "../figures/chicks";
import { wornBy } from "../figures/hats";
import { lookOn } from "../figures/looks";
import { BAR_H, type Layout, type Rect } from "../layout";
import { drawLookButton } from "../yard/ping";
import { hasPocket, pocketButton } from "../yard/pocket";
import { drawAirBoards, drawAirSign } from "../yard/vane";
import { airOf, isOutdone } from "../../game/nights/vane";
import { drawPassButton, passShows } from "../yard/duo";
import { passIn } from "../../game/nights/duo";
import { overSigns } from "./focus";
import { drawFloodSign } from "../yard/flood";
import { drawHeatSign } from "../yard/heat";
import { drawColdSign } from "../yard/snow";
import { drawTool } from "../yard/tools";
import { drawWeatherSign } from "../yard/weather";
import { drawVisitorSign } from "../yard/visitor";
import type { Ui } from "../scene";
import { fontOf, text } from "../text";
import { drawCorn, drawGoldCob, drawHeart, drawStar, fillRound, oval, roundRect } from "../yard/things";
import { TeamView } from "./team";
import { Tray } from "./tray";
import { AFTER_MOVES } from "../yard/cart";

// Everything over the yard that is not in it: the tray along the top with its cards and buttons, who is coming,
// how far through the night it is, and the line of advice. What does not move is kept in pictures: see tray.ts.

type Ctx = CanvasRenderingContext2D;

/** A card in the tray: a bird to call out, a tool to put down or, in the foxes' turn, a raider to send. */
interface Card {
  i: number;
  r: Rect;
  bird?: FlockId;
  raider?: RaiderId;
  tool?: ToolId;
  /** Of a tool, or of Slink: how many more there are of it. */
  left?: number;
  price: number;
  /** Only being poor turns the price red, but a bird out of breath greys the card just the same. */
  poor: boolean;
  grey: boolean;
  /** How much of her rest a bird has still to have, from 0 to 1. */
  wait: number;
  picked: boolean;
  /** How many of her two upgrades she has. */
  stars: number;
  /** How many traits she has: a chick has two. */
  heart?: number;
  /** How she is drawn, which goes by how grown she is. */
  def?: FlockDef;
}

/** The buttons, as pieces of the tray. The cards come after them. */
const CORN = 0;
const SHOO = 1;
const EARLY = 2;
const SPEED = 3;
const LOOK = 4;
const PASS = 5;
const CARDS = 6;

/** How big a bird is drawn on a card. */
const SIZE = { chick: 0.78, hen: 0.55, rooster: 0.46 };
/** How tall the picture is on a card of the usual size, which is what that is for. */
const TALL = BAR_H - 46;

export class Hud {
  private tray = new Tray(plank);
  private belt = new BeltView();
  private coming = new Coming();
  private ahead = new Ahead();
  private held = new BoonRow();
  private struck = new BargainRow();
  private feat = new Feat();
  private run = new RunTag();
  private aim = new AimSign();
  private details = new DetailView();
  readonly team = new TeamView();
  /** How swollen the corn is, from 1 down to 0. */
  private pulse = 0;
  /** A card that was tapped and could not be used: which, and for how much longer it shakes its head. */
  private nope: { kind: FlockId | RaiderId | ToolId; t: number } | null = null;

  refuse(kind: FlockId | RaiderId | ToolId) {
    this.nope = { kind, t: 18 };
  }

  /** Corn has gone into the store. */
  swell() {
    this.pulse = 1;
  }

  step() {
    this.pulse = Math.max(0, this.pulse - 0.08);
    this.team.step();
    this.feat.step();
    this.run.step();
    if (this.nope && --this.nope.t <= 0) this.nope = null;
  }

  /** `k` is pixels to a unit, and `clock` counts frames for whatever moves. */
  draw(ctx: Ctx, g: Game, l: Layout, ui: Ui, k: number, clock: number) {
    const { tray } = this;
    // While a last stand is being set out, everyone who will ever come is up on the boards, and the button starts it.
    const still = isStill(g);
    tray.begin(l, k);

    const swelling = this.pulse > 0;
    const store = g.sand ? ENDLESS_CORN : String(cornFor(g));
    tray.piece(CORN, l.corn, swelling || g.belt ? "" : store, (pen) => corn(pen, l, store, 0));
    // For a few seconds after a bird is put down it is Undo instead, with a line under it that runs out in steps.
    const back = ui.shooing ? 0 : Math.ceil((undoLeft(g) / UNDO_TICKS) * 12) / 12;
    const shows = g.nests || (ui.pack && !g.sand) ? "" : back ? `undo ${back}` : ui.shooing ? "on" : "off";
    tray.piece(SHOO, l.shoo, shows, (pen) => (back ? undo(pen, l, back) : shoo(pen, l, ui.shooing)));
    const waiting = g.status === "playing" && !!nextWave(g);
    const can = canCallEarly(g);
    const bonus = earlyBonus(g);
    const sends = !waiting ? "" : still ? "go" : !can ? "wait" : g.belt ? "card" : `+${bonus}`;
    const inRow = waiting ? tagFor(g) : 0;
    tray.piece(EARLY, withTag(l.early), sends && `${sends} ${inRow}`, (pen) => {
      if (still) go(pen, l);
      else early(pen, l, can, bonus, !!g.belt);
      if (inRow) drawTag(pen, l, inRow);
    });
    tray.piece(SPEED, l.speed, ui.slow ? "half" : ui.speed > 1 ? "fast" : "slow", (pen) => speed(pen, l, ui.speed > 1, !!ui.slow));
    if (l.look) {
      const r = l.look;
      const rest = !ui.looks?.may(ui.looks.me, performance.now());
      tray.piece(LOOK, r, ui.looking ? "on" : rest ? "rest" : "off", (pen) => drawLookButton(pen, r, !!ui.looking, rest));
    }
    if (l.pass) tray.piece(PASS, l.pass, passShows(g, ui), (pen) => drawPassButton(pen, l.pass!, !!ui.passing, passIn(g), ui.keys, !!g.ends));
    const cards = cardsIn(g, l, ui);
    // One that is shaking its head is drawn live, and so is a picked bird, since she moves.
    const shaking = (c: Card) => this.nope?.kind === (c.bird ?? c.raider ?? c.tool);
    const moves = (c: Card) => c.picked && !!c.bird;
    for (const c of cards) {
      const hat = c.bird && wornBy(c.bird);
      const show = `${c.bird ?? c.raider ?? c.tool} ${c.left} ${c.picked} ${c.poor} ${c.grey} ${ui.keys} ${c.price} ${c.stars} ${c.heart} ${c.def?.young} ${hat} ${c.bird && lookOn(c.bird)}`;
      tray.piece(CARDS + c.i, c.r, shaking(c) ? "" : show, (pen) => {
        cardFace(pen, c, 0);
        if (!moves(c)) cardPicture(pen, c, 0, ui.keys, 0);
      });
    }
    tray.show(ctx);

    this.belt.draw(ctx, g, l, ui.selected ? ui.beltPick ?? null : null, ui.keys, k, clock);
    if (swelling) corn(ctx, l, store, this.pulse);
    for (const c of cards) {
      const shake = shaking(c) ? Math.sin(this.nope!.t * 1.4) * 5 : 0;
      if (shaking(c)) cardFace(ctx, c, shake);
      if (shaking(c) || moves(c)) cardPicture(ctx, c, shake, ui.keys, clock);
      if (c.wait > 0) {
        // The shade that lifts as she gets her breath back.
        ctx.fillStyle = "rgba(43,26,18,0.5)";
        topOf(ctx, c.r.x + shake, c.r.y + (c.picked ? 6 : 0), c.r.w, c.r.h, 11, c.r.h * Math.min(1, c.wait));
        ctx.fill();
      }
    }

    if (inRow) this.run.draw(ctx, g, l);
    if (g.level.farm) drawBell(ctx, g, l);
    if (g.gold > 0) goldButton(ctx, l, g.gold, !!ui.gilding, clock);
    if (hasPocket(g)) pocketButton(ctx, l, g, !!ui.pocketing, ui.keys);
    bossBar(ctx, g, l);
    nightBar(ctx, g, l);
    if (g.boons.length) this.held.show(ctx, g.boons, l, k);
    if (g.aim) this.aim.draw(ctx, g, l, k);
    if (g.pedlar?.struck.length) this.struck.show(ctx, g, l, k);
    this.feat.draw(ctx, g, l, k, !!ui.featDone);
    // The plate with the other's corn stands where the name does, which then goes under the bar.
    const plate = !!l.give && l.give.y > l.bar;
    byTheBar(ctx, g, nameOf(g, ui, l), plate ? l.meter.x + l.meter.w : l.meter.x - 14, l.meter.y + l.meter.h + (plate ? 22 : -1), "right");
    if (ui.pal) this.team.plate(ctx, g, l, ui.pal, ui.keys);

    if (still) this.ahead.draw(ctx, g.level, l, k);
    /** The vane's own first, and the night's after it unless that is out of it for now. */
    const weather = () => {
      const from = drawAirSign(ctx, g, l, airOf(g) === "rain" ? 0 : drawColdSign(ctx, g, l, clock));
      return isOutdone(g) ? from : drawWeatherSign(ctx, g, l, clock, from);
    };
    const ground = () => drawHeatSign(ctx, g, l, drawFloodSign(ctx, g, l, clock, weather()));
    const from = ui.focus && overSigns(l, ui.focus) ? 0 : drawVisitorSign(ctx, g, l, clock, ground());
    const edge = still ? l.sw : this.coming.draw(ctx, g, l, k);
    if (!ui.pal || !this.team.say(ctx, g, l, ui.pal, edge, from)) advice(ctx, g, l, ui, edge, from);
    if (ui.detail) this.details.draw(ctx, g, l, ui, k);
    if (ui.pocketing && g.pocket?.id === "vane") drawAirBoards(ctx, g, l, ui.air ?? null, clock);
  }
}

function cardsIn(g: Game, l: Layout, ui: Ui): Card[] {
  const out: Card[] = [];
  l.cards.forEach((r, i) => {
    const raider = ui.pack?.[i];
    const bird = ui.pack ? undefined : ui.flock[i];
    if (raider) {
      const price = sendPrice(g, raider)!;
      const poor = cornFor(g) < price;
      // Slink goes once and no more.
      const left = g.lead && raider === "slink" ? Number(g.rival === "due") : undefined;
      out.push({ i, r, raider, left, price, poor, grey: poor || left === 0, wait: 0, picked: raider === ui.sending, stars: 0 });
    } else if (bird) {
      const price = costOf(g, bird);
      const wait = g.recharge[bird] / (rechargeOf(g, bird) * HZ);
      const poor = g.corn < price;
      out.push({
        i, r, bird, price, poor, grey: poor || wait > 0, wait, picked: bird === ui.selected, stars: upgradesOf(g, bird).length,
        heart: g.chicks[bird] ? 2 : Number(!!g.traits[bird]), def: drawnIn(g, bird),
      });
    }
  });
  l.tools?.forEach((r, n) => {
    const tool = ui.tools?.[n];
    if (!tool) return;
    const price = g.sand ? 0 : toolPrice(g, tool);
    const left = toolsLeft(g, tool);
    const poor = g.corn < price;
    out.push({ i: l.cards.length + n, r, tool, left, price, poor: poor && left > 0, grey: poor || left <= 0, wait: 0, picked: tool === ui.tool, stars: 0 });
  });
  return out;
}

/** A name, as big as there is room for. */
function named(ctx: Ctx, name: string, x: number, y: number, w: number) {
  ctx.font = fontOf(700, 20);
  text(ctx, name, x, y, Math.min(20, (20 * w) / ctx.measureText(name).width), INK, "center", 700, 0);
}

/** With a whole hedge of raiders on the tray there is no reading a name under each, so they have the room for their pictures. The strip over the grass says who has been picked. */
const NARROW = 70;
const nameless = ({ r, raider, price }: Card) => !!raider && !price && r.w < NARROW;
/** How much of a card is under its picture. */
const footOf = (c: Card) => (nameless(c) ? 8 : 34);

/** What a card calls a raider whose first word does not say what it is. */
const SHORT: Partial<Record<RaiderId, string>> = { coat: "Rats", newt: "Newt" };

/** A card without its picture. */
function cardFace(ctx: Ctx, card: Card, shake: number) {
  const { r, raider, tool, picked, price, poor } = card;
  const x = r.x + shake;
  const y = r.y + (picked ? 6 : 0);
  fillRound(ctx, x, y + 3, r.w, r.h, 11, "rgba(20,8,2,0.35)");
  fillRound(ctx, x, y, r.w, r.h, 11, picked ? STRAW : CREAM_DEEP);
  fillRound(ctx, x + 4, y + 4, r.w - 8, r.h - footOf(card), 8, CREAM);
  if (nameless(card)) return;
  // Letting one in costs nothing in the sandbox, so there it is who it is that goes under the picture.
  if (raider && !price) return named(ctx, SHORT[raider] ?? RAIDERS[raider].name.split(" ")[0], x + r.w / 2, y + r.h - 9, r.w - 10);
  if (tool && !price) return named(ctx, TOOLS[tool].name, x + r.w / 2, y + r.h - 9, r.w - 10);
  // The whole flock on a square screen leaves each card no room to spare, and then the price goes without its corn.
  const bare = r.w < 66;
  if (!bare) {
    // Not enough corn is a faint cob as well as a red price, which on a card that is resting too would be all there was to say so.
    ctx.globalAlpha = poor ? 0.3 : 1;
    drawCorn(ctx, x + (r.w < 80 ? 14 : 22), y + r.h - 15, 10);
    ctx.globalAlpha = 1;
  }
  text(ctx, String(price), x + r.w / 2 + (bare ? 0 : 10), y + r.h - 8, r.w < 80 ? 19 : 21, poor ? BARN_DEEP : INK, "center", 700, 0);
}

/** The bird or the raider on a card, and what goes over it: the number of its key, a star, and the grey. */
function cardPicture(ctx: Ctx, c: Card, shake: number, keys: boolean, clock: number) {
  const { r, picked } = c;
  const x = r.x + shake;
  const y = r.y + (picked ? 6 : 0);
  const frame = { x: x + 4, y: y + 4, w: r.w - 8, h: r.h - footOf(c) };
  // In the sandbox the cards are not as tall, and nobody should lose her comb over it.
  const z = Math.min(1, frame.h / TALL);
  const size = { chick: SIZE.chick * z, hen: SIZE.hen * z, rooster: SIZE.rooster * z };
  if (c.raider) cardRaider(ctx, c.raider, frame);
  else if (c.tool) cardTool(ctx, c.tool, frame);
  else if (picked) cardBird(ctx, c.bird!, frame, size, clock, c.i, c.def);
  else cardBird(ctx, c.bird!, frame, size, 0, 1, c.def);
  if (keys && CARD_KEYS[c.i]) cardKey(ctx, x + 12, y + 12, CARD_KEYS[c.i]);
  // One star in the corner for each of her upgrades, one under the other to keep off her head.
  if (c.stars) {
    fillRound(ctx, x + r.w - 25, y + 3, 22, 22 + (c.stars - 1) * 17, 11, "rgba(43,26,18,0.75)");
    for (let n = 0; n < c.stars; n++) drawStar(ctx, x + r.w - 14, y + 14.5 + n * 17, 8, STRAW);
  }
  // And a heart in the other for her trait, under the key. A chick has two.
  for (let n = 0; n < (c.heart ?? 0); n++) drawHeart(ctx, x + 13, y + (keys ? 32 : 14) + n * 16, 7, BARN);
  if ((c.left || (c.raider && c.left === 0)) && c.left !== Infinity) {
    fillRound(ctx, x + r.w - 34, y + 3, 31, 24, 12, "rgba(43,26,18,0.75)");
    text(ctx, `×${c.left}`, x + r.w - 18.5, y + 21.5, 19.5, CREAM, "center", 700, 0);
  }
  if (c.grey) {
    fillRound(ctx, x, y, r.w, r.h, 11, "rgba(43,26,18,0.42)");
  }
}

function cardRaider(ctx: Ctx, kind: RaiderId, f: Rect) {
  const flying = kind === "hawk" || kind === "magpie";
  const z = Math.min(76 / raiderLength(kind), 46 / raiderHeight(kind));
  const x = f.x + f.w / 2;
  const y = f.y + f.h;
  ctx.save();
  roundRect(ctx, f.x, f.y, f.w, f.h, 8);
  ctx.clip();
  oval(ctx, x, y - 2, 38, 8, "#cfe3b4");
  ctx.translate(x - (raiderLength(kind) * z) / 2, y - 3 + (flying ? 34 : 0));
  ctx.scale(z, z);
  drawRaider(ctx, kind, { ...STILL, flying });
  ctx.restore();
}

function cardTool(ctx: Ctx, kind: ToolId, f: Rect) {
  const z = (f.h - 5) / 90;
  ctx.save();
  roundRect(ctx, f.x, f.y, f.w, f.h, 8);
  ctx.clip();
  oval(ctx, f.x + f.w / 2, f.y + f.h - 2, 32, 7, "#cfe3b4");
  // The spray wants a little room to one side.
  ctx.translate(f.x + f.w / 2 - (kind === "sprinkler" ? 9 : 0), f.y + f.h - 3);
  ctx.scale(kind === "sprinkler" ? z * 1.3 : z, kind === "sprinkler" ? z * 1.3 : z);
  drawTool(ctx, kind);
  ctx.restore();
}

/** The bare plank, with the pause button, which never changes. */
function plank(ctx: Ctx, l: Layout) {
  ctx.fillStyle = "#5a3421";
  ctx.fillRect(0, 0, l.sw, BAR_H);
  ctx.fillStyle = "#4a2a1a";
  for (let x = 140; x < l.sw; x += 230) ctx.fillRect(x, 0, 2, BAR_H);
  ctx.fillStyle = "#3f2316";
  ctx.fillRect(0, BAR_H - 5, l.sw, 5);
  ctx.fillStyle = "rgba(20,8,2,0.25)";
  ctx.fillRect(0, BAR_H, l.sw, 4);

  const cx = l.pause.x + l.pause.w / 2;
  const cy = l.pause.y + l.pause.h / 2;
  oval(ctx, cx, cy + 3, l.pause.w / 2, l.pause.h / 2, STRAW_DEEP);
  oval(ctx, cx, cy, l.pause.w / 2, l.pause.h / 2, STRAW);
  ctx.fillStyle = INK;
  ctx.fillRect(cx - 11, cy - 13, 8, 26);
  ctx.fillRect(cx + 3, cy - 13, 8, 26);
}

/** Corn in hand, swollen for a moment after a pickup. */
function corn(ctx: Ctx, l: Layout, n: string, swell: number) {
  const c = l.corn;
  fillRound(ctx, c.x, c.y, c.w, c.h, 14, "#3f2316");
  drawCorn(ctx, c.x + c.w / 2, c.y + 30, 22 * (1 + swell * 0.18));
  if (n === ENDLESS_CORN) return endless(ctx, c.x + c.w / 2, c.y + c.h - 21);
  text(ctx, n, c.x + c.w / 2, c.y + c.h - 10, 30, CREAM, "center", 700, 2);
}

/** What stands for the corn in hand where it never runs out, and the sign for it, drawn because the font has none. */
const ENDLESS_CORN = "endless";
function endless(ctx: Ctx, x: number, y: number) {
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x + 9, y - 13, x + 25, y - 13, x + 25, y);
  ctx.bezierCurveTo(x + 25, y + 13, x + 9, y + 13, x, y);
  ctx.bezierCurveTo(x - 9, y - 13, x - 25, y - 13, x - 25, y);
  ctx.bezierCurveTo(x - 25, y + 13, x - 9, y + 13, x, y);
  ctx.stroke();
}

function shoo(ctx: Ctx, l: Layout, on: boolean) {
  const s = l.shoo;
  fillRound(ctx, s.x, s.y, s.w, s.h, 14, on ? STRAW : "#3f2316");
  ctx.strokeStyle = on ? INK : CREAM;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(s.x + s.w / 2 + 3, s.y + 28, 13, Math.PI * 0.45, Math.PI * 1.65);
  ctx.stroke();
  ctx.fillStyle = on ? INK : CREAM;
  ctx.beginPath();
  ctx.moveTo(s.x + s.w / 2 + 4, s.y + 6);
  ctx.lineTo(s.x + s.w / 2 + 17, s.y + 15);
  ctx.lineTo(s.x + s.w / 2 + 3, s.y + 23);
  ctx.closePath();
  ctx.fill();
  text(ctx, "Shoo", s.x + s.w / 2, s.y + s.h - 9, 19.5, on ? INK : CREAM, "center", 600, 0);
}

/** The same button while there is a bird to take back. */
function undo(ctx: Ctx, l: Layout, left: number) {
  const s = l.shoo;
  fillRound(ctx, s.x, s.y, s.w, s.h, 14, CREAM);
  const x = s.x + s.w / 2;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 12, s.y + 19);
  ctx.lineTo(x + 5, s.y + 19);
  ctx.arc(x + 5, s.y + 28, 9, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x - 7, s.y + 37);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(x - 20, s.y + 19);
  ctx.lineTo(x - 8, s.y + 10);
  ctx.lineTo(x - 8, s.y + 28);
  ctx.closePath();
  ctx.fill();
  text(ctx, "Undo", x, s.y + s.h - 15, 19.5, INK, "center", 600, 0);
  ctx.fillStyle = BARN;
  ctx.fillRect(s.x + 12, s.y + s.h - 9, (s.w - 24) * left, 4);
}

/** Send for the next wave: what it pays, while there is a wave to send for. With a belt that is the next card. */
function early(ctx: Ctx, l: Layout, can: boolean, bonus: number, card: boolean) {
  const e = l.early;
  fillRound(ctx, e.x, e.y + 3, e.w, e.h, 16, can ? STRAW_DEEP : "#3f2316");
  fillRound(ctx, e.x, e.y, e.w, e.h, 16, can ? STRAW : "#4a2a1a");
  if (can) {
    text(ctx, "Send them", e.x + e.w / 2, e.y + (bonus > 0 || card ? 27 : 40), 20, INK, "center", 600, 0);
    if (card) text(ctx, "+1 card", e.x + e.w / 2, e.y + 52, 21, BARN_DEEP, "center", 700, 0);
    if (bonus > 0) {
      drawCorn(ctx, e.x + e.w / 2 - 28, e.y + 44, 10);
      text(ctx, `+${bonus}`, e.x + e.w / 2 + 8, e.y + 52, 21, BARN_DEEP, "center", 700, 0);
    }
  } else text(ctx, "On their way", e.x + e.w / 2, e.y + 40, 19.5, CREAM_DEEP, "center", 500, 0);
}

/** The same button while a last stand is being set out: it is what starts it. */
function go(ctx: Ctx, l: Layout) {
  const e = l.early;
  fillRound(ctx, e.x, e.y + 3, e.w, e.h, 16, "#3f7a34");
  fillRound(ctx, e.x, e.y, e.w, e.h, 16, "#7cc46c");
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(e.x + 34, e.y + 18);
  ctx.lineTo(e.x + 58, e.y + 32);
  ctx.lineTo(e.x + 34, e.y + 46);
  ctx.closePath();
  ctx.fill();
  text(ctx, "Go", e.x + 90, e.y + 43, 32, INK, "center", 700, 0);
}

function speed(ctx: Ctx, l: Layout, on: boolean, half: boolean) {
  const r = l.speed;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  oval(ctx, cx, cy + 3, r.w / 2, r.h / 2, STRAW_DEEP);
  oval(ctx, cx, cy, r.w / 2, r.h / 2, on ? CREAM : STRAW);
  if (half) return text(ctx, "½", cx, cy + 12, 34, INK, "center", 700, 0);
  ctx.fillStyle = INK;
  for (const dx of [-12, 2]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx, cy - 12);
    ctx.lineTo(cx + dx + 13, cy);
    ctx.lineTo(cx + dx, cy + 12);
    ctx.closePath();
    ctx.fill();
  }
}

/** The golden cobs in hand, over the hedge. Drawn live: it is one cob, and it shines. */
function goldButton(ctx: Ctx, l: Layout, n: number, on: boolean, clock: number) {
  const r = l.gold;
  const x = r.x + r.w / 2;
  const y = r.y + r.h / 2;
  oval(ctx, x, y + 4, r.w / 2, r.h / 2, "rgba(20,8,2,0.45)");
  oval(ctx, x, y, r.w / 2, r.h / 2, on ? STRAW : "#3f2316");
  drawGoldCob(ctx, x - 2, y, 25, clock);
  oval(ctx, r.x + r.w - 15, r.y + r.h - 16, 15, 15, on ? INK : CREAM);
  text(ctx, String(n), r.x + r.w - 15, r.y + r.h - 8, 23, on ? CREAM : INK, "center", 700, 0);
}

const BOSS_BAR: Partial<Record<RaiderId, string>> = { reynard: "#c9582c", slink: "#e0402f", boreas: "#a9c6dc", tusker: "#8d7466", stilts: "#7f97a8", percival: "#1f7f9c" };
/** A name at the end of one of the two bars. Cream would be lost on snow, so in winter it has a plate behind it. */
function byTheBar(ctx: Ctx, g: Game, name: string, x: number, y: number, align: "left" | "right") {
  if (isCold(g.level)) {
    ctx.font = fontOf(600, 19.5);
    const w = ctx.measureText(name).width;
    fillRound(ctx, (align === "left" ? x : x - w) - 8, y - 17, w + 16, 22, 11, "rgba(20,8,2,0.6)");
  }
  text(ctx, name, x, y, 19.5, CREAM, align, 600, 2);
}

/** A boss gets a bar of its own, opposite the night's. Where there are more than one of them they share the room. */
function bossBar(ctx: Ctx, g: Game, l: Layout) {
  const bosses = g.raiders.filter(isBig);
  const m = l.meter;
  // On the road, how long until the ground moves is there already, and that is no time to lose sight of it.
  const from = g.cart ? AFTER_MOVES : 0;
  const each = (420 - from) / bosses.length;
  const w = bosses.length > 1 ? each - 92 : from ? 112 : 300;
  bosses.forEach((boss, i) => {
    const x = l.fx + from + i * each;
    fillRound(ctx, x - 4, m.y - 4, w + 8, m.h + 8, 11, "rgba(20,8,2,0.55)");
    fillRound(ctx, x, m.y, Math.max(m.h, w * Math.max(0, boss.hp / boss.maxHp)), m.h, 7, BOSS_BAR[boss.kind] ?? "#7a4f2e");
    // A notch for each of the tricks Slink has to get through.
    if (boss.grand !== undefined) for (let n = 1; n < RIVAL_PLANS.length; n++) fillRound(ctx, x + (w * n) / RIVAL_PLANS.length - 1.5, m.y, 3, m.h, 0, "rgba(20,8,2,0.7)");
    // And one at the half, on a night where that changes what the boss does.
    if (g.level.halfway && isBoss(boss.kind)) fillRound(ctx, x + w / 2 - 2, m.y - 4, 4, m.h + 8, 0, CREAM);
    byTheBar(ctx, g, RAIDERS[boss.kind].name, x + w + (bosses.length > 1 ? 10 : 16), m.y + m.h - 1, "left");
  });
}

/** What the bar says where there is no night to be part of the way through, or "". */
function inWords(g: Game): string {
  if (g.nests) return `Nests ${g.nests.filter(Boolean).length} of ${ROWS}`;
  if (g.vs) return dawnWords(g);
  if (g.lead) return lightWords(g);
  if (g.rush) return g.wave ? `Round ${g.wave} of ${ROUNDS.length} · ${clockWords(rushTime(g))}` : `Quiet for ${clockWords(Math.ceil(lullLeft(g)) * HZ)}`;
  if (g.sand) {
    const got = g.sand.inside.reduce((a, b) => a + b, 0);
    return `${g.sand.on ? `Wave ${g.wave}` : isOut(g) ? "Let loose" : got ? "Quiet again" : "All quiet"}${got ? `: ${got} got in` : ""}`;
  }
  if (g.siege) return `${densLeft(g) ? `${densLeft(g)} of ${g.siege.dens.length} dens up` : "Every den down"}${g.wave ? ` · wave ${g.wave}` : ""}`;
  if (g.eggs) return g.eggs.length ? `${g.eggs.length} ${g.eggs.length === 1 ? "egg" : "eggs"} left` : "All cracked";
  return g.level.endless ? `Wave ${Math.max(1, g.wave)}` : "";
}

/** How far through the night: fills from the right, as the raiders come from the right. */
function nightBar(ctx: Ctx, g: Game, l: Layout) {
  const m = l.meter;
  fillRound(ctx, m.x - 4, m.y - 4, m.w + 8, m.h + 8, 11, "rgba(20,8,2,0.55)");
  const words = inWords(g);
  if (words) return text(ctx, words, m.x + m.w / 2, m.y + m.h, 19.5, CREAM, "center", 600, 0);
  const done = progress(g);
  fillRound(ctx, m.x + m.w * (1 - done), m.y, Math.max(m.h, m.w * done), m.h, 7, BARN);
  // A flag for each big raid.
  g.plan.forEach((w, i) => {
    if (!w.big) return;
    const x = m.x + m.w * (1 - (i + 0.5) / g.plan.length);
    ctx.fillStyle = CREAM;
    ctx.fillRect(x - 1.5, m.y - 16, 3, m.h + 14);
    ctx.fillStyle = g.wave > i ? CREAM_DEEP : STRAW;
    // It flies to the right, and to the left as well for one that is by both ends of the yard.
    for (const way of g.ends && byEnd(w).far ? [1, -1] : [1]) {
      ctx.beginPath();
      ctx.moveTo(x + way, m.y - 17);
      ctx.lineTo(x + 17 * way, m.y - 11);
      ctx.lineTo(x + way, m.y - 5);
      ctx.closePath();
      ctx.fill();
    }
  });
  oval(ctx, m.x + m.w * (1 - done), m.y + m.h / 2, 11, 11, "#e2742f");
  oval(ctx, m.x + m.w * (1 - done) - 4, m.y + m.h / 2 + 2, 5, 3.4, CREAM);
}

/** What the night is called, and, with two playing, what the other one has in the store. */
function nameOf(g: Game, ui: Ui, l: Layout): string {
  const { level } = g;
  const name = nightLabel(level);
  if (ui.pal && g.mate && !l.give && !g.belt) return `${name} · ${ui.pal} has ${g.mate.corn}`;
  if (g.lead) return henWords(g);
  if (level.easy) return `${name}, easy`;
  if (level.rush) return ui.best ? `${name}, best ${clockWords(ui.best)}` : name;
  // The rest have no bales because of what they are, and not because anyone asked for it harder.
  return level.hard && !level.eggs && !level.own && !level.stand && !level.daily ? `${name}, hard` : name;
}

/** A line of advice, in the strip between the tray and the grass. It keeps to the left of `edge`, and to the right of `from`. */
function advice(ctx: Ctx, g: Game, l: Layout, ui: Ui, edge: number, from: number) {
  const wait = lullLeft(g);
  const line = ui.hint || (wait > 0 && wait < 12 ? `Raiders in ${Math.ceil(wait)}` : "");
  if (!line) return;
  const y = Math.min(BAR_H + 30, l.fy - 6);
  ctx.font = fontOf(600, 22);
  const w = ctx.measureText(line).width + 36;
  const x = Math.max(from + w / 2 + 8, Math.min(edge - w / 2 - 8, l.fx + (l.cols * l.cell) / 2));
  fillRound(ctx, x - w / 2, y - 23, w, 32, 16, "rgba(43,26,18,0.82)");
  text(ctx, line, x, y, 22, CREAM, "center", 600, 0);
}

/** The top `cut` of a rounded rectangle, as a path. Much cheaper than clipping to the whole of it. */
function topOf(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, cut: number) {
  // How far round the corners the cut comes: past the start of the top ones, and into the bottom ones.
  const up = Math.asin(Math.max(0, r - cut) / r);
  const down = Math.asin(Math.max(0, cut - h + r) / r);
  ctx.beginPath();
  ctx.arc(x + r, y + r, r, Math.PI + up, Math.PI * 1.5);
  ctx.arc(x + w - r, y + r, r, Math.PI * 1.5, Math.PI * 2 - up);
  if (down > 0) {
    ctx.arc(x + w - r, y + h - r, r, 0, down);
    ctx.arc(x + r, y + h - r, r, Math.PI - down, Math.PI);
  } else if (cut > r) {
    ctx.lineTo(x + w, y + cut);
    ctx.lineTo(x, y + cut);
  }
  ctx.closePath();
}
