import { BAR_H, type Layout, type Rect } from "../layout";

// Things that are kept as pictures. Drawing the tray from shapes and text costs more than the rest of a quiet
// frame, and hardly any of it changes from one frame to the next. The same goes for the boards and panels round it.

type Ctx = CanvasRenderingContext2D;

// Text painted before the font has arrived is in the wrong font, and in a picture it would stay so.
// This counts the times a font has come in. It is a count and not a list of pictures to tell, so an old one is not kept alive.
let fontsIn = 0;
if (typeof document !== "undefined" && document.fonts) {
  document.fonts.addEventListener?.("loadingdone", () => fontsIn++);
  document.fonts.ready?.then(() => fontsIn++, () => {});
}

/** A picture kept from one frame to the next. */
export class Kept {
  readonly canvas = document.createElement("canvas");
  readonly pen = this.canvas.getContext("2d")!;
  private key = "";
  private layout: Layout | null = null;

  /** Whether it has to be painted afresh: what is in it, which `key` says, the stage, its scale or the fonts are not what they were. */
  stale(key: string, l: Layout, k: number): boolean {
    const now = `${key} ${k} ${fontsIn}`;
    if (now === this.key && l === this.layout) return false;
    this.key = now;
    this.layout = l;
    return true;
  }

  /** Wipes it, at a size in pixels. The pen is left in units, `k` pixels to each, with its origin `x0` pixels along. */
  wipe(w: number, h: number, k: number, x0 = 0) {
    this.canvas.width = Math.max(1, Math.ceil(w));
    this.canvas.height = Math.max(1, Math.ceil(h));
    this.pen.setTransform(k, 0, 0, k, x0, 0);
    this.pen.lineCap = "round";
    this.pen.lineJoin = "round";
  }

  /** Copies it on to the screen, pixel for pixel. Anything else would be resampled, which is slow and soft. */
  show(ctx: Ctx, x: number, y: number) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.canvas, x, y);
    ctx.restore();
  }
}

/** The plank's shadow falls this far below it. */
const TRAY_H = BAR_H + 4;

/** The tray: a bare plank, and pieces on it that are each painted again only when what they show is different. */
export class Tray {
  private picture = new Kept();
  /** What each piece showed when it was last painted. */
  private shown: string[] = [];
  private l!: Layout;
  private k = 0;

  constructor(private plank: (pen: Ctx, l: Layout) => void) {}

  /** Starts a frame. */
  begin(l: Layout, k: number) {
    if (!this.picture.stale("", l, k)) return;
    this.l = l;
    this.k = k;
    this.shown.length = 0;
    this.picture.wipe(l.sw * k, TRAY_H * k, k);
    this.plank(this.picture.pen, l);
  }

  /** Paints piece `n` if `show`, which says what is in it, has changed. An empty `show` leaves bare plank, for a piece that is not there or is drawn live. */
  piece(n: number, r: Rect, show: string, paint: (pen: Ctx) => void) {
    if (this.shown[n] === show) return;
    this.shown[n] = show;
    const { k } = this;
    const { pen, canvas } = this.picture;
    // Whole pixels, so the edge of the patch leaves no seam. The extra below is for a shadow and for a card that has dropped.
    const x0 = Math.floor((r.x - 1) * k);
    const y0 = Math.max(0, Math.floor((r.y - 1) * k));
    const w = Math.ceil((r.x + r.w + 1) * k) - x0;
    const h = canvas.height - y0;
    pen.save();
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.beginPath();
    pen.rect(x0, y0, w, h);
    pen.clip();
    pen.clearRect(x0, y0, w, h);
    pen.setTransform(k, 0, 0, k, 0, 0);
    this.plank(pen, this.l);
    if (show) paint(pen);
    pen.restore();
  }

  show(ctx: Ctx) {
    this.picture.show(ctx, 0, 0);
  }
}
