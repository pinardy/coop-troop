import type { ActId, Game, MarkId, RaiderId } from "../../game/core/types";
import { isBoss } from "../../game/raiders/basics";
import { nextWave } from "../../game/core/engine";
import { ACTS } from "../../game/raiders/acts";
import { whoComes } from "../../game/core/sight";
import { BARN, CREAM, CREAM_DEEP, INK, STRAW } from "../../palette";
import { SIZE, STILL, drawRaider } from "../figures/critters";
import { drawLadder, drawRings } from "../figures/gang";
import { drawMark } from "../figures/marks";
import { BAR_H, type Layout } from "../layout";
import { text } from "../text";
import { fillRound, oval } from "../yard/things";
import { drawHouse, drawWay, sidesOf } from "./sides";
import { Kept } from "./tray";

// Who is in the next wave: a tab hanging off the tray under "Send them", with a face for each kind
// and how many. Like the tray it is kept as a picture, and painted again only when the wave changes.

type Ctx = CanvasRenderingContext2D;

const TOP = BAR_H - 15;
const H = 45;
const R = 18;
/** From one face to the next, and the room for the word and for the flag of a big raid. */
const PITCH = 47;
const WORD = 52;
const FLAG = 24;
const PAD = 9;
/** The room for the arrow that says which end of the yard they come in at. */
const ARROW = 30;
/** And for the henhouse between those from the one end and those from the other. */
const HOUSE = 28;

interface Side {
  who: ReturnType<typeof whoComes>;
  way?: -1 | 1;
}

/** The middle of each face and how much of the animal round it to show, in the measure it is drawn in. */
const FACE: Record<RaiderId, [x: number, y: number, r: number]> = {
  fox: [13.5, -15.5, 10.5], bucket: [12.5, -19, 13], weasel: [14.5, -10, 8.5], magpie: [9, -28, 10], hawk: [10, -32, 11],
  badger: [13, -11.5, 9.5], mole: [14, -8.5, 9.5], wolf: [17, -20, 12.5], coat: [5, -33, 12], rats: [7, -17, 12], rat: [11, -8, 9],
  hedgehog: [8, -10, 11.5], newt: [15, -10, 9.5], stoat: [14.5, -10.5, 8.5], sledge: [6, -17, 16], reynard: [13.5, -15.5, 10.5],
  bruin: [15.5, -20, 11.5], boreas: [15.5, -20, 13], raccoon: [11.5, -13.6, 9.6], tusker: [15, -17, 13.5], slink: [14, -20.5, 12],
  otter: [16.5, -11, 9.5], toad: [6, -11, 12], stilts: [15, -34.5, 12.5],
  lizard: [16, -8, 9], goat: [14, -19, 12], percival: [13, -33, 12],
};

/** Whoever else is in on it, smaller and up at the corner, and what they have with them. */
function company(ctx: Ctx, act: ActId, x: number, y: number) {
  if (act === "howl") drawRings(ctx, x - 3, y + 1, 26, 0.22, 1);
  if (act === "ladder") drawLadder(ctx, x - 17, y + 15, x + 2, y - 15, 9);
  const { second } = ACTS[act];
  if (!second) return;
  ctx.save();
  ctx.translate(x + 13, y - 9);
  ctx.scale(0.62, 0.62);
  face(ctx, second, 0, 0);
  ctx.restore();
}

/** A raider's face in a round frame, with its badge at the corner if it is a marked one, or with whoever it has come with. */
export function face(ctx: Ctx, kind: RaiderId, x: number, y: number, mark?: MarkId, act?: ActId) {
  const { z, nose } = SIZE[kind];
  const [fx, fy, r] = FACE[kind];
  oval(ctx, x, y, R + 2.5, R + 2.5, isBoss(kind) ? BARN : CREAM_DEEP);
  oval(ctx, x, y, R, R, CREAM);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(R / (r * z), R / (r * z));
  // drawRaider puts its nose on the mark, facing left.
  ctx.translate(-(nose - fx) * z, -fy * z);
  drawRaider(ctx, kind, { ...STILL, flying: kind === "hawk" || kind === "magpie" });
  ctx.restore();
  if (mark) drawMark(ctx, mark, x + 13.5, y - 8.5, 9);
  if (act) company(ctx, act, x, y);
}

export class Coming {
  private picture = new Kept();
  private x = 0;
  private y = 0;
  private left = 0;

  /** Draws the tab, if there is another wave. Returns where its left edge is, in units, so the line of advice can keep clear of it. */
  draw(ctx: Ctx, g: Game, l: Layout, k: number): number {
    const wave = g.status === "playing" ? nextWave(g) : null;
    if (!wave) return l.sw;
    const sides: Side[] = g.ends ? sidesOf(wave) : [{ who: whoComes(wave) }];
    const said = sides.map((s) => `${s.way ?? ""}${s.who.map((w) => `${w.kind}${w.n}${w.mark ?? ""}${w.act ?? ""}`).join(" ")}`).join("|");
    if (this.picture.stale(`${said} ${wave.big}`, l, k)) this.paint(sides, wave.big, l, k);
    this.picture.show(ctx, this.x, this.y);
    return this.left;
  }

  private paint(sides: readonly Side[], big: boolean, l: Layout, k: number) {
    const right = l.pause.x + l.pause.w;
    const full = PAD * 2 + WORD + (big ? FLAG : 0) + sides.reduce((n, s) => n + s.who.length * PITCH + (s.way ? ARROW : 0), 0) + (sides.length - 1) * HOUSE;
    // From the right-hand end of the tray as far as Shoo. Nine kinds at once on a narrow stage are drawn a little smaller.
    const z = Math.min(1, (right - (l.tab ?? l.shoo.x + l.shoo.w) - 10) / full);
    this.left = right - full * z;
    this.x = Math.floor(this.left * k);
    this.y = Math.floor(TOP * k);
    this.picture.wipe(right * k - this.x, H * k, k, right * k - this.x);
    const { pen } = this.picture;
    fillRound(pen, -full * z, 0, full * z, H, 14, "#3f2316");
    pen.translate(0, H / 2);
    pen.scale(z, z);
    let x = PAD - full;
    text(pen, "Next", x + (WORD - 6) / 2, 6.5, 19, CREAM, "center", 600, 0);
    x += WORD;
    if (big) {
      pen.fillStyle = CREAM;
      pen.fillRect(x + 2, -15, 3, 30);
      pen.fillStyle = STRAW;
      pen.beginPath();
      pen.moveTo(x + 5, -15);
      pen.lineTo(x + 20, -8.5);
      pen.lineTo(x + 5, -2);
      pen.closePath();
      pen.fill();
      x += FLAG;
    }
    for (const [i, { who, way }] of sides.entries()) {
      if (i) drawHouse(pen, x + HOUSE / 2 - 1, 0);
      if (i) x += HOUSE;
      if (way === -1) drawWay(pen, x + ARROW / 2 - 3, 0, 1, 1);
      if (way === -1) x += ARROW;
      for (const { kind, n, mark, act } of who) {
        face(pen, kind, x + PITCH / 2 - 2, 0, mark, act);
        if (n > 1) {
          const wide = n > 9 ? 12 : 9.5;
          oval(pen, x + PITCH - 9, 11, wide, 9.5, INK);
          text(pen, String(n), x + PITCH - 9, 17.5, 19, CREAM, "center", 700, 0);
        }
        x += PITCH;
      }
      if (way === 1) drawWay(pen, x + ARROW / 2, 0, -1, 1);
      if (way === 1) x += ARROW;
    }
  }
}
