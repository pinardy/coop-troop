import {
  FLOCK, HZ, RAIDERS, ROWS, THROWS, gotIn, henLeft, isLight, keptBales, laneName, lullLeft, throwsAhead, type Game, type RaiderId, type RivalPlan,
} from "../../game";
import type { Ui } from "../../render/scene";

// What is said to whoever leads the raid: under the tray while it goes on, to a screen reader, and on the sheet after it.

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
export const clockOf = (seconds: number) => clock(Math.ceil(seconds));
const called = (kind: RaiderId) => (["slink", "reynard"].includes(kind) ? RAIDERS[kind].name : `the ${RAIDERS[kind].name.toLowerCase()}`);

const big = (s: string) => s[0].toUpperCase() + s.slice(1);

/** What Slink does when he goes himself. */
export const SLINK_GOES: Record<RivalPlan, string> = {
  bucket: "He has a bucket on, and it is a good one.",
  edge: "He creeps along the hedge, and may slip over to a lane with fewer in it.",
  spade: "He has a spade, and will dig under one chicken.",
  sack: "He has a sack. Corn that is lying about goes home in it, to you.",
  mask: "He has a chicken mask, and changes lanes twice where nobody expects it.",
};

/** The line under the tray. */
export function leadHint(g: Game, ui: Ui): string {
  if (g.status !== "playing") return "";
  if (isLight(g)) return "Dawn. It is up to whoever is still out there.";
  if (ui.sending) return ui.keys ? `Up and down for a lane, and Space to send ${called(ui.sending)}.` : `Tap a lane to send ${called(ui.sending)} down it.`;
  if (lullLeft(g) > 0) return `Nobody goes for another ${Math.ceil(lullLeft(g))} seconds. Your corn is coming in.`;
  return g.lead!.sent ? "" : "Pick a raider, then a lane. One gets in where the bale has gone.";
}

/** Whoever in a lane can do anything about a raider coming down it. */
const holds = (g: Game, row: number) => g.birds.filter((b) => b.row === row && throwsAhead(b.kind));
/** The lane with the least in it, going by what they throw. */
function weakest(g: Game): number {
  const force = (row: number) => holds(g, row).reduce((n, b) => n + THROWS[b.kind]!.dmg / THROWS[b.kind]!.every, 0);
  return Array.from({ length: ROWS }, (_, row) => row).reduce((a, b) => (force(b) < force(a) ? b : a));
}

/** The yard for a screen reader: what there is to spend, and what stands in each lane. */
export function leadSay(g: Game): string {
  if (g.status !== "playing") return "";
  const lanes = g.bales.map((bale, row) => {
    const names = [...new Set(g.birds.filter((b) => b.row === row).map((b) => b.kind))].map((k) => {
      const n = g.birds.filter((b) => b.row === row && b.kind === k).length;
      return `${FLOCK[k].name}${n > 1 ? ` times ${n}` : ""}`;
    });
    return `${big(laneName(row))}: ${names.join(", ") || "nobody"}, ${bale.state === "ready" ? "bale there" : "no bale"}.`;
  });
  return `You have ${g.lead!.corn} corn. ${isLight(g) ? "It is dawn." : `Dawn in ${clockOf(g.level.lead!.dawn - g.tick / HZ)}.`} ${lanes.join(" ")} `
    + "Numbers pick a raider, up and down pick a lane, Space sends.";
}

/** Corn that should have been spent. */
const UNSPENT = 250;

/** The one thing most worth doing about it the next time. It goes by how the yard was left. */
export function leadTip(g: Game): string {
  const { sent, corn } = g.lead!;
  if (!sent) return "You sent nobody. The corn comes in by itself, and at dawn it is no use to anyone.";
  if (corn >= UNSPENT) return `You had ${corn} corn left at dawn. Send them while it is still dark.`;
  const gone = g.level.lead!.gone ?? [];
  const opened = g.bales.findIndex((b, row) => b.state === "gone" && !gone.includes(row));
  if (opened >= 0) return `The bale in ${laneName(opened)} had gone, and the next one down there would have been in. Follow it up at once.`;
  if (g.birds.some((b) => b.kind === "rusty") && g.level.lead!.pack.mole) return "Rusty has moles and hawks out of his own lane and the ones beside it. Send them down one he cannot hear.";
  if (henLeft(g) === 0) return `The keeper had run out of chickens. Save up for one big push once they have run short, down ${laneName(weakest(g))}.`;
  const thrower = g.birds.find((b) => throwsAhead(b.kind))?.kind;
  if (thrower && Array.from({ length: ROWS }, (_, row) => row).every((row) => holds(g, row).length)) {
    return `Every lane had somebody throwing by dawn. Save up and send three or four down one lane together. ${big(laneName(weakest(g)))} had least in it.`;
  }
  return "One at a time they are only target practice. Send three or four together, somebody stout in front.";
}

/** How it ended. */
export function leadOver(g: Game): { head: string; line: string } {
  const { sent } = g.lead!;
  if (gotIn(g)) {
    const kind = g.lostTo ?? "fox";
    const left = Math.max(0, g.level.lead!.dawn - g.tick / HZ);
    const who = kind === "slink" ? "Slink got in himself" : `Your ${RAIDERS[kind].name.toLowerCase()} got in`;
    return { head: "Into the henhouse", line: `${who}, down ${laneName(g.lostRow)}, ${left ? `with ${clock(left)} of the night to go` : "just after dawn"}.` };
  }
  const bales = keptBales(g);
  const all = sent === 1 ? "the one raider" : sent === 2 ? "both raiders" : `all ${sent} raiders`;
  return { head: "Home hungry", line: sent ? `The keeper saw off ${all} you sent, with ${bales} of the ${ROWS} bales still standing.` : "Nobody left the den, and everybody got up." };
}
