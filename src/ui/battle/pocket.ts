import { POCKETS, pocketLeft, whyNotPocket, type Act, type NoPocket, type PocketId } from "../../game";
import { CELL, inRect, type Layout } from "../../render/layout";
import { laneAt } from "../../render/yard/dog";
import { play } from "../../audio/sounds";
import type { LiveYard } from "./hand";

// What is in the pocket, in the hand. It takes two taps in two places, so that nobody spends one by brushing against it:
// the button takes it in hand, and a lane uses it. The button again, Escape or a tap off the grass puts it back.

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
export function pocketNo(id: PocketId, why: NoPocket): string {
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
})[id];

export function pocketHand(yard: LiveYard, { does, tell, dropAll, onUsed }: Tools) {
  const no = (why: NoPocket) => {
    tell(pocketNo(yard.g.pocket!.id, why), 2800);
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
    if (on) yard.note.until = 0;
    play("tap");
  };
  /** Uses it, down a lane if it is a firework. If there is nobody there it stays in hand. */
  const use = (row: number) => {
    const { g, ui } = yard;
    const { id, paid, used } = g.pocket!;
    const lane = id === "firework" ? row : undefined;
    const why = whyNotPocket(g, lane);
    if (why) return no(why);
    ui.pocketing = false;
    if (!does({ k: "pocket", row: lane })) return;
    if (id === "bell") tell("Supper time. The next raid will be late.", 3200);
    // It is off the shelf from the first go, however many there are in it.
    if (!paid && !used) onUsed(id);
  };
  return {
    take,
    /** A press on the yard with it in hand. Anywhere in a lane will do, and off the grass puts it back. */
    press(x: number, y: number) {
      const row = laneAt(yard.layout, x, y);
      if (row >= 0) return use(row);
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
        if (ui.pocketing && (!ui.pointer || laneAt(l, ui.pointer.x, ui.pointer.y) < 0)) point(firstLane());
        return true;
      }
      if (!ui.pocketing) return false;
      const on = ui.pointer ? laneAt(l, ui.pointer.x, ui.pointer.y) : -1;
      if (k === "arrowup" || k === "arrowdown") point(Math.max(0, Math.min(l.rows - 1, (on < 0 ? 0 : on) + (k === "arrowup" ? -1 : 1))));
      else if (k === "enter") use(Math.max(0, on));
      else return false;
      return true;
    },
  };

  /** The lane somebody is furthest along in. */
  function firstLane(): number {
    const near = yard.g.raiders.filter((r) => r.hp > 0 && !r.fled).sort((a, b) => a.x - b.x)[0];
    return near?.row ?? 0;
  }
  function point(row: number) {
    const l = yard.layout;
    yard.ui.pointer = { x: l.fx + 4.5 * CELL, y: l.fy + (row + 0.5) * CELL };
  }
}

/** What is in the pocket, for whoever cannot see the button. */
export function pocketSay(g: LiveYard["g"]): string {
  if (!g.pocket || !pocketLeft(g.pocket) || g.status !== "playing") return "";
  return `K takes ${POCKETS[g.pocket.id].a} out of your pocket, and Enter uses it.${g.pocket.id === "firework" ? " Up and Down pick the lane." : ""}`;
}

const DID: Record<PocketId, string> = {
  firework: "The firework went off", bell: "The supper bell was rung", lolly: "The lollies went round", flour: "The flour was thrown",
};
/** For the sheets: what is in the pocket, or when it was used. "" where there is nothing. */
export function pocketWords({ pocket }: LiveYard["g"], over = false): string {
  if (!pocket) return "";
  if (pocket.used) return `${DID[pocket.id]} on wave ${pocket.used}.`;
  return over ? "" : `In your pocket: ${POCKETS[pocket.id].a}.`;
}
