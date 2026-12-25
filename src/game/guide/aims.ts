import type { Game } from "../core/types";
import { aimStars } from "../nights/aims";
import { BASKETS, BASKETS_SPARE, lyingBasket } from "../nights/basket";
import { CHICKS, CHICKS_NEEDED } from "../nights/chickline";
import { LAMP_BRIGHT, LAMP_LOW } from "../nights/lamp";
import type { ShareId } from "../together/shares";

// What is said of a night with something besides the lanes to see to: what its stars are for, how it went, and why it
// was lost, when that is what lost it.

const WORDS = ["no", "one", "two", "three", "four", "five", "six"] as const;
const some = (n: number) => WORDS[n] ?? String(n);
const Some = (n: number) => some(n).replace(/^./, (c) => c.toUpperCase());
const chicks = (n: number) => `${n === 1 ? "chick" : "chicks"}`;

/** Before it begins: what loses it, and what the stars are for. */
export function aimRules(kind: NonNullable<Game["aim"]>["kind"]): string {
  switch (kind) {
    case "chicks": return `Get ${some(CHICKS_NEEDED)} of the ${some(CHICKS)} chicks home to hold the night. All ${some(CHICKS)} is three stars, and four is two.`;
    case "lantern": return "If the lantern goes out, the night is lost. Never let it burn below half for three stars, or below a quarter for two.";
    case "basket": return `Lose ${some(BASKETS_SPARE)} baskets and the night is lost. Lose none for three stars, and one for two.`;
  }
}

/** The same in a few words, for a list. */
export function aimGoal(kind: NonNullable<Game["aim"]>["kind"]): string {
  return kind === "chicks" ? "with every chick home" : kind === "lantern" ? "and keep the lantern above half" : "without losing a basket";
}

/** How it went, on the sheet for a night that was held. */
export function aimWent(g: Game): string {
  const a = g.aim!;
  switch (a.kind) {
    case "chicks": return a.lost ? `${Some(a.home)} of the ${some(CHICKS)} chicks got home.` : `All ${some(CHICKS)} chicks got home.`;
    case "lantern": return a.low >= LAMP_BRIGHT ? "The lantern never burned below half." : a.low >= LAMP_LOW ? "The lantern burned below half, but it never went out." : "The lantern very nearly went out.";
    case "basket": return a.lost ? `${Some(a.lost)} of the ${some(BASKETS)} baskets got away.` : `Not one of the ${some(BASKETS)} baskets got away.`;
  }
}

/** What would have been worth another star. Nothing, if there was none to be had. */
export function aimNext(g: Game): string {
  const a = g.aim!;
  if (aimStars(a) === 3) return "";
  switch (a.kind) {
    case "chicks": return `Get all ${some(CHICKS)} home for three stars.`;
    case "lantern": return "Keep it above half all night for three stars.";
    case "basket": return "Lose no baskets for three stars.";
  }
}

/** Part way through, for the pause sheet and for anyone listening to the yard and not looking at it. */
export function aimSoFar(g: Game): string {
  const a = g.aim!;
  switch (a.kind) {
    case "chicks": {
      const out = a.out.length ? `, and ${some(a.out.length)} on the grass` : "";
      return `${Some(a.home)} ${chicks(a.home)} home${a.home + a.lost ? "" : " yet"}${a.lost ? `, ${some(a.lost)} lost` : ""}${out}.`;
    }
    case "lantern": return `The lantern is ${Math.ceil(a.oil)}% full.`;
    case "basket": {
      const now = lyingBasket(g) ? " One is lying on the grass." : a.at ? " One is being carried off." : "";
      return `${Some(a.home)} ${a.home === 1 ? "basket" : "baskets"} fetched home, ${some(a.lost)} lost.${now}`;
    }
  }
}

/** Lost by it, in large letters. */
export const AIM_LOST = { chicks: "A long way from home", lantern: "Left in the dark", basket: "They got the eggs" } as const;

/** With two: what is as likely as anything to have lost it, which is each of them leaving it to the other. "" when it was seen to. */
function leftToTheOther(g: Game): string {
  const a = g.aim!;
  const n = (k: ShareId) => (g.team?.did?.[k] ?? [0, 0]).reduce((x, y) => x + y, 0);
  if (!g.team) return "";
  switch (a.kind) {
    case "chicks": return n("post") < 3 ? "The signpost was hardly turned. Settle which of you minds it, and turn it to an empty lane just before a chick sets out." : "";
    case "lantern": return a.cans < 3 ? "Either of you can tap the lantern to put oil in it. Settle which of you watches it, so that neither leaves it to the other." : "";
    case "basket": return n("basket") ? "" : "Either of you can tap a dropped basket to send it home, and neither did. Do not wait for the other.";
  }
}

/** Lost by it: what happened, how it stood, and what to do about it another time. */
export function aimLoss(g: Game): { head: string; then: string; fact: { name: string; value: string }; advice: string } {
  const said = lossAlone(g);
  return { ...said, advice: leftToTheOther(g) || said.advice };
}

function lossAlone(g: Game): ReturnType<typeof aimLoss> {
  const a = g.aim!;
  switch (a.kind) {
    case "chicks": return {
      head: "Too few chicks got home.",
      then: `${Some(a.lost)} of the ${some(CHICKS)} were caught on the way.`,
      fact: { name: "Chicks home", value: `${a.home} of ${CHICKS}` },
      advice: "Raiders by the signpost follow it too. Leave it at your strongest lane, then turn it to an empty one just before a chick sets out.",
    };
    case "lantern": return {
      head: "The lantern went out.",
      then: a.cans ? `${Some(a.cans)} ${a.cans === 1 ? "can" : "cans"} of oil went into it.` : "Nobody put any oil in it.",
      fact: { name: "Cans of oil", value: String(a.cans) },
      advice: a.cans < 2
        ? "Tap the lantern to put oil in it, before it is half empty."
        : "Raiders in the three middle lanes all make for the lantern. Put your best throwers in the middle lane, and a Tom in front of it.",
    };
    case "basket": return {
      head: `${Some(a.lost)} baskets got away.`,
      then: a.home ? `${Some(a.home)} ${a.home === 1 ? "was" : "were"} fetched home.` : "Not one was fetched home.",
      fact: { name: "Baskets fetched home", value: String(a.home) },
      advice: a.home
        ? "A thief can come down any lane, so have something that throws in every one of them, well back."
        : "A basket that has been dropped does not come home by itself. Tap it before the eggs go cold.",
    };
  }
}

/** What there is to be done just now, for the line under the tray, until the player has shown they know. `keys` is for somebody who has been using them. */
export function aimHint(g: Game, keys: boolean): string {
  const a = g.aim!;
  if (g.status !== "playing") return "";
  switch (a.kind) {
    case "chicks":
      if (a.sent > 1) return "";
      if (a.wait >= 0) return `${keys ? "Up and down turn the signpost." : "Tap a lane by the hedge to turn the signpost."} The chick sets out when her ring is full.`;
      return a.sent ? "" : "Raiders beside the signpost follow it too. Leave it at your strongest lane until a chick comes.";
    case "lantern":
      return a.cans || a.oil > 82 ? "" : `${keys ? "Press O to put oil in the lantern." : "Tap the lantern to put oil in it."} Each can costs more than the last.`;
    case "basket":
      if (lyingBasket(g)) return `${keys ? "Press O to send the basket home," : "Tap the basket to send it home,"} before a raider has it or the eggs go cold.`;
      return a.at && a.home + a.lost < 2 ? "A thief has the basket. Knock it down before it gets to the hedge." : "";
  }
}
