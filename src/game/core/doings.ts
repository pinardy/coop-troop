import type { Bird, Doings, FlockId, Game, Raider, Shot } from "./types";
import { NOWHERE, fogFrom } from "./grid";
import { fogOf } from "../nights/vane";
import { isMoonlit } from "../nights/weather";
import { CLOSE } from "./numbers";

// Who did what. Every chicken carries a count of the damage she has done and the corn she has brought in, and the
// tally has the same for each kind, which goes on counting those who have been eaten or sent home. For the few whose
// work is neither there is one number more. Nothing in the yard ever looks at any of it, so it changes nothing.

/** Whoever something is put down to: a bird, or what is remembered of one who may have gone. */
export type Doer = Pick<Bird, "id" | "kind">;

export const noDoings = (): Doings => ({ dealt: 0, earned: 0, helped: 0 });
const kindly = (g: Game, kind: FlockId) => (g.tally.did[kind] ??= { ...noDoings(), n: 0, spent: 0 });

/** Puts something down to a bird, and to her kind. With nobody to put it down to, or nothing to put, it does nothing. */
export function credit(g: Game, by: Doer | undefined, what: keyof Doings, n = 1) {
  if (!by || !(n > 0)) return;
  kindly(g, by.kind)[what] += n;
  // A Fidget on her way somewhere still has eggs in the air, and whoever is out at the dens has her beak.
  const b = g.birds.find((o) => o.id === by.id) ?? (g.trots?.find((t) => t.bird.id === by.id) ?? g.siege?.out.find((s) => s.bird.id === by.id))?.bird;
  if (b) b.did[what] += n;
}

/** What a blow takes off a raider and its bucket, which is never more than there was. */
export const takenOff = (r: Raider, dmg: number, through: boolean) => (r.hp > 0 ? Math.min(dmg, r.hp + (through ? 0 : r.armor)) : 0);

/** Who a shot is put down to. */
export const throwerOf = (s: Shot): Doer | undefined => (s.from !== undefined && s.thrower ? { id: s.from, kind: s.thrower } : undefined);

/** One more of a kind has come, and corn has been spent on one. */
export const cameOut = (g: Game, kind: FlockId) => void kindly(g, kind).n++;
export const spentOn = (g: Game, kind: FlockId, corn: number) => void (kindly(g, kind).spent += corn);

/** She was never here, so neither was anything she did. */
export function forget(g: Game, b: Bird) {
  const all = kindly(g, b.kind);
  if (--all.n <= 0) return void delete g.tally.did[b.kind];
  all.spent -= b.paid;
  for (const what of ["dealt", "earned", "helped"] as const) all[what] = Math.max(0, all[what] - b.did[what]);
}

/** The Dot whose lantern a thrower has to thank for seeing what she is aiming at, if it is one that has done it. */
export function litBy(g: Game, b: Bird, aim: Raider): Bird | undefined {
  const from = fogOf(g);
  if (from >= NOWHERE || isMoonlit(g) || g.clear[aim.row] > 0 || aim.x <= Math.max(from, b.col + 0.5 + CLOSE)) return undefined;
  return g.birds.find((o) => o.kind === "dot" && o !== b && Math.abs(o.row - aim.row) <= (o.rank === 2 ? 1 : 0));
}

// ---- In words ----

const count = (n: number) => Math.round(n).toLocaleString("en-GB");
const some = (n: number, one: string, more: string) => `${count(n)} ${n === 1 ? one : more}`;
/** What the one number more is of. Dot's is throws made by her light, or, with no fog to light, those she has brought down. */
function helpWords(g: Game, kind: FlockId, n: number): string {
  switch (kind) {
    case "tom": return some(n, "bite taken", "bites taken");
    case "rusty": return some(n, "shove", "shoves");
    case "clover": return `slowed ${count(n)}`;
    case "dot": return fogFrom(g.level) < NOWHERE ? some(n, "throw lit", "throws lit") : `${count(n)} brought down`;
    case "ember": return some(n, "throw kept warm", "throws kept warm");
    case "flo": return `mended ${count(n)}`;
    case "maggie": return some(n, "bucket pulled off", "buckets pulled off");
    case "dolly": return `drew ${count(n)} over`;
    case "fidget": return some(n, "trot", "trots");
    case "brolly": return some(n, "throw kept dry", "throws kept dry");
    case "minty": return some(n, "glass poured", "glasses poured");
    default: return "";
  }
}

/** What a bird, or a whole kind of them, has to show for herself: "1,240 damage, slowed 8". Empty if there is nothing yet. */
export function doingWords(g: Game, kind: FlockId, d: Doings): string {
  const out: string[] = [];
  // Tom is there to be bitten, and what his thorns do comes second. With the rest it is the other way about.
  if (d.dealt >= 0.5) out.push(`${count(d.dealt)} damage`);
  if (d.earned > 0) out.push(`${count(d.earned)} corn`);
  if (d.helped > 0) out[kind === "tom" ? "unshift" : "push"](helpWords(g, kind, d.helped));
  return out.join(", ");
}

/** One kind of chicken, as the sheet about the flock has her. */
export interface Worked {
  kind: FlockId;
  n: number;
  words: string;
  /** Which of the two her bar shows, and what share it is of all the damage the flock did, or of all the corn picked up. */
  of: "damage" | "corn";
  share: number;
  /** What came of each corn spent on her, or null if none was, or if her work cannot be counted so. */
  perCorn: number | null;
}

/** Everyone who has been out tonight, whoever has done the biggest share of something first. */
export function whoWorked(g: Game): Worked[] {
  // On the foxes' turn they are not the player's chickens.
  if (g.nests) return [];
  const all = Object.entries(g.tally.did) as [FlockId, Doings & { n: number; spent: number }][];
  const dealt = all.reduce((sum, [, d]) => sum + d.dealt, 0);
  return all.map(([kind, d]): Worked => {
    const damage = dealt ? d.dealt / dealt : 0;
    const corn = g.tally.corn ? d.earned / g.tally.corn : 0;
    const of = corn > damage ? "corn" : "damage";
    const did = of === "corn" ? d.earned : d.dealt;
    return { kind, n: d.n, words: doingWords(g, kind, d), of, share: Math.max(damage, corn), perCorn: d.spent > 0 && did >= 0.5 ? did / d.spent : null };
  }).sort((a, b) => b.share - a.share);
}

/** Too late for this bird: she has been bitten, promoted or given a golden cob, or has done the one big thing she does. */
export function spoil(g: Game, id: number) {
  if (g.put[0]?.id === id) g.put[0] = null;
  if (g.put[1]?.id === id) g.put[1] = null;
}
