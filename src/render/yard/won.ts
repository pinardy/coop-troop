import { COLS, sec } from "../../game/core/grid";
import type { Game, Raider, RaiderId } from "../../game/core/types";
import { bendAt, bendOf } from "../../game/nights/crossing";
import { WON, isAloft, isBurrowing, jobOf, jobWords, meantFor, toWin, type Won, type WonJob } from "../../game/nights/won";
import { RAIDERS } from "../../game/raiders/raiders";
import { BARN, CREAM, INK, LEAF, STRAW, STRAW_DEEP } from "../../palette";
import { SIZE, STILL, drawRaider, raiderHeight, raiderLength, type RaiderPose } from "../figures/critters";
import { CELL, standY, type Layout } from "../layout";
import { fontOf, text } from "../text";
import { laneAt } from "./dog";
import { lively } from "./snow";
import { drawBar, drawCorn, drawHeart, fillRound, oval } from "./things";

// Raiders who have been won over, and the treats that do it. One that has come over looks the other way, and has a straw
// hat on and a green flag on its back, so that nobody has to go by a colour to know whose side it is on. With a treat in
// hand everybody who would take one has a ring round it and a sign for what it would do.

type Ctx = CanvasRenderingContext2D;

/** Where the top of each one's head is, facing right and in the units it is drawn in, and how big a hat it takes. */
const HEADS: Record<RaiderId, [x: number, y: number, z: number]> = {
  fox: [10.8, -20.6, 0.95], bucket: [11.5, -27.5, 0.95], weasel: [13.6, -14, 0.75], hawk: [10.4, -14.8, 0.8], badger: [12, -17.4, 0.95], wolf: [11, -27, 0.95], magpie: [9.4, -13.2, 0.7],
  mole: [9, -15.2, 0.8], coat: [5, -41.6, 0.95], rats: [3.4, -25.6, 0.75], rat: [9.4, -11.8, 0.65], hedgehog: [10.4, -15, 0.75], newt: [15.6, -14.6, 0.8], stoat: [13.4, -14.8, 0.75],
  sledge: [-0.4, -28, 0.8], raccoon: [11, -22, 0.9], otter: [14.4, -17, 0.8], toad: [8.6, -21.6, 0.85], lizard: [15.4, -12.6, 0.7], goat: [12.6, -26.6, 0.85],
  reynard: [13, -24, 1], bruin: [13, -24, 1], boreas: [13, -24, 1], tusker: [13, -24, 1], slink: [13, -24, 1], stilts: [13, -36, 1], percival: [13, -36, 1],
};

/** A straw hat with a red band, sat on the origin. */
function strawHat(ctx: Ctx, z: number) {
  ctx.save();
  ctx.scale(z, z);
  ctx.rotate(-0.08);
  oval(ctx, 0, 0.5, 9.4, 2.5, STRAW_DEEP);
  oval(ctx, 0, -0.1, 9.2, 2.1, STRAW);
  fillRound(ctx, -4.8, -5.6, 9.6, 5.8, 2.6, STRAW);
  fillRound(ctx, -4.8, -2.2, 9.6, 2, 0, BARN);
  ctx.restore();
}

/** The farm's flag, on a stick. It flies out behind. */
function flag(ctx: Ctx, x: number, y: number, t: number) {
  const wave = lively() ? Math.sin(t * 0.09) * 1.4 : 0;
  fillRound(ctx, x - 0.7, y - 15, 1.4, 16, 0.7, INK);
  for (const [grow, fill] of [[0.9, CREAM], [0, LEAF]] as const) {
    ctx.fillStyle = ctx.strokeStyle = fill;
    ctx.lineWidth = grow * 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 14.6);
    ctx.quadraticCurveTo(x - 5, y - 16 - wave, x - 11.5, y - 11.4 + wave);
    ctx.quadraticCurveTo(x - 5, y - 9 - wave, x, y - 7.4);
    ctx.closePath();
    if (grow) ctx.stroke();
    ctx.fill();
  }
}

/** One of them with its nose on the origin, looking right or left, with what it has been given: the flag, and the hat once it is `on`, from 0 to 1. */
export function drawWonOver(ctx: Ctx, kind: RaiderId, pose: Partial<RaiderPose>, right: boolean, on: number) {
  const { z, nose } = SIZE[kind];
  const [hx, hy, hz] = HEADS[kind];
  const aloft = pose.flying || kind === "magpie";
  // Birds are drawn as high as they fly, and nobody else is.
  const lift = kind === "hawk" ? (pose.flying ? -21 : 0) : kind === "magpie" ? -19 : 0;
  const pen = (draw: () => void) => {
    ctx.save();
    ctx.scale(right ? z : -z, z);
    ctx.translate(-nose, 0);
    draw();
    ctx.restore();
  };
  if (!pose.under && on > 0) pen(() => flag(ctx, aloft ? -4 : -7, (aloft ? -4 : -SIZE[kind].top * 0.42) + lift, pose.tick ?? 0));
  drawRaider(ctx, kind, { ...STILL, ...pose, away: right });
  if (!pose.under && on > 0) pen(() => {
    ctx.translate(hx, hy + lift - (1 - on) * 26);
    strawHat(ctx, hz);
  });
}

/** On its way back to the henhouse, and so facing it. */
const homeward = (w: Won) => {
  if (w.doing === "off" || w.doing === "eats") return false;
  if (jobOf(w.kind) === "run") return w.doing === "back";
  return w.x > 0.06 && (jobOf(w.kind) === "mend" || (isAloft(w) && w.doing !== "out"));
};
/** A flier with nothing to do sits on the bale. */
const perched = (w: Won) => isAloft(w) && w.doing === "work" && w.x <= 0.06;

/** One of them in the yard. `after` is how many ticks it is since the night was over, when they go off home. */
export function drawWon(ctx: Ctx, g: Game, l: Layout, w: Won, clock: number, after: number) {
  const eats = w.doing === "eats";
  // The first half of it is spent eating, still looking the way it came.
  const turned = !eats || w.t < WON.eats * 0.45;
  const on = eats ? (turned ? 1 - w.t / (WON.eats * 0.45) : 0) : 1;
  const gone = g.status === "won" ? Math.max(0, after - 30) : 0;
  const alpha = Math.max(0, 1 - gone / 130);
  if (!alpha) return;
  const sits = perched(w) && !gone;
  const right = turned && (gone > 0 || !homeward(w));
  // Two on one bale sit side by side.
  const along = sits ? -48 + g.won!.filter((o) => o !== w && o.row === w.row && perched(o) && o.id < w.id).length * 26 : 0;
  const x = l.fx + (w.x + gone * 0.016 + (right ? 0 : eats ? -WON.turn : -0.9)) * CELL + along;
  const foot = isAloft(w) || isBurrowing(w) ? 0 : bendAt(g.level.terrain, w.row, w.x) * CELL;
  const hop = eats && turned && lively() ? Math.sin(on * Math.PI) * 26 : 0;
  // A magpie is drawn up in the air wherever it is, and the top of a bale is a little higher.
  const y = standY(l, w.row) + 3 + foot - hop - (sits ? (w.kind === "hawk" ? 56 : 14) : 0);
  const len = raiderLength(w.kind), mid = right ? x - len / 2 : x + len / 2, tall = raiderHeight(w.kind);
  const every = sec(RAIDERS[w.kind].biteEvery);
  const flying = w.kind === "hawk" && !sits;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (!sits) oval(ctx, mid, y + hop + 1, len * 0.4, 7, "rgba(20,8,2,0.22)");
  ctx.translate(x, y);
  drawWonOver(ctx, w.kind, {
    stride: w.stride + gone * 0.2, flying, bucket: 1, flash: w.hurt > 4, tick: clock + w.id * 13, under: isBurrowing(w) && !gone,
    bite: eats && !turned ? (clock % 16) / 16 : w.wait > 0 && !["dig", "swoop", "mend"].includes(jobOf(w.kind)) ? 1 - Math.min(1, w.wait / every) : -1,
  }, right, on);
  ctx.restore();
  if (gone || isBurrowing(w)) return;
  const top = y - tall - (flying ? 52 : w.kind === "magpie" ? 44 : 22);
  if (w.kind === "magpie" && w.doing === "back") drawCorn(ctx, x - 6, y - 40, 11);
  if (eats) return drawHeart(ctx, mid, top - 12, 11 + (lively() ? Math.sin(clock * 0.25) * 1.6 : 0), BARN);
  if (w.hp < w.maxHp && w.doing !== "off") drawBar(ctx, mid, top, 54, w.hp / w.maxHp, "ours");
  // How many more it has it in it to see off.
  if (jobOf(w.kind) === "run" && w.doing !== "off") for (let i = 0; i < w.left; i++) {
    oval(ctx, mid + (i - (w.left - 1) / 2) * 13, top - 10, 5.4, 5.4, INK);
    oval(ctx, mid + (i - (w.left - 1) / 2) * 13, top - 10, 3.6, 3.6, STRAW);
  }
}

// ---- With a treat in hand ----

/** Under the middle of somebody, as it is drawn. */
function spotOf(g: Game, l: Layout, r: Raider) {
  const y = standY(l, r.row) + 2 + bendOf(g.level.terrain, r) * CELL;
  return { x: l.fx + r.x * CELL + raiderLength(r.kind) / 2, y };
}
/** Half as wide as a finger has to be right about, on either side. */
const ROOMY = 22;

/** What is pointed at, and, where that was done with the keys, who was meant by it. That one goes on being meant as it walks, until something else is pointed at. */
export interface Aimed {
  pointer: { x: number; y: number } | null;
  treating?: { id: number; at: { x: number; y: number } };
}
/** Whoever is right under the pointer, if there is anybody, and failing that whoever in the lane would be given it. */
export function treatAt(g: Game, l: Layout, { pointer: at, treating }: Aimed): { row: number; r?: Raider } {
  const kept = treating && treating.at === at ? g.raiders.find((r) => r.id === treating.id && r.hp > 0) : undefined;
  if (kept) return { row: kept.row, r: kept };
  const row = at ? laneAt(l, at.x, at.y) : -1;
  if (!at || row < 0) return { row };
  const far = (r: Raider) => Math.abs(spotOf(g, l, r).x - at.x);
  const under = g.raiders.filter((r) => r.row === row && r.hp > 0 && !r.under && r.x <= COLS && far(r) <= raiderLength(r.kind) / 2 + ROOMY).sort((a, b) => far(a) - far(b));
  // With two on top of each other, it is for the one who would have it.
  const would = toWin(g, row);
  return { row, r: under.find((r) => would.includes(r)) ?? under[0] ?? meantFor(g, row) };
}
/** Where to point to mean somebody. */
export const pointTo = (g: Game, l: Layout, r: Raider) => ({ x: spotOf(g, l, r).x, y: l.fy + (r.row + 0.5) * CELL });

/** Rings under everybody who would have one, and round whoever is pointed at. */
export function ringTreats(ctx: Ctx, g: Game, l: Layout, by: Aimed) {
  const { row, r: meant } = treatAt(g, l, by);
  if (row >= 0) {
    ctx.fillStyle = meant && toWin(g).includes(meant) ? "rgba(255,232,150,0.26)" : "rgba(181,57,44,0.26)";
    ctx.fillRect(l.fx - 106, l.fy + row * CELL, l.fx + COLS * CELL - (l.fx - 106), CELL);
  }
  const would = toWin(g);
  for (const r of meant && !would.includes(meant) ? [...would, meant] : would) {
    const { x, y } = spotOf(g, l, r);
    const no = !would.includes(r);
    ctx.save();
    ctx.strokeStyle = no ? BARN : r === meant ? STRAW : CREAM;
    ctx.lineWidth = r === meant ? 6 : 4;
    if (no) ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.ellipse(x, y + 1, raiderLength(r.kind) / 2 + 12, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/** A sign for each job, in a circle, so that they can be told apart at a glance: a wall, a paw going somewhere, a cob, a dive and a cross to mend with. */
function sign(ctx: Ctx, job: WonJob, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.lineCap = ctx.lineJoin = "round";
  const line = (...at: [number, number][]) => {
    ctx.beginPath();
    for (const p of at) ctx.lineTo(...p);
    ctx.stroke();
  };
  if (job === "hold") for (const [bx, by, w] of [[-9, -8, 8], [1, -8, 8], [-9, -2, 4], [-3, -2, 8], [7, -2, 2], [-9, 4, 8], [1, 4, 8]]) ctx.fillRect(bx, by, w, 4.6);
  else if (job === "run") for (const dx of [-5, 4]) line([dx - 3, -7], [dx + 4, 0], [dx - 3, 7]);
  else if (job === "dig") drawCorn(ctx, 0, 1, 9);
  else if (job === "swoop") {
    line([0, -9], [0, 8]);
    line([-7, 1], [0, 8], [7, 1]);
  } else {
    line([-7, 0], [7, 0]);
    line([0, -7], [0, 7]);
  }
  ctx.restore();
}

const TALL = 32;
/** What everybody who would have one would do: in words where there is room for them, and over the rest as a sign. */
export function labelTreats(ctx: Ctx, g: Game, l: Layout, by: Aimed) {
  const { r: meant } = treatAt(g, l, by);
  const would = toWin(g).sort((a, b) => Number(b === meant) - Number(a === meant) || a.x - b.x);
  const taken: { x: number; y: number; w: number }[] = [];
  ctx.save();
  ctx.font = fontOf(700, 20);
  for (const r of would) {
    const { x, y } = spotOf(g, l, r);
    const words = jobWords(g, r.kind);
    const full = ctx.measureText(words).width + 46;
    // On the ring round its feet, which is in its own lane: over its head would be over whoever is in the next one.
    const top = Math.min(y - 1, l.fy + (l.first + l.rows) * CELL - TALL);
    const fits = (w: number) => !taken.some((o) => Math.abs(o.x - x) < (o.w + w) / 2 + 2 && Math.abs(o.y - top) < TALL);
    const w = [full, TALL].find(fits);
    if (!w) continue;
    const left = Math.min(x - w / 2, l.fx + (COLS + 0.6) * CELL - w);
    taken.push({ x: left + w / 2, y: top, w });
    fillRound(ctx, left - 2.5, top - 2.5, w + 5, TALL + 5, 18, INK);
    fillRound(ctx, left, top, w, TALL, 16, r === meant ? STRAW : CREAM);
    sign(ctx, jobOf(r.kind), left + 16, top + 16);
    if (w > TALL) text(ctx, words, left + 33, top + 23, 20, INK, "left", 700, 0);
  }
  ctx.restore();
}

