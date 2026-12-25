import { ROWS } from "../game/core/grid";
import { lookRect } from "./yard/ping";
import type { Layout, Rect } from "./layout";

// Where the two buttons go that only two playing have: the flag, and the plate with the other's corn on it.

/** The narrowest the plate may be, in the tray's units: a thumb and a half, and room for a name. */
const PLATE_MIN = 118;
const PLATE_MAX = 174;
const GAP = 8;

/** The tray with its cards stood closer by so much each, and whatever comes after them moved up. */
function closer(l: Layout, by: number): Layout {
  const all = by * l.cards.length;
  const up = (r: Rect): Rect => ({ ...r, x: r.x - all });
  return {
    ...l, cards: l.cards.map((r, i) => ({ ...r, x: r.x - by * i, w: r.w - by })), shoo: up(l.shoo),
    ...(l.tools && { tools: l.tools.map(up) }), ...(l.tab !== undefined && { tab: l.tab - all }),
  };
}

/** The room between the flag and the button for the next wave, for a plate that has none at the foot of the yard. Past six lanes there is no foot. */
function plateInTray(l: Layout, look: Rect): Rect {
  const x = look.x + look.w + GAP;
  return { x, y: 5, w: Math.min(PLATE_MAX, l.early.x - GAP - x), h: 76 };
}

/** `l` with a flag past Shoo and, over six lanes, the plate past the flag. On a wide stage it stands in the tray, which has the room there with four cards, or finds it. */
export function forPair(l: Layout): Layout {
  if (l.rows <= ROWS || !l.signs) return { ...l, look: lookRect(l) };
  const z = l.signs.u / l.u;
  const big = (r: Rect): Rect => ({ x: r.x * z, y: r.y * z, w: r.w * z, h: r.h * z });
  const short = PLATE_MIN - plateInTray(l.signs, lookRect(l.signs)).w;
  const signs = short > 0 && l.cards.length ? closer(l.signs, short / l.cards.length) : l.signs;
  const look = lookRect(signs);
  const give = plateInTray(signs, look);
  return {
    ...l, cards: signs.cards.map(big), shoo: big(signs.shoo), ...(signs.tools && { tools: signs.tools.map(big) }), ...(signs.tab !== undefined && { tab: signs.tab * z }),
    look: big(look), give: big(give), signs: { ...signs, look, give },
  };
}
