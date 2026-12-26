import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { FLOCK_ORDER, PAIR_CARDS, pairWeekSeed, pickForMe, readPicks, takeHands, type FlockId, type Hands, type Week } from "../../game";
import { play } from "../../audio/sounds";
import type { NetLink } from "../../net/net";
import { WeekPage } from "../battle/WeekPage";
import type { Save } from "../save/save";
import { LinkLine } from "./Rejoin";

// Between two nights of a busy week for two: the page the week has for one, up on both devices at once, where each picks
// their own four and sees the other's picked. Nobody can be picked by both. If they tap the same chicken in the same
// moment the host has her, on both devices, and she goes from the guest's hand. The night is begun by the host, once both
// are ready, with the two hands as the host has them, so that there is one night and not two.

/** What the other device has said. */
interface Theirs {
  cards: FlockId[];
  ready: boolean;
  flock: FlockId[];
}

export function PairWeek({ link, me, pal, week, flock, best, start, gone, shaky, sheet, onPicks, onStop, onBegin, onBack }: {
  link: NetLink;
  me: 0 | 1;
  pal: string;
  week: Week;
  /** The chickens this player brings. The two have all of each other's to pick from. */
  flock: readonly FlockId[];
  best: Save["pairWeek"];
  /** What was picked the last time this page was up for the same night. */
  start: MutableRefObject<{ seed: number; cards: FlockId[] } | null>;
  gone: boolean;
  shaky: boolean;
  sheet: ReactNode;
  onPicks(cards: FlockId[]): void;
  onStop(): void;
  /** Told to the host alone. */
  onBegin(hands: Hands): void;
  onBack(): void;
}) {
  const seed = pairWeekSeed(week);
  const [cards, setCards] = useState<FlockId[]>(() => (start.current?.seed === seed ? readPicks(week, start.current.cards) : []));
  const [ready, setReady] = useState(false);
  const [other, setOther] = useState<Theirs>({ cards: [], ready: false, flock: [] });
  const live = useRef({ cards, ready });
  live.current = { cards, ready };

  useEffect(() => {
    const off = link.subscribe((m) => {
      if (m.k !== "picks" || m.s !== seed) return;
      const picks = readPicks(week, m.cards);
      setOther({ cards: picks, ready: m.ready === true, flock: FLOCK_ORDER.filter((k) => Array.isArray(m.flock) && m.flock.includes(k)) });
      // Tapped by both at once.
      if (me === 1 && live.current.cards.some((k) => picks.includes(k))) {
        setCards((mine) => mine.filter((k) => !picks.includes(k)));
        setReady(false);
        play("guard");
      }
      if (m.ask) say(false);
    });
    say(true);
    return off;
  }, [link]);
  const say = (ask: boolean) => link.send({ k: "picks", s: seed, ...live.current, flock: [...flock], ask });
  useEffect(() => {
    say(false);
    onPicks(cards);
  }, [cards, ready]);

  const theirs = me === 0 ? other.cards.filter((k) => !cards.includes(k)) : other.cards;
  useEffect(() => {
    // With anybody still in both hands, the guest's own word that she is out of theirs is waited for.
    if (me !== 0 || gone || !ready || !other.ready || theirs.length < other.cards.length) return;
    const hands: Hands = [cards, other.cards];
    if (takeHands(week, hands) !== week) onBegin(hands);
  }, [ready, other]);

  const both = FLOCK_ORDER.filter((k) => flock.includes(k) || other.flock.includes(k));
  return (
    <>
      <WeekPage
        week={week} flock={both} upgrades={[]} best={best} onBack={onBack}
        two={{
          pal, most: PAIR_CARDS, cards, onCards: setCards, some: () => pickForMe(week, both, theirs), ready, theirs, palReady: other.ready, host: me === 0,
          onReady: () => { play("tap"); setReady(!ready); },
        }}
      />
      {shaky && !gone && <LinkLine pal={pal} shaky onStop={onStop} />}
      {gone && sheet}
    </>
  );
}
