import { RUN_STEP, RUN_TOLD, canCallEarly, earlyBonus, nextWave, runMore, runOf, sideWords, type Game, type RunEnds } from "../../game";
import { store, stored } from "../save/store";
import type { LiveYard } from "./hand";

// What is said about sending waves early in a row: under the tray as it happens, to a screen reader, and on the sheets.

/** How long it stays under the tray, in milliseconds: that there is such a thing as a run, and that one is over. */
const LESSON = 5500;
const NEWS = 3600;
/** Where it is kept that a run has been made once. It is about the player and no part of a save: without it they are only told again. */
const RUN_LEARNT = "coop-troop/run";

const OVER: Record<RunEnds, string> = {
  bale: "A bale is gone. The run is over.",
  came: "Nobody sent for that one. The run is over.",
  slow: "That was hardly early. The run is over.",
};

const lesson = `Send the next early too: it pays ${RUN_STEP} more. A spent bale ends it.`;

/** Says whatever there is to say of what has just happened, before the list of that is cleared. That a run has grown is there to be seen, so it is only for a screen reader. */
export function tellRun(yard: LiveYard, now: number) {
  const { g } = yard;
  if (!g.run) return;
  const say = (text: string, ms: number, seen = true) => {
    yard.runSaid = { text, until: now + ms };
    if (seen) yard.note = yard.runSaid;
  };
  const over = g.events.find((e) => e.type === "runOver");
  if (over) return say(OVER[over.why], NEWS);
  const { n } = runOf(g) ?? { n: 0 };
  if (!n || !g.events.some((e) => e.type === "early")) return;
  if (n > 1) {
    say(`${n} waves in a row sent early.`, NEWS, false);
    store(RUN_LEARNT, "1");
  } else if (stored(RUN_LEARNT) === null && g.wave + 1 < g.plan.length) say(lesson, LESSON);
}

/** The button that sends the next wave, in words. */
export function sendWords(g: Game): string {
  if (g.status !== "playing" || !nextWave(g)) return "";
  const n = runOf(g)?.n ?? 0;
  const run = `${n > 1 ? ` ${n} in a row so far.` : ""}${g.ends ? ` ${sideWords(g)}` : ""}`;
  if (!canCallEarly(g)) return `They are on their way.${run}`;
  if (g.belt) return "Space sends for the next wave, and one more card.";
  const [all, more] = [earlyBonus(g), runMore(g)];
  return `Space sends for the next wave${all ? `, for ${all} corn` : ""}${more ? `, ${more} of it for the run` : ""}.${run}`;
}

/** The best run of a night that was held, if it was one to tell of. */
export const bestRun = (g: Game): string => ((g.run?.best ?? 0) >= RUN_TOLD ? `${g.run!.best} waves in a row sent early, for ${g.run!.paid} corn more.` : "");
