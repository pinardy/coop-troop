import {
  FLOCK_ORDER, LOADOUT, Lockstep, PAIR_CARDS, VS_PACK, act, botStep, chicksOut, makeRaider, morePerches, moveIn, newGame, pickLoadout, place, rowsOf, sitAs, playTick, leadPack, teamsUp,
  type Chick, type FlockId, type Level, type MarkId, type RaiderId, type ToolId, type Traits,
} from "../../game";
import { beltLayout } from "../../render/hud/belt";
import { sandLayout } from "../../render/hud/sand";
import { CELL, makeLayout, type Layout } from "../../render/layout";
import { Stage } from "../../render/scene";
import { forPair } from "../../render/pairlayout";
import { Looks } from "../../render/yard/ping";
import { bellRect, passRect } from "../../render/yard/duo";
import type { Night } from "../save/resume";
import { stored } from "../save/store";
import type { SandYard } from "./Battle";
import { fine } from "./canvas";
import type { LiveYard } from "./hand";
import { takesCards } from "./outcome";
import type { Pair } from "./usePairing";
import { LEARNT } from "./friendWords";

// Setting a yard up before anything moves in it: which cards there are to start with, the yard itself, and where all of it goes on the screen.

/** The cards to start the picker with: last time's, as far as they are still to be had, topped up with sensible ones. */
export function firstLoadout(level: Level, flock: readonly FlockId[], saved: readonly FlockId[], most: number): FlockId[] {
  if (!takesCards(level)) return [...(level.given ?? [])];
  if (flock.length <= most) return [...flock];
  const out = saved.filter((k) => flock.includes(k));
  for (const k of pickLoadout(flock, level)) if (out.length < most && !out.includes(k)) out.push(k);
  return FLOCK_ORDER.filter((k) => out.slice(0, most).includes(k));
}

/** The most cards that can be taken. In a versus night the keeper has the yard alone, and takes a full hand. */
export const mostCards = (level: Level, pair?: Pair) => (pair && !level.versus ? PAIR_CARDS : LOADOUT + morePerches(level));

/** The raiders there are to send, for whoever has the den. They take no chickens, and have the pack on the tray. */
export const packOf = (level: Level, pair?: Pair): readonly RaiderId[] | undefined =>
  level.den?.pack ?? (level.lead ? leadPack(level.lead) : undefined) ?? (pair && level.versus && pair.me !== level.versus.keeper ? VS_PACK : undefined);

interface Opening {
  level: Level;
  /** How many goes there have been at it already. */
  run: number;
  /** A night to go on with, in place of a new one. */
  from?: Night;
  pair?: Pair;
  sand?: SandYard;
  /** Who the flock is. */
  flock: { upgrades: readonly FlockId[]; second?: readonly FlockId[]; both?: readonly FlockId[]; traits?: Traits; chicks: readonly Chick[] };
  /** What is on the tray. */
  tray: { flock: FlockId[]; pack?: readonly RaiderId[]; tools: ToolId[] };
  fast: boolean;
  /** The best time so far, to beat in a boss rush. */
  best: number;
  /** The marks that need no telling about. */
  marks?: readonly MarkId[];
}

/** Makes a new night of it, or takes up the one there is to go on with. */
export function openYard(yard: LiveYard, { level, run, from, pair, sand, flock: { chicks, ...flock }, tray, fast, best, marks }: Opening) {
  const g = from ? Object.assign(from.g, { level }) : newGame(level, pair ? pair.seed : (Date.now() & 0x7fffffff) ^ (run * 7919), { ...flock, chicks: chicksOut(chicks) });
  if (level.stand && !from) for (const a of yard.stood) act(g, a);
  sand?.begin(g);
  if (pair) {
    sitAs(g, pair.me);
    yard.lock = new Lockstep(g, pair.me, pair.seed, (m) => pair.link.send(m));
    if (pair.kept && moveIn(g, pair.kept.g, pair.me)) {
      yard.lock.paused = true;
      yard.lock.speed = pair.kept.speed;
    }
  }
  yard.g = g;
  yard.stage = new Stage();
  yard.ui = {
    ...tray, selected: null, shooing: false, pointer: null, dragging: false, focus: null,
    speed: fast ? 2 : 1, hint: "", keys: fine(), hud: true, pal: pair?.pal, looks: pair && new Looks(pair.me), best: level.rush && best,
  };
  // The early nights teach what there is to do.
  yard.lesson = {
    from: -1, learnt: !!from?.g.tally.promoted, gold: level.id < 5, power: level.id < 5, dog: { from: -1, learnt: stored(LEARNT.fern) !== null },
    friend: { from: -1, learnt: { goose: stored(LEARNT.goose) !== null, cat: stored(LEARNT.cat) !== null } },
    marks: [...(yard.lesson?.marks ?? marks ?? []), ...(g.marks?.met ?? [])], mark: null,
  };
}

/** Where everything goes, with so many on the tray. The sandbox has the tools on a tray of their own. */
export function layoutOf(level: Level, w: number, h: number, { flock, pack, tools }: Opening["tray"], pair: Pair | undefined, sand: boolean): Layout {
  // With a belt there is no corn to give, so there is no plate for it.
  const l = makeLayout(w, h, pack?.length ?? flock.length, sand ? 0 : tools.length, teamsUp(level) && !level.belt, rowsOf(level), !!level.ends);
  if (level.belt) return pair ? forPair(beltLayout(l, level.belt.holds)) : beltLayout(l, level.belt.holds);
  // Whoever has the den has no use for Shoo, so the flag goes where that would be.
  if (pair) {
    const both = level.versus && pack ? { ...l, look: l.shoo } : forPair(l);
    if (level.duo && both.look && !both.mid) both.pass = passRect(both.look);
    if (level.duo?.bell && both.give) both.bell = bellRect(both.give);
    return both;
  }
  // A den is there to be seen, so the pocket goes to the end of a lane that has none.
  const free = level.siege ? [3, 2, 1, 0].find((row) => !level.siege!.dens.includes(row)) : undefined;
  if (free !== undefined) l.pocket = { ...l.pocket, y: l.fy + free * CELL + 5 };
  return sand ? sandLayout(l, tools.length || l.cards.length, tools.length > 0) : l;
}

/** For looking at the yard while working on it: skips ahead with the stand-in player at the cards. */
export function showYard(yard: LiveYard, top: number, loadout: readonly FlockId[]) {
  (window as unknown as { yard: unknown }).yard = {
    place,
    makeRaider,
    get game() { return yard.g; },
    get ui() { return yard.ui; },
    get layout() { return { ...yard.layout, top }; },
    skip(ticks: number, who: readonly FlockId[] = loadout) {
      for (let i = 0; i < ticks && yard.g.status === "playing"; i++) {
        if (!yard.g.lead) botStep(yard.g, who);
        playTick(yard.g);
        yard.stage.consume(yard.g, yard.layout);
        yard.stage.step();
      }
      yard.redraw();
    },
  };
}
