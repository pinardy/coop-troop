import type { ReactNode } from "react";
import { ACTS, LEAD_YARDS, actsOf, leadPack, type Level, type SetId } from "../../game";
import type { IconName } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import type { Save } from "../save/save";

// What there is to say about each of the sets of nights: on its card, and on the page behind it.

interface SetWords {
  icon: IconName;
  /** On the card, and over and under the nights on the page. */
  line: string;
  intro: string;
  foot?: string;
  /** What one of them is called, and how it is said that it has been done or has not. */
  one: string;
  done: string;
  not: string;
  /** Pictures for a card on the page, if it has any. */
  faces?(level: Level, i: number): ReactNode;
  /** Whether it may be played yet. All of them may, if this is not here. */
  open?(save: Save, level: Level): boolean;
}

/** Whoever a yard has to send that the ones before it had not. */
function newToSend(level: Level, i: number) {
  const before = new Set(LEAD_YARDS.slice(0, i).flatMap((o) => leadPack(o.lead!)));
  return leadPack(level.lead!).filter((k) => !before.has(k)).slice(0, 4).map((k) => <Portrait key={k} raider={k} size={26} />);
}

export const SET_PAGES: Readonly<Record<SetId, SetWords>> = {
  led: {
    icon: "raiders", line: "You lead the raid, in seven yards.", one: "Yard", done: "Raided", not: "Not raided yet", faces: newToSend,
    intro: "You lead the raid, and somebody else keeps the yard. Send raiders down the lanes and get one into the henhouse before dawn. Play them in any order.",
    foot: "They get harder as they go on. The keeper is no cheat: it pays for its chickens, and has no more of them than it says, give or take a Pepper.",
  },
  cart: { icon: "way", line: "The henhouse is on a cart.", one: "Night", done: "Held", not: "Not held yet", intro: "The henhouse is on a cart, and the yard goes by underneath." },
  gang: {
    icon: "raiders", line: "They have talked it over first.", one: "Night", done: "Held", not: "Not held yet",
    intro: "Raiders who come at a yard in pairs. Each pair has a way of being broken up, and that does more than throwing harder.",
    foot: "Before a night, tap a pair to see how they go about it and who is good against them.",
    faces: (level) => actsOf(level).map((act, _, all) => <Portrait key={act} raider={ACTS[act].lead} act={act} size={all.length > 1 ? 26 : 36} />),
  },
  hers: { icon: "flock", line: "One for each of the flock.", one: "Night", done: "Held", not: "Not held yet", intro: "A short night for each of the flock." },
};
