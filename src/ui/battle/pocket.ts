import {
  AIRS, AIR_ORDER, POCKETS, airOf, meets, pocketLeft, toWin, whyNotPocket, whyNotTreat, type Act, type AirId, type NoPocket, type PocketId, type Raider,
} from "../../game";
import { CELL, inRect, type Layout } from "../../render/layout";
import { laneAt } from "../../render/yard/dog";
import { airBoardAt, notThis } from "../../render/yard/vane";
import { pointTo, treatAt } from "../../render/yard/won";
import { play } from "../../audio/sounds";
import type { LiveYard } from "./hand";
import { treatNo, treatWords } from "./treats";

// What is in the pocket, in the hand. It takes two taps in two places, so that nobody spends one by brushing against it:
// the button takes it in hand, and a lane uses it. The button again, Escape or a tap off the grass puts it back.
// For a weathervane three boards come up in the place of the lanes, and a tap anywhere but on one of them puts it back.

interface Tools {
  does(a: Act): boolean;
  tell(text: string, ms?: number): void;
  dropAll(): void;
  /** It has been used, so it comes off the shelf. */
  onUsed(id: PocketId): void;
}

const NOT_NOW: Partial<Record<NoPocket, string>> = {
  last: "This is the last raid. There is no other to hold back.",
  sent: "They have been sent for, and are on their way.",
};
/** Why it stays in the pocket, for each of the things it might be. */
export function pocketNo(id: PocketId, why: NoPocket, who?: Raider): string {
  if (id === "treats") return treatNo(why, who);
  if (id === "vane") return why === "nobody" ? "Nobody is about yet. Keep the weathervane." : "";
  if (why === "nobody") return id === "firework" ? "Nobody is there yet. Keep the firework." : "Nobody is about yet. Keep the flour.";
  if (why === "early") return id === "bell" ? "Nobody has come yet. Keep the bell." : "Nobody is tired yet. Keep the lollies.";
  return NOT_NOW[why] ?? "";
}

/** The line under the tray while it is in hand. */
export const pocketHint = (id: PocketId): string => ({
  firework: "Tap a lane to send the firework down it.",
  bell: "Tap the grass to ring the bell. The next raid will be late.",
  lolly: "Tap the grass to hand the lollies round.",
  flour: "Tap the grass to throw the flour over everybody.",
  vane: "Pick the weather. It clears up by itself.",
  treats: "Tap a raider with a ring round it to give it a treat.",
})[id];

export function pocketHand(yard: LiveYard, { does, tell, dropAll, onUsed }: Tools) {
  const no = (why: NoPocket, who?: Raider) => {
    tell(pocketNo(yard.g.pocket!.id, why, who), 2800);
    play("guard");
  };
  /** Takes it in hand, or puts it back. When it is no use just now it stays where it is, and it says why. */
  const take = () => {
    const { g, ui } = yard;
    if (!pocketLeft(g.pocket)) return;
    const on = !ui.pocketing;
    const why = on ? whyNotPocket(g) : "";
    if (why) return no(why);
    dropAll();
    ui.pocketing = on;
    ui.air = null;
    if (on) yard.note.until = 0;
    play("tap");
  };
  /** Gives a treat to whoever is pointed at. If they will not have it, it stays in hand. */
  const treat = () => {
    const { g, ui, layout } = yard;
    const { row, r } = treatAt(g, layout, ui);
    const why = whyNotTreat(g, row, r?.id);
    if (why) return no(why, r);
    ui.pocketing = false;
    const { paid, used } = g.pocket!;
    if (!does({ k: "pocket", row, id: r!.id })) return;
    said(treatWords(g, r!.kind));
    if (!paid && !used) onUsed("treats");
  };
  /** In the line under the tray, and read out. */
  const said = (text: string) => {
    tell(text, 4200);
    yard.runSaid = { text, until: performance.now() + 4200 };
  };
  /** Points at somebody with the keys, and says who it is. */
  const mean = (r: Raider | undefined) => {
    if (!r) return;
    const at = pointTo(yard.g, yard.layout, r);
    Object.assign(yard.ui, { pointer: at, treating: { id: r.id, at } });
    yard.runSaid = { text: treatWords(yard.g, r.kind), until: performance.now() + 4200 };
  };
  /** The next one along who would have one, that way. */
  const along = (way: 1 | -1) => {
    const { g, ui, layout } = yard;
    const { row, r } = treatAt(g, layout, ui);
    const all = toWin(g, row).sort((a, b) => a.x - b.x);
    mean(all[Math.max(0, Math.min(all.length - 1, r && all.includes(r) ? all.indexOf(r) + way : 0))]);
  };
  /** Uses it, down a lane if it is a firework. If there is nobody there it stays in hand. */
  const use = (row: number) => {
    const { g, ui } = yard;
    const { id, paid, used } = g.pocket!;
    if (id === "treats") return treat();
    const lane = id === "firework" ? row : undefined;
    const why = whyNotPocket(g, lane);
    if (why) return no(why);
    ui.pocketing = false;
    if (!does({ k: "pocket", row: lane })) return;
    if (id === "bell") tell("Supper time. The next raid will be late.", 3200);
    // It is off the shelf from the first go, however many there are in it.
    if (!paid && !used) onUsed(id);
  };
  /** Turns the vane to one of the three. One that is not to be had stays in hand, and it says why. */
  const turn = (to: AirId) => {
    const { g, ui } = yard;
    const { paid, used } = g.pocket!;
    const why = whyNotPocket(g, undefined, to);
    if (notThis(g, to)) {
      tell(notThis(g, to), 2800);
      return play("guard");
    }
    if (why) return no(why);
    const news = meets(g, to);
    ui.pocketing = false;
    if (!does({ k: "pocket", to })) return;
    if (news) tell(news, 4200);
    if (!paid && !used) onUsed("vane");
  };
  return {
    take,
    /** A press on the yard with it in hand. Anywhere in a lane will do, and off the grass puts it back. */
    press(x: number, y: number) {
      if (yard.g.pocket!.id === "vane") {
        const to = airBoardAt(yard.layout, x, y);
        if (to) return turn(to);
        yard.ui.pocketing = false;
        return play("tap");
      }
      const row = laneAt(yard.layout, x, y);
      if (row >= 0) {
        // A finger says where only as it comes down.
        yard.ui.pointer = { x, y };
        return use(row);
      }
      yard.ui.pocketing = false;
      play("tap");
    },
    /** Whether a point is on its button. */
    on: (l: Layout, x: number, y: number) => pocketLeft(yard.g.pocket) > 0 && inRect(l.pocket, x, y, 2),
    /** K takes it, the arrows pick a lane and Enter uses it. Says whether the key was one of those. */
    key(k: string): boolean {
      const { g, ui, layout: l } = yard;
      if (k === "k" && pocketLeft(g.pocket)) {
        take();
        if (ui.pocketing && g.pocket!.id === "vane") aim(AIR_ORDER.find((to) => !whyNotPocket(g, undefined, to)) ?? AIR_ORDER[0]);
        else if (ui.pocketing && (!ui.pointer || laneAt(l, ui.pointer.x, ui.pointer.y) < 0)) point(firstLane());
        if (ui.pocketing && g.pocket!.id === "treats") mean(treatAt(g, l, ui).r);
        return true;
      }
      if (!ui.pocketing) return false;
      if (g.pocket!.id === "vane") return airKey(k);
      const on = ui.pointer ? laneAt(l, ui.pointer.x, ui.pointer.y) : -1;
      if (k === "arrowup" || k === "arrowdown") point(Math.max(0, Math.min(l.rows - 1, (on < 0 ? 0 : on) + (k === "arrowup" ? -1 : 1))));
      else if (g.pocket!.id === "treats" && (k === "arrowleft" || k === "arrowright")) along(k === "arrowleft" ? -1 : 1);
      else if (k === "enter") use(Math.max(0, on));
      else return false;
      return true;
    },
  };

  /** Left and right go along the boards, and Enter turns it. */
  function airKey(k: string): boolean {
    const at = AIR_ORDER.indexOf(yard.ui.air ?? "wind"), all = AIR_ORDER.length;
    if (k.startsWith("arrow")) aim(AIR_ORDER[(at + (k === "arrowleft" || k === "arrowup" ? all - 1 : 1)) % all]);
    else if (k === "enter") turn(yard.ui.air ?? "wind");
    else return false;
    return true;
  }
  /** It is the keys that say now, wherever the mouse was left. */
  function aim(to: AirId) {
    yard.ui.air = to;
    yard.ui.pointer = null;
  }

  /** The lane somebody is furthest along in. */
  function firstLane(): number {
    const { g } = yard;
    const near = (g.pocket!.id === "treats" ? toWin(g) : g.raiders.filter((r) => r.hp > 0 && !r.fled)).sort((a, b) => a.x - b.x)[0];
    return near?.row ?? 0;
  }
  function point(row: number) {
    const l = yard.layout;
    yard.ui.pointer = { x: l.fx + 4.5 * CELL, y: l.fy + (row + 0.5) * CELL };
    // The first in the lane, wherever that is: not whoever happens to be half way along it.
    if (yard.g.pocket!.id === "treats") mean(toWin(yard.g, row).sort((a, b) => a.x - b.x)[0]);
  }
}

const goes = (n: number) => (n === 1 ? "is one go" : `are ${n} goes`);
const NOW: Record<AirId, string> = { wind: "The wind is at your back.", rain: "It is raining.", fog: "Fog is down." };
function vaneSay(g: LiveYard["g"]): string {
  const air = airOf(g), left = pocketLeft(g.pocket);
  return [
    air && NOW[air],
    left && `K takes a weathervane out of your pocket. Left and Right pick the weather, and Enter turns it. There ${goes(left)} left in it.`,
  ].filter(Boolean).join(" ");
}
/** The board that is pointed at while a vane is in hand, to be read out as it changes. */
export function airSay({ g, ui }: Pick<LiveYard, "g" | "ui">): string {
  const to = ui.pocketing && g.pocket?.id === "vane" && ui.air;
  if (!to) return "";
  const why = whyNotPocket(g, undefined, to);
  return why ? `${AIRS[to].name}. ${why === "nobody" ? pocketNo("vane", why) : notThis(g, to)}` : `${AIRS[to].name}, ${AIRS[to].lasts} seconds. For you: ${AIRS[to].good} Against you: ${AIRS[to].bad}`;
}

/** What is in the pocket, for whoever cannot see the button. */
export function pocketSay(g: LiveYard["g"]): string {
  if (!g.pocket || g.status !== "playing") return "";
  if (g.pocket.id === "vane") return vaneSay(g);
  if (!pocketLeft(g.pocket)) return "";
  if (g.pocket.id === "treats") return `K takes a treat out of the tin in your pocket. There ${pocketLeft(g.pocket) === 1 ? "is one" : "are two"} in it. The arrows pick a raider, and Enter gives it.`;
  return `K takes ${POCKETS[g.pocket.id].a} out of your pocket, and Enter uses it.${g.pocket.id === "firework" ? " Up and Down pick the lane." : ""}`;
}

const DID: Record<PocketId, string> = {
  firework: "The firework went off", bell: "The supper bell was rung", lolly: "The lollies went round", flour: "The flour was thrown",
  vane: "The weathervane was turned", treats: "A treat was given",
};
/** For the sheets: what is in the pocket, or when it was used. "" where there is nothing. */
export function pocketWords({ pocket }: LiveYard["g"], over = false): string {
  if (!pocket) return "";
  const left = pocketLeft(pocket);
  if (pocket.used && pocket.id === "treats" && !left) return `Both treats were given, the first on wave ${pocket.used}.`;
  if (pocket.used) return `${DID[pocket.id]} on wave ${pocket.used}.${over || !left ? "" : ` There ${goes(left)} left in it.`}`;
  return over ? "" : `In your pocket: ${POCKETS[pocket.id].a}.`;
}
