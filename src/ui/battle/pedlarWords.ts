import { GOING, HZ, PEDLAR, isComing, type Game } from "../../game";

// What Mr Pye has to say for himself. He has gone straight, and will tell anybody who asks, and anybody who does not.

const HELLO = [
  "Gone straight, I have. Ask anybody. Not the geese.",
  "All of it paid for. Most of it by me.",
  "Fell off the back of a cart. This one, as it happens.",
  "Everything here is a bargain for somebody.",
  "No, it is not yours. Yours had a dent in it.",
  "I used to take things. Now I take things in exchange.",
];
const PLEASED = [
  "A pleasure. I do not do refunds.",
  "You will not regret it. Not tonight, anyway.",
  "Sold. I was never here.",
];
const PASSED = [
  "Suit yourself. The foxes took two.",
  "No harm in asking.",
  "Next door had better manners. And better hens.",
];

/** One of them, the same for as long as the visit lasts. */
const pick = (g: Game, from: readonly string[]) => from[((g.seed >>> 2) + g.pedlar!.shown.length) % from.length];
export const helloWords = (g: Game) => pick(g, HELLO);

/** Ticks what he says as he goes stays up. */
const PARTING = Math.min(GOING, 4 * HZ);

/** The line under the tray while he is about. */
export function pedlarWords(g: Game): string {
  const p = g.pedlar;
  if (!p || p.at === "away") return "";
  if (isComing(g)) return `Here comes ${PEDLAR} with his cart. The next wave waits.`;
  if (p.t > PARTING) return "";
  return `${PEDLAR}: "${pick(g, p.took ? PLEASED : PASSED)}"`;
}

/** For the sheet about a night that is held: what was struck with him, or "" if nothing was. */
export function dealingsWords(g: Game): string {
  const n = g.pedlar?.struck.length ?? 0;
  if (n) return `${PEDLAR} did well out of you${n > 1 ? ", twice" : ""}. He says you did too.`;
  return g.pedlar?.shown.length ? `${PEDLAR} went away with everything he came with.` : "";
}
