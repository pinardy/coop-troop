import { useState } from "react";
import { FLOCK, type FlockId, type Level } from "../../game";
import { useEscape, useSure } from "../common/hooks";
import { Icon } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import {
  LINEUPS_MOST, LINEUP_NAME, changeLineup, dropLineup, fitLineup, fitWords, keepLineup, nameIdeas, sameCards, type Lineup,
} from "../save/lineups";
import { useBriefHere } from "./briefHere";
import "../../styles/lineups.css";

// Line-ups: the button beside the count of cards on the sheet before a night, and the panel it opens, where a hand is
// kept, taken or changed. What a hand comes to on a night that cannot have all of it is worked out in lineups.ts.

/** The night the cards are for, everybody who can come to it, and how many of them. */
interface Tonight {
  level: Level;
  flock: readonly FlockId[];
  most: number;
  loadout: readonly FlockId[];
}

/** The hand this night was last held with, as far as it can be had tonight, unless it is the one that is picked. */
export function useLastHeld({ level, loadout, ...room }: Tonight) {
  const cards = useBriefHere().heldWith[level.id];
  const fitted = cards && fitLineup(cards, { level, ...room });
  return fitted && !sameCards(fitted.cards, loadout) ? { cards, fitted } : undefined;
}

export function LineupsChip({ tonight, shut, onOpen }: { tonight: Tonight; shut?: boolean; onOpen(): void }) {
  const { lineups } = useBriefHere();
  const last = useLastHeld(tonight);
  return (
    <button
      className="ghost lineups-chip" disabled={shut} aria-haspopup="dialog" onClick={onOpen}
      aria-label={`Line-ups: ${lineups.length || "none"} kept${last ? ", and the one this night was last held with" : ""}`}
    >
      <span>{last && <Icon name="star" />}Line-ups</span>
    </button>
  );
}

const names = (cards: readonly FlockId[]) => cards.map((k) => FLOCK[k].name).join(", ");

function Faces({ cards, out = [] }: { cards: readonly FlockId[]; out?: readonly FlockId[] }) {
  // Seven have to fit on one line beside the pencil.
  const size = cards.length > 6 ? 26 : 30;
  return <span className="lineup-faces" aria-hidden="true">{cards.map((k) => <Portrait key={k} bird={k} size={size} dim={out.includes(k)} />)}</span>;
}

/** A hand that can be taken with one tap. What will not be as it was kept is said before that, and not after. */
function Take({ name, cards, tonight, onTake }: { name: string; cards: readonly FlockId[]; tonight: Tonight; onTake(cards: FlockId[]): void }) {
  const fitted = fitLineup(cards, tonight);
  const words = fitWords(fitted, tonight.level.barred);
  const on = sameCards(fitted.cards, tonight.loadout);
  return (
    <button className={on ? "lineup on" : "lineup"} aria-pressed={on} aria-label={`${name}: ${names(cards)}. ${words}`} onClick={() => onTake(fitted.cards)}>
      <strong>{name}</strong>
      <Faces cards={cards} out={[...fitted.out, ...fitted.over]} />
      {words && <small>{words}</small>}
    </button>
  );
}

export function LineupSheet({ tonight, onTake, onDone }: { tonight: Tonight; onTake(cards: FlockId[]): void; onDone(): void }) {
  const { lineups, onLineups } = useBriefHere();
  const { level, loadout } = tonight;
  const [open, setOpen] = useState<number | null>(null);
  /** The one that has just been kept, whose pencil has the keyboard next. */
  const [fresh, setFresh] = useState(-1);
  const last = useLastHeld(tonight);
  useEscape(() => (open === null ? onDone() : setOpen(null)));
  const change = (all: Lineup[]) => onLineups?.(all);
  const keep = () => {
    setFresh(lineups.length);
    change(keepLineup(lineups, loadout, level));
  };
  const take = (cards: FlockId[]) => {
    onTake(cards);
    onDone();
  };
  if (open !== null && lineups[open]) {
    return (
      <LineupChange
        key={open} of={lineups[open]} tonight={tonight} taken={lineups.map((l) => l.name)} onBack={() => setOpen(null)}
        onChange={(to) => change(changeLineup(lineups, open, to))}
        onDrop={() => {
          change(dropLineup(lineups, open));
          setOpen(null);
        }}
      />
    );
  }
  const kept = lineups.some((l) => sameCards(l.cards, loadout));
  const full = lineups.length >= LINEUPS_MOST;
  return (
    <div className="sheet-wrap">
      <div className="sheet lineups" role="dialog" aria-label="Line-ups">
        <h2>Line-ups</h2>
        <div className="lineup-grid">
          {last && <Take name="Last held with" cards={last.cards} tonight={tonight} onTake={take} />}
          {lineups.map((l, i) => (
            <div key={i} className="lineup-kept">
              <Take name={l.name} cards={l.cards} tonight={tonight} onTake={take} />
              <button className="ghost lineup-edit" aria-label={`Change ${l.name}`} title="Change it" autoFocus={i === fresh} onClick={() => setOpen(i)}><Icon name="edit" /></button>
            </div>
          ))}
          {!kept && !full && loadout.length > 0 && (
            <button className="lineup new" onClick={keep} aria-label={`Keep these: ${names(loadout)}`}>
              <strong>Keep these</strong>
              <Faces cards={loadout} />
              {!lineups.length && <small>They can be taken again on any night.</small>}
            </button>
          )}
        </div>
        <p className="fine">
          {full ? `That is all ${LINEUPS_MOST === 4 ? "four" : LINEUPS_MOST}. The pencil puts tonight's cards in one of them.` : "Only the chickens are kept. Tools are remembered with the Extras."}
        </p>
        <button className="lineups-done" onClick={onDone} autoFocus><Icon name="done" />Done</button>
      </div>
    </div>
  );
}

/** One of them, to be given another name or other cards, or thrown away. */
function LineupChange({ of, tonight: { level, loadout }, taken, onChange, onDrop, onBack }: {
  of: Lineup;
  tonight: Tonight;
  taken: readonly string[];
  onChange(to: Partial<Lineup>): void;
  onDrop(): void;
  onBack(): void;
}) {
  // What is in the box may be nothing at all for a moment. The name on the hand never is.
  const [text, setText] = useState(of.name);
  const [sure, setSure] = useSure(4000);
  const name = (text: string) => {
    setText(text);
    onChange({ name: text });
  };
  const same = sameCards(of.cards, loadout);
  return (
    <div className="sheet-wrap">
      <div className="sheet lineups" role="dialog" aria-label={`Change ${of.name}`}>
        <h2>{of.name}</h2>
        <Faces cards={of.cards} />
        <label className="lineup-name">Name <input value={text} maxLength={LINEUP_NAME} onChange={(e) => name(e.target.value)} onBlur={() => setText(of.name)} /></label>
        <div className="row lineup-ideas" role="group" aria-label="Names to pick from">
          {nameIdeas(of.cards, level, taken).slice(0, 4).map((n) => <button key={n} className="chip" onClick={() => name(n)}>{n}</button>)}
        </div>
        <div className="row">
          <button className="ghost" aria-live="polite" onClick={() => (sure ? onDrop() : setSure(true))}><Icon name="bin" />{sure ? "Sure? Throw it away" : "Throw away"}</button>
          <button className="ghost" disabled={same || !loadout.length} onClick={() => onChange({ cards: [...loadout] })}>
            <Icon name="again" />{same ? "Has tonight's cards" : "Put tonight's cards in"}
          </button>
          <button onClick={onBack} autoFocus><Icon name="done" />Done</button>
        </div>
      </div>
    </div>
  );
}
