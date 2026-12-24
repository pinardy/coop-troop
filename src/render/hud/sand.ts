import { BAR_H, type Layout } from "../layout";

// The tray in the sandbox. The whole flock is on it at once, sixteen cards and not six, so everything else on it
// gives way: the store, which only has to say that it is bottomless, and "Send them", which is under the yard with
// the rest of what there is to do there (see ui/sandbox). On a wide screen the cards are as big as ever.

const STORE = 74;
const GAP = 8;
/** From one card to the next at the most, and the sliver of plank between them. */
const PITCH = 102;
const SLIVER = 5;
/** Off the stage, where nobody can tap it. */
const AWAY = { x: -999, y: -999, w: 0, h: 0 };

/** `tools` has those on it in place of the flock. */
export function sandLayout(l: Layout, cards: number, tools = false): Layout {
  // A flock too big for the plank has the two buttons at the end of it move over, as far as the edge if need be.
  const short = 10 + STORE + GAP + cards * PITCH + GAP - (l.speed.x - GAP - l.shoo.w);
  const over = Math.max(0, Math.min(short, l.sw - 10 - l.pause.x - l.pause.w));
  const end = l.speed.x + over - GAP - l.shoo.w;
  const pitch = Math.min(PITCH, (end - GAP - (10 + STORE + GAP)) / cards);
  const x0 = Math.max(10, Math.min(l.corn.x, end - GAP - cards * pitch - GAP - STORE));
  const from = x0 + STORE + GAP;
  // A little shorter, so that who is coming can hang below them.
  const list = Array.from({ length: cards }, (_, i) => ({ x: from + i * pitch, y: 5, w: pitch - SLIVER, h: BAR_H - 21 }));
  return {
    ...l,
    corn: { ...l.corn, x: x0, w: STORE },
    cards: tools ? [] : list,
    tools: tools ? list : undefined,
    shoo: { ...l.shoo, x: from + cards * pitch + GAP - SLIVER, h: BAR_H - 30 },
    speed: { ...l.speed, x: l.speed.x + over },
    pause: { ...l.pause, x: l.pause.x + over },
    early: AWAY,
    tab: l.fx + 340,
  };
}
