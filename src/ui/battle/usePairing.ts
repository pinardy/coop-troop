import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { FLOCK_ORDER, PAIR_TOOLS, colsOf, isLane, readFriend, readTools, readTrick, wholeYard, type FlockId, type FriendId, type RaiderId, type ToolId, type TrickId } from "../../game";
import { play } from "../../audio/sounds";
import type { Kept, NetLink } from "../../net/net";
import type { LiveYard, Phase } from "./hand";

// What a night for two needs to know of the other player, and tells them: the cards each is taking, whether they are
// ready, and what there is to carry on with should the link go. The turns themselves are in game/together/lockstep.ts.

/** What the other of two has said they are taking, and whether they are ready. */
export interface Theirs {
  cards: FlockId[];
  tools: ToolId[];
  trick: TrickId | null;
  friend: FriendId;
  ready: boolean;
}

/** What a night for two needs to know about the other player. */
export interface Pair {
  link: NetLink;
  /** 0 for the host, who picks the nights, and 1 for the guest. */
  me: 0 | 1;
  /** The other's name. */
  pal: string;
  seed: number;
  /** The link has gone, and what to show about it. The yard is kept as it is until the other is back. */
  gone: boolean;
  sheet: ReactNode;
  /** The link has gone quiet, and may come back by itself. `onStop` is not to wait for that. */
  shaky: boolean;
  onStop(): void;
  /** A night to carry on with, from before the link went. */
  kept: Kept | null;
  /** Filled in here: what there is to carry on with, should the link go. Null once the night is over, and `kept` is null before it has begun. */
  hold: MutableRefObject<(() => { kept: Kept | null } | null) | null>;
  /** On a night with weather, and for the host alone: the same night without. */
  onCalm?(): void;
  /** And on one the pedlar calls on, the same night without him. */
  onAlone?(): void;
  /** And on one somebody drops by, the same night without her. */
  onNobody?(): void;
  /** Told what this player is taking, so that it is still taken if the same night is dealt again before it is over. */
  onKit?(kit: { cards: readonly FlockId[]; tools: readonly ToolId[]; trick: TrickId | null; friend: FriendId }): void;
  /** In a versus night: nights won so far by the host and by the guest, and how the host asks for another with the sides swapped. */
  vs?: { score: readonly [number, number]; onSwap(): void };
}

interface Mine {
  yard: LiveYard;
  phase: Phase;
  /** What this player is taking, and how many cards either may. */
  cards: FlockId[];
  tools: readonly ToolId[];
  trick: TrickId | null;
  friend: FriendId;
  most: number;
  /** Whoever has come so far. */
  met: ReadonlySet<RaiderId>;
  /** Both are ready. */
  onBegin(): void;
}

/** Keeps the two together from the choosing of cards on. Without a pair it does nothing, and there is nothing in what the other is taking. */
export function usePairing(pair: Pair | undefined, mine: Mine) {
  const { yard, phase, cards, tools, trick, friend, most } = mine;
  const [ready, setReady] = useState(false);
  const [other, setOther] = useState<Theirs>({ cards: pair?.kept?.cards[pair.me ? 0 : 1] ?? [], tools: pair?.kept?.tools[pair.me ? 0 : 1] ?? [], trick: null, friend: "fern", ready: false });
  /** Nothing has come from the other device for a while. */
  const [quiet, setQuiet] = useState(false);
  /** With a night carried on with: whether the other device has said it is there. Turns sent before that would be lost. */
  const heard = useRef(!pair?.kept);
  // What the listener needs of the latest render.
  const live = useRef({ ...mine, ready, other });
  live.current = { ...mine, ready, other };

  useEffect(() => {
    if (!pair) return;
    const { link, seed, me, pal, hold } = pair;
    const say = (ask: boolean) => {
      const { cards, tools, trick, friend, ready } = live.current;
      link.send({ k: "cards", s: seed, cards, tools: [...tools], trick, friend, ready, ask });
    };
    const off = link.subscribe((m) => {
      if (m.k === "t" || m.k === "sum" || m.k === "yard") yard.lock!.receive(m);
      else if (m.k === "look" && m.s === seed && yard.phase === "play") {
        const row = Math.floor(m.row), col = Math.floor(m.col);
        const { level } = yard.g;
        const on = Number.isInteger(row) && isLane(level, row) && col >= 0 && col < colsOf(level);
        if (on && yard.ui.looks!.add({ who: me ? 0 : 1, name: pal, row, col, at: performance.now() })) play("look");
      } else if (m.k === "cards" && m.s === seed) {
        if (!heard.current) {
          heard.current = true;
          yard.redraw();
        }
        setOther({
          cards: FLOCK_ORDER.filter((k) => Array.isArray(m.cards) && m.cards.includes(k)).slice(0, most), tools: readTools(m.tools).slice(0, PAIR_TOOLS),
          trick: readTrick(m.trick), friend: readFriend(m.friend), ready: m.ready === true,
        });
        if (m.ask) say(false);
      }
    });
    say(true);
    hold.current = () => {
      const { g } = yard;
      if (g.status !== "playing") return null;
      if (yard.phase === "brief") return { kept: null };
      const { cards, tools, other, met } = live.current;
      const both = <T,>(mine: T, theirs: T): [T, T] => (me ? [theirs, mine] : [mine, theirs]);
      // Through JSON at once: the yard may not be moved again, but nothing says it will not.
      return {
        kept: JSON.parse(JSON.stringify({ g: wholeYard(g), speed: yard.lock!.speed, met: [...met], cards: both(cards, other.cards), tools: both([...tools], other.tools) } satisfies Kept)) as Kept,
      };
    };
    return () => {
      off();
      hold.current = null;
    };
  }, []);
  useEffect(() => {
    pair?.onKit?.({ cards, tools, trick, friend });
    pair?.link.send({ k: "cards", s: pair.seed, cards, tools: [...tools], trick, friend, ready, ask: false });
  }, [cards, tools, trick, friend, ready]);
  useEffect(() => {
    if (pair && ready && other.ready && phase === "brief") mine.onBegin();
  }, [ready, other.ready]);

  return { other, ready, quiet, setQuiet, heard: () => heard.current, flipReady: () => setReady(!ready) };
}
