import {
  DAY_NAMES, FLOCK, FLOCK_ORDER, GOLDIE_OFF, ROWS, WEEK_NAME, WEEK_NIGHTS, dayOf, his, isAsleep, nightsOn, nightsWorked, type FlockId, type Level, type Week,
} from "../../game";
import { weekBeats, type Save } from "../save/save";

// What is said of a busy week, on the page where a night's cards are picked and on the sheets before and after it.

const names = (birds: readonly FlockId[]) => birds.map((k) => FLOCK[k].name).join(", ").replace(/, ([^,]*)$/, " and $1");
const many = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const NUMBERS = ["No nights", "One night", "Two nights", "Three nights", "Four nights", "Five nights", "Six nights", "All seven nights"] as const;

/** The day after the one a week has got to, or "" if there is none. */
const tomorrow = ({ held }: Week) => DAY_NAMES[held + 1] ?? "";

/** How she is, in a word or two on her card, and at more length for a reader of the screen. `on` is that she is picked for tonight. */
export function tiredWords(w: Week, k: FlockId, on: boolean): { short: string; long: string } {
  const next = tomorrow(w);
  const [he, him] = his(k) ? ["He", "him"] : ["She", "her"];
  if (isAsleep(w, k)) return { short: "Asleep", long: `Asleep, after two nights running.${next && ` Back on ${next}.`}` };
  if (!nightsOn(w, k)) return { short: "Fresh", long: "Fresh." };
  // The last night of the week is nothing to save anybody for.
  if (!next) return { short: "Worked last night", long: `${he} worked last night.` };
  return on
    ? { short: `Off ${next.slice(0, 3)}`, long: `${he} worked last night, so tonight means ${next} off.` }
    : { short: "Tiring", long: `${he} worked last night. There is one more night in ${him}.` };
}

/** How far the other of two has got with picking. */
export const palWords = ({ pal, theirs, palReady }: { pal: string; theirs: readonly FlockId[]; palReady: boolean }) =>
  (palReady ? `${pal} is ready.` : theirs.length ? `${pal} has picked ${theirs.length}.` : `${pal} is choosing.`);

/** The line under the cards: how it works to begin with, and after that who is asleep and why. */
export function restWords(w: Week, flock: readonly FlockId[], best: Save["week"], two = false): string {
  const out = flock.filter((k) => isAsleep(w, k));
  if (out.length) return `Asleep after two nights running: ${names(out)}.${tomorrow(w) && ` Back on ${tomorrow(w)}.`}`;
  if (w.held) return "Nobody is asleep tonight. Anyone tiring has one more night in her, and then sleeps through the next.";
  if (two) return "One flock between you, and four each a night. Whoever works two nights running sleeps through the next, whoever had her. The first night lost ends the week.";
  return `Whoever works two nights running sleeps through the next. The first night lost ends the week.${best.nights ? ` ${bestWeek(best)}.` : ""}`;
}
export const bestWeek = ({ nights, bales }: Save["week"]) => `Best: ${nights === WEEK_NIGHTS ? "all seven nights" : many(nights, "night")}, ${many(bales, "bale")}`;

/** What there is in place of Goldie, on a night she is not coming. */
export const goldieOff = `No Goldie: ${GOLDIE_OFF.corn} more corn to start with, and it falls twice as often.`;

const GROUND = { day: "Afternoon", dusk: "Dusk", night: "Night" } as const;
/** The hour, and what the ground is like. */
export const nightGround = ({ time, terrain, storm }: Level) =>
  [GROUND[time], terrain?.pond && "A flooded lane", storm ? "Rain" : terrain?.mud && "Mud", terrain?.fog !== undefined && "Fog"].filter(Boolean).join(" · ");

// ---- The sheets after a night ----

export function weekHeld(w: Week, bales: number, best?: Save["week"]): string {
  const kept = w.bales + bales, held = w.held + 1;
  if (held < WEEK_NIGHTS) return `${kept} of ${held * ROWS} bales kept so far. ${DAY_NAMES[held]} next, with a clear yard and whoever is awake.`;
  return `${kept} of ${held * ROWS} bales kept. ${weekBeats(held, kept, best) ? "That is your best week yet." : `Your best is ${best!.bales}.`}`;
}

export const weekLost = (w: Week, best: number) => ({
  eyebrow: `${WEEK_NAME}: ${dayOf(w)}`,
  head: `${NUMBERS[w.held]} held`,
  line: best > w.held ? `Your best is ${best}.` : w.held ? `${many(w.bales, "bale")} kept. You have never got further.` : "The week ends at the first night lost, and that was the first.",
});

/** Who did the most of a week that has been held, tonight included, and who was left to sleep through it. */
export function weekWork(w: Week): string {
  const all = { ...w, hands: [...w.hands, w.tonight ?? []] };
  const worked = (k: FlockId) => nightsWorked(all, k);
  const out = FLOCK_ORDER.filter((k) => worked(k));
  const most = Math.max(...out.map(worked));
  const hard = out.filter((k) => worked(k) === most);
  const nights = NUMBERS[most].toLowerCase();
  if (hard.length > 3) return `${out.length} chickens took turns, and nobody did more than ${nights}.`;
  return `${names(hard)} worked ${nights}${hard.length > 1 ? " each" : ""}, more than anybody. ${out.length} took turns in all.`;
}
