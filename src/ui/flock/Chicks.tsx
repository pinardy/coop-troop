import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CHICK_GROWN, FLOCK, TRAITS, asIfAlong, chickIs, chickName, costOf, his, hpOf, nestNews, takesTraits, type Chick, type FlockId, type Game, type Nest } from "../../game";
import { useEscape } from "../common/hooks";
import { Icon } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import type { Save } from "../save/save";
import { useChicksHere } from "./chicksHere";
import "../../styles/nest.css";

// The parts of the sheets round a night that have to do with the chicks out of the nest: who goes along, and who has hatched or grown up.

/** Her two traits, by name. */
export const bothOf = ({ traits: [a, b] }: Pick<Chick, "traits">) => `${TRAITS[a].name} and ${TRAITS[b].name.toLowerCase()}`;

/** On the sheet before a night: how many of the chicks go along, and the panel where that is changed. Nothing at all for whoever has none, or where they do not go. */
export function ChickChip({ game, loadout }: { game: Game; loadout: readonly FlockId[] }) {
  const { all, onAlong } = useChicksHere();
  /** What the panel is put into, once it is open: the yard's own screen, or the sheet would cut it off. */
  const [over, setOver] = useState<Element | null>(null);
  if (!all.length || !onAlong || !takesTraits(game.level)) return null;
  const n = all.filter((c) => c.along).length;
  const { kind, age } = all.find((c) => c.along) ?? all[0];
  return (
    <>
      <button className="chip chick-chip" aria-haspopup="dialog" onClick={(e) => setOver(e.currentTarget.closest(".battle"))}>
        <Portrait bird={kind} size={26} grown={age} />{n ? `${n} ${n > 1 ? "chicks" : "chick"} along` : "No chicks along"}
      </button>
      {over && createPortal(<ChickSheet game={game} loadout={loadout} all={all} onAlong={onAlong} onDone={() => setOver(null)} />, over)}
    </>
  );
}

function ChickSheet({ game, loadout, all, onAlong, onDone }: { game: Game; loadout: readonly FlockId[]; all: readonly Chick[]; onAlong(kind: FlockId, along: boolean): void; onDone(): void }) {
  useEscape(onDone);
  return (
    <div className="sheet-wrap chick-wrap">
      <div className="sheet chick-sheet" role="dialog" aria-label="Your chicks">
        <h2>Your chicks</h2>
        <p className="fine">One who comes along takes the place of the grown one, on the same card. {game.belt ? "Cards cost nothing tonight, so a young one is only weaker." : "A young one costs less and does less."}</p>
        <div className={all.length > 1 ? "chick-picks" : "chick-picks one"}>
          {all.map((c) => {
            const as = asIfAlong(game, c);
            return (
              <button key={c.kind} className={c.along ? "chick-pick on" : "chick-pick"} aria-pressed={c.along} onClick={() => onAlong(c.kind, !c.along)}>
                <Portrait bird={c.kind} size={54} grown={c.age} />
                <span>
                  <strong>{chickName(c)}</strong>
                  <small>{chickIs(c.kind, c.age)} · {!game.belt && `${costOf(as, c.kind)} corn, `}{hpOf(as, c.kind)} health</small>
                  <small>{bothOf(c)}</small>
                  <em>{!c.along ? `${FLOCK[c.kind].name} goes` : loadout.includes(c.kind) ? "Goes along" : `Goes, if you take ${FLOCK[c.kind].name}`}</em>
                </span>
              </button>
            );
          })}
        </div>
        <button onClick={onDone} autoFocus><Icon name="done" />Done</button>
      </div>
    </div>
  );
}

/** Tells who has hatched or grown up over the night just held. `before` is called as the night ends, ahead of it being saved. */
export function useNewChicks(save: Save): { fresh: Chick[]; before(): void } {
  const had = useRef<Nest | null>(null);
  return { fresh: had.current ? nestNews(had.current, save.nest) : [], before: () => void (had.current = save.nest) };
}

/** On the sheet at the end of a night: who that was, in one line. */
export function ChickNews() {
  const { news } = useChicksHere();
  const hatched = news.find((c) => c.age < CHICK_GROWN), grown = news.filter((c) => c.age === CHICK_GROWN).map(chickName);
  if (!news.length) return null;
  return (
    <p className="chick-news">
      {hatched && <Portrait bird={hatched.kind} size={34} grown={hatched.age} />}
      <span>
        {hatched && <><strong>The egg has hatched: {chickName(hatched)}, a young {FLOCK[hatched.kind].name}.</strong> {his(hatched.kind) ? "He" : "She"} goes along next time.</>}
        {grown.length > 0 && <strong> {grown.length > 1 ? `${grown.slice(0, -1).join(", ")} and ${grown[grown.length - 1]} are` : `${grown[0]} is`} all grown up.</strong>}
      </span>
    </p>
  );
}
