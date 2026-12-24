import type { Bird, Egg, FlockId, Game, RaiderId } from "../core/types";
import { dealCard } from "../nights/belt";
import { COLS, ROWS, sec } from "../core/grid";
import { makeRaider } from "../raiders/basics";
import { pay } from "../core/corn";
import { settle } from "../core/yard";
import { shuffle } from "./yards";

// Two kinds of yard that are puzzles and not nights. In one the grass is covered in eggs, with a chicken or
// a raider in each. In the other the chickens are already standing, and it is the player who sends the raiders.

// ---- Crack the eggs ----

/** Puts the eggs out, everyone in a square by lot. */
export function layEggs(g: Game) {
  const { from, birds, raiders, sure } = g.level.eggs!;
  const inside: Pick<Egg, "bird" | "raider">[] = [];
  for (const k of Object.keys(birds) as FlockId[]) for (let i = 0; i < birds[k]!; i++) inside.push({ bird: k });
  for (const k of Object.keys(raiders) as RaiderId[]) for (let i = 0; i < raiders[k]!; i++) inside.push({ raider: k });
  shuffle(g, inside);
  g.eggs = [];
  let left = sure;
  for (let i = 0; i < inside.length; i++) {
    const it = inside[i];
    const shows = !!it.bird && left > 0;
    if (shows) left--;
    // Filled from the hedge inwards, so any squares over are at the henhouse end.
    g.eggs.push({ id: g.nextId++, row: i % ROWS, col: COLS - 1 - Math.floor(i / ROWS), sure: shows, ...it });
  }
  if (g.eggs.some((e) => e.col < from)) throw new Error(`${g.level.name}: more eggs than there is room for`);
}

/** Cracks an egg. A chicken comes along the belt as a card; a raider sets off from where it was. */
export function crack(g: Game, id: number): boolean {
  const i = g.eggs ? g.eggs.findIndex((e) => e.id === id) : -1;
  if (g.status !== "playing" || i < 0) return false;
  const e = g.eggs![i];
  g.eggs!.splice(i, 1);
  if (e.bird) dealCard(g, e.bird);
  else {
    const r = makeRaider(g, e.raider!, e.row, e.col + 0.3);
    // It takes a moment to get its bearings, which is the player's moment too.
    r.daze = sec(0.8);
    r.under = false;
    g.raiders.push(r);
  }
  g.events.push({ type: "hatch", row: e.row, col: e.col, bird: e.bird, raider: e.raider });
  return true;
}

// ---- The foxes' turn ----

/** What it costs to send each. Anyone without a price stays at home. */
export const SEND_PRICE: Partial<Record<RaiderId, number>> = { fox: 50, weasel: 50, bucket: 125, hawk: 100, mole: 150, badger: 200 };
/** The first column raiders may be set down in. */
export const LINE = 6;
/** What is found under a Goldie. */
export const GOLDIE_PAYS = 75;

const LETTER: Record<string, FlockId> = { g: "goldie", h: "henrietta", t: "tom", s: "shelly", c: "clover", p: "pip", u: "puddles", r: "rusty", z: "ziggy", d: "duke" };

/** Stands the chickens up. They have been there a while: a Shelly is dug in. */
export function plantDen(g: Game) {
  g.nests = Array.from({ length: ROWS }, () => false);
  g.level.den!.rows.forEach((line, row) => [...line].forEach((c, col) => {
    if (!LETTER[c]) return;
    const b = settle(g, LETTER[c], row, col);
    b.armed = b.kind === "shelly";
    b.age = 600 + col * 7;
  }));
}

/** Why a raider cannot be sent from a square, or "" when it can. */
export function whyNotSend(g: Game, kind: RaiderId, row: number, col: number): "" | "over" | "off" | "line" | "robbed" | "corn" {
  const price = SEND_PRICE[kind];
  if (g.status !== "playing" || !g.nests || !price || !g.level.den!.pack.includes(kind)) return "over";
  if (row < 0 || row >= ROWS || col >= COLS) return "off";
  if (col < LINE) return "line";
  if (g.nests[row]) return "robbed";
  return g.corn < price ? "corn" : "";
}

export function send(g: Game, kind: RaiderId, row: number, col: number): boolean {
  if (whyNotSend(g, kind, row, col)) return false;
  g.corn -= SEND_PRICE[kind]!;
  const r = makeRaider(g, kind, row, col + 0.3);
  g.raiders.push(r);
  g.events.push({ type: "send", row, x: r.x, kind });
  return true;
}

/** Eating a Goldie turns up what she had scratched together. */
export function denAte(g: Game, b: Bird) {
  if (b.kind !== "goldie") return;
  pay(g, GOLDIE_PAYS);
  g.events.push({ type: "collect", x: b.col + 0.5, y: b.row + 0.4, value: GOLDIE_PAYS });
}

const cheapest = (g: Game) => Math.min(...g.level.den!.pack.map((k) => SEND_PRICE[k]!));

/** Whether it is over: every nest robbed, or nobody out there and not the corn to send anyone. */
export function denStep(g: Game) {
  if (g.status !== "playing") return;
  if (g.nests!.every(Boolean)) {
    g.status = "won";
    g.events.push({ type: "won" });
  } else if (!g.raiders.length && g.corn < cheapest(g)) {
    g.status = "lost";
    g.events.push({ type: "lost", row: -1 });
  }
}
