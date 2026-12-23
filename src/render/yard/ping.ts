import { COLS } from "../../game/nights/levels";
import type { Who } from "../../game/core/types";
import { BARN, CREAM, INK, STRAW } from "../../palette";
import { CELL, standX, standY, type Layout, type Rect } from "../layout";
import { fontOf, text } from "../text";
import { fillRound } from "./things";

// "Look here": with two playing, either can plant a flag in a lane for the other to see. It is a message and
// not part of the yard, so it goes straight across and does not wait its turn, and nothing in the game knows of it.

type Ctx = CanvasRenderingContext2D;

export interface Look {
  who: Who;
  name: string;
  row: number;
  col: number;
  /** When it was planted, in milliseconds. */
  at: number;
}

/** How long a flag stays up. */
export const LOOK_MS = 2600;
/** The least time between two flags from one player, and the most there may be in a while. */
const GAP = 900;
const MOST = 3;
const WHILE = 8000;
/** What comes over the line is allowed a little more, since a slow line can bunch flags up that were not. */
const SLACK = 0.5;

/** The flags that are up, and whether a player may plant another. */
export class Looks {
  private shown = new Map<Who, Look>();
  private times: [number[], number[]] = [[], []];

  constructor(readonly me: Who) {}

  may(who: Who, now: number): boolean {
    const ease = who === this.me ? 1 : SLACK;
    const lately = this.times[who].filter((t) => now - t < WHILE * ease);
    return lately.length < MOST && (!lately.length || now - lately[lately.length - 1] >= GAP * ease);
  }

  /** Plants one, in place of that player's last. False if it is too soon. */
  add(look: Look): boolean {
    if (!this.may(look.who, look.at)) return false;
    const { who, at } = look;
    this.times[who] = [...this.times[who].filter((t) => at - t < WHILE), at];
    this.shown.set(who, look);
    return true;
  }

  live(now: number): Look[] {
    for (const [who, look] of this.shown) if (now - look.at >= LOOK_MS) this.shown.delete(who);
    return [...this.shown.values()];
  }
}

/** The button for it: in the tray, past Shoo, where a pair's four cards leave plenty of room. */
export const lookRect = (l: Layout): Rect => ({ ...l.shoo, x: l.shoo.x + l.shoo.w + 8 });

function pennant(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w + h * 0.45, y);
  ctx.lineTo(x + w, y + h / 2);
  ctx.lineTo(x + w + h * 0.45, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
}

/** `rest` is while it is too soon for another. */
export function drawLookButton(ctx: Ctx, r: Rect, on: boolean, rest: boolean) {
  const ink = on ? INK : CREAM;
  fillRound(ctx, r.x, r.y, r.w, r.h, 14, on ? STRAW : "#3f2316");
  ctx.globalAlpha = rest ? 0.4 : 1;
  ctx.fillStyle = ink;
  ctx.fillRect(r.x + r.w / 2 - 16, r.y + 11, 4, 38);
  pennant(ctx, r.x + r.w / 2 - 12, r.y + 12, 22, 19);
  text(ctx, "Look", r.x + r.w / 2, r.y + r.h - 9, 18, ink, "center", 600, 0);
  ctx.globalAlpha = 1;
}

/** The lane, lit under everybody's feet; and later the flags, over everybody's heads. */
export function drawLooks(ctx: Ctx, l: Layout, looks: Look[], now: number, over: boolean) {
  for (const look of looks) {
    const t = now - look.at;
    const fade = Math.min(1, (LOOK_MS - t) / 350);
    if (!over) {
      ctx.fillStyle = `rgba(255,232,150,${(0.4 + Math.sin(t * 0.012) * 0.12) * fade})`;
      ctx.fillRect(l.fx, l.fy + look.row * CELL, COLS * CELL, CELL);
      continue;
    }
    // The host's straw and the guest's red, the same on both screens.
    const straw = look.who === 0;
    const up = Math.min(1, t / 160);
    // Down from above, and a little too far.
    const drop = (1 - up) * -60 + Math.sin(up * Math.PI) * 6;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(up, fade));
    ctx.font = fontOf(700, 24);
    const w = Math.max(46, ctx.measureText(look.name).width + 20);
    // By the right-hand hedge it flies the other way, so the name is never off the edge.
    const x = standX(l, look.col);
    const y = standY(l, look.row) + drop;
    const left = look.col > COLS - 3;
    ctx.fillStyle = "rgba(20,8,2,0.35)";
    ctx.fillRect(x - 13, y - 3, 26, 6);
    ctx.fillStyle = INK;
    ctx.fillRect(x - 3, y - 92, 6, 92);
    ctx.save();
    ctx.translate(x, y - 90);
    if (left) ctx.scale(-1, 1);
    ctx.fillStyle = INK;
    pennant(ctx, 3, 4, w, 36);
    ctx.fillStyle = straw ? STRAW : BARN;
    pennant(ctx, 3, 0, w, 36);
    ctx.restore();
    text(ctx, look.name, x + (left ? -1 : 1) * (3 + w / 2), y - 64, 24, straw ? INK : CREAM, "center", 700, 0);
    ctx.restore();
  }
}
