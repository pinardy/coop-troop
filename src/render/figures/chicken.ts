import type { Breed, ChickenDef, Palette, Rank } from "../../game/core/types";
import type { HatId } from "../../game/birds/hats";
import { combUnder, drawHat, hatTop, wornBy } from "./hats";
import { dressOf } from "./looks";
import { BARN, BARN_DEEP, CARROT, CREAM, CREAM_DEEP, INK, STRAW } from "../../palette";
import { olive, oval } from "../yard/things";

// This is Pecking Order's chicken as Cluck & Cover has it, taken as it is: the same rig, the same
// flat shapes, so the birds look exactly as they do in those two games.
//
// The chickens are drawn the way the Exploding Chickens logo is: flat shapes, no outlines.
// An oval body with a darker belly patch, a round head, a scalloped comb, a wedge of a beak,
// a wattle, a dot of an eye and straw stick legs. Here the same parts hang off a small rig so
// they can walk, aim, flap and fall over.

interface Rig {
  /** Hip height above the ground when standing, and half the gap between the legs. */
  hipY: number;
  hipDX: number;
  leg: number;
  /** Body centre above the hip, and its radii. */
  bodyUp: number;
  rx: number;
  ry: number;
  /** Head centre relative to the body centre. */
  headX: number;
  headUp: number;
  headR: number;
  beak: number;
  wing: number;
  legW: number;
  toe: number;
}

export const RIGS: Record<Breed, Rig> = {
  rooster: { hipY: 30, hipDX: 8, leg: 34, bodyUp: 22, rx: 25, ry: 27, headX: 9, headUp: 36, headR: 14.5, beak: 1, wing: 27, legW: 3.4, toe: 1 },
  hen: { hipY: 20, hipDX: 10, leg: 23, bodyUp: 25, rx: 31, ry: 28, headX: 8, headUp: 31, headR: 15, beak: 1, wing: 29, legW: 3.4, toe: 1 },
  chick: { hipY: 10, hipDX: 6, leg: 12, bodyUp: 15, rx: 18, ry: 16.5, headX: 4, headUp: 19, headR: 13.5, beak: 0.72, wing: 14, legW: 2.6, toe: 5.5 },
};

/** A chick just out of the egg, whatever she will be: mostly head. */
const HATCHED: Rig = { hipY: 11, hipDX: 7.5, leg: 13, bodyUp: 18, rx: 21.5, ry: 19.5, headX: 5, headUp: 22, headR: 17.5, beak: 0.62, wing: 14, legW: 2.8, toe: 6 };
/** And one whose kind stays small. */
const TINY: Rig = { hipY: 8.5, hipDX: 5.5, leg: 10.5, bodyUp: 12.5, rx: 15, ry: 13.5, headX: 3.5, headUp: 16.5, headR: 14.5, beak: 0.56, wing: 10.5, legW: 2.3, toe: 4.8 };
const growing = new Map<string, Rig>();

/** One made for running: all leg, and not much hen on top of it. */
const RUNNER: Rig = { hipY: 35, hipDX: 9, leg: 39, bodyUp: 18, rx: 26, ry: 20, headX: 13, headUp: 29, headR: 14, beak: 1, wing: 23, legW: 3.4, toe: 1 };

/** What a bird is built on. For one still growing it is somewhere between the chick and the hen. */
export function rigOf({ breed, young, look }: Pick<ChickenDef, "breed" | "young" | "look">): Rig {
  const grown = look.runner ? RUNNER : RIGS[breed];
  if (!young) return grown;
  const key = `${breed}${young}${look.runner ?? ""}`;
  let r = growing.get(key);
  if (!r) {
    const small = breed === "chick" ? TINY : HATCHED;
    r = { ...grown };
    for (const k of Object.keys(r) as (keyof Rig)[]) r[k] += (small[k] - r[k]) * young;
    growing.set(key, r);
  }
  return r;
}

type Eye = "open" | "angry" | "hurt" | "closed" | "happy";

/** Offsets from the standing pose. x is forward, y is up, angles are radians (positive leans forward). */
export interface Pose {
  bx: number;
  by: number;
  rot: number;
  sx: number;
  sy: number;
  hx: number;
  hy: number;
  hrot: number;
  /** 0 shut, 1 wide open. */
  beak: number;
  /** Wing angle: about -0.4 is tucked, 1.6 points straight up, 3.1 reaches forward. */
  wing: number;
  wingExt: number;
  /** Front and back foot, relative to where they stand. */
  f1x: number;
  f1y: number;
  f2x: number;
  f2y: number;
  tail: number;
  eye: Eye;
  /** For her who has an umbrella: 0 over her shoulder, 1 held out open in front of her. */
  brolly?: number;
  /** For her who has a jug: 0 held upright, 1 tipped right over a glass. */
  pour?: number;
}

export const REST: Pose = {
  bx: 0, by: 0, rot: 0, sx: 1, sy: 1, hx: 0, hy: 0, hrot: 0, beak: 0,
  wing: -0.4, wingExt: 1, f1x: 0, f1y: 0, f2x: 0, f2y: 0, tail: 0, eye: "open",
};

export function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) + (((pb >> shift) & 255) - ((pa >> shift) & 255)) * t);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

const flashCache = new Map<ChickenDef, Palette>();
/** The palette washed towards white, for the frame a hit lands. */
export function flashPalette(def: ChickenDef): Palette {
  let p = flashCache.get(def);
  if (!p) {
    p = { ...def.colors };
    for (const k of Object.keys(p) as (keyof Palette)[]) p[k] = mixHex(def.colors[k], "#ffffff", 0.7);
    flashCache.set(def, p);
  }
  return p;
}

const coldCache = new Map<ChickenDef, Palette>();
/** Her colours when she is cold: gone a little blue. */
export function coldPalette(def: ChickenDef): Palette {
  let p = coldCache.get(def);
  if (!p) {
    p = { ...def.colors };
    for (const k of Object.keys(p) as (keyof Palette)[]) if (k !== "eye") p[k] = mixHex(def.colors[k], "#7fb6e6", 0.42);
    coldCache.set(def, p);
  }
  return p;
}

const hotCache = new Map<ChickenDef, Palette>();
/** And when she has had too much sun: a bit red about it. */
export function hotPalette(def: ChickenDef): Palette {
  let p = hotCache.get(def);
  if (!p) {
    p = { ...def.colors };
    for (const k of Object.keys(p) as (keyof Palette)[]) if (k !== "eye") p[k] = mixHex(def.colors[k], "#e2603a", 0.3);
    hotCache.set(def, p);
  }
  return p;
}

// Colours worked out from a palette are kept, so nothing is parsed or mixed while drawing.
const shadeCache = new WeakMap<Palette, { leg: string; tail: string; glint: string }>();
function shadesOf(c: Palette) {
  let s = shadeCache.get(c);
  if (!s) {
    // The glint is white on a dark eye, dark on a pale one.
    s = { leg: mixHex(c.leg, INK, 0.22), tail: mixHex(c.tail, INK, 0.16), glint: parseInt(c.eye.slice(1, 3), 16) > 128 ? INK : "#ffffff" };
    shadeCache.set(c, s);
  }
  return s;
}

const TOES = [-0.6, 0, 0.6];
const FLUFF = [-3.5, 0, 3.5];
const PLUME = [[-16, -42, 4, -28], [-33, -31, -10, -36], [-40, -11, -24, -30]];
const TUFT = [[-13, -13, -3, -13], [-16, -3, -8, -9]];
const SPOTS = [[-0.5, -0.3, 2.4], [-0.2, -0.62, 2], [-0.66, 0.12, 2.2], [0.3, -0.5, 1.8], [-0.34, 0.02, 1.7], [0.62, -0.1, 2]];

type Ctx = CanvasRenderingContext2D;

function leg(ctx: Ctx, r: Rig, color: string, hx: number, hy: number, fx: number, fy: number) {
  const dx = fx - hx;
  const dy = fy - hy;
  const d = Math.hypot(dx, dy) || 0.001;
  // Two segments; the joint folds backwards when the foot is closer than the leg is long.
  const fold = Math.sqrt(Math.max(0, (r.leg / 2) ** 2 - (d / 2) ** 2)) * 0.85;
  const kx = (hx + fx) / 2 - (dy / d) * fold;
  const ky = (hy + fy) / 2 + (dx / d) * fold;
  ctx.strokeStyle = color;
  ctx.lineWidth = r.legW;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(kx, ky);
  ctx.lineTo(fx, fy);
  if (fy > -1.5) {
    // Planted: toes flat on the ground.
    ctx.moveTo(fx - r.toe * 0.55, fy);
    ctx.lineTo(fx + r.toe, fy);
  } else {
    // In the air: toes fan out along the shin.
    const a = Math.atan2(fy - ky, fx - kx);
    for (const off of TOES) {
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(a + off) * r.toe * 0.8, fy + Math.sin(a + off) * r.toe * 0.8);
    }
  }
  ctx.stroke();
}

function eye(ctx: Ctx, kind: Eye, R: number, c: Palette) {
  const ex = -0.06 * R;
  const ey = 0.04 * R;
  ctx.strokeStyle = c.eye;
  ctx.lineWidth = 0.13 * R;
  if (kind === "open" || kind === "angry") {
    ctx.fillStyle = c.eye;
    ctx.beginPath();
    ctx.arc(ex, ey, 0.17 * R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shadesOf(c).glint;
    ctx.beginPath();
    ctx.arc(ex + 0.06 * R, ey - 0.06 * R, 0.065 * R, 0, Math.PI * 2);
    ctx.fill();
    if (kind === "angry") {
      ctx.beginPath();
      ctx.moveTo(ex - 0.32 * R, ey - 0.42 * R);
      ctx.lineTo(ex + 0.3 * R, ey - 0.2 * R);
      ctx.stroke();
    }
    return;
  }
  ctx.beginPath();
  if (kind === "hurt") {
    ctx.moveTo(ex - 0.2 * R, ey - 0.2 * R);
    ctx.lineTo(ex + 0.14 * R, ey);
    ctx.lineTo(ex - 0.2 * R, ey + 0.2 * R);
  } else if (kind === "closed") {
    ctx.moveTo(ex - 0.22 * R, ey);
    ctx.quadraticCurveTo(ex, ey + 0.16 * R, ex + 0.22 * R, ey);
  } else {
    ctx.moveTo(ex - 0.22 * R, ey + 0.1 * R);
    ctx.quadraticCurveTo(ex, ey - 0.3 * R, ex + 0.22 * R, ey + 0.1 * R);
  }
  ctx.stroke();
}

function head(ctx: Ctx, def: ChickenDef, r: Rig, p: Pose, c: Palette, hat: HatId | null) {
  const R = r.headR;
  const L = def.look;
  // Most hats go on over the comb, however tall it is.
  const cap = !hat && !!L.apron;
  const comb = hat ? combUnder(hat, L.comb) : cap || L.jug ? null : L.comb;
  if (comb === 0 && !L.shell) {
    // Chick fluff.
    ctx.strokeStyle = c.comb;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (const dx of FLUFF) {
      ctx.moveTo(dx * 0.3, -R * 0.9);
      ctx.lineTo(dx, -R - 5 + Math.abs(dx) * 0.5);
    }
    ctx.stroke();
  }
  if (L.wattle > 0) {
    const w = L.wattle * R;
    ctx.fillStyle = c.comb;
    ctx.beginPath();
    ctx.moveTo(0.62 * R, 0.74 * R);
    ctx.quadraticCurveTo(0.62 * R + 0.34 * w, 0.74 * R + 0.3 * w, 0.52 * R, 0.74 * R + 0.56 * w);
    ctx.quadraticCurveTo(0.3 * R, 0.74 * R + 0.3 * w, 0.4 * R, 0.7 * R);
    ctx.closePath();
    ctx.fill();
  }
  oval(ctx, 0, 0, R, R, c.body);
  if (comb) {
    // Three scallops sitting on the crown and leaning out over the beak, like the logo's.
    const top = -0.82 * R - 0.55 * R * comb;
    ctx.fillStyle = c.comb;
    ctx.beginPath();
    ctx.moveTo(-0.64 * R, -0.8 * R);
    ctx.quadraticCurveTo(-0.37 * R, top, -0.09 * R, -0.84 * R);
    ctx.quadraticCurveTo(0.18 * R, top, 0.45 * R, -0.82 * R);
    ctx.quadraticCurveTo(0.73 * R, top + 0.1 * R, 0.93 * R, -0.7 * R);
    ctx.closePath();
    ctx.fill();
  }
  if (L.shell) {
    // Half an eggshell worn as a helmet, with the cracked edge showing.
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.1, Math.PI * 1.02, Math.PI * 1.98);
    const teeth = 6;
    for (let i = 0; i <= teeth; i++) {
      const x = R * 1.1 - (i / teeth) * R * 2.2;
      ctx.lineTo(x, i % 2 === 0 ? -R * 0.12 : -R * 0.42);
    }
    ctx.closePath();
    ctx.fill();
    oval(ctx, -R * 0.35, -R * 0.72, R * 0.3, R * 0.14, CREAM_DEEP, -0.5);
  }
  dressOf(def)?.crown?.(ctx, R);
  if (L.runner && !hat) headband(ctx, R);
  if (L.jug && !hat) sunHat(ctx, R);
  if (hat) drawHat(ctx, hat, R, !!L.shell);
  if (cap) nurseCap(ctx, R);
  // Beak: two wedges that part when it opens.
  const tip = 0.5 * R + 0.72 * R * r.beak;
  ctx.fillStyle = c.beak;
  ctx.beginPath();
  ctx.moveTo(0.48 * R, 0.3 * R);
  ctx.lineTo(tip, 0.52 * R - 0.3 * R * p.beak);
  ctx.lineTo(0.48 * R, 0.64 * R);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0.48 * R, 0.56 * R);
  ctx.lineTo(tip - 0.08 * R, 0.6 * R + 0.34 * R * p.beak);
  ctx.lineTo(0.48 * R, 0.84 * R);
  ctx.closePath();
  ctx.fill();
  eye(ctx, p.eye, R * (1 + 0.45 * (def.young ?? 0)), c);
  if (L.frills && p.eye !== "hurt") {
    // Lashes, and she knows it.
    ctx.lineWidth = 0.075 * R;
    ctx.beginPath();
    for (const [dx, dy] of [[-0.42, -0.06], [-0.36, -0.26], [-0.2, -0.4]]) {
      ctx.moveTo(-0.06 * R + dx * 0.5 * R, 0.04 * R + dy * 0.5 * R);
      ctx.lineTo(-0.06 * R + dx * R, 0.04 * R + dy * R);
    }
    ctx.stroke();
  }
}

/** A starched cap with a red cross on the front of it. Any hat goes on in place of it. */
function nurseCap(ctx: Ctx, R: number) {
  ctx.fillStyle = CREAM_DEEP;
  ctx.beginPath();
  ctx.moveTo(-0.86 * R, -0.62 * R);
  ctx.quadraticCurveTo(0, -1.02 * R, 0.8 * R, -0.66 * R);
  ctx.lineTo(0.92 * R, -1.42 * R);
  ctx.quadraticCurveTo(0, -1.86 * R, -1.02 * R, -1.36 * R);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(-0.8 * R, -0.78 * R);
  ctx.quadraticCurveTo(0, -1.16 * R, 0.8 * R, -0.8 * R);
  ctx.lineTo(0.92 * R, -1.42 * R);
  ctx.quadraticCurveTo(0, -1.86 * R, -1.02 * R, -1.36 * R);
  ctx.closePath();
  ctx.fill();
  redCross(ctx, 0.06 * R, -1.3 * R, 0.27 * R);
}

function redCross(ctx: Ctx, x: number, y: number, r: number) {
  ctx.fillStyle = BARN;
  ctx.fillRect(x - r, y - r / 3, r * 2, r * 0.67);
  ctx.fillRect(x - r / 3, y - r, r * 0.67, r * 2);
}

/**
 * Draws a chicken standing on the origin and facing right.
 * The caller positions, flips and scales it. She wears what she has been given (see hats.ts) unless told otherwise.
 * A promoted bird wears a rosette on her chest, red or blue by which way she was promoted.
 */
export function drawChicken(ctx: Ctx, def: ChickenDef, p: Pose, palette?: Palette, rosette: Rank = 0, hat: HatId | null = wornBy(def.id)) {
  const r = rigOf(def);
  const c = palette ?? def.colors;
  const L = def.look;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const hipY = -(r.hipY + p.by);
  leg(ctx, r, shadesOf(c).leg, p.bx - r.hipDX * 0.8, hipY, -r.hipDX + p.f2x, -p.f2y);
  if (L.wellies) welly(ctx, r, mixHex(L.wellies, INK, 0.25), -r.hipDX + p.f2x, -p.f2y);
  leg(ctx, r, c.leg, p.bx + r.hipDX * 0.8, hipY, r.hipDX + p.f1x, -p.f1y);
  if (L.runner) {
    shoe(ctx, -r.hipDX + p.f2x, -p.f2y, BARN_DEEP);
    shoe(ctx, r.hipDX + p.f1x, -p.f1y, BARN);
  }
  if (L.wellies) welly(ctx, r, L.wellies, r.hipDX + p.f1x, -p.f1y);

  ctx.translate(p.bx, hipY);
  ctx.rotate(p.rot);
  ctx.scale(p.sx, p.sy);
  const by = -r.bodyUp;
  const out = p.brolly ?? 0;
  if (L.wellies && out < 0.4) umbrella(ctx, r, -r.rx * 0.12, by, -0.42 + out * 1.8);

  if (L.tail !== "none") {
    ctx.save();
    ctx.translate(-r.rx * 0.72, by - r.ry * 0.2);
    ctx.rotate(p.tail);
    const plumes = L.tail === "plume" ? PLUME : TUFT;
    ctx.lineWidth = L.tail === "plume" ? 8.5 : 8;
    for (let i = 0; i < plumes.length; i++) {
      ctx.strokeStyle = i === 1 ? shadesOf(c).tail : c.tail;
      ctx.beginPath();
      ctx.moveTo(4, 2);
      ctx.quadraticCurveTo(plumes[i][2], plumes[i][3], plumes[i][0], plumes[i][1]);
      ctx.stroke();
    }
    ctx.restore();
  }

  const dress = dressOf(def);
  const fit = dress && { rx: r.rx, ry: r.ry, by, hx: r.headX + p.hx, hy: by - r.headUp - p.hy, R: r.headR };
  if (fit) dress.back?.(ctx, fit);
  if (L.basket) basket(ctx, r, by);
  if ((def.young ?? 0) >= 0.5) down(ctx, r, by, c.body);
  oval(ctx, 0, by, r.rx, r.ry, c.body);
  oval(ctx, r.rx * 0.04, by + r.ry * 0.45, r.rx * 0.55, r.ry * 0.39, c.belly);
  if (L.spots) {
    ctx.fillStyle = L.spots;
    for (const [sx, sy, sr] of SPOTS) {
      ctx.beginPath();
      ctx.arc(sx * r.rx, by + sy * r.ry, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (fit) dress.body?.(ctx, fit);
  if (L.basket) {
    // The strap it hangs by, over her shoulder and under her wing.
    ctx.strokeStyle = "#6b4028";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-r.rx * 0.62, by - r.ry * 0.66);
    ctx.quadraticCurveTo(r.rx * 0.5, by - r.ry * 0.5, r.rx * 0.34, by + r.ry * 0.3);
    ctx.stroke();
  }

  if (L.apron) {
    // A bib and the skirt of it, with the cross low enough to be seen under a rosette.
    oval(ctx, r.rx * 0.2, by + r.ry * 0.4, r.rx * 0.6, r.ry * 0.52, "#ffffff");
    oval(ctx, r.rx * 0.2, by + r.ry * 0.86, r.rx * 0.42, r.ry * 0.1, CREAM_DEEP);
    redCross(ctx, r.rx * 0.16, by + r.ry * 0.5, r.rx * 0.25);
  }

  // Neck: hidden at rest, it stretches when the head lunges so a peck reads as one shape.
  const hx = r.headX + p.hx;
  const hy = by - r.headUp - p.hy;
  ctx.strokeStyle = c.body;
  ctx.lineWidth = r.headR * 1.25;
  ctx.beginPath();
  ctx.moveTo(r.headX * 0.6, by - r.ry * 0.45);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  if (L.frills) {
    // A frilled collar, all round where her neck comes out of her.
    ctx.fillStyle = L.frills;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const u = i / 5 - 0.5;
      const fx = r.headX * 0.8 + u * r.headR * 2.3;
      const fy = by - r.ry * 0.62 + u * u * -9 + u * 4;
      ctx.moveTo(fx + 5.6, fy);
      ctx.arc(fx, fy, 5.6, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  if (fit) dress.neck?.(ctx, fit);

  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(p.hrot);
  head(ctx, def, r, p, c, hat);
  if (L.magnet) {
    ctx.translate(0.98 * r.headR, 0.62 * r.headR);
    ctx.rotate(-p.hrot - p.rot);
    magnet(ctx);
  }
  if (L.lantern || L.brazier) {
    // It hangs straight down however she holds her head.
    ctx.translate(0.98 * r.headR, 0.62 * r.headR);
    ctx.rotate(-p.hrot - p.rot);
    (L.brazier ? brazier : lantern)(ctx);
  }
  ctx.restore();

  // Near wing, over the body.
  const len = r.wing * p.wingExt;
  const fat = r.wing * 0.3;
  ctx.save();
  ctx.translate(-r.rx * 0.08, by - r.ry * 0.08);
  ctx.rotate(p.wing);
  ctx.fillStyle = c.wing;
  ctx.beginPath();
  ctx.moveTo(3, -fat * 0.9);
  ctx.quadraticCurveTo(-len * 0.6, -fat * 1.5, -len, 0);
  ctx.quadraticCurveTo(-len * 0.5, fat * 1.6, 3, fat * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (fit) dress.over?.(ctx, fit);
  if (L.jug) jug(ctx, r, by, p.pour ?? 0);
  if (L.wellies && out >= 0.4) umbrella(ctx, r, r.rx * 0.35, by, -0.42 + out * 1.8);
  if (rosette) drawRosette(ctx, r.rx * CHEST, by, ROSETTE, rosette);
  ctx.restore();
}

/** A wicker basket on her back, heaped with olives, leaning out behind her. */
function basket(ctx: Ctx, r: Rig, by: number) {
  ctx.save();
  ctx.translate(-r.rx * 0.88, by - r.ry * 0.1);
  ctx.rotate(-0.3);
  // The heap first, for the rim to hold in.
  for (const [x, y, red] of [[-10, -27, 0], [9, -27, 0], [0, -33, 1], [-4, -25, 1], [5, -24, 0]]) olive(ctx, x, y, 7, !!red);
  ctx.fillStyle = "#a8743c";
  ctx.beginPath();
  ctx.moveTo(-18, -24);
  ctx.lineTo(18, -24);
  ctx.lineTo(13, 14);
  ctx.quadraticCurveTo(0, 19, -13, 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#86582b";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (const y of [-12, -1]) {
    ctx.moveTo(-16.5 - y * 0.12, y);
    ctx.lineTo(16.5 + y * 0.12, y);
  }
  for (const x of [-8, 0, 8]) {
    ctx.moveTo(x * 1.1, -20);
    ctx.lineTo(x * 0.8, 15);
  }
  ctx.stroke();
  ctx.strokeStyle = "#c79250";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-18, -22);
  ctx.lineTo(18, -22);
  ctx.stroke();
  ctx.restore();
}

/** A running shoe, on a foot that is here. */
function shoe(ctx: Ctx, x: number, y: number, colour: string) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x - 7, y - 8);
  ctx.lineTo(x + 3, y - 8);
  ctx.quadraticCurveTo(x + 6, y - 5, x + 13, y - 4);
  ctx.quadraticCurveTo(x + 16, y - 1, x + 14, y);
  ctx.lineTo(x - 7, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.fillRect(x - 8, y - 1.6, 23, 3);
}

/** A towelling band round her head, with its ends flying out behind. */
function headband(ctx: Ctx, R: number) {
  ctx.strokeStyle = STRAW;
  ctx.lineWidth = 0.34 * R;
  ctx.beginPath();
  ctx.moveTo(-0.93 * R, -0.22 * R);
  ctx.quadraticCurveTo(0, -0.6 * R, 0.88 * R, -0.34 * R);
  ctx.stroke();
  ctx.lineWidth = 0.24 * R;
  ctx.beginPath();
  ctx.moveTo(-0.95 * R, -0.22 * R);
  ctx.quadraticCurveTo(-1.5 * R, -0.5 * R, -1.95 * R, -0.3 * R);
  ctx.moveTo(-0.95 * R, -0.2 * R);
  ctx.quadraticCurveTo(-1.4 * R, 0, -1.75 * R, 0.24 * R);
  ctx.stroke();
}

/** A straw hat with a wide brim and a ribbon. Any hat goes on in place of it. */
function sunHat(ctx: Ctx, R: number) {
  ctx.fillStyle = "#e6c36a";
  ctx.beginPath();
  ctx.moveTo(-0.78 * R, -0.72 * R);
  ctx.quadraticCurveTo(-0.7 * R, -1.62 * R, 0.02 * R, -1.6 * R);
  ctx.quadraticCurveTo(0.74 * R, -1.58 * R, 0.8 * R, -0.7 * R);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#c33f6a";
  ctx.beginPath();
  ctx.moveTo(-0.79 * R, -0.72 * R);
  ctx.lineTo(-0.76 * R, -1.04 * R);
  ctx.quadraticCurveTo(0, -1.2 * R, 0.77 * R, -1.02 * R);
  ctx.lineTo(0.8 * R, -0.7 * R);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 0, -0.68 * R, 1.62 * R, 0.3 * R, "#f0d484", 0.06);
  oval(ctx, 0.05 * R, -0.6 * R, 1.3 * R, 0.15 * R, "#c99a2a", 0.06);
}

/** A glass jug of lemonade, held out in front of her and tipped by so much. */
function jug(ctx: Ctx, r: Rig, by: number, pour: number) {
  const s = r.rx / 31;
  ctx.save();
  ctx.translate(r.rx * 0.78, by + r.ry * (0.34 - pour * 0.5));
  ctx.rotate(pour * 1.15);
  ctx.scale(s, s);
  if (pour > 0.55) {
    // What is on its way into a glass, straight down whatever the jug is doing.
    ctx.save();
    ctx.translate(14, -14);
    ctx.rotate(-pour * 1.15);
    ctx.strokeStyle = "#f3da5e";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(6, 6, 7, 30);
    ctx.stroke();
    ctx.restore();
  }
  // Her wing's end, round the handle.
  ctx.strokeStyle = "#dff1ee";
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.ellipse(-12, 2, 6.5, 9, 0, Math.PI * 0.4, Math.PI * 1.6);
  ctx.stroke();
  ctx.fillStyle = "#dff1ee";
  ctx.beginPath();
  ctx.moveTo(-10, -15);
  ctx.lineTo(15, -17);
  ctx.lineTo(10, -10);
  ctx.quadraticCurveTo(16, 6, 9, 16);
  ctx.lineTo(-9, 16);
  ctx.quadraticCurveTo(-16, 4, -10, -15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f3da5e";
  ctx.beginPath();
  ctx.moveTo(-10.6, -6);
  ctx.lineTo(10.6, -7);
  ctx.quadraticCurveTo(14, 6, 7.6, 14);
  ctx.lineTo(-7.8, 14);
  ctx.quadraticCurveTo(-13.4, 4, -10.6, -6);
  ctx.closePath();
  ctx.fill();
  oval(ctx, -2, 2, 5, 5, "#fff3a8");
  oval(ctx, -2, 2, 3, 3, "#f7e27a");
  oval(ctx, 5, -6, 4, 2.2, "#4f9b5c", -0.5);
  ctx.restore();
}

/** A wellington, on whichever foot, up in the air or not. */
function welly(ctx: Ctx, r: Rig, colour: string, x: number, y: number) {
  const s = r.toe / 8;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x - 5.5 * s, y - 15 * s);
  ctx.lineTo(x + 5 * s, y - 15 * s);
  ctx.lineTo(x + 5 * s, y - 6 * s);
  ctx.quadraticCurveTo(x + 13 * s, y - 6 * s, x + 13 * s, y + 1.5 * s);
  ctx.lineTo(x - 5.5 * s, y + 1.5 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.fillRect(x - 6.5 * s, y - 16.5 * s, 12.5 * s, 3 * s);
}

/** Her umbrella, open, held at a place and leaning by so much: red and cream by turns, with a scalloped edge. */
function umbrella(ctx: Ctx, r: Rig, x: number, y: number, lean: number) {
  const s = r.rx / 31;
  const [wide, tall, up] = [37 * s, 23 * s, 40 * s];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.strokeStyle = "#6a4829";
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(0, 8 * s);
  ctx.lineTo(0, -up - tall - 5 * s);
  ctx.stroke();
  // Five panels from the tip down to the edge, each bowed at the foot.
  const at = (i: number) => -Math.cos((i / 5) * Math.PI) * wide;
  for (let i = 0; i < 5; i++) {
    const [a, b] = [at(i), at(i + 1)];
    ctx.fillStyle = i % 2 ? CREAM : BARN;
    ctx.beginPath();
    ctx.moveTo(0, -up - tall);
    ctx.quadraticCurveTo(a * 1.06, -up - tall * 0.86, a, -up);
    ctx.quadraticCurveTo((a + b) / 2, -up - 6 * s, b, -up);
    ctx.quadraticCurveTo(b * 1.06, -up - tall * 0.86, 0, -up - tall);
    ctx.fill();
  }
  ctx.restore();
}

/** Down all round her, which is what makes a chick look soft: a scalloped edge for the body to be drawn over. */
function down(ctx: Ctx, r: Rig, by: number, colour: string) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2;
    const x = Math.cos(a) * r.rx * 0.95, y = by + Math.sin(a) * r.ry * 0.95;
    ctx.moveTo(x + r.rx * 0.17, y);
    ctx.arc(x, y, r.rx * 0.17, 0, Math.PI * 2);
  }
  ctx.fill();
}

/** A red horseshoe magnet on a bit of string, hanging from the origin with its ends down. */
function magnet(ctx: Ctx) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 8);
  ctx.stroke();
  ctx.lineCap = "butt";
  ctx.lineWidth = 7;
  ctx.strokeStyle = BARN;
  ctx.beginPath();
  ctx.moveTo(-8, 25);
  ctx.lineTo(-8, 18);
  ctx.arc(0, 18, 8, Math.PI, 0);
  ctx.lineTo(8, 25);
  ctx.stroke();
  ctx.fillStyle = "#e3e8ec";
  ctx.fillRect(-11.5, 24, 7, 6);
  ctx.fillRect(4.5, 24, 7, 6);
}

/** A tin lantern, lit, hanging from the origin by its handle. */
function lantern(ctx: Ctx) {
  ctx.strokeStyle = "#4b5670";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 7, 6.5, Math.PI, 0);
  ctx.stroke();
  oval(ctx, 0, 18, 17, 17, "rgba(255,226,140,0.35)");
  ctx.fillStyle = "#4b5670";
  ctx.fillRect(-9, 7, 18, 4);
  ctx.fillRect(-9, 26, 18, 4);
  ctx.fillStyle = "#ffe28c";
  ctx.fillRect(-7, 11, 14, 15);
  oval(ctx, 0, 20, 2.8, 5, CARROT);
}

/** An iron basket of hot coals, hanging from the origin by a chain. */
function brazier(ctx: Ctx) {
  ctx.strokeStyle = "#3a3f4a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9, 15);
  ctx.lineTo(0, 0);
  ctx.lineTo(9, 15);
  ctx.stroke();
  oval(ctx, 0, 16, 19, 17, "rgba(255,150,70,0.35)");
  // Three tongues of flame, the middle one tallest, with a paler heart.
  for (const [x, h, w, fill] of [[-5.5, 11, 4, "#e2542f"], [5.5, 11, 4, "#e2542f"], [0, 16, 6, CARROT], [0, 9, 3.4, "#ffe28c"]] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x - w, 17);
    ctx.quadraticCurveTo(x - w, 17 - h * 0.5, x, 17 - h);
    ctx.quadraticCurveTo(x + w, 17 - h * 0.5, x + w, 17);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#3a3f4a";
  ctx.beginPath();
  ctx.moveTo(-12, 15);
  ctx.lineTo(12, 15);
  ctx.lineTo(8, 28);
  ctx.lineTo(-8, 28);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ff9a4a";
  for (const x of [-6.5, -1.5, 3.5]) ctx.fillRect(x, 18.5, 3, 6);
}

/** Where on her body the rosette is pinned, as a share of its width, and how big it is: the same on every bird, so it reads the same. */
const CHEST = 0.56;
const ROSETTE = 11;
/** The middle of a standing bird's rosette, and its size, in the rig's units: for drawing it again over the fog. */
export function rosetteOf(def: ChickenDef) {
  const { rx, hipY, bodyUp } = rigOf(def);
  return { x: rx * CHEST, y: -(hipY + bodyUp), r: ROSETTE };
}

/** A straw rosette with a ribbon behind it: red for the first of the two promotions, blue for the second. */
export function drawRosette(ctx: Ctx, x: number, y: number, r: number, rank: 1 | 2) {
  ctx.fillStyle = rank === 2 ? "#26466e" : BARN_DEEP;
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(x, y + r * 0.4);
    ctx.lineTo(x + s * r * 1.05, y + r * 2.1);
    ctx.lineTo(x + s * r * 0.45, y + r * 1.9);
    ctx.lineTo(x + s * r * 0.05, y + r * 2.2);
    ctx.closePath();
  }
  ctx.fill();
  // The pleated edge: a circle of small scallops.
  ctx.fillStyle = rank === 2 ? "#3a6ea5" : BARN;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px = x + Math.cos(a) * r * 0.74;
    const py = y + Math.sin(a) * r * 0.74;
    ctx.moveTo(px + r * 0.36, py);
    ctx.arc(px, py, r * 0.36, 0, Math.PI * 2);
  }
  ctx.fill();
  oval(ctx, x, y, r * 0.76, r * 0.76, STRAW);
  oval(ctx, x, y, r * 0.36, r * 0.36, CREAM);
}

/** How far above her hip the top of an umbrella over her shoulder comes, in the rig's units, a little of the tip aside. */
const UMBRELLA = 86;

/** How much smaller a standing bird has to be drawn for her hat, or her umbrella, to fit in a picture with room for `room` of the rig's units above her feet. */
export function hatFit(def: ChickenDef, hat: HatId | null, room: number): number {
  const r = rigOf(def);
  const under = def.look.wellies ? Math.min(1, room / (r.hipY + UMBRELLA * (r.rx / 31))) : 1;
  return hat ? Math.min(under, room / (r.hipY + r.bodyUp + r.headUp + r.headR * hatTop(hat, !!def.look.shell))) : under;
}
