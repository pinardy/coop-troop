import type { Bird, Game, GameEvent } from "../../game/core/types";
import { FLOCK } from "../../game/birds/flock";
import { whyNotPower } from "../../game/birds/powers";
import { THROWS } from "../../game/core/numbers";
import { COLS, lanesOf } from "../../game/core/grid";
import { CALL_TICKS, GIFT, JOINTS, JOINT_REST, answers, callLeft, jointOf, type JointId } from "../../game/together/team";
import { BARN_DEEP, CREAM, CREAM_DEEP, INK, STRAW, STRAW_DEEP } from "../../palette";
import { BAR_H, CELL, endOf, standX, standY, turnedTo, type Layout } from "../layout";
import type { Cue } from "../cues";
import { fontOf, text } from "../text";
import type { Particles } from "../yard/particles";
import { drawCorn, fillRound, oval } from "../yard/things";
import { cardKey } from "./card";
import { drawBolt } from "./power";

// What the yard shows of two playing together: the plate at its foot with the other's corn on it, which is also the
// button for giving them some; corn on its way across; a power that is waiting to be answered; and a joint move.

type Ctx = CanvasRenderingContext2D;
type Heard = Extract<GameEvent, { type: "give" | "call" | "joint" }>;

const GOLD = "#ffd24a";
/** Ticks a cob takes to get across, and between one and the next. */
const FLIES = 34;
const AFTER = 5;
/** Ticks for which it is said who gave what, and what a joint move does, and for which the two chickens are seen to be at it. */
const TOLD = 150;
const SAID = 260;
const LINKED = 46;

/** Two bolts on one round plate: the sign for a joint move. */
export function drawJoint(ctx: Ctx, x: number, y: number, r: number) {
  oval(ctx, x, y, r, r, INK);
  oval(ctx, x, y, r * 0.86, r * 0.86, STRAW);
  drawBolt(ctx, x - r * 0.3, y, r * 0.66, INK);
  drawBolt(ctx, x + r * 0.3, y, r * 0.66, BARN_DEEP);
}

/** A place `x` along a lane as it is on the screen, whichever end of the yard the lane is at. */
function onScreen(l: Layout, row: number, x: number, up: number): [number, number] {
  const end = endOf(l, row);
  return [turnedTo(end, { x: end.fx + x * CELL, y: 0 }).x, standY(end, row) - up];
}
const ofBird = (l: Layout, b: { row: number; col: number }, up: number) => onScreen(l, b.row, b.col + 0.5, up);

export class TeamView {
  private cobs: { out: boolean; t: number }[] = [];
  /** What has been given lately, all of it together, for as long as it goes on coming. */
  private gift: { mine: boolean; n: number; t: number } | null = null;
  private joint: { id: JointId; from: [number, number]; to: [number, number]; t: number } | null = null;

  /** Turns something the two have done into things to look at, and returns the sounds for it. */
  hear(e: Heard, g: Game, l: Layout, P: Particles): Cue[] {
    if (e.type === "give") {
      const mine = e.who === g.who;
      const more = this.gift?.mine === mine && this.gift.t < TOLD ? this.gift.n : 0;
      this.gift = { mine, n: more + e.n, t: 0 };
      for (let i = 0; i < Math.min(4, Math.ceil(e.n / GIFT)); i++) this.cobs.push({ out: mine, t: -i * AFTER });
      return ["gift"];
    }
    const [x, y] = ofBird(l, e, 40);
    if (e.type === "call") {
      P.ring(x, y, 90, GOLD, 0, 26);
      // Only for the one who can answer it.
      return e.who === g.who ? [] : ["call"];
    }
    const from = ofBird(l, e.with, 40);
    this.joint = { id: e.joint, from, to: [x, y], t: 0 };
    for (const [px, py] of [from, [x, y]]) {
      P.ring(px, py, 80, GOLD, 0, 24);
      P.ring(px, py, 130, CREAM, 0, 32);
      P.stars(px, py, GOLD, 12);
    }
    this.flourish(e.joint, g, l, P);
    return ["joint"];
  }

  private flourish(id: JointId, g: Game, l: Layout, P: Particles) {
    const birds = (which: (b: Bird) => boolean, each: (x: number, y: number) => void) => g.birds.filter(which).forEach((b) => each(...ofBird(l, b, 36)));
    switch (id) {
      case "wing": return birds((b) => !!THROWS[b.kind], (x, y) => P.stars(x, y, STRAW, 4));
      case "wall": return birds((b) => b.kind !== "pepper", (x, y) => P.ring(x, y, 60, GOLD, 0, 30));
      case "supper": return P.stars((this.joint!.from[0] + this.joint!.to[0]) / 2, (this.joint!.from[1] + this.joint!.to[1]) / 2, STRAW, 16);
      case "volley":
        for (const row of lanesOf(g.ends ? g.level : {})) {
          P.feathers(...onScreen(l, row, -0.4, 44), CREAM, 4);
          P.dust(...onScreen(l, row, -0.5, 30), CREAM_DEEP, 6);
        }
        return;
      case "chorus":
        // Two crows, going out over all of it.
        for (const [x, y] of [this.joint!.from, this.joint!.to]) for (let i = 0; i < 5; i++) P.ring(x + 40, y - 20, 150 + i * 140, i % 2 ? CREAM : GOLD, 2.4, 26 + i * 7);
        return;
      case "toffee":
        for (const r of g.raiders) if (!r.under && r.kind !== "magpie" && r.x < COLS + 0.4) P.drops(...onScreen(l, r.row, r.x + 0.26, 30), "#c8741f", 10);
        return;
    }
  }

  step() {
    for (const c of this.cobs) c.t++;
    this.cobs = this.cobs.filter((c) => c.t < FLIES);
    if (this.gift && ++this.gift.t >= TOLD) this.gift = null;
    if (this.joint && ++this.joint.t >= SAID) this.joint = null;
  }

  /** Over the birds: whose power is waiting and for how much longer, who could answer it, and the two of a joint move joined up. */
  yard(ctx: Ctx, g: Game, l: Layout, clock: number) {
    const call = g.status === "playing" ? g.team?.call : null;
    if (call) {
      const x = standX(l, call.col), y = standY(l, call.row) - 40;
      ctx.lineWidth = 7;
      for (const [color, part] of [["rgba(43,26,18,0.55)", 1], [GOLD, call.left / CALL_TICKS]] as const) {
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 54, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part);
        ctx.stroke();
      }
      if (call.who !== g.who) this.lit(ctx, g, l, call.kind, clock);
    }
    // That goes by the whole of the yard, so it is not to be drawn again, the wrong way round, with the other end of it.
    if (!this.joint || this.joint.t >= LINKED || l.turned) return;
    const { from, to, t } = this.joint;
    const u = t / LINKED;
    const top: [number, number] = [(from[0] + to[0]) / 2 + (from[0] === to[0] ? 90 : 0), Math.max(BAR_H + 60, Math.min(from[1], to[1]) - 70)];
    ctx.globalAlpha = 1 - u * u;
    for (const [w, color] of [[16, INK], [10, GOLD], [4, CREAM]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(...from);
      ctx.quadraticCurveTo(...top, ...to);
      ctx.stroke();
    }
    ctx.globalAlpha = Math.min(1, (1 - u) * 2);
    drawJoint(ctx, (from[0] + to[0]) / 4 + top[0] / 2, (from[1] + to[1]) / 4 + top[1] / 2, 30 * Math.min(1, 0.4 + t / 10));
    ctx.globalAlpha = 1;
  }

  /** A ring round each one whose power would answer the call, and over the first of each kind what they would do that is out of the ordinary. */
  private lit(ctx: Ctx, g: Game, l: Layout, kind: Bird["kind"], clock: number) {
    const named = new Set<JointId>(["wing"]);
    for (const b of answers(g)) {
      if (whyNotPower(g, b)) continue;
      const x = standX(l, b.col), y = standY(l, b.row) - 40;
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.65 + Math.sin(clock * 0.2) * 0.35;
      ctx.beginPath();
      ctx.arc(x, y, 46 + Math.sin(clock * 0.2) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      const id = jointOf(kind, b.kind);
      if (named.has(id)) continue;
      named.add(id);
      text(ctx, JOINTS[id].name, Math.max(l.fx + 80, x), y + 58, 22, GOLD, "center", 700, 2);
    }
  }

  /** The plate with what the other has on it. It is a button, and looks like one while there is corn to give. */
  plate(ctx: Ctx, g: Game, l: Layout, pal: string, keys: boolean) {
    if (!l.give || !g.mate) return;
    const { x, y, w, h } = l.give;
    const rich = g.corn >= GIFT && g.status === "playing";
    const box = { x: x + 2, y: y + 5, w: w - 4, h: h - 12 };
    fillRound(ctx, box.x, box.y + 4, box.w, box.h, 14, rich ? STRAW_DEEP : "rgba(20,8,2,0.4)");
    fillRound(ctx, box.x, box.y, box.w, box.h, 14, rich ? STRAW : "#4a2a1a");
    const mid = box.x + box.w / 2;
    const line = box.y + box.h / 2;
    const has = `${pal} has ${g.mate.corn}`;
    ctx.font = fontOf(600, 20);
    text(ctx, has, mid, line - 4, Math.min(20, (20 * (box.w - 18)) / ctx.measureText(has).width), rich ? INK : CREAM, "center", 600, 0);
    ctx.globalAlpha = rich ? 1 : 0.55;
    drawCorn(ctx, mid - 40, line + 11, 9);
    text(ctx, `Give ${GIFT}`, mid + 10, line + 18, 20, rich ? BARN_DEEP : CREAM_DEEP, "center", 700, 0);
    ctx.globalAlpha = 1;
    if (keys && rich) cardKey(ctx, box.x + 7, box.y + 5, "C");
    // Beside it, once anyone has a power: whether there can be a joint move yet, filling up as a chicken's own bolt does.
    if (!g.team || !g.tally.promoted) return;
    // Up in the tray the flag is beside it, so there it hangs off the corner.
    const up = y < l.bar;
    const at = up ? { x: box.x + box.w - 15, y: box.y + box.h + 5 } : { x: x - 20, y: box.y + box.h / 2 };
    const r = up ? 14 : 17;
    if (!g.team.rest) return drawJoint(ctx, at.x, at.y, r);
    oval(ctx, at.x, at.y, r - 3, r - 3, "rgba(43,26,18,0.6)");
    ctx.fillStyle = "rgba(240,194,79,0.75)";
    ctx.beginPath();
    ctx.moveTo(at.x, at.y);
    ctx.arc(at.x, at.y, r - 6, -Math.PI / 2, -Math.PI / 2 + (1 - g.team.rest / JOINT_REST) * Math.PI * 2);
    ctx.fill();
  }

  /** Corn on its way from one to the other, over everything. */
  flying(ctx: Ctx, l: Layout) {
    if (!l.give) return;
    const here = [l.corn.x + l.corn.w / 2, l.corn.y + 30], there = [l.give.x + l.give.w / 2, l.give.y + l.give.h / 2];
    for (const { out, t } of this.cobs) {
      if (t < 0) continue;
      const [a, b] = out ? [here, there] : [there, here];
      const u = t / FLIES;
      const e = u * u * (3 - 2 * u);
      const x = a[0] + (b[0] - a[0]) * e, y = a[1] + (b[1] - a[1]) * e - Math.sin(u * Math.PI) * 70;
      oval(ctx, x, y, 26, 26, "rgba(255,250,225,0.6)");
      drawCorn(ctx, x, y, 21, -0.5 + u * 4);
    }
  }

  /** What there is to say about any of it, in the strip under the tray, or null, when that is free for something else. `ask` is when it wants an answer. */
  words(g: Game, pal: string): { line: string; ask: boolean; count?: number } | null {
    const t = g.team;
    if (!t) return null;
    if (this.joint) return { line: JOINTS[this.joint.id].line, ask: false };
    // With nobody to answer it there is nothing to be asked.
    if (g.status === "playing" && t.call && answers(g).length) {
      const { name } = FLOCK[t.call.kind];
      const mine = t.call.who === g.who;
      return { line: mine ? `${name} is waiting for ${pal} to use a power.` : `${pal}'s ${name} is waiting for yours. Use a power!`, ask: !mine, count: callLeft(t) };
    }
    if (!this.gift) return null;
    return { line: this.gift.mine ? `You gave ${pal} ${this.gift.n}.` : `${pal} gave you ${this.gift.n}.`, ask: false };
  }

  /** The same, drawn. It keeps between `from` and `edge`, as a line of advice does. False if there was nothing. */
  say(ctx: Ctx, g: Game, l: Layout, pal: string, edge: number, from: number): boolean {
    const said = this.words(g, pal);
    if (!said) return false;
    const y = Math.min(BAR_H + 30, l.fy - 6);
    ctx.font = fontOf(600, 22);
    const wide = ctx.measureText(said.line).width + 36 + (said.count ? 30 : 0);
    const z = Math.min(1, (edge - from - 16) / wide);
    const w = wide * z;
    const x = Math.max(from + w / 2 + 8, Math.min(edge - w / 2 - 8, l.mid ?? l.fx + (COLS * CELL) / 2)) - w / 2;
    fillRound(ctx, x, y - 23, w, 32, 16, said.ask ? STRAW : "rgba(43,26,18,0.88)");
    let at = x + 18 * z;
    if (said.count) {
      oval(ctx, x + 17, y - 7, 13, 13, said.ask ? BARN_DEEP : STRAW);
      text(ctx, String(said.count), x + 17, y - 0.5, 19, said.ask ? CREAM : INK, "center", 700, 0);
      at = x + 38;
    }
    text(ctx, said.line, at, y, 22 * z, said.ask ? INK : CREAM, "left", 600, 0);
    return true;
  }
}
