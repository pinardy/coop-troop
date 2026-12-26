import type { Raider, RaiderId } from "../../game/core/types";
import { hopOf, isHopping } from "../../game/raiders/basics";
import type { RivalPlan } from "../../game/raiders/rival";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, INK, LEAF, STRAW, STRAW_DEEP } from "../../palette";
import { mixHex } from "./chicken";
import { CLOD, legs, pawsUp, plaster, tri } from "./limbs";
import { otter, stilts, toad } from "./spring";
import { goat, lizard, percival } from "./summer";
import { oval } from "../yard/things";

// The raiders. The fox and the hawk are Cluck & Cover's, drawn larger and given a walk and a
// bite; the rest are new, built the same way: flat ovals, no outlines, stick legs, a dot of an eye.

type Ctx = CanvasRenderingContext2D;

export interface RaiderPose {
  /** How far it has walked, for the legs. */
  stride: number;
  /** 0 to 1 through a bite, or -1 when it is not eating. */
  bite: number;
  flash: boolean;
  /** Honey on its feet. */
  stuck: boolean;
  flying: boolean;
  /** For a bucket fox: how much bucket is left, 0 to 1. */
  bucket: number;
  tick: number;
  /** A mole still tunnelling: only the earth it pushes up shows. */
  under?: boolean;
  /** A magpie with something in its beak, and one on its way out (drawn facing the other way). */
  loot?: boolean;
  away?: boolean;
  /**
   * Bruin: 0 to 1 through drawing a paw back. Reynard: 0 to 1 through a crouch. Boreas: 0 to 1 through putting his head
   * back. Tusker: 0 to 1 through pawing the ground. A raccoon: anything at all while it tugs.
   */
  windup?: number;
  /** Reynard and Tusker: at full stretch. Reynard: which way he is looking while he crouches: up a lane, down one, or straight ahead. */
  dash?: boolean;
  look?: -1 | 0 | 1;
  /**
   * Rats: seen off, so there is only what they had on. A newt: how much of it there is, 0 to 1. A hedgehog: a leaf held
   * out. A sledge has those last two as well: nobody on it, and how much of it is left.
   */
  empty?: boolean;
  whole?: number;
  leaf?: boolean;
  /** A stoat lost against the snow: only its eyes, its nose and the tip of its tail show. */
  hidden?: boolean;
  /** A raccoon with its arms full, and Tusker reeling after a charge. */
  laden?: boolean;
  reel?: boolean;
  /** What Slink has brought along. With his bucket, `bucket` is what is left of it, and with his sack, `loot` is whether there is anything in it. */
  gear?: RivalPlan;
  /** An otter in water, and one with its head under it. */
  swim?: boolean;
  ducked?: boolean;
  /** A toad in the air: how far through its hop it is, from 0 to 1. */
  hop?: number;
  /** Stilts: what `windup` is into, how far in front of her toes the square she stabs at is, and how much of her neck is out, from 0 to 1. */
  does?: "stab" | "fly" | "call";
  far?: number;
  out?: number;
  /** A boss that is half beaten, and what it is up to: Reynard and Tusker with their legs in the air, Bruin with his nose up or over a cob, and how thick the mud still is on Tusker, from 0 to 1. */
  half?: boolean;
  belly?: boolean;
  sniff?: boolean;
  munch?: boolean;
  mud?: number;
  /** A lizard that has dropped its tail, and how far open Percival's is, from 0 to 1. */
  tailless?: boolean;
  fan?: number;
  /** One of Slink's gang, with his scarf on. Foxes and weasels have one. */
  scarf?: boolean;
  /** A wolf sat down to it: how far back his head is, from 0 to 1. */
  howl?: number;
}

/** Standing still, for a picture of one. */
export const STILL: RaiderPose = { stride: 0.9, bite: -1, flash: false, stuck: false, flying: false, bucket: 1, tick: 4 };

/** How big each is drawn, and where its nose is (so it can be stood with its nose on a mark). */
export const SIZE: Record<RaiderId, { z: number; nose: number; top: number }> = {
  fox: { z: 2.1, nose: 22, top: 26 },
  bucket: { z: 2.1, nose: 22, top: 30 },
  weasel: { z: 1.9, nose: 22, top: 16 },
  hawk: { z: 2.1, nose: 21, top: 14 },
  badger: { z: 2.45, nose: 22, top: 20 },
  wolf: { z: 3.0, nose: 26, top: 30 },
  magpie: { z: 1.9, nose: 17, top: 12 },
  mole: { z: 2.1, nose: 20, top: 15 },
  coat: { z: 2.35, nose: 14, top: 42 },
  rats: { z: 2.1, nose: 17, top: 24 },
  rat: { z: 1.75, nose: 17, top: 13 },
  hedgehog: { z: 2.2, nose: 19, top: 21 },
  newt: { z: 2.2, nose: 25, top: 18 },
  stoat: { z: 2, nose: 22, top: 17 },
  sledge: { z: 2.15, nose: 29, top: 30 },
  raccoon: { z: 2.25, nose: 20.5, top: 23 },
  reynard: { z: 3.05, nose: 28, top: 32 },
  bruin: { z: 4.1, nose: 23, top: 30 },
  boreas: { z: 3.95, nose: 28, top: 32 },
  tusker: { z: 3.9, nose: 29, top: 29 },
  slink: { z: 2.5, nose: 25, top: 31 },
  otter: { z: 2.1, nose: 25, top: 19 },
  toad: { z: 2.35, nose: 16, top: 20 },
  stilts: { z: 3.8, nose: 24, top: 42 },
  lizard: { z: 2.3, nose: 25, top: 14 },
  goat: { z: 2.35, nose: 22, top: 30 },
  percival: { z: 3.4, nose: 22, top: 44 },
};

/** How tall a raider stands, in the field's units, for bars and things that land on its head. */
export const raiderHeight = (kind: RaiderId) => SIZE[kind].z * SIZE[kind].top;
/** How far its body reaches back from its nose. */
export const raiderLength = (kind: RaiderId) => SIZE[kind].z * SIZE[kind].nose * 2;

/** How far off the grass a toad is, which is higher when it has something to clear. */
export const hopHeight = (r: Raider) => (isHopping(r) ? Math.sin(hopOf(r) * Math.PI) * (r.roar - r.landAt! > 1 ? 104 : 42) : 0);

const flashed = new Map<string, string>();
const white = (hex: string) => {
  let c = flashed.get(hex);
  if (!c) flashed.set(hex, (c = mixHex(hex, "#ffffff", 0.7)));
  return c;
};

function fox(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 1.2;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  legs(ctx, [-8, 7], -6, 6, p.stride, c("#3f2316"), c("#2b1a12"), 2);
  // Tail, body, head, ears, the white tip and chin: Cluck & Cover's fox.
  oval(ctx, -17, -11 - run * 0.3, 9, 4.5, c("#d9662a"), -0.35);
  oval(ctx, -23, -13 - run * 0.3, 3.5, 3, c(CREAM), -0.35);
  oval(ctx, 0, -9 + run * 0.2, 12, 5.5, c("#e2742f"));
  oval(ctx, 5, -6.6 + run * 0.2, 5.5, 2.6, c("#f0d9b8"));
  if (p.scarf) neckerchief(ctx, 8.4, -10.6 + run * 0.2, run, c);
  ctx.save();
  ctx.translate(lunge * 3.5, lunge * 1.5 + run * 0.2);
  oval(ctx, 12, -13, 6, 5, c("#e2742f"));
  tri(ctx, c("#e2742f"), 8.6, -16, 10, -23.5, 13, -17);
  tri(ctx, c("#e2742f"), 12.6, -16.5, 15, -22.5, 16.8, -15);
  tri(ctx, c("#3f2316"), 9.6, -19.5, 10, -23.5, 11.2, -20);
  tri(ctx, c("#3f2316"), 14.2, -19.6, 15, -22.5, 15.7, -19);
  oval(ctx, 17, -11, 4, 2.4, c(CREAM));
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 15, -9.6, 20.5, -9.8, 16, -7.6 + lunge);
  oval(ctx, 20.5, -11.5, 1.3, 1.3, INK);
  oval(ctx, 13.5, -14.5, 1.1, 1.1, INK);
  if (p.bucket > 0) {
    // The bucket, worn low over the ears. It tips and dents as it takes eggs.
    ctx.translate(11.4, -17.2);
    ctx.rotate(-0.16 - (1 - p.bucket) * 0.28);
    ctx.fillStyle = c("#9aa3ab");
    ctx.beginPath();
    ctx.moveTo(-6.6, 1);
    ctx.lineTo(-4.9, -9.6);
    ctx.lineTo(4.9, -9.6);
    ctx.lineTo(6.6, 1);
    ctx.closePath();
    ctx.fill();
    oval(ctx, 0, -9.6, 4.9, 1.2, c("#c3cad0"));
    ctx.fillStyle = c("#7a848c");
    ctx.fillRect(-6.3, -1.4, 12.6, 1.5);
    ctx.strokeStyle = c("#6d767e");
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, -4.6, 7.4, Math.PI * 1.16, Math.PI * 1.84);
    ctx.stroke();
    if (p.bucket < 0.67) oval(ctx, 2.4, -5, 1.8, 1.3, c("#6d767e"), 0.4);
    if (p.bucket < 0.34) oval(ctx, -2.6, -3.2, 1.6, 1.1, c("#6d767e"), -0.3);
  }
  ctx.restore();
}

/** What Slink has handed out to everybody he knows: his scarf again, a size smaller. */
function neckerchief(ctx: Ctx, x: number, y: number, sway: number, c: (hex: string) => string) {
  ctx.strokeStyle = c(SCARF_DARK);
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 1.5, y - 1.5);
  ctx.quadraticCurveTo(x - 6, y - 4.4 - sway, x - 11, y - 2 + sway);
  ctx.stroke();
  oval(ctx, x, y, 3.6, 4.6, c(SCARF), 0.5);
}

function weasel(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  // It bounds rather than walks: the back arches with every stride.
  const arch = Math.sin(p.stride) * 1.6;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  legs(ctx, [-10, 9], -4, 4.4, p.stride, c("#4a2f1b"), c("#2b1a12"), 1.9);
  ctx.strokeStyle = c("#8a5a34");
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-12, -7.5);
  ctx.quadraticCurveTo(-20, -8 - arch, -26, -13 + arch * 0.6);
  ctx.stroke();
  oval(ctx, -26, -13 + arch * 0.6, 2.2, 2, c("#3f2316"));
  oval(ctx, 0, -7 - Math.abs(arch) * 0.5, 14.5, 4.2, c("#9a6a3c"));
  oval(ctx, 2, -5 - Math.abs(arch) * 0.4, 11, 2, c("#f0dfc0"));
  if (p.scarf) neckerchief(ctx, 10.6, -8 - Math.abs(arch) * 0.4, arch, c);
  ctx.save();
  ctx.translate(lunge * 3, lunge);
  oval(ctx, 11.8, -13.2, 1.9, 1.9, c("#8a5a34"));
  oval(ctx, 15, -9.5, 5.2, 3.9, c("#9a6a3c"));
  oval(ctx, 17.8, -8.2, 3.4, 2.1, c("#f0dfc0"));
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 16.5, -7.4, 20.5, -7.6, 17, -5.6 + lunge);
  oval(ctx, 20.6, -9, 1.1, 1.1, INK);
  oval(ctx, 16.2, -10.8, 1, 1, INK);
  ctx.restore();
}

function badger(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 0.8;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  legs(ctx, [-8, 7], -5, 5, p.stride, c("#2b2622"), c("#1c1815"), 3);
  oval(ctx, -13.5, -10, 4, 3, c("#8d8680"), -0.3);
  oval(ctx, 0, -10.5 + run * 0.2, 13.5, 7.6, c("#77706a"));
  oval(ctx, -2, -13.5 + run * 0.2, 9, 3.4, c("#8d8680"));
  oval(ctx, 1, -6 + run * 0.2, 11, 3.4, c("#3a3430"));
  ctx.save();
  ctx.translate(lunge * 3, lunge * 1.2 + run * 0.2);
  // A white face with a dark stripe from the nose, over the eye, to the ear.
  oval(ctx, 9, -16.2, 2.4, 2.2, c("#2b2622"));
  oval(ctx, 13.5, -10.5, 7.4, 5.4, c("#f4efe6"));
  ctx.fillStyle = c("#2b2622");
  ctx.beginPath();
  ctx.moveTo(20, -11);
  ctx.quadraticCurveTo(15, -15.5, 8, -15.6);
  ctx.quadraticCurveTo(7.4, -12.4, 9.6, -11);
  ctx.quadraticCurveTo(15, -11.6, 20, -10);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 9.2, -16.6, 1.1, 0.9, c("#f4efe6"));
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 15, -7.6, 20, -8, 16, -5.4 + lunge);
  oval(ctx, 20.6, -10.2, 1.5, 1.4, INK);
  oval(ctx, 14, -13, 1, 1, c("#f4efe6"));
  ctx.restore();
}

/** What a wolf sits on, and the front feet he is sat up over. */
function haunches(ctx: Ctx, c: (hex: string) => string) {
  oval(ctx, -9, -6.6, 7, 6.8, c("#474e5a"));
  oval(ctx, -5, -1.3, 5, 1.7, c("#3b414c"));
  ctx.lineCap = "round";
  ctx.lineWidth = 2.6;
  for (const [x, hex] of [[7.6, "#2a2f38"], [5, "#3b414c"]] as const) {
    ctx.strokeStyle = c(hex);
    ctx.beginPath();
    ctx.moveTo(x - 1.5, -13);
    ctx.lineTo(x, -1);
    ctx.stroke();
  }
}

function wolf(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 1;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const sat = p.howl !== undefined, back = p.howl ?? 0;
  if (sat) haunches(ctx, c);
  else legs(ctx, [-9, 8], -9, 9.5, p.stride, c("#3b414c"), c("#2a2f38"), 2.4);
  if (sat) {
    // Up on his front feet, from where he sits.
    ctx.translate(-10, -6);
    ctx.rotate(-0.42);
    ctx.translate(10, 8);
  }
  oval(ctx, -17, -12 - run * 0.3, 8.5, 3.8, c("#474e5a"), 0.5);
  oval(ctx, -21, -9.4 - run * 0.3, 3, 2.4, c("#2a2f38"), 0.5);
  oval(ctx, 0, -14 + run * 0.2, 13.5, 6.6, c("#5c6472"));
  oval(ctx, -2, -16.6 + run * 0.2, 10, 3.4, c("#474e5a"));
  oval(ctx, 5, -10.6 + run * 0.2, 7, 3, c("#c9ccd2"));
  // A ruff at the neck.
  oval(ctx, 9.5, -15, 5.2, 6.2, c("#6a7280"), 0.5);
  ctx.save();
  if (sat) {
    // His nose goes up as he gets his breath, and stays there.
    ctx.translate(10, -17);
    ctx.rotate(0.42 - back * 1.15);
    ctx.translate(-10, 17);
  }
  if (back > 0.8) tri(ctx, c("#7d2a22"), 16, -15.4, 24, -15, 17.5, -11);
  ctx.translate(lunge * 4.5, lunge * 2 + run * 0.2);
  oval(ctx, 13.5, -19, 6.4, 5.4, c("#5c6472"));
  tri(ctx, c("#474e5a"), 9.4, -22, 10.4, -30, 13.4, -23);
  tri(ctx, c("#5c6472"), 13.4, -22.6, 16, -29.4, 17.8, -21.6);
  oval(ctx, 20, -16.8, 5.6, 2.8, c("#c9ccd2"));
  // Jaw and teeth, showing when it bites.
  if (lunge > 0.2) {
    tri(ctx, c("#7d2a22"), 16, -15, 24, -15.4, 17.5, -11.4 + lunge * 2);
    for (let i = 0; i < 3; i++) tri(ctx, c(CREAM), 18.6 + i * 1.8, -15.2, 19.8 + i * 1.8, -15.2, 19.2 + i * 1.8, -13.6);
  }
  oval(ctx, 25, -17.4, 1.6, 1.4, INK);
  oval(ctx, 15.4, -20.4, 1.5, 1.4, c(STRAW));
  oval(ctx, 15.8, -20.4, 0.7, 1, INK);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(13, -23);
  ctx.lineTo(17.6, -21.4);
  ctx.stroke();
  ctx.restore();
}

/** Cluck & Cover's hawk: broad wings beating, a hooked beak, talons out. On the ground it hops, wings half up. */
function hawk(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const beat = Math.sin(p.tick * (p.flying ? 0.24 : 0.5)) * (p.flying ? 1 : 0.35) + (p.flying ? 0 : 0.5);
  const hop = p.flying ? Math.sin(p.tick * 0.12) * 1.5 : -Math.abs(Math.sin(p.stride * 0.7)) * 3;
  ctx.translate(lunge * 3, (p.flying ? -30 : -9) + hop + lunge * 2);
  for (const s of [-1, 1]) {
    ctx.fillStyle = c(s < 0 ? "#5b3a22" : "#6f4a2c");
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.quadraticCurveTo(-10, -14 * beat * s - 6 * s, -30, -18 * beat * s - 2);
    ctx.quadraticCurveTo(-14, -4 * s, 6, 0);
    ctx.closePath();
    ctx.fill();
  }
  oval(ctx, 0, 0, 13, 6, c("#7a5030"));
  oval(ctx, 2, 2, 9, 3.5, c("#e8d8b8"));
  tri(ctx, c("#5b3a22"), -12, -2, -22, -5, -22, 4);
  oval(ctx, 12, -3, 5, 4.5, c("#7a5030"));
  oval(ctx, 13.5, -4, 1.2, 1.2, INK);
  ctx.fillStyle = c(STRAW_DEEP);
  ctx.beginPath();
  ctx.moveTo(16, -4);
  ctx.quadraticCurveTo(21, -3, 18, 1 + lunge * 2);
  ctx.lineTo(16, -1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c(STRAW_DEEP);
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const lx of [-2, 3]) {
    ctx.moveTo(lx, 4);
    ctx.lineTo(lx + (p.flying ? -3 : 0), p.flying ? 8 : 9 - hop);
  }
  ctx.stroke();
}

/** A magpie: black and white, a long tail with a green shine, and whatever it has stolen in its beak. */
function magpie(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const beat = Math.sin(p.tick * 0.5);
  ctx.translate(0, -26 + Math.sin(p.tick * 0.16) * 1.5);
  // Tail, long and straight back.
  ctx.fillStyle = c("#1f4f4a");
  ctx.beginPath();
  ctx.moveTo(-8, -1.5);
  ctx.lineTo(-27, -3);
  ctx.lineTo(-27, 1);
  ctx.lineTo(-8, 2.5);
  ctx.closePath();
  ctx.fill();
  // The far wing, then the body, then the near wing over it.
  for (const s of [-1, 1]) {
    if (s > 0) {
      oval(ctx, 0, 0, 10, 5.4, c("#1d1b22"));
      oval(ctx, -1, 2.2, 7, 3, c("#f4efe6"));
    }
    ctx.fillStyle = c(s < 0 ? "#141318" : "#24384f");
    ctx.beginPath();
    ctx.moveTo(-3, -2);
    ctx.quadraticCurveTo(-7, -12 * beat * s - 5 * s, -19, -14 * beat * s - 2);
    ctx.quadraticCurveTo(-9, -3 * s, 5, 0);
    ctx.closePath();
    ctx.fill();
    if (s > 0) oval(ctx, -9, -7 * beat - 2, 4, 2, c("#f4efe6"), 0.3 * beat);
  }
  oval(ctx, 10, -2.6, 4.6, 4.2, c("#1d1b22"));
  tri(ctx, c("#2b1a12"), 13.6, -4, 17, -2.2, 13.6, -0.8);
  oval(ctx, 11.2, -3.6, 1.2, 1.2, c("#f4efe6"));
  oval(ctx, 11.5, -3.6, 0.6, 0.6, INK);
  if (p.loot) {
    oval(ctx, 17.6, -0.4, 2.4, 4.2, c(STRAW_DEEP), 0.9);
    oval(ctx, 17.6, -0.6, 1.9, 3.6, c(STRAW), 0.9);
  }
}

/** A mole: velvet, pink at both ends, and paws like spades. Underground, just the earth it shoulders up. */
function mole(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  if (p.under) {
    const heave = Math.sin(p.tick * 0.3) * 1.2;
    // The run it leaves behind it, then the mound it is under.
    for (let i = 1; i <= 4; i++) oval(ctx, -8 - i * 9, -1, 5 - i * 0.6, 2.2 - i * 0.3, "#7a5233");
    ctx.fillStyle = "#7a5233";
    ctx.beginPath();
    ctx.ellipse(6, 0, 15, 8 + heave, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#96703f";
    ctx.beginPath();
    ctx.ellipse(4, -1, 9, 5 + heave, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    oval(ctx, 13, -1.4, 2.4, 1.6, "#5a3b22");
    oval(ctx, -4, -1, 2.8, 1.6, "#5a3b22");
    oval(ctx, 18 + heave, -4 - heave, 1.4, 1.4, "#96703f");
    return;
  }
  const run = Math.sin(p.stride) * 0.8;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  oval(ctx, -13, -6.5, 3, 1.6, c("#e8a6a0"), -0.3);
  oval(ctx, 0, -7.5 + run * 0.2, 12.5, 7.2, c("#4a4048"));
  oval(ctx, -2, -10.4 + run * 0.2, 8, 3, c("#5c515a"));
  // Hind paw, then the big digging paw at the front, working as it walks.
  oval(ctx, -7 + Math.sin(p.stride) * 2, -0.8, 3.6, 1.8, c("#e8a6a0"));
  ctx.save();
  ctx.translate(lunge * 3, lunge + run * 0.2);
  oval(ctx, 12, -8, 6, 5.4, c("#4a4048"));
  ctx.fillStyle = c("#e8a6a0");
  ctx.beginPath();
  ctx.moveTo(16, -10.5);
  ctx.lineTo(21, -7.6);
  ctx.lineTo(16, -5.4);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 20.4, -7.6, 1.5, 1.4, c("#d77a78"));
  oval(ctx, 13.2, -10, 0.8, 0.8, INK);
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 15, -5.6, 19.6, -6, 16, -3.4 + lunge);
  ctx.restore();
  ctx.save();
  ctx.translate(8, -2.4);
  ctx.rotate(Math.sin(p.stride + 1) * 0.5 - lunge * 0.8);
  oval(ctx, 2.6, 0, 4.4, 2.6, c("#e8a6a0"));
  for (const dy of [-1.6, 0, 1.6]) tri(ctx, c(CREAM), 6, dy - 0.7, 9.4, dy, 6, dy + 0.7);
  ctx.restore();
}

const RAT = "#8a7a6c";
const RAT_DARK = "#6b5d52";
const RAT_PINK = "#e0a09a";

/** A rat's head, with the middle of it at the origin. */
function ratHead(ctx: Ctx, c: (hex: string) => string, lunge = 0) {
  oval(ctx, -2.6, -4.2, 2.8, 2.9, c(RAT_DARK));
  oval(ctx, -2.4, -4, 1.7, 1.8, c(RAT_PINK));
  oval(ctx, 0, 0, 4.8, 3.9, c(RAT));
  tri(ctx, c(RAT), 1, -3.4, 8.4, 0.9, 0.6, 3.6);
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 3, 2.6, 7.6, 1.8, 3.6, 3.4 + lunge * 1.6);
  oval(ctx, 8.4, 0.8, 1.2, 1.1, c("#c9706c"));
  oval(ctx, 2, -1.2, 1, 1.1, INK);
  oval(ctx, 0.2, -4.8, 2.7, 2.8, c(RAT));
  oval(ctx, 0.4, -4.6, 1.6, 1.7, c(RAT_PINK));
}

/** The rest of one, its feet on the line it is drawn at, and a bare tail that whips as it runs. */
function ratBody(ctx: Ctx, c: (hex: string) => string, stride: number) {
  const run = Math.sin(stride) * 1.4;
  ctx.strokeStyle = c(RAT_PINK);
  ctx.lineWidth = 1.7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-9, -4.6);
  ctx.quadraticCurveTo(-15, -2 - run, -19, -6 + run);
  ctx.quadraticCurveTo(-21.5, -8 + run, -23, -5.4 + run);
  ctx.stroke();
  legs(ctx, [-6, 5], -3, 3.2, stride, c(RAT_PINK), c("#a86f6a"), 1.8);
  oval(ctx, -1, -6.2 + run * 0.15, 9.6, 5, c(RAT));
  oval(ctx, -4, -6.6 + run * 0.15, 6, 4.6, c(RAT));
  oval(ctx, 1, -3.8 + run * 0.15, 6.4, 2, c("#cbbcab"));
}

function rat(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  ratBody(ctx, c, p.stride);
  ctx.save();
  ctx.translate(9 + lunge * 3, -8 + lunge + Math.sin(p.stride) * 0.3);
  ratHead(ctx, c, lunge);
  ctx.restore();
}

/** Two of them, one up on the other's shoulders, in the scarf off the scarecrow. */
function rats(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const sway = Math.sin(p.stride * 0.5) * 0.09;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  if (!p.empty) {
    ratBody(ctx, c, p.stride);
    ctx.save();
    ctx.translate(9 + lunge * 2, -8 + lunge * 0.6);
    ratHead(ctx, c, lunge);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(-1, -10);
  ctx.rotate(sway);
  if (!p.empty) {
    // Sat up, holding on by the ears of the one below.
    ctx.strokeStyle = c(RAT_PINK);
    ctx.lineWidth = 1.7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-3, -1.5);
    ctx.quadraticCurveTo(-11, 1, -13, -5);
    ctx.moveTo(4, -5);
    ctx.lineTo(8, -1.4);
    ctx.stroke();
    oval(ctx, 0, -4.6, 5.2, 6.4, c(RAT));
    oval(ctx, 2, -4, 3, 4.6, c("#cbbcab"));
    ctx.save();
    ctx.translate(3 + lunge * 2, -12.6);
    ratHead(ctx, c, lunge);
    ctx.restore();
  }
  // The scarf, with its ends blown out behind.
  const flap = Math.sin(p.tick * 0.14) * 1.4;
  tri(ctx, c(BARN_DEEP), -2, -9.6, -13, -12 + flap, -11.4, -7.6 + flap);
  tri(ctx, c(BARN), -2, -9, -11, -6 - flap, -8, -2.8 - flap);
  oval(ctx, 1.4, -8.8, 5, 2.2, c(BARN), 0.12);
  ctx.restore();
}

/** A scarecrow's coat with somebody's snout at the top of it, and far too many feet at the bottom. */
function coat(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const sway = Math.sin(p.stride * 0.5) * 0.05 + lunge * 0.12;
  if (!p.empty) {
    // Tails out of the back, and eight small feet out of step with one another.
    ctx.strokeStyle = c(RAT_PINK);
    ctx.lineWidth = 1.7;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const [y, by] of [[-3, 0], [-6, 2]] as const) {
      const w = Math.sin(p.stride + by) * 1.6;
      ctx.moveTo(-9, y);
      ctx.quadraticCurveTo(-15, y + 2 - w, -19, y - 2 + w);
    }
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const s = p.stride * 1.4 + i * 1.7;
      oval(ctx, -7 + i * 4.8 + Math.sin(s) * 1.6, -0.9 - Math.max(0, Math.cos(s)) * 1.4, 2.3, 1.3, c(RAT_PINK));
    }
  }
  ctx.save();
  ctx.translate(0, -2);
  ctx.rotate(sway);
  if (!p.empty) {
    ctx.save();
    ctx.translate(3.6 + lunge * 2, -30.6);
    ratHead(ctx, c, lunge);
    ctx.restore();
  }
  // The coat: broad at the hem, a turned-up collar, and straw where the stuffing was.
  const hem = Math.sin(p.stride) * 0.8;
  for (const [x, y, r] of [[-9, 0.6, 0.5], [-4, 1.4, 0.1], [8, 1, -0.4], [-6.4, -13.6, 1.3]] as const) oval(ctx, x, y, 0.9, 3.4, c(STRAW), r);
  ctx.fillStyle = c("#5b6b4e");
  ctx.beginPath();
  ctx.moveTo(-5.4, -27);
  ctx.quadraticCurveTo(-9.4, -13, -11.6 - hem, 0.4);
  ctx.quadraticCurveTo(-6, 2, -1, 0.6);
  ctx.quadraticCurveTo(5, 2.2, 11 + hem, 0);
  ctx.quadraticCurveTo(9.4, -14, 6, -27);
  ctx.closePath();
  ctx.fill();
  // The far edge of the front, where it does not quite meet, and what is looking out of it.
  tri(ctx, c("#3f4a37"), 5, -25, 8.6, 0.4, 4.4, 0.9);
  if (!p.empty) {
    oval(ctx, 6.6, -9.4, 2.6, 2, c(RAT));
    oval(ctx, 9, -9, 1.1, 1, c("#c9706c"));
    oval(ctx, 6.2, -10.2, 0.8, 0.8, INK);
  }
  tri(ctx, c("#4a583f"), -6.4, -28.6, 0, -23.4, -5.6, -20);
  tri(ctx, c("#4a583f"), 7, -28.6, 2.6, -23.4, 7, -21);
  // A patch, two buttons and an empty sleeve, stuffed.
  ctx.save();
  ctx.translate(-4.6, -7.6);
  ctx.rotate(-0.16);
  ctx.fillStyle = c(BARN);
  ctx.fillRect(-3, -3, 6, 6);
  ctx.strokeStyle = c(CREAM);
  ctx.lineWidth = 0.7;
  ctx.setLineDash([1.4, 1.2]);
  ctx.strokeRect(-3, -3, 6, 6);
  ctx.setLineDash([]);
  ctx.restore();
  oval(ctx, 3, -18.4, 1.1, 1.1, c(STRAW_DEEP));
  oval(ctx, 3.4, -13, 1.1, 1.1, c(STRAW_DEEP));
  ctx.save();
  ctx.translate(-3.6, -23);
  ctx.rotate(0.34 + Math.sin(p.stride * 0.5) * 0.16 - lunge * 0.9);
  ctx.fillStyle = c("#4a583f");
  ctx.beginPath();
  ctx.moveTo(-2.6, 0);
  ctx.lineTo(-3, 11.6);
  ctx.lineTo(3, 11.6);
  ctx.lineTo(2.6, 0);
  ctx.closePath();
  ctx.fill();
  for (const dx of [-1.8, 0, 1.8]) tri(ctx, c(STRAW), dx - 0.8, 11.4, dx + 0.8, 11.4, dx * 1.5, 15);
  ctx.restore();
  // And his hat, a size too big.
  ctx.save();
  ctx.translate(1.4, -34.8);
  ctx.rotate(-0.1 - lunge * 0.1);
  oval(ctx, 0, 0, 9.4, 2.1, c("#8f6a2c"));
  ctx.fillStyle = c("#b98a3f");
  ctx.beginPath();
  ctx.moveTo(-5.2, -0.6);
  ctx.lineTo(-3.6, -7);
  ctx.quadraticCurveTo(0, -5.4, 3.8, -7.4);
  ctx.lineTo(5.4, -0.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(BARN_DEEP);
  ctx.fillRect(-4.9, -2.6, 10, 1.7);
  ctx.restore();
  ctx.restore();
}

/** A dock leaf, lying along x from its stalk. */
function leaf(ctx: Ctx, x: number, y: number, len: number, rot: number, fill: string, vein: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.4, -len * 0.46, len, 0);
  ctx.quadraticCurveTo(len * 0.4, len * 0.46, 0, 0);
  ctx.fill();
  ctx.strokeStyle = vein;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-1.6, 0);
  ctx.lineTo(len * 0.82, 0);
  ctx.stroke();
  ctx.restore();
}
/** Paler than any grass, or they would be lost against it. */
const DOCK = "#cfe08a";
const DOCK_DARK = "#4f8f3e";

/** A hedgehog on its rounds: dock leaves stuck on its spines, and a satchel with a green cross. */
function hedgehog(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 0.7;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  legs(ctx, [-6, 6], -3.4, 3.6, p.stride, c("#8a6a4c"), c("#5f4633"), 2.4);
  ctx.save();
  ctx.translate(0, run * 0.2);
  // Spines: a fan of them all round the back, over a dome of the same.
  for (const [n, r, fill] of [[11, 15.6, "#4a382b"], [10, 13.4, "#7a5f48"]] as const) for (let i = 0; i < n; i++) {
    const a = Math.PI * (1.04 + (i / (n - 1)) * 0.78);
    const x = -2 + Math.cos(a) * 9, y = -6.4 + Math.sin(a) * 8.4;
    tri(ctx, c(fill), x - Math.sin(a) * 2.4, y + Math.cos(a) * 2.4, -2 + Math.cos(a) * r, -6.4 + Math.sin(a) * (r - 1), x + Math.sin(a) * 2.4, y - Math.cos(a) * 2.4);
  }
  oval(ctx, -2, -7.6, 11, 7.6, c("#5f4938"));
  ctx.strokeStyle = c("#a88b6c");
  ctx.lineWidth = 0.9;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const [x, y] of [[-9, -8], [-6, -11.6], [-1.4, -13], [-5, -7.6], [-0.6, -9.4], [3.4, -11]]) {
    ctx.moveTo(x, y);
    ctx.lineTo(x - 1.7, y - 2.4);
  }
  ctx.stroke();
  leaf(ctx, -6.4, -12.6, 11, -2.3, c("#b5d070"), c(DOCK_DARK));
  leaf(ctx, -1.6, -13.4, 11.6, -1.35, c(DOCK), c(DOCK_DARK));
  // The satchel, on a strap over its back.
  ctx.strokeStyle = c("#8f6a2c");
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(4.4, -13);
  ctx.quadraticCurveTo(2.4, -8, -1, -5.6);
  ctx.stroke();
  ctx.fillStyle = c(CREAM);
  ctx.fillRect(-6.4, -6.8, 8.4, 6.2);
  ctx.fillStyle = c(CREAM_DEEP);
  ctx.fillRect(-6.4, -6.8, 8.4, 1.5);
  ctx.fillStyle = c("#2f8a4a");
  ctx.fillRect(-3, -5.1, 1.7, 4.2);
  ctx.fillRect(-4.3, -3.8, 4.3, 1.7);
  ctx.restore();
  ctx.save();
  ctx.translate(lunge * 2.6, lunge + run * 0.2);
  oval(ctx, 6.8, -11.6, 2.3, 2.3, c("#8a6a4c"));
  oval(ctx, 6.9, -11.4, 1.3, 1.3, c("#e0a09a"));
  oval(ctx, 9, -7, 5.6, 4.7, c("#e8d2ac"));
  tri(ctx, c("#e8d2ac"), 11, -10.6, 18.4, -6.2, 10.4, -3.2);
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 12, -4.6, 16.8, -5, 12.6, -2.6 + lunge);
  oval(ctx, 18.2, -6.6, 1.5, 1.4, INK);
  oval(ctx, 11.4, -8.4, 1.1, 1.2, INK);
  ctx.restore();
  if (p.leaf) {
    ctx.strokeStyle = c("#8a6a4c");
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(7, -3.6);
    ctx.lineTo(12, -13.6);
    ctx.stroke();
    leaf(ctx, 12, -13, 12, -1.2, c(DOCK), c(DOCK_DARK));
  }
}

/** A great crested newt: long and low, a ragged crest, an orange belly, and as much tail as it has health. */
function newt(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride);
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const whole = p.whole ?? 1;
  const back = "#3f5a5c", dark = "#2c4246", crest = "#6f9a86", belly = "#ef8f3a";
  legs(ctx, [-8, 8], -4, 4.4, p.stride, c(back), c(dark), 2.6);
  // The tail: a stub when it has lost it, paler where it is new.
  const len = 5 + 17 * whole;
  const swing = run * 2.2;
  ctx.fillStyle = c(whole < 0.95 ? mixHex(back, "#a9d18a", 0.55 * (1 - whole)) : back);
  ctx.beginPath();
  ctx.moveTo(-8, -10.4);
  ctx.quadraticCurveTo(-10 - len * 0.55, -13 - swing * 0.4, -10 - len, -6.4 + swing * whole);
  ctx.quadraticCurveTo(-10 - len * 0.5, -3.4, -8, -4);
  ctx.closePath();
  ctx.fill();
  if (whole > 0.4) {
    ctx.strokeStyle = c("#bfe0cf");
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-11, -7);
    ctx.quadraticCurveTo(-11 - len * 0.4, -7.6, -9 - len * 0.8, -6.6 + swing * whole * 0.7);
    ctx.stroke();
  }
  // The crest, ragged, down the whole of its back.
  for (let i = 0; i < 7; i++) tri(ctx, c(crest), -10 + i * 3, -9, -9.4 + i * 3, -17.4 + Math.abs(i - 3) * 0.9 + (i % 2) * 1.4, -6 + i * 3, -9);
  oval(ctx, 0, -7.6 + run * 0.2, 13, 5.2, c(back));
  oval(ctx, 1, -4.9 + run * 0.2, 11, 2.7, c(belly));
  for (const [x, y, r] of [[-7, -8.8, 1.3], [-2.4, -9.8, 1.1], [2.4, -8.4, 1.4], [6, -10, 1], [-4.6, -5, 0.9], [0.4, -4.6, 1], [5, -4.8, 0.9]]) oval(ctx, x, y + run * 0.2, r, r, c(dark));
  ctx.save();
  ctx.translate(lunge * 3.4, lunge * 0.8 + run * 0.2);
  oval(ctx, 15, -9.4, 6.6, 4.6, c(back));
  oval(ctx, 20.4, -8.4, 4.2, 3.1, c(back));
  oval(ctx, 17.4, -6.4, 6, 1.9, c(belly));
  if (lunge > 0.2) tri(ctx, c("#7d2a22"), 16, -6.8, 24.6, -7.4, 17, -4 + lunge * 1.4);
  oval(ctx, 23.4, -9.4, 0.7, 0.6, INK);
  oval(ctx, 16.6, -12.4, 2.3, 2.2, c(back));
  oval(ctx, 17, -12.5, 1.6, 1.5, c(STRAW));
  oval(ctx, 17.3, -12.5, 0.7, 1.1, INK);
  ctx.restore();
}

/** Reynard: an old fox, longer than a wolf, grey about the muzzle, with a torn ear and a feather he did not grow himself. */
function reynard(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 1.1;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const up = p.windup ?? 0;
  // Down in an instant, then only his hindquarters move.
  const low = p.belly ? 1 : Math.min(1, up * 6);
  const wiggle = up > 0.3 ? Math.sin(p.tick * 0.55) * 1.3 : 0;
  const dash = !!p.dash;
  const sock = "#38211a";
  if (p.belly) pawsUp(ctx, c, [-9, -5, 5, 9], -11, 11, p.tick, [sock, "#241510"], 2.9);
  else if (dash) {
    // All four feet off the ground, two forward and two back.
    ctx.lineCap = "round";
    ctx.lineWidth = 2.9;
    for (const [color, dy] of [["#241510", -2], [sock, 0]] as const) {
      ctx.strokeStyle = c(color);
      ctx.beginPath();
      ctx.moveTo(-11, -9 + dy);
      ctx.lineTo(-23, -3.5 + dy);
      ctx.moveTo(10, -9 + dy);
      ctx.lineTo(23, -4 + dy);
      ctx.stroke();
    }
  } else {
    ctx.save();
    ctx.translate(0, low * 0.4);
    legs(ctx, [-11, 8.5], -8 + low * 3.4, 8 - low * 1.6, low ? 0.9 : p.stride, c(sock), c("#241510"), 2.9);
    ctx.restore();
  }
  // The brush: thick in the middle, dark before the tip, and the tip gone grey.
  ctx.save();
  ctx.translate(-12, -13 - low * 1.5);
  ctx.rotate(dash ? 0.06 : 0.12 + low * 0.5 + wiggle * 0.09 + run * 0.04);
  ctx.fillStyle = c("#b9502a");
  ctx.beginPath();
  ctx.moveTo(3, -2);
  ctx.quadraticCurveTo(-8, -10.5, -19, -4.4);
  ctx.lineTo(-18, 3.4);
  ctx.quadraticCurveTo(-8, 7.4, 3, 2.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c("#ddd3c4");
  ctx.beginPath();
  ctx.moveTo(-15.6, -5.8);
  ctx.quadraticCurveTo(-23, -4.6, -25.6, 1.4);
  ctx.quadraticCurveTo(-20, 5, -14.8, 4.6);
  ctx.lineTo(-16.6, 2.2);
  ctx.lineTo(-14.6, -0.4);
  ctx.lineTo(-16.8, -2.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Body: a lean back, haunches, and a grey shirt front. Crouched, the front end goes down and the back end stays up.
  ctx.save();
  ctx.translate(0, low * 4 + run * 0.2);
  ctx.rotate(low * 0.19);
  if (dash) ctx.scale(1.12, 0.86);
  oval(ctx, 0, -13, 15.5, 6.6, c("#c9582c"));
  oval(ctx, -9, -12.4 + wiggle * 0.5, 7, 6.6, c("#c9582c"));
  oval(ctx, -1, -16.6, 11, 3, c("#a94724"));
  oval(ctx, 9.4, -10.6, 6.4, 4.4, c("#ddd3c4"));
  ctx.restore();
  // Head.
  ctx.save();
  ctx.translate(lunge * 4 + (dash ? 3 : 0), lunge * 2 + run * 0.2 + low * 10 + (dash ? 3.4 : 0));
  ctx.translate(13, -20);
  ctx.rotate(low * (p.look ?? 0) * 0.34 - lunge * 0.06 - (p.belly ? 0.62 : 0));
  ctx.translate(-13, 20);
  // Ears go flat when he means it.
  const flat = dash ? 1 : low * 0.55;
  ctx.save();
  ctx.translate(9, -25);
  ctx.rotate(-0.12 - flat * 0.9);
  // The feather, then the torn ear over its quill.
  ctx.save();
  ctx.translate(-2, -1);
  ctx.rotate(-0.72 + run * 0.03);
  // Green, off some rooster's tail: it shows against his fur and against a pale card.
  oval(ctx, 0, -7.6, 2.6, 7.6, c(LEAF));
  tri(ctx, c("#1f6650"), -2.2, -11, 0, -16, 2.2, -11);
  ctx.fillStyle = c("#bfe0cf");
  ctx.fillRect(-0.4, -11, 0.8, 11.4);
  ctx.restore();
  ctx.fillStyle = c("#c9582c");
  ctx.beginPath();
  ctx.moveTo(-4, 3);
  ctx.lineTo(-3, -10.6);
  ctx.lineTo(-0.6, -7.8);
  ctx.lineTo(-1.2, -4);
  ctx.lineTo(2, -5.6);
  ctx.lineTo(4.4, 1.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(16.4, -25);
  ctx.rotate(0.1 - flat * 0.9);
  tri(ctx, c("#c9582c"), -3.6, 2.4, 0.6, -8.8, 3.4, 2);
  tri(ctx, c(sock), -1.2, -3.6, 0.6, -8.8, 1.9, -3.4);
  ctx.restore();
  oval(ctx, 13.5, -20, 8.6, 7.2, c("#c9582c"));
  // Grey whiskers off the cheek, and a long grey muzzle.
  ctx.fillStyle = c("#ddd3c4");
  ctx.beginPath();
  ctx.moveTo(14.6, -19.4);
  ctx.quadraticCurveTo(22, -20.6, 28.4, -17);
  ctx.quadraticCurveTo(27, -13, 19, -12.6);
  ctx.lineTo(13.4, -9.6);
  ctx.lineTo(13, -12.6);
  ctx.lineTo(8.4, -11.6);
  ctx.lineTo(10, -14.6);
  ctx.quadraticCurveTo(11.6, -18.6, 14.6, -19.4);
  ctx.closePath();
  ctx.fill();
  if (lunge > 0.2) {
    tri(ctx, c("#7d2a22"), 17, -13.4, 26.6, -14, 18.6, -9.6 + lunge * 1.4);
    tri(ctx, c(CREAM), 23, -14.2, 25, -14.2, 24, -12);
  } else {
    ctx.strokeStyle = c("#8f8478");
    ctx.lineWidth = 0.9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(25.6, -14.4);
    ctx.quadraticCurveTo(21, -13.6, 18, -15.6);
    ctx.stroke();
  }
  oval(ctx, 27.8, -17.6, 2, 1.7, INK);
  if (p.half) plaster(ctx, c, 9.6, -20.4, 3.4, 0.5);
  if (p.belly) oval(ctx, 23.6, -10.6, 3.6, 1.7, c("#d9736b"), 0.9);
  // One yellow eye, half shut, under a grey brow. Shamming, it is shut, but for a look round now and then.
  if (p.belly && p.tick % 110 > 22) tri(ctx, INK, 14.2, -21.4, 19.2, -21, 16.8, -19.8);
  else {
    oval(ctx, 16.6, -21, 2.2, 1.9, c(STRAW));
    oval(ctx, 17.2, -20.9, 0.9, 1.5, INK);
  }
  ctx.strokeStyle = c("#ddd3c4");
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(13.4, -24);
  ctx.lineTo(19.4, -22.6);
  ctx.stroke();
  ctx.restore();
}

/** Bruin, the bear: as big as a lane is deep, with a paw he draws back before he swats. */
function bruin(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 0.7;
  const up = p.windup ?? 0;
  legs(ctx, [-9, 7], -7, 7.5, p.stride, c("#5e3b22"), c("#472b18"), 4.6);
  oval(ctx, -15, -15, 3, 2.6, c("#5e3b22"));
  oval(ctx, 0, -15 + run * 0.2, 15.5, 9.6, c("#7a4f2e"));
  oval(ctx, -2, -19.5 + run * 0.2, 11, 4.4, c("#8b5d38"));
  oval(ctx, 2, -9.4 + run * 0.2, 11, 3.6, c("#5e3b22"));
  // The swatting paw: back and up as he winds up, down hard at the end.
  if (up > 0) {
    ctx.save();
    ctx.translate(9, -14);
    ctx.rotate(-2.4 * Math.min(1, up * 1.4) + (up > 0.85 ? (up - 0.85) * 22 : 0));
    ctx.strokeStyle = c("#7a4f2e");
    ctx.lineWidth = 5.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(10, 3);
    ctx.stroke();
    oval(ctx, 12, 3.6, 4.2, 3.6, c("#5e3b22"));
    for (const dy of [-2, 0, 2]) tri(ctx, c(CREAM), 15, 3 + dy, 18, 3.6 + dy, 15, 4.4 + dy);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(up * -1.5, run * 0.2 - up * 1.5);
  if (p.sniff || p.munch) {
    // His nose up, and working. Or down, over what he found.
    ctx.translate(8, -20);
    ctx.rotate(p.sniff ? -0.62 + Math.sin(p.tick * 0.35) * 0.05 : 0.7 + Math.sin(p.tick * 0.4) * 0.07);
    ctx.translate(-8, 20);
  }
  oval(ctx, 9.6, -26.4, 3, 3, c("#5e3b22"));
  oval(ctx, 17, -26.6, 2.8, 2.8, c("#7a4f2e"));
  oval(ctx, 14, -20, 7.6, 7, c("#7a4f2e"));
  oval(ctx, 9.8, -26.2, 1.4, 1.4, c("#c9a27a"));
  oval(ctx, 19, -17.6, 4.6, 3.6, c("#c9a27a"));
  // The mouth is open when he roars or has his paw up.
  if (up > 0.1) oval(ctx, 19.6, -15.6, 2.6, 1.6 + up, c("#7d2a22"));
  oval(ctx, 22.6, -19, 1.8, 1.5, INK);
  oval(ctx, 15.6, -22, 1.1, 1.1, INK);
  if (p.half) plaster(ctx, c, 11.4, -20.4, 3.2, 0.4);
  // His tongue is out from now on.
  if (p.half && up <= 0.1) oval(ctx, 20.8, -13.6, 1.5, 2.6, c("#d9736b"));
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(13.4, -24.4);
  ctx.lineTo(17.6, -23.2);
  ctx.stroke();
  ctx.restore();
}

/** What shades something white. Darker than any snow, so that it shows against that as well as against grass. */
const SHADE = "#8398ad";
const FROST = "#c3d1de";
const SNOW = "#fbfdff";

/** A stoat in ermine: a weasel's shape and bound, white all over but for its eyes, its nose and the end of its tail. */
function stoat(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const arch = Math.sin(p.stride) * 1.8;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const up = Math.abs(arch) * 0.5;
  ctx.save();
  if (p.hidden) ctx.globalAlpha *= 0.22;
  legs(ctx, [-10, 9], -4, 4.4, p.stride, c(FROST), c(SHADE), 2.1);
  // Each part twice, a little apart, so that there is an edge to it all round.
  for (const [fill, d] of [[SHADE, 0.9], [SNOW, 0]] as const) {
    ctx.strokeStyle = c(fill);
    ctx.lineWidth = 3.4 + d * 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-12, -7.5);
    ctx.quadraticCurveTo(-19, -8 - arch, -23.5, -13 + arch * 0.6);
    ctx.stroke();
    oval(ctx, 0, -7.4 - up, 14.5 + d, 4.5 + d, c(fill));
    oval(ctx, 11.8 + lunge * 3, -13.6 + lunge, 2.1 + d, 2.1 + d, c(fill));
    oval(ctx, 15 + lunge * 3, -9.7 + lunge, 5.4 + d, 4.1 + d, c(fill));
  }
  oval(ctx, 0, -4.9 - up * 0.8, 11.5, 1.9, c(FROST));
  oval(ctx, 11.9 + lunge * 3, -13.4 + lunge, 1.1, 1.1, c("#e8b3ae"));
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 19.5, -6.4, 23.5, -6.6, 20, -4.6 + lunge);
  ctx.restore();
  // The tip, dipped in ink, and a face, which show whatever is behind it.
  oval(ctx, -26, -14.6 + arch * 0.6, 4.3, 2.9, INK, 0.75);
  oval(ctx, 20.5 + lunge * 3, -9 + lunge, 1.5, 1.3, INK);
  oval(ctx, 16 + lunge * 3, -11 + lunge, 1.7, 1.8, INK);
  oval(ctx, 16.5 + lunge * 3, -11.6 + lunge, 0.6, 0.6, SNOW);
}

/** A fox sat up on a sledge, from the chest up: the same head as the others have, with a scarf on. */
function rider(ctx: Ctx, c: (hex: string) => string, x: number, y: number, scarf: string, lean: number, lunge: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  oval(ctx, -1, 1, 5.4, 7.6, c("#d9662a"));
  oval(ctx, 1.4, 1.6, 3, 5.4, c("#f0d9b8"));
  ctx.translate(-11 + lunge * 2, 5.4 + lunge);
  oval(ctx, 12, -13, 6, 5, c("#e2742f"));
  tri(ctx, c("#e2742f"), 8.6, -16, 10, -23.5, 13, -17);
  tri(ctx, c("#e2742f"), 12.6, -16.5, 15, -22.5, 16.8, -15);
  tri(ctx, c("#3f2316"), 9.6, -19.5, 10, -23.5, 11.2, -20);
  tri(ctx, c("#3f2316"), 14.2, -19.6, 15, -22.5, 15.7, -19);
  oval(ctx, 17, -11, 4, 2.4, c(CREAM));
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 15, -9.6, 20.5, -9.8, 16, -7.6 + lunge);
  oval(ctx, 20.5, -11.5, 1.3, 1.3, INK);
  oval(ctx, 13.5, -14.5, 1.1, 1.1, INK);
  // The ends of it stream out behind.
  tri(ctx, c(scarf), 9, -8.6, -1, -11.4 + lean * 20, 0, -6.8 + lean * 26);
  oval(ctx, 11.4, -7.6, 5, 1.9, c(scarf), 0.1);
  ctx.restore();
}

/** A sledge out of somebody's barn, with three foxes on it, and a front of boards that takes the eggs for them. */
function sledge(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const bump = Math.sin(p.stride * 1.3) * 0.5;
  const whole = p.whole ?? 1;
  ctx.save();
  ctx.translate(0, bump);
  if (!p.empty) {
    // Back to front, so that each sits before the one behind.
    oval(ctx, -26, -11 + bump, 6.5, 3, c("#d9662a"), 0.3);
    oval(ctx, -31, -12.6 + bump, 2.8, 2.3, c(CREAM), 0.3);
    rider(ctx, c, -17, -14.5, LEAF, -0.1 + bump * 0.06, 0);
    rider(ctx, c, -4.5, -15.5, STRAW, -0.06 - bump * 0.06, 0);
    rider(ctx, c, 8, -14.5, "#4f7fae", lunge * 0.2, lunge);
  }
  // The seat and its struts, then the runners, which turn up at the front.
  ctx.fillStyle = c("#8a5a34");
  ctx.fillRect(-25, -8.6, 43, 3.4);
  ctx.fillStyle = c("#a8733f");
  ctx.fillRect(-25, -8.6, 43, 1.4);
  ctx.strokeStyle = c("#5e3b22");
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const x of [-18, -4, 10]) {
    ctx.moveTo(x, -6);
    ctx.lineTo(x, -1.6);
  }
  ctx.stroke();
  ctx.strokeStyle = c("#59646e");
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-27, -1.2);
  ctx.lineTo(18, -1.2);
  ctx.quadraticCurveTo(28.4, -1.6, 27.4, -9);
  ctx.quadraticCurveTo(26, -13, 22.6, -10.4);
  ctx.stroke();
  // The front: three boards, painted, and the worse for wear as it takes eggs.
  ctx.save();
  ctx.translate(18, -8);
  ctx.rotate(0.2);
  for (const [i, fill] of [BARN, CREAM, BARN].entries()) {
    if (i === 1 && whole < 0.34) continue;
    ctx.save();
    ctx.translate(0, -i * 5);
    if (whole < 0.67 && i === 2) ctx.rotate(0.24);
    ctx.fillStyle = c(i === 1 ? CREAM_DEEP : BARN_DEEP);
    ctx.fillRect(-2.6, -5, 7.4, 5.2);
    ctx.fillStyle = c(fill);
    ctx.fillRect(-2.6, -5, 5, 5.2);
    oval(ctx, -0.2, -2.4, 0.7, 0.7, c("#5e3b22"));
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}

/** Boreas, the white wolf: a ruff like a drift, pale eyes, and a head that goes right back before he howls. */
function boreas(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 1;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const up = p.windup ?? 0;
  // Slowly at first, then all the way, and there it stays.
  const back = up > 0 ? Math.min(1, up * 1.5) ** 1.4 : 0;
  const steel = "#5f7389";
  legs(ctx, [-10.5, 8.5], -9, 9.4, up > 0 ? 0.9 : p.stride, c("#9fb2c4"), c(steel), 3);
  // The brush, blown about, with frost on the end.
  ctx.save();
  ctx.translate(-12, -14);
  ctx.rotate(0.3 + run * 0.05 - back * 0.3);
  for (const [fill, s] of [[SHADE, 1], [SNOW, 0.8]] as const) {
    ctx.fillStyle = c(fill);
    ctx.beginPath();
    ctx.moveTo(3, -3 * s);
    ctx.quadraticCurveTo(-8, -9 * s, -20 * s, -2);
    ctx.lineTo(-15 * s, 0.6);
    ctx.lineTo(-18 * s, 4.4 * s);
    ctx.quadraticCurveTo(-8, 7 * s, 3, 3.4 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.translate(0, run * 0.2);
  oval(ctx, 0, -14.4, 15.4, 7.8, c(SHADE));
  oval(ctx, 0, -14, 14.6, 6.8, c(SNOW));
  oval(ctx, -9, -13, 7, 6.8, c(SNOW));
  oval(ctx, 0, -9.6, 11.4, 2.6, c(FROST));
  // A dark saddle, broken up along its lower edge.
  ctx.fillStyle = c(SHADE);
  ctx.beginPath();
  ctx.moveTo(-14, -16.6);
  ctx.quadraticCurveTo(-3, -24.6, 9, -21);
  ctx.lineTo(8, -16.4);
  for (let i = 0; i < 5; i++) {
    ctx.lineTo(4.6 - i * 4, -18.6 + (i % 2));
    ctx.lineTo(2.6 - i * 4, -15.4);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Half beaten, he has ice hanging off him: along his belly, and under his chin.
  const ice = (x: number, y: number, len: number) => {
    tri(ctx, c("#4f7f9f"), x - 1.7, y, x + 1.7, y, x, y + len + 1.2);
    tri(ctx, c("#a9dcef"), x - 1, y, x + 1, y, x, y + len - 0.6);
  };
  if (p.half) for (const [i, len] of [4.6, 6.4, 3.8, 5.8, 4.4].entries()) ice(-9 + i * 4.2, -8.4 + run * 0.2, len);
  // The ruff and the head together lean back about the shoulder.
  ctx.save();
  ctx.translate(lunge * 4.4 - back * 2, lunge * 2 + run * 0.2 - back * 0.5);
  ctx.translate(8, -15);
  ctx.rotate(-back * 0.95 + (up > 0.85 ? Math.sin(p.tick * 0.9) * 0.02 : 0));
  ctx.translate(-8, 15);
  for (const [fill, d] of [[SHADE, 1.1], [SNOW, 0]] as const) {
    ctx.fillStyle = c(fill);
    ctx.beginPath();
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = (i % 2 ? 6.8 : 9) + d;
      ctx.lineTo(9.6 + Math.cos(a) * r, -16.6 + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
  // Ears lie flat as the head goes back.
  for (const [x, tip, fill] of [[9.4, -31.4, SHADE], [14.4, -30.6, FROST]] as const) {
    ctx.save();
    ctx.translate(x, -23);
    ctx.rotate(-0.1 - back * 0.7);
    tri(ctx, c(SHADE), -3.2, 1.6, 0.4, tip + 23, 3.6, 1);
    tri(ctx, c(fill), -1.4, 1, 0.4, tip + 25.4, 2.2, 0.8);
    ctx.restore();
  }
  oval(ctx, 14, -19.4, 7.8, 6.6, c(SHADE));
  oval(ctx, 14, -19.2, 7, 5.9, c(SNOW));
  if (p.half) for (const [i, len] of [4.4, 6.6, 5].entries()) ice(7.4 + i * 3.4, -9.6 + Math.abs(i - 1), len);
  // Upper jaw, and the lower one, which drops as he bites and when it comes.
  const gape = Math.max(lunge, up > 0.75 ? 1 : back * 0.35);
  ctx.save();
  ctx.translate(16, -14.8);
  ctx.rotate(gape * 0.42);
  tri(ctx, c("#7d2a22"), -1, -2, 10, -2.4, 0, 2);
  oval(ctx, 4.4, 0, 5.4, 1.8, c(FROST));
  ctx.restore();
  oval(ctx, 20.6, -17.4, 7, 3.2, c(SHADE));
  oval(ctx, 20.4, -17.4, 6.2, 2.6, c(SNOW));
  if (gape > 0.3) for (let i = 0; i < 3; i++) tri(ctx, c(SNOW), 20 + i * 2, -15.2, 21.4 + i * 2, -15.2, 20.7 + i * 2, -13);
  oval(ctx, 27, -18.2, 1.9, 1.6, INK);
  // Pale eyes. They shut as he howls.
  if (back > 0.6) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(16.4, -21.6, 1.8, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else {
    oval(ctx, 16.6, -21, 2.3, 2, c(steel));
    oval(ctx, 16.8, -21, 1.8, 1.6, c("#7fd3ee"));
    oval(ctx, 17.2, -21, 0.7, 1.2, INK);
    ctx.strokeStyle = c(steel);
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(13.6, -24.2);
    ctx.lineTo(19, -22.4);
    ctx.stroke();
  }
  ctx.restore();
}

/** A raccoon: a grey coat, a ringed tail and a mask. It leans back to tug, and goes home with its arms full over its head. */
function raccoon(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 1;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const tug = p.windup ? 0.5 + Math.sin(p.tick * 0.6) * 0.5 : 0;
  const [coat, dark, pale] = ["#837d7a", "#2f2a2c", "#d9d2c8"];
  // The tail, fat, with rings all down it.
  ctx.save();
  ctx.translate(-10, -9);
  ctx.rotate(0.42 + run * 0.06);
  for (let i = 5; i >= 0; i--) oval(ctx, -2.6 - i * 3, 0, 3, 3.9 - Math.abs(i - 2.6) * 0.42, c(i % 2 ? dark : coat));
  ctx.restore();
  legs(ctx, p.laden ? [-8, -1] : [-8, 7], -5, 5, p.stride, c(dark), c("#1f1b1d"), 2.8);
  ctx.save();
  ctx.translate(-tug * 2.2, run * 0.2);
  // On its hind legs when its arms are full.
  if (p.laden) {
    oval(ctx, -2, -11.6, 7.6, 9, c(coat), 0.16);
    oval(ctx, 1.4, -9.8, 4.6, 6.6, c(pale), 0.16);
  } else {
    oval(ctx, -1.4, -10.2, 12, 7, c(coat));
    oval(ctx, -4, -13.6, 7.6, 3.4, c("#96908c"));
    oval(ctx, 1, -6.4, 8.6, 2.8, c(pale));
  }
  // Its hands, which are the point of it: up over its head, when there is something to hold up.
  if (p.laden) {
    ctx.strokeStyle = c(dark);
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    for (const [x, tx] of [[-5, -8], [3, 6.4]]) {
      ctx.beginPath();
      ctx.moveTo(x, -14);
      ctx.quadraticCurveTo(tx * 1.4, -19, tx, -25.6);
      ctx.stroke();
      oval(ctx, tx, -26, 1.9, 1.5, c(dark));
    }
  }
  ctx.save();
  ctx.translate(lunge * 3 + (p.laden ? -3.6 : 0), lunge * 1.2 - (p.laden ? 4.6 : 0));
  for (const [x, y] of [[7.6, -19.2], [14, -19.8]]) {
    oval(ctx, x, y, 2.7, 3, c(dark));
    oval(ctx, x + 0.2, y + 0.5, 1.5, 1.8, c(pale));
  }
  oval(ctx, 11, -13.8, 7.6, 6.2, c(coat));
  // Pale brows and cheeks, and across them the mask, down to a point behind the jaw.
  oval(ctx, 12.4, -14.2, 6, 4.8, c("#f4efe6"));
  ctx.fillStyle = c(dark);
  ctx.beginPath();
  ctx.moveTo(18.2, -13.6);
  ctx.quadraticCurveTo(14, -17.4, 8.6, -15.8);
  ctx.quadraticCurveTo(5.6, -13.6, 5.2, -9.6);
  ctx.quadraticCurveTo(10.6, -9.2, 13.2, -11.6);
  ctx.quadraticCurveTo(15.6, -12.4, 18, -12.2);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 16.4, -11, 3.6, 2.4, c("#f4efe6"));
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 14, -9.4, 19, -9.6, 15, -7.4 + lunge);
  oval(ctx, 19.2, -12, 1.5, 1.3, INK);
  oval(ctx, 12.8, -13.8, 1.5, 1.6, c(CREAM));
  oval(ctx, 13.3, -13.7, 0.8, 1, INK);
  ctx.restore();
  if (p.windup) {
    // And out in front with a hold of something.
    ctx.strokeStyle = c(dark);
    ctx.lineWidth = 2.6;
    for (const dy of [0, 4]) {
      ctx.beginPath();
      ctx.moveTo(7, -7.4 + dy * 0.4);
      ctx.lineTo(19 + tug * 2.2, -8.4 + dy);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Tusker, the wild boar: all shoulder, with a ridge of bristles down it and his head carried low. He paws the ground with his head down, goes flat out, and sits with his eyes crossed after. */
function tusker(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 0.9;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const paw = p.windup ?? 0;
  const down = p.dash ? 1 : Math.min(1, paw * 3);
  const sway = p.reel ? Math.sin(p.tick * 0.13) : 0;
  const [hide, deep, brow, bone] = ["#6b5448", "#43332c", "#836a5b", "#f7efdc"];
  // The hind pair, and the front pair, one of which scrapes while he works himself up.
  if (p.belly) pawsUp(ctx, c, [-9, -4, 6, 11], -20, 9, p.tick, [deep, "#2c211c"], 4);
  else legs(ctx, p.dash ? [-14, 11] : [-10, 8], -7, p.dash ? 8.6 : 7, paw > 0 || p.reel ? 0.9 : p.stride, c(deep), c("#2c211c"), 4);
  if (paw > 0) {
    const scrape = (p.tick % 26) / 26;
    ctx.strokeStyle = c(deep);
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(10, -8);
    ctx.lineTo(16 - scrape * 12, -1 - Math.sin(scrape * Math.PI) * 1.6);
    ctx.stroke();
  }
  ctx.strokeStyle = c(deep);
  ctx.lineWidth = 1.7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-15.4, -16);
  ctx.quadraticCurveTo(-20, p.dash ? -20 : -14, -20.6, (p.dash ? -21 : -9) - run);
  ctx.stroke();
  oval(ctx, -20.8, (p.dash ? -21.6 : -8) - run, 1.8, 2.4, c(deep));
  ctx.save();
  ctx.translate(sway * 1.2 + (p.belly ? Math.sin(p.tick * 0.22) * 2 : 0), run * 0.2 + down * 1.2 + (p.belly ? 5.4 : 0));
  oval(ctx, -7, -13.6, 10.4, 7.6, c(hide));
  oval(ctx, 3.4, -16, 12, 10, c(hide));
  oval(ctx, -3, -8.6, 12.4, 3.4, c(deep));
  // Bristles from between his ears to his rump. They stand up when he means it.
  ctx.fillStyle = c(deep);
  ctx.beginPath();
  ctx.moveTo(12, -21);
  for (let i = 0; i <= 9; i++) {
    const x = 12 - i * 2.9;
    const top = -26.4 + (i > 3 ? (i - 3) * 1.15 : 0);
    ctx.lineTo(x - 1.6, top - 2.4 - down * 1.8 + (i % 2) * 0.8);
    ctx.lineTo(x - 2.4, top + 2.2);
  }
  ctx.quadraticCurveTo(-2, -20, 12, -21);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 1, -18.6, 8.4, 3.6, c(brow), -0.12);
  // Mud on him, in lumps, with bits of straw in it. They get smaller as it dries.
  if (p.mud) for (const [i, [x, y, r]] of ([[-13, -15, 4.6], [-6.4, -21, 5], [1.6, -25, 5.4], [9, -20.6, 4.6], [-8, -10.4, 4.4], [2, -12.6, 5.6], [10.4, -11, 4.2]] as const).entries()) {
    const s = r * (0.55 + 0.45 * p.mud);
    oval(ctx, x, y + 0.9, s * 1.12, s * 0.94, c(CLOD.edge), i);
    oval(ctx, x, y, s, s * 0.8, c(CLOD.fill), i);
    oval(ctx, x - s * 0.3, y - s * 0.3, s * 0.34, s * 0.2, c(CLOD.wet), i);
    if (i % 2) tri(ctx, c(STRAW), x - s * 0.9, y - s * 0.7, x + s * 0.8, y + 0.2, x - s * 0.7, y - s * 0.4);
  }
  ctx.save();
  ctx.translate(10 + lunge * 3.4, -17);
  ctx.rotate(0.12 + down * 0.3 + lunge * 0.12 + sway * 0.12);
  tri(ctx, c(deep), -2.4, -5, -4.6 - down * 2, -13.4 + down * 4, 2.4, -6.4);
  // A long wedge of a head, with a flat snout on the end of it.
  ctx.fillStyle = c(hide);
  ctx.beginPath();
  ctx.moveTo(-3, -7.6);
  ctx.quadraticCurveTo(7, -8.4, 16.6, -1.6);
  ctx.lineTo(16.6, 4.4);
  ctx.quadraticCurveTo(6, 9.4, -3.6, 7);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 4, 4.8, 7, 2.8, c(deep), -0.06);
  tri(ctx, c(brow), 0.6, -6, -0.6 - down * 2.4, -14.6 + down * 4, 5, -6);
  if (lunge > 0.25) tri(ctx, c(BARN_DEEP), 7, 4.4, 15.4, 3.6, 8, 7.6 + lunge * 2);
  oval(ctx, 16.8, 1.2, 2.6, 4, c("#c28b80"));
  for (const dy of [-0.6, 2]) oval(ctx, 17.8, dy, 0.8, 0.8, c(BARN_DEEP));
  // Both tusks, up over his lip.
  for (const [x, s] of [[13.4, 0.8], [9.8, 1]]) {
    ctx.fillStyle = c(bone);
    ctx.beginPath();
    ctx.moveTo(x - 1.8 * s, 4.8);
    ctx.quadraticCurveTo(x + 5 * s, 4.4, x + 4.4 * s, -4.4 * s);
    ctx.quadraticCurveTo(x + 1.6 * s, 0.6, x - 2 * s, 1.6);
    ctx.closePath();
    ctx.fill();
  }
  if (p.half) plaster(ctx, c, 0.6, 1.4, 3, 0.3);
  if (p.reel) {
    // Seeing stars.
    ctx.strokeStyle = c(bone);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(3.4, -2.8 - 2 * s);
      ctx.lineTo(7.4, -2.8 + 2 * s);
    }
    ctx.stroke();
  } else {
    oval(ctx, 5.4, -2.8, 1.7, 1.6, c(down > 0.5 ? "#ee6a3b" : STRAW));
    oval(ctx, 5.9, -2.7, 0.8, 1.1, INK);
    ctx.strokeStyle = c(deep);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2.2, -6);
    ctx.lineTo(8.2, -4);
    ctx.stroke();
  }
  // His breath, while he gets it back or works himself up.
  if (paw > 0 && p.tick % 30 < 14) oval(ctx, 22 + (p.tick % 30) * 0.4, 2, 2.4, 1.5, "rgba(255,246,227,0.55)");
  ctx.restore();
  ctx.restore();
}

/** His bucket is blue, and a better one than the others find. The farm has it in the end. */
export const ENAMEL = { side: "#4f86b8", rim: "#dfeaf2", dark: "#386690" };
/** And his scarf, which it has as well. */
export const SCARF = "#e0402f";
const SCARF_DARK = "#a62a20";

/** What he carries over his back: a spade, or a sack that fills out once there is corn in it. */
function carried(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  if (p.gear === "spade") {
    ctx.save();
    ctx.translate(-3, -17);
    ctx.rotate(0.42);
    ctx.strokeStyle = c("#c49a62");
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-10, 0);
    ctx.moveTo(14, -2.6);
    ctx.lineTo(14, 2.6);
    ctx.stroke();
    ctx.fillStyle = c("#c3cad0");
    ctx.beginPath();
    ctx.moveTo(-9, -4.4);
    ctx.lineTo(-16, -4.2);
    ctx.quadraticCurveTo(-21.5, 0, -16, 4.2);
    ctx.lineTo(-9, 4.4);
    ctx.closePath();
    ctx.fill();
    oval(ctx, -13.6, 0, 3, 1, c("#7a848c"));
    ctx.restore();
  }
  if (p.gear === "sack") {
    const full = p.loot ? 1 : 0.68;
    oval(ctx, -5, -16 - 4.4 * full, 8.4 * full, 7.4 * full, c("#c9a76c"), -0.2);
    oval(ctx, -7, -14.6 - 3 * full, 5 * full, 4 * full, c("#b08e55"), -0.2);
    tri(ctx, c("#c9a76c"), 0.4, -19 - 4 * full, 7.6, -21.6, 3.4, -15);
    oval(ctx, 2.8, -18.6 - 2.4 * full, 1.5, 2.2, c("#7a5233"), 0.6);
    if (p.loot) for (const [x, y] of [[-6, -27.4], [-1.4, -26.6]]) oval(ctx, x, y, 2, 3.2, c(STRAW), 0.3);
  }
}

/** And what he has on his head: the bucket, a bit of the hedge, or somebody's idea of a chicken. */
function worn(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  if (p.gear === "bucket" && p.bucket > 0) {
    ctx.translate(12.4, -23.4);
    ctx.rotate(-0.16 - (1 - p.bucket) * 0.28);
    ctx.fillStyle = c(ENAMEL.side);
    ctx.beginPath();
    ctx.moveTo(-7.2, 1.2);
    ctx.lineTo(-5.2, -10.2);
    ctx.lineTo(5.2, -10.2);
    ctx.lineTo(7.2, 1.2);
    ctx.closePath();
    ctx.fill();
    oval(ctx, 0, -10.2, 5.2, 1.3, c(ENAMEL.dark));
    ctx.fillStyle = c(ENAMEL.rim);
    ctx.fillRect(-7.4, -0.8, 14.8, 2);
    ctx.strokeStyle = c(ENAMEL.dark);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, -4.6, 7.8, Math.PI * 1.16, Math.PI * 1.84);
    ctx.stroke();
    if (p.bucket < 0.67) oval(ctx, 2.6, -5, 1.9, 1.3, c(ENAMEL.dark), 0.4);
    if (p.bucket < 0.34) oval(ctx, -2.8, -3.6, 1.7, 1.1, c(ENAMEL.dark), -0.3);
  }
  if (p.gear === "edge")
    for (const [x, y, len, rot] of [[9, -24.6, 10.4, -2.3], [10.4, -25, 12, -1.45], [12.4, -24.8, 10.4, -0.7], [8, -22.4, 7.6, -2.9]] as const) leaf(ctx, x, y, len, rot, c("#b7d65a"), c("#3f7a37"));
  if (p.gear === "mask") {
    // Tied on with string, comb and all.
    ctx.strokeStyle = c("#7a5233");
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(7, -20.6);
    ctx.lineTo(14, -19);
    ctx.stroke();
    for (const [x, y, r] of [[13, -26, 2.3], [16.2, -26.8, 2.6], [19.2, -25, 2.1]]) oval(ctx, x, y, r, r, c("#d8392b"));
    oval(ctx, 16.4, -19.4, 5.4, 6.4, c(CREAM), 0.1);
    tri(ctx, c("#ee9f3b"), 20.4, -21, 27.6, -17.6, 20, -15.4);
    oval(ctx, 19.6, -13.6, 1.5, 2.3, c("#d8392b"));
    oval(ctx, 17.6, -20.6, 1.5, 1.6, INK);
  }
}

/** Slink: longer in the leg and darker than the rest of them, with a red scarf nobody could miss and one eyebrow up. */
function slink(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 1.1;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  // He draws himself up before he does something clever.
  const up = Math.min(1, (p.windup ?? 0) * 4);
  const coat = "#8f4a34", back = "#6a3327", sock = "#2f1d19";
  if (p.under) return burrow(ctx, p, c);
  legs(ctx, [-9.5, 8], -9, 9, p.stride, c(sock), c("#1f1311"), 2.2);
  ctx.save();
  ctx.translate(-10, -13);
  ctx.rotate(0.18 + run * 0.05 + up * 0.35);
  oval(ctx, -8.4, 0, 10, 4.6, c(back));
  oval(ctx, -15.6, 0, 4.6, 3.6, c(CREAM));
  ctx.restore();
  oval(ctx, 0, -12.4 + run * 0.2, 13, 5.4, c(coat));
  oval(ctx, -2, -15 + run * 0.2, 10, 2.8, c(back));
  oval(ctx, 7, -10 + run * 0.2, 5, 2.8, c("#e7c9a2"));
  carried(ctx, p, c);
  ctx.save();
  ctx.translate(lunge * 4, lunge * 2 + run * 0.2 - up * 1.6);
  // The scarf, with both ends out behind him.
  for (const [dy, len, fill] of [[1.4, 11, SCARF_DARK], [-1, 13, SCARF]] as const) {
    ctx.strokeStyle = c(fill);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(7, -15.4);
    ctx.quadraticCurveTo(1, -18 + dy - run, 7 - len, -15.6 + dy * 2 + run * 1.4);
    ctx.stroke();
  }
  oval(ctx, 9.4, -15.2, 4.8, 3.6, c(SCARF), 0.5);
  oval(ctx, 10.4, -14, 3.4, 1.2, c(SCARF_DARK), 0.5);
  tri(ctx, c(coat), 8.6, -22.4, 9.4, -31, 13.2, -23.4);
  tri(ctx, c(sock), 9, -26.6, 9.4, -31, 11.2, -26.8);
  tri(ctx, c(coat), 12.8, -22.8, 16, -30.2, 17.6, -21.2);
  tri(ctx, c(sock), 14.6, -26.6, 16, -30.2, 16.8, -26);
  oval(ctx, 13, -19.4, 6.4, 5.2, c(coat));
  ctx.fillStyle = c(CREAM);
  ctx.beginPath();
  ctx.moveTo(13.2, -18);
  ctx.quadraticCurveTo(19, -20.6, 25, -17);
  ctx.quadraticCurveTo(23, -13.6, 16, -14);
  ctx.quadraticCurveTo(12, -14.6, 13.2, -18);
  ctx.closePath();
  ctx.fill();
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 17, -14.8, 24, -15.4, 18, -11.8 + lunge);
  oval(ctx, 24.6, -17.6, 1.5, 1.3, INK);
  oval(ctx, 15.4, -20.6, 1.9, 1.7, c(STRAW));
  oval(ctx, 16, -20.5, 0.8, 1.3, INK);
  ctx.strokeStyle = c(sock);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(12.6, -24);
  ctx.lineTo(18.2, -23.4 - up);
  ctx.stroke();
  worn(ctx, p, c);
  ctx.restore();
}

/** All there is to see of him under the ground: the earth he throws up, and the blade of the spade now and then. */
function burrow(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const heave = Math.sin(p.stride * 1.6);
  oval(ctx, 4, -2.4, 15, 5 + heave * 0.6, c("#7a5233"));
  oval(ctx, 8, -5, 8, 3.6 + heave, c("#946c47"));
  oval(ctx, -8, -2, 6, 2.6, c("#5a3b22"));
  ctx.save();
  ctx.translate(14, -5 - Math.max(0, heave) * 4);
  ctx.rotate(-0.7);
  oval(ctx, 0, 0, 4.6, 3, c("#c3cad0"));
  ctx.restore();
}

const DRAW: Record<RaiderId, (ctx: Ctx, p: RaiderPose, c: (hex: string) => string) => void> = {
  fox, bucket: fox, weasel, badger, wolf, hawk, magpie, mole, reynard, bruin, coat, rats, rat, hedgehog, newt, stoat, sledge, boreas, raccoon, tusker, slink, otter, toad, stilts,
  lizard, goat, percival,
};

/**
 * Draws a raider walking left, with its nose on the origin and its feet on the ground line.
 * The caller positions it.
 */
export function drawRaider(ctx: Ctx, kind: RaiderId, p: RaiderPose) {
  const { z, nose } = SIZE[kind];
  ctx.save();
  if (p.stuck && !p.under) {
    // Honey round its feet.
    oval(ctx, nose * z, 1, nose * z * 0.8, 5, "rgba(240,184,64,0.75)");
    oval(ctx, nose * z * 0.7, 2, nose * z * 0.3, 2.4, "rgba(255,226,140,0.8)");
  }
  // Walking left, towards the henhouse; a magpie on its way out is the only thing that faces the other way.
  ctx.scale(p.away ? z : -z, z);
  ctx.translate(-nose, 0);
  DRAW[kind](ctx, kind === "bucket" || kind === "slink" ? p : { ...p, bucket: 0 }, p.flash ? white : (hex) => hex);
  ctx.restore();
}
