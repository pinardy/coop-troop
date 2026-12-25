import { BAR_H, type Layout } from "../layout";

// The tray in the sandbox. The whole flock is on it at once, up to a score of cards and not six, so everything else on it
// gives way: the store, which only has to say that it is bottomless, and "Send them", which is under the yard with
// the rest of what there is to do there (see ui/sandbox). On a wide screen the cards are as big as ever.

const STORE = 74;
const GAP = 8;
/** From one card to the next at the most, and the sliver of plank between them. */
const PITCH = 102;
const SLIVER = 5;
/** More than this many on the tray, and the store goes off the end of it, for the cards to be wide enough to hit. */
const CROWD = 16;
/** And more than this, and what is left on the plank stands as close as it will go. */
const FULL = 19;
/** Off the stage, where nobody can tap it. */
const AWAY = { x: -999, y: -999, w: 0, h: 0 };

/** `tools` has those on it in place of the flock. */
export function sandLayout(l: Layout, cards: number, tools = false): Layout {
  const crowd = cards > CROWD, full = cards > FULL;
  const [gap, edge] = full ? [4, 4] : [GAP, 10];
  // How far along the first card starts, and with a crowd that is almost at the edge.
  const room = crowd ? -2 : STORE + GAP;
  const sliver = full ? 1.4 : crowd ? 3 : SLIVER;
  // A flock too big for the plank has the two buttons at the end of it move over, as far as the edge if need be.
  const short = edge + room + cards * PITCH + gap - (l.speed.x - gap - l.shoo.w);
  const over = Math.max(0, Math.min(short, l.sw - edge - l.pause.x - l.pause.w));
  const end = l.speed.x + over - gap - l.shoo.w;
  const pitch = Math.min(PITCH, (end - gap - (edge + room)) / cards);
  const x0 = Math.max(edge, Math.min(l.corn.x, end - gap - cards * pitch - room));
  const from = x0 + room;
  // A little shorter, so that who is coming can hang below them.
  const list = Array.from({ length: cards }, (_, i) => ({ x: from + i * pitch, y: 5, w: pitch - sliver, h: BAR_H - 21 }));
  return {
    ...l,
    corn: { ...l.corn, x: crowd ? -STORE - GAP : x0, w: STORE },
    cards: tools ? [] : list,
    tools: tools ? list : undefined,
    shoo: { ...l.shoo, x: from + cards * pitch + gap - sliver, h: BAR_H - 30 },
    speed: { ...l.speed, x: l.speed.x + over },
    pause: { ...l.pause, x: l.pause.x + over },
    early: AWAY,
    tab: l.fx + 340,
  };
}
