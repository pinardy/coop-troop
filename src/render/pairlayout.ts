import { ROWS } from "../game/core/grid";
import { lookRect } from "./yard/ping";
import { passRect } from "./yard/duo";
import { ends, type Layout, type Rect } from "./layout";

// Where the two buttons go that only two playing have: the flag, and the plate with the other's corn on it.

/** The narrowest the plate may be, in the tray's units: a thumb and a half, and room for a name. */
const PLATE_MIN = 118;
const PLATE_MAX = 174;
const GAP = 8;

const times = ({ x, y, w, h }: Rect, z: number): Rect => ({ x: x * z, y: y * z, w: w * z, h: h * z });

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

/** On a yard with two ends the plate is at the foot of it, and the tray has the flag and the button to send a chicken through the henhouse. The cards stand closer if they must. */
function forTwoEnds(l: Layout): Layout {
  const was = l.signs!, z = was.u / l.u;
  const over = passRect(lookRect(was)).x + was.shoo.w + GAP - was.early.x;
  const tight = over > 0 && was.cards.length ? closer(was, over / was.cards.length) : was;
  const look = lookRect(tight), pass = passRect(look);
  const { cards, shoo, tools, tab } = tight;
  return ends({
    ...l, cards: cards.map((r) => times(r, z)), shoo: times(shoo, z), look: times(look, z), pass: times(pass, z),
    ...(tools && { tools: tools.map((r) => times(r, z)) }), ...(tab !== undefined && { tab: tab * z }), signs: ends({ ...tight, look, pass }),
  });
}

/** `l` with a flag past Shoo and, over six lanes, the plate past the flag. On a wide stage it stands in the tray, which has the room there with four cards, or finds it. */
export function forPair(l: Layout): Layout {
  if (l.mid) return forTwoEnds(l);
  if (l.rows <= ROWS || !l.signs) return { ...l, look: lookRect(l) };
  const z = l.signs.u / l.u;
  const big = (r: Rect) => times(r, z);
  const short = PLATE_MIN - plateInTray(l.signs, lookRect(l.signs)).w;
  const signs = short > 0 && l.cards.length ? closer(l.signs, short / l.cards.length) : l.signs;
  const look = lookRect(signs);
  const give = plateInTray(signs, look);
  return {
    ...l, cards: signs.cards.map(big), shoo: big(signs.shoo), ...(signs.tools && { tools: signs.tools.map(big) }), ...(signs.tab !== undefined && { tab: signs.tab * z }),
    look: big(look), give: big(give), signs: { ...signs, look, give },
  };
}
