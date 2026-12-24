import type { Pose } from "./figures/chicken";
import { BREATHS, restOf } from "./figures/pose";

// Most of what stands in a yard is standing still. A bird is some twenty shapes and a cob on the grass is more, and on a
// phone every one of them is worked out afresh sixty times a second. So the ones at rest are drawn once each, and copied.

type Ctx = CanvasRenderingContext2D;

/** Room round the origin, in the units a thing is drawn in. */
export interface Room {
  left: number;
  right: number;
  up: number;
  down: number;
}

/** What a picture is of. */
export interface Subject {
  /** All there is to say of how it looks. Two with the same key are the same strip of pictures. */
  key: string;
  room: Room;
  /** How big it is drawn, where that is not one to one. */
  size?: number;
  /** Which picture along the strip, of how many, for something that is seen in more ways than one. */
  at?: number;
  many?: number;
  draw(pen: Ctx): void;
}

/** A bird, with any hat there is. */
const BIRD_ROOM: Room = { left: 66, right: 66, up: 146, down: 14 };
/** No more than this many pixels are kept, which is 24 MB. Past that, things are drawn as if there were no pictures. */
const MOST = 6e6;
/** What nobody has asked for in this many frames can go, when room is wanted. */
const FORGET = 600;

interface Strip {
  canvas: HTMLCanvasElement;
  pen: Ctx;
  /** Which of the pictures along it have been drawn, as bits. */
  done: number;
  used: number;
}

export class Pictures {
  private strips = new Map<string, Strip>();
  private k = 0;
  private pixels = 0;
  private frame = 0;
  private swept = 0;

  /** Starts a frame, at `k` pixels to a unit. At another size, everything is drawn again. */
  begin(k: number) {
    this.frame++;
    if (k === this.k) return;
    this.k = k;
    this.strips.clear();
    this.pixels = 0;
  }

  /**
   * Copies a bird at rest on to the screen, with her feet at a place in pixels. `look` says all there is to say of how she
   * looks but for her pose. False if she is not at rest, or there is no room for her: then she is to be drawn.
   */
  bird(ctx: Ctx, look: string, pose: Pose, size: number, x: number, y: number, draw: (pen: Ctx) => void): boolean {
    const at = restOf(pose);
    return at >= 0 && this.show(ctx, x, y, { key: look, room: BIRD_ROOM, size, at, many: BREATHS, draw });
  }

  /** Copies the picture of something, with its origin at a place in pixels, drawing it first if need be. False if there is no room for it. */
  show(ctx: Ctx, x: number, y: number, { key, room, size = 1, at = 0, many = 1, draw }: Subject): boolean {
    const k = this.k * size;
    // Whole pixels, so that a copy is as sharp as the drawing.
    const left = Math.ceil(room.left * k), up = Math.ceil(room.up * k);
    const w = left + Math.ceil(room.right * k), h = up + Math.ceil(room.down * k);
    let strip = this.strips.get(key);
    if (!strip) {
      const more = w * many * h;
      if (this.pixels + more > MOST) this.sweep();
      if (this.pixels + more > MOST) return false;
      const canvas = document.createElement("canvas");
      canvas.width = w * many;
      canvas.height = h;
      this.strips.set(key, (strip = { canvas, pen: canvas.getContext("2d")!, done: 0, used: 0 }));
      this.pixels += more;
    }
    strip.used = this.frame;
    if (!(strip.done & (1 << at))) {
      const { pen } = strip;
      pen.save();
      pen.beginPath();
      pen.rect(at * w, 0, w, h);
      pen.clip();
      pen.setTransform(k, 0, 0, k, at * w + left, up);
      pen.lineCap = "round";
      pen.lineJoin = "round";
      draw(pen);
      pen.restore();
      strip.done |= 1 << at;
    }
    ctx.drawImage(strip.canvas, at * w, 0, w, h, x - left, y - up, w, h);
    return true;
  }

  private sweep() {
    if (this.frame - this.swept < 60) return;
    this.swept = this.frame;
    for (const [key, s] of this.strips) if (this.frame - s.used > FORGET) {
      this.pixels -= s.canvas.width * s.canvas.height;
      this.strips.delete(key);
    }
  }
}
