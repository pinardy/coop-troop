import type { Corn, Game, Raider } from "../../game/core/types";
import { COLS, HZ, ROWS } from "../../game/core/grid";
import { BAND, PANCAKE, SNOWMAN, STAR, SUN, isMovingOn, isTuning, partners } from "../../game/nights/fete";
import { BARN, CREAM, INK, STRAW, STRAW_DEEP } from "../../palette";
import { raiderHeight, raiderLength } from "../figures/critters";
import { CELL, standX, standY, type Layout } from "../layout";
import type { Subject } from "../pictures";
import { at, bedsheet, flames, hiddenEgg, paintedEgg, pancake, rocket, RIBBONS, snowman, wheel } from "./feteprops";
import { besideHedge, smallFires, twinklers } from "./fetedress";
import { lively } from "./snow";
import { drawStar, oval } from "./things";

// What moves, or comes and goes, on the nights that come round with the calendar: see game/nights/fete.ts for what each
// has. What only stands about is painted with the ground, in fetedress.ts.

type Ctx = CanvasRenderingContext2D;
/** Copies a picture of something on to the yard, drawing it first if there is none: see Stage. Says whether there was the room. */
type Copy = (x: number, y: number, what: Subject) => boolean;

function still(ctx: Ctx, x: number, y: number, copy: Copy, what: Subject) {
  if (!copy(x, y, what)) at(ctx, x, y, 1, () => what.draw(ctx));
}

const laneY = (l: Layout, row: number) => l.fy + row * CELL;

// ---- Under everybody's feet ----

/** The lane the sun is in, and the one it goes to next, which has arrows down it as well as a paler light. */
function sunny(ctx: Ctx, g: Game, l: Layout, clock: number) {
  const f = g.fete!;
  const [x0, x1] = [l.fx - 100, l.fx + COLS * CELL + 44];
  // It comes on over the first half second.
  const up = Math.min(1, (SUN.every * HZ - f.clock) / 30);
  const lane = (row: number, a: number) => {
    const y = laneY(l, row);
    const light = ctx.createLinearGradient(x1, 0, x0, 0);
    light.addColorStop(0, `rgba(255,214,90,${0.62 * a})`);
    light.addColorStop(1, `rgba(255,232,150,${0.34 * a})`);
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(x1, y + 22);
    ctx.lineTo(l.fx + 5 * CELL, y + 3);
    ctx.lineTo(x0, y + 3);
    ctx.lineTo(x0, y + CELL - 3);
    ctx.lineTo(l.fx + 5 * CELL, y + CELL - 3);
    ctx.lineTo(x1, y + CELL - 16);
    ctx.fill();
  };
  lane(f.at, up);
  // Its long rays, along the grass.
  const y = laneY(l, f.at);
  ctx.strokeStyle = `rgba(255,250,215,${0.55 * up})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const x = l.fx + 40 + ((i * 211 + (lively() ? clock * 0.5 : 0)) % (COLS * CELL - 90));
    ctx.moveTo(x, y + 16 + ((i * 37) % 70));
    ctx.lineTo(x + 52, y + 15 + ((i * 37) % 70));
  }
  ctx.stroke();
  if (!isMovingOn(g)) return;
  const beat = lively() ? 0.6 + 0.4 * Math.sin(clock * 0.12) : 0.85;
  lane(f.then, 0.28);
  for (let i = 0; i < 5; i++) pointer(ctx, l.fx + (i * 1.9 + 0.7) * CELL, laneY(l, f.then) + CELL / 2, Math.sign(f.then - f.at), beat);
}

/** An arrow lying on the grass, pointing the way something came to be there. */
function pointer(ctx: Ctx, x: number, y: number, way: number, a: number) {
  ctx.globalAlpha = a;
  for (const [fill, k] of [[INK, 1], [STRAW, 0.76]] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (const [dx, dy] of [[-5, -20], [5, -20], [5, 1], [16, 1], [0, 21], [-16, 1], [-5, 1]]) ctx.lineTo(x + dx * k, y + dy * k * (way || 1));
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Ribbons between the lanes that are about to change places, with an arrow at both ends of each. */
function ribbons(ctx: Ctx, g: Game, l: Layout, clock: number) {
  const f = g.fete!;
  const u = Math.min(1, (BAND.warns * HZ - f.clock) / 24);
  for (const [n, [a, b]] of partners(f).entries()) {
    const [ya, yb] = [laneY(l, a) + 50, laneY(l, b) + 50];
    for (const [i, col] of [2, 4.5, 7, 9].entries()) {
      const x = l.fx + col * CELL, bend = i % 2 ? 30 : -30, half = ((yb - ya) / 2) * u, mid = (ya + yb) / 2;
      const color = RIBBONS[(n * 3 + i) % RIBBONS.length];
      for (const [w, c] of [[13, "rgba(43,26,18,0.55)"], [8.5, color]] as const) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, mid - half);
        ctx.quadraticCurveTo(x + bend, mid, x, mid + half);
        ctx.stroke();
      }
      const hop = lively() ? Math.sin(clock * 0.2 + i) * 3 : 0;
      for (const way of [-1, 1]) {
        ctx.fillStyle = color;
        ctx.strokeStyle = "rgba(43,26,18,0.75)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (const [dx, dy] of [[-15, 0], [15, 0], [0, 18]]) ctx.lineTo(x + dx, mid + way * (half + dy + hop - 4));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  }
}

/** Where a star is coming down: a ring that closes on the square, and is shut when it lands. */
function rings(ctx: Ctx, g: Game, l: Layout, clock: number) {
  for (const t of g.fete!.things) {
    const x = standX(l, t.col), y = laneY(l, t.row) + 58, left = t.t / (STAR.falls * HZ);
    oval(ctx, x, y, 44, 32, "rgba(255,226,140,0.3)");
    ctx.lineWidth = 4;
    ctx.strokeStyle = CREAM;
    ctx.setLineDash([9, 8]);
    ctx.lineDashOffset = lively() ? -clock * 0.5 : 0;
    ctx.beginPath();
    ctx.ellipse(x, y, 44, 32, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = STRAW;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(x, y, 44, 32, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - left));
    ctx.stroke();
    drawStar(ctx, x, y, 17, STRAW_DEEP);
    drawStar(ctx, x, y - 1, 14, STRAW);
  }
}

/** Whatever the day has on the ground. */
export function drawFeteUnder(ctx: Ctx, g: Game, l: Layout, clock: number) {
  switch (g.level.fete) {
    case "sun": return sunny(ctx, g, l, clock);
    case "band": return isTuning(g) ? ribbons(ctx, g, l, clock) : undefined;
    case "stars": return rings(ctx, g, l, clock);
    case "rockets":
      for (const [i, { x, y }] of smallFires(l).entries()) at(ctx, x, y + 1, 1, () => flames(ctx, 38, (lively() ? clock : 0) + i * 40));
  }
}

// ---- In a lane ----

const SNOWMAN_ROOM = { left: 48, right: 50, up: 124, down: 14 };

/** The snowman in a lane, if he is still up, and coming up out of the snow if he has only just been built. */
export function drawFeteLane(ctx: Ctx, g: Game, l: Layout, row: number, copy: Copy) {
  if (g.level.fete !== "snowmen") return;
  const t = g.fete!.things.find((o) => o.row === row);
  if (!t) return;
  const left = t.hp / SNOWMAN.hp, worn = left > 0.67 ? 0 : left > 0.34 ? 1 : 2;
  const [x, y] = [standX(l, t.col), standY(l, row) + 4];
  const grown = Math.min(1, (t.t + 4) / 24);
  // Somebody has just had a bite out of him.
  const bitten = lively() && g.raiders.some((r) => r.row === row && r.eating && Math.abs(r.x - t.col - 0.5) < 0.45) ? Math.sin(g.tick * 0.7) * 1.6 : 0;
  if (grown < 1) return at(ctx, x, y, grown, () => snowman(ctx, row));
  still(ctx, x + bitten, y, copy, { key: `snowman ${row} ${worn}`, room: SNOWMAN_ROOM, draw: (pen) => snowman(pen, row, worn) });
}

/** The sheet over a raider that has one, from its nose, where the pen is. A little of it shows through while it is going through somebody. */
export function drawSheet(ctx: Ctx, r: Raider, tick: number) {
  if (r.sheet === undefined || r.sheet < 0) return;
  ctx.globalAlpha = r.sheet > 0 ? 0.6 : 0.96;
  bedsheet(ctx, raiderLength(r.kind), Math.max(46, raiderHeight(r.kind)), lively() ? tick : 0);
  ctx.globalAlpha = 1;
}

/** The egg a raider has picked up, over its back. */
export function drawPinched(ctx: Ctx, g: Game, r: Raider, x: number, y: number) {
  if (g.level.fete !== "eggs" || !r.loot || r.kind === "magpie") return;
  at(ctx, x, y, 1, () => paintedEgg(ctx, 13, r.id), 0.25);
}

// ---- To be tapped ----

const TREAT_ROOM = { left: 34, right: 34, up: 58, down: 24 };

/** Something of the day's lying on the grass, or on its way there. */
export function drawTreat(ctx: Ctx, l: Layout, d: Corn, tick: number, clock: number, copy: Copy) {
  const x = l.fx + d.x * CELL, y = l.fy + d.y * CELL;
  const which = Math.abs(d.id);
  const bob = lively() && d.landed ? Math.sin((tick + which * 23) * 0.07) : 0;
  if (d.treat === "pancake") {
    if (!d.landed) {
      // Over and over, and flat by the time it lands.
      const flip = Math.cos((d.restY - d.y) * 5);
      oval(ctx, x, l.fy + d.restY * CELL + 8, 20, 6, "rgba(20,8,2,0.2)");
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, lively() ? 0.25 + Math.abs(flip) : 1);
      pancake(ctx, 27);
      return ctx.restore();
    }
    const whole = PANCAKE.eats * HZ, bites = Math.min(4, Math.ceil(((whole - d.left!) / whole) * 5 - 0.001));
    if (!bites && d.life < 2.5 * HZ) ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(d.life * 0.16));
    oval(ctx, x, y + 9, 30, 9, "rgba(20,8,2,0.22)");
    still(ctx, x, y - bob, copy, { key: `pancake ${bites}`, room: TREAT_ROOM, draw: (pen) => pancake(pen, 29, bites / 5) });
  } else if (d.treat === "egg") {
    if (d.life < 2.5 * HZ) ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(d.life * 0.16));
    still(ctx, x, y - 4, copy, { key: `egg ${d.gold ? "gold" : which % 15}`, room: TREAT_ROOM, draw: (pen) => hiddenEgg(pen, which % 15, !!d.gold) });
    // A glint goes over a gold one, so that nobody takes it for the yellow.
    if (d.gold) for (const i of [0, 1, 2]) {
      const a = (lively() ? clock * 0.04 : 0) + i * 2.1;
      drawStar(ctx, x + Math.cos(a) * 25, y - 8 + Math.sin(a) * 20, 6 + (lively() ? Math.sin(clock * 0.13 + i) * 2 : 0), "#fffbe8");
    }
  } else {
    oval(ctx, x, y + 14, 17, 5, "rgba(20,8,2,0.24)");
    still(ctx, x, y, copy, { key: `rocket ${which % 3}`, room: { left: 34, right: 40, up: 62, down: 24 }, draw: (pen) => at(pen, 0, 0, 1.08, () => rocket(pen, which % 3), 0.42) });
    // The end of the fuse, waiting.
    const k = lively() ? 2.6 + Math.sin(clock * 0.3 + which) * 1.3 : 3;
    oval(ctx, x + 7, y + 13, k, k, "#ffb347");
  }
  ctx.globalAlpha = 1;
}

/** The ribbon on a cob that comes down at Midwinter, tied round its middle: `x` and `y` are that. */
export function drawRibbon(ctx: Ctx, x: number, y: number) {
  ctx.strokeStyle = BARN;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 7);
  ctx.lineTo(x + 5, y + 8);
  ctx.stroke();
  for (const s of [-1, 1]) oval(ctx, x + 5 + s * 5.5, y - 7 - s * 2, 5.4, 3.6, "#d8472f", s * 0.5 - 0.5);
  oval(ctx, x + 5, y - 7, 2.4, 2.4, BARN);
}

// ---- Over the lot ----

/** A star on its way: down out of the top right, in the last second before it lands. */
function falling(ctx: Ctx, g: Game, l: Layout) {
  for (const t of g.fete!.things) {
    if (t.t > HZ) continue;
    const u = t.t / HZ, x = standX(l, t.col) + u * 420, y = laneY(l, t.row) + 50 - u * 640;
    for (let i = 7; i > 0; i--) {
      ctx.globalAlpha = 0.5 * (1 - i / 8);
      oval(ctx, x + i * 13, y - i * 20, 9 - i, 9 - i, i % 2 ? STRAW : CREAM);
    }
    ctx.globalAlpha = 1;
    drawStar(ctx, x, y, 24, CREAM);
    drawStar(ctx, x, y, 18, STRAW);
  }
}

const GLOWS = ["rgba(255,222,120,0.55)", "rgba(255,130,100,0.5)", "rgba(140,215,250,0.55)", "rgba(180,240,140,0.5)"] as const;

/** Little lights that are never quite still, and a fire that never is. */
export function drawFeteOver(ctx: Ctx, g: Game, l: Layout, clock: number) {
  const moves = lively();
  switch (g.level.fete) {
    case "snowmen":
      for (const [i, { x, y, r }] of lightsOf(l).entries()) {
        // Every third one at a time is bright, and the turn goes round.
        const on = moves ? 0.5 + 0.5 * Math.sin(clock * 0.045 + (i % 3) * 2.09) : 0.6;
        ctx.globalAlpha = on;
        oval(ctx, x, y, r * 2.5, r * 2.5, GLOWS[i % 4]);
        oval(ctx, x, y, r * 0.7, r * 0.7, "#fffbe8");
      }
      ctx.globalAlpha = 1;
      return;
    case "stars":
      fireflies(ctx, l, moves ? clock : 0);
      return falling(ctx, g, l);
    case "rockets": {
      const fire = besideHedge(l);
      if (fire) at(ctx, fire.x, fire.y, 1, () => flames(ctx, fire.h * 0.72, moves ? clock : 0));
      if (!l.far) for (const row of [1, 3]) at(ctx, Math.max(26, l.fx - 134), laneY(l, row) + 5, 1, () => wheel(ctx, 14, moves ? clock * 0.11 : 0));
      return;
    }
  }
}

function fireflies(ctx: Ctx, l: Layout, t: number) {
  for (let i = 0; i < 14; i++) {
    const x = l.fx + ((i * 173) % (COLS * CELL)) + Math.sin(t * 0.011 + i * 2.3) * 40;
    const y = l.fy + ((i * 97) % (ROWS * CELL)) + Math.cos(t * 0.014 + i * 1.7) * 22;
    ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 0.05 + i * 1.3);
    oval(ctx, x, y, 7, 7, "rgba(225,255,150,0.5)");
    oval(ctx, x, y, 2.4, 2.4, "#f4ffc4");
  }
  ctx.globalAlpha = 1;
}

/** Worked out once for each yard, and not on every frame. */
const lit = new WeakMap<Layout, ReturnType<typeof twinklers>>();
function lightsOf(l: Layout) {
  let all = lit.get(l);
  if (!all) lit.set(l, (all = twinklers(l)));
  return all;
}
