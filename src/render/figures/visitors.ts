import { BARN, CREAM, CREAM_DEEP, INK, STRAW, STRAW_DEEP } from "../../palette";
import { oval } from "../yard/things";

// Gladys, side on, and Mrs Tidmarsh on her post. Both have their feet at the origin, in the units of the yard.

type Ctx = CanvasRenderingContext2D;

const HIDE = "#f4e6cd";
const HIDE_DARK = "#d9c19b";
const PATCH = "#8a4a2c";
const PATCH_DARK = "#6b3620";
const PINK = "#e7a596";
const PINK_DARK = "#c87f72";
const HOOF = "#4b372c";
const HORN = "#e8dcb6";

const BUFF = "#d59a4e";
const BUFF_DARK = "#a9713a";
const FACE = "#fdf5e4";
const POST = "#7d5a3c";
const POST_DARK = "#56392a";
const POST_LIT = "#a27a54";

export interface CowPose {
  /** How far she has walked, for her legs, and whether she is walking at all. */
  stride: number;
  walks: boolean;
  /** Ticks, for her tail, her ears and her jaw. */
  t: number;
  /** How far down her head is, from 0 to 1. */
  graze: number;
  /** She minds the cold, and somebody has knitted her something. */
  scarf?: boolean;
}

/** One leg, from the hip, with a knee to it. */
function leg(ctx: Ctx, x: number, swing: number, lift: number, fill: string) {
  ctx.strokeStyle = fill;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(x, -38);
  ctx.quadraticCurveTo(x + swing * 0.9 + lift * 0.6, -22, x + swing, -6 - lift);
  ctx.stroke();
  ctx.fillStyle = HOOF;
  ctx.beginPath();
  ctx.moveTo(x + swing - 6, -8 - lift);
  ctx.lineTo(x + swing + 5.5, -8 - lift);
  ctx.lineTo(x + swing + 8, -lift);
  ctx.lineTo(x + swing - 7, -lift);
  ctx.fill();
}

/** Her head, with where it joins her neck at the origin, looking right. */
function cowHead(ctx: Ctx, t: number, chews: number, blink: boolean) {
  // The far horn and ear, then the near ones over them.
  ctx.fillStyle = HORN;
  ctx.beginPath();
  ctx.moveTo(9, -14);
  ctx.quadraticCurveTo(17, -20, 15, -28);
  ctx.quadraticCurveTo(7, -24, 3, -15);
  ctx.fill();
  const flick = Math.max(0, Math.sin(t * 0.045)) ** 12 * 0.6;
  oval(ctx, -8, -10 - flick * 5, 11, 5.4, PATCH_DARK, 0.35 + flick);
  oval(ctx, -7, -9 - flick * 5, 7, 2.8, PINK, 0.35 + flick);
  // Her long face, darker at the poll and white down the front, and the soft end of her nose, which goes round and round.
  ctx.fillStyle = PATCH;
  ctx.beginPath();
  ctx.moveTo(-5, -14);
  ctx.quadraticCurveTo(10, -20, 19, -8);
  ctx.lineTo(32, 7);
  ctx.quadraticCurveTo(30, 18, 18, 18);
  ctx.quadraticCurveTo(-4, 16, -9, 2);
  ctx.fill();
  ctx.fillStyle = HIDE;
  ctx.beginPath();
  ctx.moveTo(10, -16);
  ctx.quadraticCurveTo(18, -13, 21, -6);
  ctx.lineTo(33, 8);
  ctx.lineTo(24, 10);
  ctx.quadraticCurveTo(15, -4, 10, -16);
  ctx.fill();
  oval(ctx, 25 + chews * 1.5, 15.5 + Math.abs(chews) * 1.6, 9, 4.8, PINK_DARK, 0.35);
  oval(ctx, 28, 9, 11, 8.4, PINK, 0.5);
  oval(ctx, 34, 6.6, 1.7, 2.6, PATCH_DARK, 0.5);
  // A fringe, which nobody has cut.
  ctx.fillStyle = PATCH_DARK;
  ctx.beginPath();
  ctx.moveTo(-3, -16);
  ctx.lineTo(13, -18);
  ctx.lineTo(15, -7);
  ctx.lineTo(10, -11);
  ctx.lineTo(8, -5);
  ctx.lineTo(4, -11);
  ctx.lineTo(0, -7);
  ctx.fill();
  if (blink) {
    ctx.strokeStyle = PATCH_DARK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(11, -2, 3.6, 0.1, Math.PI - 0.1);
    ctx.stroke();
  } else {
    oval(ctx, 11, -2, 4.4, 4.8, CREAM);
    oval(ctx, 12, -1.4, 3, 3.8, INK);
    oval(ctx, 13, -2.8, 1, 1.1, CREAM);
  }
  // Eyelashes.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const [x, y, tx, ty] of [[8, -5.5, 5.5, -8], [11, -6.6, 10, -9.6]]) {
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
  }
  ctx.stroke();
}

/** Gladys, looking right. She is about a hundred and forty long. */
export function drawCow(ctx: Ctx, { stride, walks, t, graze, scarf }: CowPose) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const step = (ph: number): [number, number] => (walks ? [Math.sin(stride + ph) * 9, Math.max(0, Math.cos(stride + ph)) * 5] : [0, 0]);
  const bob = walks ? Math.abs(Math.sin(stride)) * 1.6 : 0;
  // Off side first.
  leg(ctx, -36, ...step(Math.PI), HIDE_DARK);
  leg(ctx, 26, ...step(Math.PI * 1.5), HIDE_DARK);
  ctx.save();
  ctx.translate(0, -bob);
  // The tail, with a tuft, after a fly that is not there.
  const swish = Math.sin(t * 0.07) * 9 + Math.sin(t * 0.021) * 6;
  ctx.strokeStyle = HIDE_DARK;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-50, -73);
  ctx.quadraticCurveTo(-62, -66, -59 + swish * 0.4, -38);
  ctx.stroke();
  oval(ctx, -59 + swish * 0.55, -31, 5, 10, PATCH_DARK, -swish * 0.03);
  // Udder.
  oval(ctx, -20, -29, 13, 9, PINK);
  for (const x of [-26, -17]) oval(ctx, x, -21, 2.6, 4.4, PINK_DARK);
  // A barrel of a body, higher at the hips.
  ctx.fillStyle = HIDE;
  ctx.beginPath();
  ctx.moveTo(-52, -70);
  ctx.quadraticCurveTo(-46, -84, -34, -79);
  ctx.quadraticCurveTo(-6, -73, 24, -79);
  ctx.quadraticCurveTo(43, -78, 45, -56);
  ctx.quadraticCurveTo(45, -34, 26, -31);
  ctx.quadraticCurveTo(-8, -20, -38, -31);
  ctx.quadraticCurveTo(-55, -38, -52, -70);
  ctx.fill();
  ctx.save();
  ctx.clip();
  oval(ctx, -6, -24, 48, 12, HIDE_DARK);
  oval(ctx, -40, -70, 21, 19, PATCH, 0.3);
  oval(ctx, -29, -56, 9, 12, PATCH, -0.4);
  oval(ctx, 5, -64, 17, 13, PATCH, -0.2);
  oval(ctx, 16, -53, 9, 9, PATCH);
  oval(ctx, 44, -72, 15, 20, PATCH, 0.2);
  oval(ctx, -9, -39, 7, 5, PATCH);
  oval(ctx, -20, -80, 40, 3.4, "rgba(255,255,255,0.35)", 0.1);
  ctx.restore();
  ctx.restore();
  leg(ctx, -42, ...step(0), HIDE);
  leg(ctx, 33, ...step(Math.PI / 2), HIDE);
  // Neck and head, up to look about or down in the grass.
  const down = Math.max(0, Math.min(1, graze));
  const hx = 57 - down * 3, hy = -80 + down * 58 - bob;
  ctx.strokeStyle = PATCH;
  ctx.lineWidth = 25;
  ctx.beginPath();
  ctx.moveTo(36, -62 - bob);
  ctx.quadraticCurveTo(50, -66 + down * 14, hx - 3, hy + 4);
  ctx.stroke();
  const cx = 47 - down * 1, cy = -66 + down * 24 - bob;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.75 + down * 0.95);
  if (scarf) {
    ctx.fillStyle = STRAW;
    for (const y of [-15, 9]) ctx.fillRect(-7, y, 14, 6);
    ctx.fillStyle = BARN;
    ctx.fillRect(-7, -9, 14, 18);
  } else {
    ctx.fillStyle = BARN;
    ctx.fillRect(-3.5, -14, 7, 28);
  }
  ctx.restore();
  // The bell is heard before she is seen.
  const ring = Math.sin(walks ? stride * 2 : t * 0.03) * (walks ? 0.3 : 0.08);
  ctx.save();
  ctx.translate(cx + 5 - down * 6, cy + 13);
  ctx.rotate(ring);
  ctx.fillStyle = STRAW_DEEP;
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(4, 0);
  ctx.lineTo(8, 14);
  ctx.lineTo(-8, 14);
  ctx.fill();
  ctx.fillStyle = STRAW;
  ctx.fillRect(-3, 2, 3, 10);
  oval(ctx, 0, 15, 2.6, 2.6, INK);
  ctx.restore();
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(0.12 + down * 0.6);
  cowHead(ctx, t, down > 0.5 || !walks ? Math.sin(t * 0.16) : 0, t % 210 < 7);
  ctx.restore();
  ctx.restore();
}

/** Only her face, for a sign or a mark: about `r` across either way from the middle. */
export function drawCowFace(ctx: Ctx, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 20, r / 20);
  for (const s of [-1, 1]) {
    ctx.fillStyle = HORN;
    ctx.beginPath();
    ctx.moveTo(s * 6, -11);
    ctx.quadraticCurveTo(s * 15, -13, s * 13, -21);
    ctx.quadraticCurveTo(s * 19, -11, s * 9, -6);
    ctx.fill();
    oval(ctx, s * 15.5, -4, 7, 3.8, PATCH_DARK, s * 0.35);
  }
  oval(ctx, 0, 0, 12, 16, PATCH);
  ctx.fillStyle = HIDE;
  ctx.beginPath();
  ctx.moveTo(-3, -15);
  ctx.quadraticCurveTo(0, -17, 3, -15);
  ctx.lineTo(6, 8);
  ctx.lineTo(-6, 8);
  ctx.fill();
  oval(ctx, 0, 11, 11, 7.6, PINK);
  for (const s of [-1, 1]) {
    oval(ctx, s * 4.4, 10, 1.7, 2.3, PATCH_DARK);
    oval(ctx, s * 7, -3, 2.9, 3.4, CREAM);
    oval(ctx, s * 6.6, -2.6, 1.9, 2.5, INK);
  }
  ctx.restore();
}

export interface OwlPose {
  /** Ticks, for her blinking and for looking about. */
  t: number;
  /** On her post, or on the wing. */
  flies?: boolean;
  /** Something in her feet. */
  holds?: boolean;
}

/** Her post, with the ground at the origin: old, split, and leaning a little. Its top is 58 up. */
export function drawPost(ctx: Ctx) {
  ctx.save();
  ctx.rotate(0.03);
  ctx.fillStyle = POST;
  ctx.beginPath();
  ctx.moveTo(-9, 1);
  ctx.lineTo(-8, -55);
  ctx.quadraticCurveTo(0, -60, 8, -56);
  ctx.lineTo(9, 1);
  ctx.quadraticCurveTo(0, 5, -9, 1);
  ctx.fill();
  ctx.fillStyle = POST_DARK;
  ctx.fillRect(3, -54, 5, 54);
  oval(ctx, 0, -56, 8.4, 3.2, POST_LIT);
  ctx.strokeStyle = POST_DARK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (const [x, y, len] of [[-4, -46, 22], [0, -30, 20], [-5, -16, 10]]) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.8, y + len);
  }
  ctx.stroke();
  // A twist of wire that used to be part of a fence.
  ctx.strokeStyle = "#b9b4a6";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9, -38);
  ctx.lineTo(9, -35);
  ctx.moveTo(-9, -34);
  ctx.lineTo(9, -39);
  ctx.quadraticCurveTo(17, -42, 14, -33);
  ctx.stroke();
  ctx.restore();
}

/** Which way she is looking, from -1 to 1. She looks one way for a good while, and then all at once another. */
function looks(t: number): number {
  const spell = 130;
  const at = (n: number) => [0, 1, 0.2, -1, -0.4, 0.8][((n % 6) + 6) % 6];
  const n = Math.floor(t / spell), u = Math.min(1, (t % spell) / 12);
  return at(n - 1) + (at(n) - at(n - 1)) * u * u * (3 - 2 * u);
}

/** Her head, from the front, a flat heart of a face that goes round further than it ought. */
function owlHead(ctx: Ctx, t: number, turn: number) {
  oval(ctx, 0, 0, 16, 14.5, BUFF);
  oval(ctx, -turn * 5, -8, 9, 4, BUFF_DARK);
  const x = turn * 5, squash = 1 - Math.abs(turn) * 0.24;
  ctx.save();
  ctx.translate(x, 1);
  ctx.scale(squash, 1);
  for (const [grow, fill] of [[1.8, BUFF_DARK], [0, FACE]] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, -7 - grow);
    ctx.bezierCurveTo(5, -14 - grow, 14 + grow, -10 - grow, 12.5 + grow, 0);
    ctx.quadraticCurveTo(10 + grow, 9, 0, 12.5 + grow);
    ctx.quadraticCurveTo(-10 - grow, 9, -12.5 - grow, 0);
    ctx.bezierCurveTo(-14 - grow, -10 - grow, -5, -14 - grow, 0, -7 - grow);
    ctx.fill();
  }
  const blink = t % 170 < 9 || (t % 510 > 20 && t % 510 < 28);
  for (const s of [-1, 1]) {
    if (blink) {
      ctx.strokeStyle = BUFF_DARK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s * 5.6, -1.5, 3, 0.1, Math.PI - 0.1);
      ctx.stroke();
    } else {
      oval(ctx, s * 5.6, -0.6, 3.5, 4, INK);
      oval(ctx, s * 5.6 + 1.1, -2, 1.1, 1.2, CREAM);
    }
  }
  ctx.fillStyle = PINK;
  ctx.beginPath();
  ctx.moveTo(-2.2, 1);
  ctx.lineTo(2.2, 1);
  ctx.lineTo(0, 7.5);
  ctx.fill();
  ctx.restore();
}

const freckle = (ctx: Ctx, at: readonly (readonly [number, number])[]) => { for (const [x, y] of at) oval(ctx, x, y, 1.2, 1.5, BUFF_DARK); };

/** Mrs Tidmarsh, with her feet at the origin. Sitting, she is about fifty high; flying, she looks right, and is a good hundred across. */
export function drawOwl(ctx: Ctx, { t, flies, holds }: OwlPose) {
  ctx.save();
  ctx.lineCap = "round";
  if (flies) {
    const beat = Math.sin(t * 0.32);
    const wing = (far: boolean) => {
      ctx.save();
      ctx.translate(far ? 5 : -2, -25);
      ctx.scale(1, -0.35 - beat * 0.85);
      ctx.fillStyle = far ? BUFF_DARK : BUFF;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.quadraticCurveTo(20, 34, -4, 56);
      ctx.quadraticCurveTo(-22, 52, -30, 38);
      ctx.quadraticCurveTo(-24, 14, -14, 0);
      ctx.fill();
      ctx.strokeStyle = far ? BUFF : FACE;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (const [x, y] of [[-24, 40], [-13, 49], [-3, 51]]) {
        ctx.moveTo(x * 0.5, y * 0.55);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };
    wing(true);
    ctx.fillStyle = BUFF;
    ctx.beginPath();
    ctx.moveTo(-14, -28);
    ctx.lineTo(-40, -20);
    ctx.lineTo(-37, -11);
    ctx.lineTo(-10, -16);
    ctx.fill();
    oval(ctx, 0, -21, 20, 10.5, FACE, 0.05);
    oval(ctx, -3, -26, 19, 6.5, BUFF, 0.05);
    freckle(ctx, [[-4, -17], [3, -14], [8, -18]]);
    ctx.strokeStyle = CREAM_DEEP;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(1, -13);
    ctx.lineTo(holds ? 3 : -9, holds ? 0 : -7);
    ctx.moveTo(6, -13);
    ctx.lineTo(holds ? 9 : -4, holds ? 0 : -6);
    ctx.stroke();
    wing(false);
    ctx.translate(20, -27);
    ctx.scale(0.86, 0.86);
    owlHead(ctx, t, 0.75);
  } else {
    const breath = Math.sin(t * 0.05) * 0.6;
    ctx.fillStyle = BUFF_DARK;
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.lineTo(6, -6);
    ctx.lineTo(4, 13);
    ctx.lineTo(-4, 13);
    ctx.fill();
    oval(ctx, 0, -18, 13.5 + breath, 18, FACE);
    freckle(ctx, [[-4, -14], [3, -18], [0, -9], [6, -11], [-7, -20], [-1, -22]]);
    // Her wings folded round her like a shawl.
    for (const s of [-1, 1]) {
      ctx.fillStyle = BUFF;
      ctx.beginPath();
      ctx.moveTo(s * 5, -36);
      ctx.quadraticCurveTo(s * (19 + breath), -34, s * (15.5 + breath), -13);
      ctx.quadraticCurveTo(s * 13, -1, s * 5, 4);
      ctx.quadraticCurveTo(s * 11, -16, s * 5, -36);
      ctx.fill();
      freckle(ctx, [[s * 13, -24], [s * 13.5, -16], [s * 11.5, -9]]);
      oval(ctx, s * 4.4, 0, 3.6, 2.2, STRAW_DEEP);
    }
    ctx.translate(0, -41);
    owlHead(ctx, t, looks(t));
  }
  ctx.restore();
}

/** Only her face. */
export function drawOwlFace(ctx: Ctx, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 16, r / 16);
  owlHead(ctx, 40, 0);
  ctx.restore();
}

/** Either of them in a box a hundred across, for a chip or a choice. */
export function drawVisitor(ctx: Ctx, id: "cow" | "owl", t = 40) {
  ctx.save();
  if (id === "cow") {
    oval(ctx, 50, 88, 42, 6, "rgba(20,8,2,0.2)");
    ctx.translate(41, 88);
    ctx.scale(0.76, 0.76);
    drawCow(ctx, { stride: 0, walks: false, t, graze: 0 });
  } else {
    oval(ctx, 50, 92, 22, 5, "rgba(20,8,2,0.2)");
    ctx.translate(50, 92);
    ctx.save();
    ctx.scale(1, 0.62);
    drawPost(ctx);
    ctx.restore();
    ctx.translate(0, -35);
    ctx.scale(0.98, 0.98);
    drawOwl(ctx, { t });
  }
  ctx.restore();
}
