import type { ActId, FlockId, Game, MarkId, Raider, RaiderId, ToolId } from "../../game/core/types";
import { BLAST, RUSTY_EVERY, SHELLY_DIG, THROWS } from "../../game/core/numbers";
import { GOLDIE_EVERY, PEPPER_REACH } from "../../game/core/engine";
import { FLOCK } from "../../game/birds/flock";
import { TROT_REST } from "../../game/birds/fidget";
import { FLO_EVERY, FLO_MEND, MAGGIE_EVERY, fusses, gawpsAt } from "../../game/birds/helpers";
import { bendOf, endsIn } from "../../game/nights/crossing";
import { ENDS_TIP } from "../../game/guide/ends";
import { laneName } from "../../game/guide/loss";
import { ROWS, downYard } from "../../game/core/grid";
import { TOOLS, toolPrice, toolsLeft } from "../../game/nights/tools";
import { sendPrice } from "../../game/together/versus";
import { RAIDERS } from "../../game/raiders/raiders";
import { bountyOf, markedName, sneaksTo } from "../../game/raiders/marks";
import { SLINK, planOf, slinksTo, type RivalPlan, goesLeft } from "../../game/raiders/rival";
import { isThief } from "../../game/nights/basket";
import { fogAt } from "../../game/core/sight";
import { SINGE } from "../../game/birds/ember";
import { POKE, SNAP_EVERY } from "../../game/birds/brolly";
import { POUR_EVERY, SIP } from "../../game/birds/minty";
import { cobValue } from "../../game/core/corn";
import { costOf, hpOf, modsFor, rechargeOf } from "../../game/core/stats";
import { TRAITS } from "../../game/birds/traits";
import { chickIs, chickName } from "../../game/birds/chicks";
import { upgradesOf } from "../../game/birds/upgrades";
import { BARN, CREAM, CREAM_DEEP, INK, LEAF, STRAW_DEEP } from "../../palette";
import { dealWith, thiefLines, type Tip } from "./advice";
import { actLines, actTitle } from "./gangadvice";
import { beltCardAt } from "./belt";
import { face } from "./coming";
import { hopHeight, raiderHeight, raiderLength } from "../figures/critters";
import { BAR_H, CELL, endOf, inRect, signsOf, standY, turnedTo, type Layout } from "../layout";
import type { Ui } from "../scene";
import { fontOf, text } from "../text";
import { drawCorn, drawHeart, drawStar, fillRound } from "../yard/things";
import { Kept } from "./tray";

// The panel about a raider that has been tapped, or about a card that is held still: what it is, how it is
// doing, and what to do about it or with it. It is kept as a picture and painted again only when it changes.

export { dealWith };

type Ctx = CanvasRenderingContext2D;

export interface CardRef {
  /** Which card, so that moving to the next one is noticed. */
  key: string;
  bird?: FlockId;
  raider?: RaiderId;
  tool?: ToolId;
  /** The middle of it, across the stage. */
  x: number;
}

export type Detail =
  /** `until` is on the clock on the wall, in milliseconds: it closes by itself. */
  | { kind: "raider"; id: number; until: number }
  | { kind: "card"; card: CardRef; hover: boolean; until: number };

// ---- What to say ----

/** What to do about Slink, by what he has come with. */
const SLY: Record<RivalPlan, readonly Tip[]> = {
  bucket: [
    ["What is thrown has to break his bucket first."], ["Ziggy's quills go straight through it.", "ziggy"], ["Maggie pulls it off him.", "maggie"],
    ["A Pepper does not notice it.", "pepper"], ["A Shelly in his way does not notice it.", "shelly"], ["It wants three throwers in the lane."],
  ],
  edge: [["He goes over to a lane that throws less, once."], ["Have as many throwers there as here."]],
  spade: [
    ["He means to dig under the first chicken he meets."], ["Rusty's crow brings him up early.", "rusty"],
    ["A Shelly right behind her will be waiting.", "shelly"], ["A Tom right behind her stops him.", "tom"], ["Put somebody right behind her."],
  ],
  sack: [["After corn. Three cobs, and he is off home."], ["Pick yours up before he does."]],
  mask: [
    ["He changes lanes twice before he is done."], ["Keep a Pepper back until he has.", "pepper"], ["Rusty's crow is heard in three lanes.", "rusty"],
    ["Have something that throws in every lane."],
  ],
};
/** The same as he is just now, once some of it is behind him. */
function slyLines(g: Game, r: Raider, hand: readonly FlockId[]): string[] {
  const plan = planOf(g, r);
  const still = r.grand !== undefined;
  if (r.under) return ["Nothing thrown can reach him down there.", ...(hand.includes("rusty") ? ["Rusty's crow brings him up."] : [])];
  if (still && plan === "sack")
    return goesLeft(r) > 0 ? ["After corn, and in no hurry to go home with it.", "Pick yours up before he does."] : ["His sack is full. Beat him, and it is all yours again."];
  if (r.loot > 0 && !still) return [`He has ${r.loot} of your corn in there.`, "Beat him before he is home, and it is yours again."];
  if (plan === "bucket" && r.armor <= 0) return ["His bucket has gone. He is only a fox, if a tough one."];
  if ((plan === "edge" || plan === "mask") && goesLeft(r) <= 0) return ["He has changed lanes, and will not again."];
  if (plan === "spade" && goesLeft(r) <= 0) return ["He has had his go with the spade."];
  const to = plan === "edge" ? slinksTo(g, r) : null;
  const [first, ...rest] = SLY[plan];
  const next = rest.find(([, ...needs]) => needs.some((k) => hand.includes(k))) ?? rest.find((t) => t.length === 1)!;
  return [to === null ? first[0] : `He has his eye on ${laneName(to)}.`, next[0]];
}

/** The same for a mark. The first is for anyone. */
const MARKED: Record<MarkId, readonly Tip[]> = {
  padded: [
    ["What is thrown at it does half as much."], ["Ziggy's quills go through the padding.", "ziggy"], ["One of Duke's boots knocks it off.", "duke"],
    ["A Pepper does not notice it.", "pepper"], ["A Shelly in its way does not notice it.", "shelly"], ["Two throwers in the lane will do it."],
  ],
  quick: [["Half as fast again as the others."], ["Honey takes all of that off it.", "clover"], ["Tom holds it up.", "tom"], ["Put somebody in its way."]],
  stubborn: [["Nothing slows it, shoves it or turns it."], ["Tom still stops it.", "tom"], ["Pepper still blows it up.", "pepper"], ["One more thrower in the lane will do it."]],
  sneaky: [["It slips into the next lane, once."], ["Have something there that throws."], ["Fidget can go over to meet it.", "fidget"]],
  rowdy: [["Near it, the others take a third less harm."], ["Rusty's crow shuts it up.", "rusty"], ["Pepper gets it and those round it.", "pepper"], ["See it off first."]],
};

/** What to say about a marked raider's mark, as it is just now, and what it is worth. */
export function markLines(g: Game, r: Raider, hand: readonly FlockId[]): string[] {
  if (!r.mark) return [];
  const worth = `Worth ${bountyOf(g)} corn when it is seen off.`;
  if (r.spent) return [r.mark === "padded" ? "The padding is off it." : "It has changed lanes, and will not again.", worth];
  const to = sneaksTo(g, r);
  const [first, ...rest] = MARKED[r.mark];
  const next = rest.find(([, ...needs]) => needs.some((k) => hand.includes(k))) ?? rest[rest.length - 1];
  return [to === null ? first[0] : `Half way along, it slips into ${laneName(to)}.`, next[0], worth];
}

/** What a bird is for, where the almanac takes longer over it. */
const JOB: Record<FlockId, string> = {
  goldie: "Put her at the back, early, and often.",
  henrietta: "Throws at the nearest raider in her lane.",
  tom: "Stand him in front. Hawks cannot fly over him.",
  shelly: "Goes off under the first raider to step on her.",
  pepper: "Goes off at once, on every raider near her.",
  clover: "Raiders in honey walk and bite at half speed.",
  puddles: "Each stone skips on to a second raider. She floats.",
  pip: "Two eggs for every one of Henrietta's.",
  rusty: "Shoves raiders back in three lanes, moles and hawks too.",
  ziggy: "Goes through every raider in the lane, buckets and all.",
  duke: "Jolts everything near where it lands, moles too.",
  dot: "Lights her lane in fog. A clod brings down a hawk.",
  ember: "Keeps the eight squares round her warm in the cold.",
  flo: "Whoever is worst hurt in the squares round her.",
  maggie: `Pulls a bucket off every ${MAGGIE_EVERY} seconds, in three lanes.`,
  dolly: "Raiders on foot in the lanes beside come over to her.",
  olive: "Only at what is behind her, in her own lane.",
  fidget: `Tap her, then a square: she trots there. Then she rests ${TROT_REST} seconds.`,
  brolly: "In a flood, the eight squares round her stay dry.",
  minty: "In the heat, the eight squares round her stay cool.",
};
/** What she does about the sun, which is only worth the room on a night with some. */
const SUNNY: Partial<Record<FlockId, string>> = { brolly: "Her umbrella shades the square in front of her." };
/** And where there is a little more to it on most nights than there is on some. */
const FUSSED: Partial<Record<FlockId, string>> = { flo: "Whoever is worst hurt near her. Then bites do a third less." };
const MISSILE = { egg: "An egg", honey: "A pot of honey", quill: "A quill", boot: "A boot", stone: "A stone", clod: "A clod", nail: "A nail", olive: "An olive" } as const;

const secs = (s: number) => String(Math.round(s * 10) / 10);
const gap = (s: number) => (secs(s) === "1" ? "second" : `${secs(s)} seconds`);

/** What she throws or does, and how often, with her upgrade and any boons counted in. */
export function doesWhat(g: Game, k: FlockId): string {
  const m = modsFor(g, k);
  const t = THROWS[k];
  if (t) return `${k === "pip" ? "Two eggs" : MISSILE[t.kind]} every ${gap(t.every * m.pace)}, ${Math.round(t.dmg * m.dmg)} each.`;
  if (k === "goldie") return `${cobValue(g)} corn every ${Math.round(GOLDIE_EVERY * m.pace)} seconds.`;
  if (k === "shelly")
    return m.pace > 0 ? `Digs in for ${secs(SHELLY_DIG * m.pace)} seconds, then one blast of ${Math.round(BLAST * m.dmg)}.` : `Dug in at once. One blast of ${Math.round(BLAST * m.dmg)}.`;
  if (k === "pepper") return `One blast of ${Math.round(BLAST * m.dmg)}, ${secs(PEPPER_REACH + m.reach)} squares either way.`;
  if (k === "rusty") return `Crows every ${secs(RUSTY_EVERY * m.pace)} seconds, with raiders about.`;
  if (k === "ember") return `Singes raiders close to her, ${Math.round(SINGE * m.dmg)} a second.`;
  if (k === "flo") return `Mends ${Math.round(FLO_MEND * m.dmg)} health every ${gap(FLO_EVERY * m.pace)}.`;
  if (k === "dolly" && fusses(g.level)) return "Throws do half as much again to raiders staring at her.";
  if (k === "brolly") return `Shoves back whatever comes close, every ${gap(SNAP_EVERY * m.pace)}. ${Math.round(POKE * m.dmg)} each.`;
  if (k === "minty") return `A glass for raiders in her lane, one every ${gap(POUR_EVERY * m.pace)}. Each stops ${SIP} seconds.`;
  return "Throws nothing.";
}

/** The foxes' side of it: what each raider is good for, when it is the player who sends them. */
const ERRAND: Partial<Record<RaiderId, string>> = {
  fox: "Cheap. Anything that throws will stop one.",
  weasel: "Quick enough to get past one thrower.",
  bucket: "The bucket takes the eggs. Quills go through it.",
  hawk: "Flies over the first chicken, but not over Tom.",
  mole: "Under the whole lane, and up by the henhouse.",
  badger: "Takes a lot of eggs, and eats through anyone.",
  wolf: "Takes a whole yard's eggs. Honey and crowing only half work.",
  otter: "Quick down the pond, where only Puddles can stand.",
  toad: "Slow and stout. Swallows whoever is in front.",
  hedgehog: "Eggs hurt it less. Slow, but it gets there.",
  coat: "Not a fox at all. Once the coat goes there are rats, and they are quick.",
  newt: "Grows its tail back if it is let alone. Best where few throw.",
  stoat: "Quick, and white on the snow. Good behind somebody bigger.",
  sledge: "Quick with a sledge in front. Ice makes it quicker.",
  magpie: "Flies in for the keeper's corn, and brings it home to you.",
  raccoon: "Quick. Carries off a chicken, and the keeper is one short.",
  goat: "Butts whoever is in the way clean out of it.",
  reynard: "The old fox. Takes a lot of stopping, and costs like it.",
  slink: "Goes himself, once, with a trick of his own.",
};
const paceWord = (kind: RaiderId) => (RAIDERS[kind].speed >= 0.4 ? "Quick" : RAIDERS[kind].speed >= 0.2 ? "Steady" : "Slow");

// ---- What was tapped ----

/** How far off the grass something in the air is drawn. */
const aloft = (r: Raider) => (r.flying ? (r.kind === "hawk" ? 63 : 57) : hopHeight(r));
/** Half of the least there is to hit, for a thumb: about forty pixels on the smallest phone. */
const THUMB = 35;

/** The middle of a raider, as it is drawn. */
const middle = (g: Game, l: Layout, r: Raider) => turnedTo(endOf(l, r.row), {
  x: l.fx + r.x * l.cell + (r.fleeing ? -1 : 1) * (raiderLength(r.kind) / 2) * (l.cell / CELL),
  y: standY(endOf(l, r.row), r.row) + bendOf(g.level.terrain, r) * l.cell - (aloft(r) + (r.under ? 6 : raiderHeight(r.kind) / 2)) * (l.cell / CELL),
});

/** The raider under a point: the nearest, if there are several. Not one that is lost in the fog. */
export function raiderAt(g: Game, l: Layout, x: number, y: number): Raider | null {
  let best: Raider | null = null;
  let near = Infinity;
  // As much of the screen as ever, where the yard is drawn smaller.
  const thumb = THUMB * signsOf(l).z;
  for (const r of g.raiders) {
    if (r.hp <= 0 || r.x + 0.3 > fogAt(g, r.row)) continue;
    const at = middle(g, l, r);
    const dx = Math.max(0, Math.abs(x - at.x) - Math.max(0, raiderLength(r.kind) / 2 - thumb));
    const dy = Math.max(0, Math.abs(y - at.y) - Math.max(0, raiderHeight(r.kind) / 2 - thumb));
    if (dx > thumb + 4 || dy > thumb + 8) continue;
    const far = Math.hypot(x - at.x, y - at.y);
    if (far < near) {
      near = far;
      best = r;
    }
  }
  return best;
}

/** The card under a point, of whichever kind the night has. */
export function cardAt(g: Game, l: Layout, ui: Ui, x: number, y: number): CardRef | null {
  if (y > l.bar) return null;
  const c = beltCardAt(g, l, x, y);
  if (c) return { key: `belt ${c.id}`, bird: c.kind, x };
  const n = l.tools?.findIndex((r) => inRect(r, x, y, 2)) ?? -1;
  const tool = ui.tools?.[n];
  if (tool) return { key: tool, tool, x: l.tools![n].x + l.tools![n].w / 2 };
  const i = l.cards.findIndex((r) => inRect(r, x, y, 2));
  if (i < 0) return null;
  const at = l.cards[i].x + l.cards[i].w / 2;
  if (ui.pack) return ui.pack[i] ? { key: ui.pack[i], raider: ui.pack[i], x: at } : null;
  return ui.flock[i] ? { key: ui.flock[i], bird: ui.flock[i], x: at } : null;
}

// ---- The panel ----

const PAD = 16;
const TITLE = 27;
const LINE = 21;
const EDGE = 8;
/** It is made wider, up to this, to save a line running over. */
const WIDEST = 480;
const STEEL = "#7f8a93";
const SOFT = "#6b5544";

interface Content {
  key: string;
  /** The least it is wide. */
  w: number;
  title: string;
  side: string;
  /** Small things in a row under the title. The first may be a price. */
  facts: string[];
  price: number | null;
  lines: string[];
  /** A line with a star to it for each upgrade she has. */
  stars: string[];
  /** And one with a heart to it for her trait, or each of a chick's two. */
  hearts: string[];
  face: RaiderId | null;
  mark?: MarkId;
  act?: ActId;
  bars: { now: number; full: number; color: string; word: string }[];
}

function content(g: Game, ui: Ui, d: Detail): Content | null {
  const blank = { side: "", facts: [], price: null, stars: [], hearts: [], face: null, bars: [] };
  if (d.kind === "raider") {
    const r = g.raiders.find((o) => o.id === d.id);
    if (!r || r.hp <= 0) return null;
    const def = RAIDERS[r.kind];
    const hand = g.belt ? (Object.keys(g.level.eggs?.birds ?? g.level.belt?.deal ?? {}) as FlockId[]) : ui.flock;
    const lines = g.nests || (ui.pack && !g.sand) ? [ERRAND[r.kind] ?? ""] : r.kind === "slink" ? slyLines(g, r, hand) : isThief(g, r) ? thiefLines(hand) : dealWith(r, hand);
    if (r.kind === "bruin" && !r.half && g.barrow && lines.length > 1) lines[1] = "He draws a paw back first. Wheel her out from under it.";
    // Where the paths cross, what most wants knowing is where this one will come out.
    const end = endsIn(g.level.terrain, r);
    if (end !== r.row) lines.push(`Its path crosses into ${laneName(end)}.`);
    if (r.mark) {
      // Its mark is what wants knowing. What it is otherwise is worth a line for all but a fox.
      const [about] = lines;
      lines.splice(0, 2, ...markLines(g, r, hand), ...(r.kind === "fox" ? [] : [about]));
    }
    if (g.level.ends?.turns?.includes(r.kind)) lines.splice(1, 1, r.round ? "It has been round to this end already, and will not go again." : "Half beaten, it goes out and round to the other end.");
    if (gawpsAt(g, r)) lines.splice(r.mark ? lines.length : 1, 1, "It is staring at Dolly. Throws do half as much again.");
    const act = actLines(g, r, hand);
    if (act) lines.splice(0, lines.length, ...act);
    const hp = Math.ceil(r.hp);
    const armor = Math.ceil(r.armor);
    const bars = [{ now: hp, full: r.maxHp, color: LEAF, word: `Health ${hp}` }];
    // The bucket goes first, so it is the bar on top.
    if (armor > 0) bars.unshift({ now: armor, full: Math.max(r.kind === "slink" ? SLINK.bucket : def.armor, armor), color: STEEL, word: `Bucket ${armor}` });
    const title = r.with ? actTitle(g, r) : markedName(r.kind, r.mark);
    return {
      ...blank, key: `${r.id} ${hp} ${armor} ${title} ${lines.join()}`, w: 330, title, lines, face: r.kind, mark: r.mark, act: r.with?.lead ? r.with.act : undefined, bars,
    };
  }
  const { bird, raider, tool } = d.card;
  if (raider) {
    const def = RAIDERS[raider];
    const facts = [`Health ${def.hp}`, ...(def.armor ? [`Bucket ${def.armor}`] : [])];
    // In the sandbox the player is on both sides of it, and wants to know what to do about them.
    const lines = g.sand ? dealWith({ kind: raider, under: raider === "mole", flying: raider === "hawk", fleeing: false, loot: 0, windup: 0, shift: 0 }, ui.flock) : [ERRAND[raider] ?? ""];
    return { ...blank, key: `send ${raider}`, w: 380, title: def.name, side: paceWord(raider), price: g.sand ? null : sendPrice(g, raider) ?? null, facts, lines };
  }
  if (tool) {
    const { name, role, hp, lines } = TOOLS[tool];
    const facts = [...(g.sand ? [] : [leftWords(toolsLeft(g, tool))]), `Health ${hp}`];
    return { ...blank, key: `${tool} ${facts.join()}`, w: 410, title: name, side: role, price: g.sand ? null : toolPrice(g, tool), facts, lines: [...lines] };
  }
  if (!bird) return null;
  const def = FLOCK[bird];
  const stars = upgradesOf(g, bird).map((u) => `${u.name}: ${u.line}`);
  const trait = g.traits[bird], chick = g.chicks[bird];
  const hearts = [...(trait ? [trait] : []), ...(chick ? [{ id: chick.traits[1], grown: false }] : [])].map((t) => `${TRAITS[t.id].name}: ${TRAITS[t.id].line(bird, t.grown)}`);
  const price = g.belt ? null : costOf(g, bird);
  const facts = [g.belt ? "Free" : `Ready again in ${Math.round(rechargeOf(g, bird))} s`, `Health ${hpOf(g, bird)}`];
  // A small Maggie is slower with her magnet as well.
  const job = (g.ends && ENDS_TIP[bird]) || (g.heat && SUNNY[bird]) || (fusses(g.level) && FUSSED[bird]) || JOB[bird];
  const lines = [doesWhat(g, bird), job.replace(`every ${MAGGIE_EVERY} seconds`, `every ${secs(MAGGIE_EVERY * modsFor(g, bird).pace)} seconds`)];
  return {
    ...blank, key: `${bird} ${price} ${facts.join()} ${lines.join()} ${stars.join()} ${hearts.join()} ${chick?.name}`, w: 410,
    title: chick ? chickName(chick) : def.name, side: chick ? chickIs(bird, chick.size) : def.role, price, facts, lines, stars, hearts,
  };
}

const leftWords = (n: number) => (n > 0 ? `${n} left tonight` : "No more tonight");

/** Breaks a line to fit. */
function wrap(pen: Ctx, s: string, w: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of s.split(" ")) {
    const more = line ? `${line} ${word}` : word;
    if (line && pen.measureText(more).width > w) {
      out.push(line);
      line = word;
    } else line = more;
  }
  return line ? [...out, line] : out;
}

export class DetailView {
  private picture = new Kept();
  private w = 0;
  private h = 0;
  /** Which raider it is about, and where the panel was put: it stays there to be read, and moves only when its raider walks out from under it. */
  private about = -1;
  private x = 0;

  /** `k` is pixels to a unit. */
  draw(ctx: Ctx, g: Game, l: Layout, ui: Ui, k: number) {
    const d = ui.detail!;
    const c = content(g, ui, d);
    if (!c) return;
    if (this.picture.stale(c.key, l, k)) this.paint(c, k);
    const { w, h } = this;
    const most = l.sw - EDGE - w;
    let tip: number;
    let y: number;
    let under = true;
    if (d.kind === "card") {
      this.about = -1;
      tip = d.card.x * (l.cell / CELL);
      this.x = Math.max(EDGE, Math.min(most, tip - w / 2));
      y = BAR_H + 14;
    } else {
      const r = g.raiders.find((o) => o.id === d.id)!;
      tip = middle(g, l, r).x;
      if (this.about !== d.id) this.x = tip - w / 2;
      this.about = d.id;
      this.x = Math.max(EDGE, Math.min(most, Math.max(tip - w + 34, Math.min(tip - 34, this.x))));
      const end = endOf(l, r.row);
      const above = standY(end, r.row) - (aloft(r) + raiderHeight(r.kind)) * (l.cell / CELL) - 26 - h;
      // Under it in the top lanes, where there is no room above, and never over its own lane.
      under = downYard(r.row) < ROWS - 2 && above < BAR_H + 40;
      y = under ? end.fy + (r.row + 1) * l.cell + 14 : Math.max(BAR_H + 6, above);
    }
    const x = Math.round(this.x * k) / k;
    y = Math.round(y * k) / k;
    const tx = Math.max(x + 26, Math.min(x + w - 26, tip));
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    const edge = under ? y + 2 : y + h - 2;
    ctx.moveTo(tx - 13, edge);
    ctx.lineTo(tx, edge + (under ? -15 : 15));
    ctx.lineTo(tx + 13, edge);
    ctx.closePath();
    ctx.fill();
    this.picture.show(ctx, Math.round(x * k), Math.round(y * k));
  }

  private paint(c: Content, k: number) {
    const { pen } = this.picture;
    const left = c.face ? 60 : 0;
    pen.font = fontOf(500, LINE);
    const w = (this.w = Math.min(WIDEST, Math.max(c.w, ...c.lines.map((s) => Math.ceil(pen.measureText(s).width) + PAD * 2 + 2))));
    const inner = w - PAD * 2;
    const lines = c.lines.flatMap((s) => wrap(pen, s, inner));
    const stars = [...c.stars, ...c.hearts].map((s) => wrap(pen, s, inner - 26));
    const starred = stars.reduce((n, s) => n + s.length * 26, 0);
    const head = c.face ? 38 + c.bars.length * 21 : 40;
    const facts = c.facts.length ? 30 : 0;
    this.h = PAD - 4 + head + facts + lines.length * 26 + (starred ? starred + 8 : 0) + 10;
    // The five below are the shadow.
    this.picture.wipe(w * k, (this.h + 5) * k, k);
    fillRound(pen, 0, 5, w, this.h, 18, "rgba(20,8,2,0.3)");
    fillRound(pen, 0, 0, w, this.h, 18, CREAM);

    let y = PAD - 4;
    if (c.face) {
      pen.save();
      pen.translate(PAD + 23, PAD + 24);
      pen.scale(1.2, 1.2);
      face(pen, c.face, 0, 0, c.mark, c.act);
      pen.restore();
    }
    text(pen, c.title, PAD + left, y + 25, TITLE, INK, "left", 700, 0);
    if (c.side) text(pen, c.side, w - PAD, y + 24, LINE, BARN, "right", 600, 0);
    c.bars.forEach((b, i) => {
      const by = y + 38 + i * 21;
      const long = inner - left - 118;
      fillRound(pen, PAD + left, by, long, 11, 5.5, CREAM_DEEP);
      fillRound(pen, PAD + left, by, Math.max(11, long * Math.min(1, b.now / b.full)), 11, 5.5, b.color);
      text(pen, b.word, w - PAD, by + 12, 19, INK, "right", 600, 0);
    });
    y += head;
    if (facts) {
      let x = PAD;
      const say = (s: string) => {
        text(pen, s, x, y + 18, LINE, SOFT, "left", 600, 0);
        x += pen.measureText(s).width + 20;
      };
      if (c.price !== null) {
        drawCorn(pen, x + 9, y + 11, 11);
        x += 25;
        say(String(c.price));
      }
      c.facts.forEach(say);
      y += facts;
    }
    for (const s of lines) {
      text(pen, s, PAD, y + 18, LINE, INK, "left", 500, 0);
      y += 26;
    }
    if (starred) y += 6;
    for (const [i, star] of stars.entries()) {
      if (i < c.stars.length) drawStar(pen, PAD + 9, y + 12, 9, STRAW_DEEP);
      else drawHeart(pen, PAD + 9, y + 12, 8, BARN);
      for (const s of star) {
        text(pen, s, PAD + 26, y + 18, LINE, INK, "left", 500, 0);
        y += 26;
      }
    }
  }
}
