import type { Game } from "../../game/core/types";
import { nextWave, waveGap } from "../../game/core/engine";
import { heldBack } from "../../game/nights/pocket";
import { hasPocket, pocketRow } from "./pocket";
import { HZ, ROWS, isFar, sec } from "../../game/core/grid";
import { isCold } from "../../game/nights/cold";
import { isHarvestYard } from "../../game/nights/harvest";
import { isSpringYard, isSummerYard } from "../../game/nights/levels";
import { denUp } from "../../game/nights/siege";
import { isStill } from "../../game/puzzles/stand";
import { STRAW } from "../../palette";
import { CELL, type Layout } from "../layout";
import type { Subject } from "../pictures";
import { hedgeOf } from "./field";
import { lively } from "./snow";
import { doorX } from "./dens";
import { oval } from "./things";

// The hedge gives them away: a moment before anybody comes out of it, the leaves shake in that lane and a pair of eyes
// looks out. They are the same eyes whoever they belong to, so it says which lane and no more than that.

type Ctx = CanvasRenderingContext2D;

/** Ticks ahead that it can be seen. */
export const AHEAD = 1.5 * HZ;

/**
 * The lanes that somebody is about to come out into. It is all in the queue, and in the plan for a raid that is due on the
 * clock, so nothing has to be guessed at. What comes over the fence by itself, or is sent by a player, was never in either.
 */
export function stirring(g: Game): boolean[] {
  const lanes = g.bales.map(() => false);
  // In the foxes' turn and on a versus night somebody is playing them, and that is theirs to know.
  if (g.status !== "playing" || g.nests || g.vs || g.lead || isStill(g)) return lanes;
  // Slink is sent for again and again while he is still out there from the last time. That is not him coming.
  const out = g.raiders.some((r) => r.kind === "slink");
  const due = (at: number) => at - g.waveClock <= AHEAD;
  for (const s of g.queue) {
    if (!due(s.at)) break;
    if (s.kind !== "slink" || !out) lanes[s.row] = true;
  }
  // And whoever has gone round, and is about to look in at the other end.
  if (g.ends) for (const r of g.raiders) if (r.round === "going" && !r.fleeing) lanes[r.row] = true;
  // In the sandbox nobody comes on the clock.
  if (g.queue.length || g.sand) return lanes;
  const start = sec(waveGap(g)) + heldBack(g);
  if (due(start)) for (const s of nextWave(g)?.spawns ?? []) if (due(start + s.at)) lanes[s.row] = true;
  return lanes;
}

/** Ticks it takes to come and to go, and the least it stays for, so that a crowd down one lane is one mark and not a flicker. */
const COMES = 8;
const GOES = 18;
const STAYS = 40;

/** The dark place in the leaves, with the eyes in it: open, and shut. */
const ROOM = { left: 34, right: 34, up: 27, down: 27 };
function eyes(pen: Ctx, shut: boolean) {
  oval(pen, 0, 0, 30, 22, "#160d08");
  for (const s of [-1, 1]) {
    if (shut) oval(pen, s * 10.5 - 2, 0, 7.5, 1.8, STRAW);
    else {
      oval(pen, s * 10.5 - 2, 0, 7.6, 9, STRAW, s * -0.12);
      oval(pen, s * 10.5 - 4.4, 0.4, 2.6, 6, "#160d08");
    }
  }
}

/** The same eyes, a little smaller, in the doorway of a den, which is dark already. */
function peep(ctx: Ctx, x: number, y: number, shut: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.66, 0.66);
  eyes(ctx, shut);
  ctx.restore();
}

/** Leaves round the edge of it: where, and which way each lies. */
const LEAVES = [[-31, -6, 0.9], [-22, -19, 0.4], [-4, -25, -0.2], [16, -21, -0.5], [30, -8, -1], [29, 11, 1], [12, 22, 0.3], [-10, 23, -0.3], [-27, 13, -0.9]] as const;

/** The leaves, over the edge of the dark. `shake` is how far each has moved, by its number. */
function leaves(pen: Ctx, x: number, y: number, light: string, tip: string, shake: (i: number) => number) {
  LEAVES.forEach(([dx, dy, turn], i) => {
    const by = shake(i);
    oval(pen, x + dx + by * 3.4, y + dy + by * 1.6, 10, 5.4, i % 3 ? light : tip, turn + by * 0.3);
  });
}

/** Somebody looking out of a hedge in daylight, for How to play. */
export function drawEyes(pen: Ctx, x: number, y: number) {
  const [, light, tip] = hedgeOf("day", false, false);
  pen.save();
  pen.translate(x, y);
  eyes(pen, false);
  pen.restore();
  leaves(pen, x, y, light, tip, () => 0);
}

export class Hedge {
  /** For each lane, how much of the mark is showing, from 0 to 1, and for how many ticks more it has to stay. */
  private shown: number[] = [];
  private stay: number[] = [];

  /** Once a tick. */
  step(g: Game) {
    const lanes = stirring(g);
    for (let row = 0; row < lanes.length; row++) {
      this.stay[row] = lanes[row] ? STAYS : Math.max(0, (this.stay[row] ?? 0) - 1);
      this.shown[row] = Math.max(0, Math.min(1, (this.shown[row] ?? 0) + (this.stay[row] ? 1 / COMES : -1 / GOES)));
    }
  }

  /** `copy` puts a kept picture on the screen at a place in the yard's units. False if there was no room to keep it. */
  draw(ctx: Ctx, g: Game, l: Layout, clock: number, copy: (x: number, y: number, what: Subject) => boolean) {
    if (!this.shown.some(Boolean)) return;
    const [, light, tip] = hedgeOf(g.level.time, isCold(g.level), isHarvestYard(g.level), isSpringYard(g.level), isSummerYard(g.level));
    const moves = lively();
    // On the edge of the leaves, or as near as there is room for.
    const edge = Math.min(l.sw - 34, l.fx + l.cols * CELL + 104);
    this.shown.forEach((shown, row) => {
      // Each end of the yard sees to its own.
      if (!shown || isFar(row) !== !!l.turned) return;
      // The golden cobs in hand are in front of the last lane's hedge, so there it is a tuft on this side of them. What is in the pocket is over them.
      const door = !!denUp(g, row);
      const x = door ? doorX(l) : row === ROWS - 1 && g.gold > 0 ? l.gold.x - 40 : row === pocketRow(l) && hasPocket(g) ? l.pocket.x - 40 : edge;
      const y = l.fy + row * CELL + (door ? 72 : 50);
      const shut = moves && (clock + row * 31) % 74 < 6;
      ctx.globalAlpha = moves ? shown : 1;
      const draw = (pen: Ctx) => eyes(pen, shut);
      if (door) return void peep(ctx, x, y, shut);
      if (!copy(x, y, { key: "eyes", room: ROOM, at: shut ? 1 : 0, many: 2, draw })) {
        ctx.save();
        ctx.translate(x, y);
        draw(ctx);
        ctx.restore();
      }
      leaves(ctx, x, y, light, tip, (i) => (moves ? Math.sin(clock * 0.55 + i * 2.1 + row) : 0));
    });
    ctx.globalAlpha = 1;
  }
}
