import type { BeltCard, FlockDef, Game } from "../../game/core/types";
import { BELT_SLIDE } from "../../game/nights/belt";
import { drawnIn } from "../figures/chicks";
import { HZ } from "../../game/core/grid";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, INK, STRAW } from "../../palette";
import { cardBird, cardKey } from "./card";
import { wornBy } from "../figures/hats";
import { lookOn } from "../figures/looks";
import { inRect, type Layout, type Rect } from "../layout";
import { text } from "../text";
import { fillRound } from "../yard/things";
import { Kept } from "./tray";

// The belt along the tray on a market day: planks that run while there is a card to move, and the
// cards riding on them. It moves nearly every frame, so the planks and the card faces are kept as
// pictures and only put in their places here. The tray under it is left as it is.

type Ctx = CanvasRenderingContext2D;

/** From the front of one card to the front of the next, and a card's own size. */
const PITCH = 102;
const CARD_W = 96;
const CARD_H = 80;
/** The post at the front of the belt, and the hatch at the back that the cards come out of. */
const POST = 8;
const HATCH = 16;
const PLANK = 34;

/** A layout with a belt where the corn and the cards would be, and Shoo moved along to the end of it. */
export function beltLayout(l: Layout, holds: number): Layout {
  const belt = { x: l.corn.x, y: 4, w: POST + 6 + holds * PITCH + HATCH, h: 94 };
  return { ...l, belt, cards: [], corn: { ...l.corn, w: 0 }, shoo: { ...l.shoo, x: belt.x + belt.w + 8 } };
}

/** Where a card is just now. */
const cardRect = (belt: Rect, c: BeltCard): Rect => ({ x: belt.x + POST + 5 + c.x * PITCH, y: belt.y + 6, w: CARD_W, h: CARD_H });

/** The frame her picture goes in, on a card with its corner here. */
const frameAt = (x: number, y: number): Rect => ({ x: x + 4, y: y + 4, w: CARD_W - 8, h: CARD_H - 27 });

/** The card under a point. Anywhere down the height of the belt counts, and the gap between two cards is shared. */
export function beltCardAt(g: Game, l: Layout, x: number, y: number): BeltCard | null {
  if (!g.belt || !l.belt || !inRect(l.belt, x, y, 4)) return null;
  return g.belt.find((c) => Math.abs(x - (cardRect(l.belt!, c).x + CARD_W / 2)) <= PITCH / 2) ?? null;
}

/** How big a bird is drawn on a card. */
const SIZE = { chick: 0.74, hen: 0.52, rooster: 0.44 };

export class BeltView {
  private planks = new Kept();
  private kept = new Map<string, Kept>();
  /** How far the planks have run, in units, and the tick they were last moved at. */
  private run = 0;
  private tick = 0;

  /** `k` is pixels to a unit, and `clock` counts frames for the bird that has been picked. */
  draw(ctx: Ctx, g: Game, l: Layout, picked: number | null, keys: boolean, k: number, clock: number) {
    const belt = l.belt;
    if (!belt || !g.belt) return;
    if (this.planks.stale("", l, k)) {
      this.kept.clear();
      this.paintPlanks(belt, k);
    }
    if (g.belt.some((c, i) => c.x > i)) this.run += (Math.max(0, g.tick - this.tick) * BELT_SLIDE * PITCH) / HZ;
    this.tick = g.tick;

    const px = (n: number) => Math.round(n * k);
    const top = px(belt.y);
    const { canvas } = this.planks;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath();
    ctx.rect(px(belt.x), 0, px(belt.w), canvas.height + top);
    ctx.clip();
    ctx.drawImage(canvas, px(belt.x) - (px(this.run) % Math.max(1, px(PLANK))), top);
    g.belt.forEach((card, i) => {
      if (card.id !== picked) this.card(ctx, belt, card, drawnIn(g, card.kind), i, false, keys, k);
    });
    // The one in hand last, so nothing sliding up behind her covers her.
    const hand = g.belt.findIndex((c) => c.id === picked);
    if (hand >= 0) {
      const card = g.belt[hand];
      this.card(ctx, belt, card, drawnIn(g, card.kind), hand, true, keys, k);
      const r = cardRect(belt, card);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      cardBird(ctx, card.kind, frameAt(r.x, r.y + 6), SIZE, clock, 1, drawnIn(g, card.kind));
    }
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ends(ctx, belt);
    ctx.restore();
  }

  private card(ctx: Ctx, belt: Rect, c: BeltCard, def: FlockDef, i: number, picked: boolean, keys: boolean, k: number) {
    const px = (n: number) => Math.round(n * k);
    const r = cardRect(belt, c);
    const x = px(r.x);
    const y = px(r.y + (picked ? 6 : 0));
    ctx.drawImage(this.keep(`${c.kind} ${def.young} ${picked} ${wornBy(c.kind)} ${lookOn(c.kind)}`, CARD_W, CARD_H + 3, k, (pen) => face(pen, def, picked)), x, y);
    if (keys && i < 9) ctx.drawImage(this.keep(`key ${i}`, 18, 18, k, (pen) => cardKey(pen, 9, 9, i + 1)), x + px(3), y + px(3));
  }

  /** A picture by name, painted the first time it is asked for. */
  private keep(name: string, w: number, h: number, k: number, paint: (pen: Ctx) => void): HTMLCanvasElement {
    let made = this.kept.get(name);
    if (!made) {
      made = new Kept();
      made.wipe(w * k, h * k, k);
      paint(made.pen);
      this.kept.set(name, made);
    }
    return made.canvas;
  }

  /** The planks between their rails, one plank longer than the belt so they can run. */
  private paintPlanks(belt: Rect, k: number) {
    const step = Math.max(1, Math.round(PLANK * k));
    const w = Math.round(belt.w * k) + step;
    // In whole pixels, not units, so that one plank along is exactly the same picture.
    this.planks.wipe(w, belt.h * k, 1);
    const { pen } = this.planks;
    const fill = (x: number, y: number, ww: number, h: number, color: string) => {
      pen.fillStyle = color;
      pen.fillRect(Math.round(x), Math.round(y * k), Math.round(ww), Math.max(1, Math.round(h * k)));
    };
    fill(0, 0, w, belt.h, "#2f1a10");
    for (let x = 0; x < w; x += step) {
      fill(x, 5, step - 2 * k, belt.h - 10, "#8a5f3a");
      fill(x, belt.h - 13, step - 2 * k, 8, "#6b4028");
      fill(x + step * 0.3, 5, 1.5 * k, belt.h - 18, "#7a5233");
      fill(x + step * 0.42, belt.h - 11, 3.5 * k, 3.5, "#c9a26b");
    }
    fill(0, 0, w, 4, "#3f2316");
    fill(0, belt.h - 4, w, 4, "#3f2316");
  }
}

/** A card at the origin. Nothing here has a price, so it says what she does instead. A picked bird moves, so she is drawn live. */
function face(pen: Ctx, def: FlockDef, picked: boolean) {
  fillRound(pen, 0, 3, CARD_W, CARD_H, 11, "rgba(20,8,2,0.4)");
  fillRound(pen, 0, 0, CARD_W, CARD_H, 11, picked ? STRAW : CREAM_DEEP);
  fillRound(pen, 4, 4, CARD_W - 8, CARD_H - 27, 8, CREAM);
  text(pen, def.role, CARD_W / 2, CARD_H - 6, 18, INK, "center", 600, 0);
  if (!picked) cardBird(pen, def.id, frameAt(0, 0), SIZE, 0, 1, def);
}

/** The post the front card stops at, and the striped hatch the cards come out of. */
function ends(ctx: Ctx, b: Rect) {
  ctx.fillStyle = "#3f2316";
  ctx.fillRect(b.x, b.y, POST, b.h);
  ctx.fillStyle = "#c9a26b";
  ctx.fillRect(b.x + 2, b.y, 3, b.h);
  const x = b.x + b.w - HATCH;
  ctx.fillStyle = "rgba(20,8,2,0.35)";
  ctx.fillRect(x - 6, b.y, 6, b.h);
  ctx.fillStyle = BARN_DEEP;
  ctx.fillRect(x, b.y, HATCH, b.h);
  const h = b.h / 7;
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? CREAM : BARN;
    ctx.fillRect(x + 3, b.y + i * h, HATCH - 3, h);
  }
}
