import { useRef } from "react";
import { CHICK_GROWN, FLOCK, TRAITS, asIfAlong, chickIs, chickName, costOf, his, hpOf, nestNews, type Chick, type FlockId, type Game, type Nest } from "../../game";
import { Portrait } from "../common/Portrait";
import type { Save } from "../save/save";
import { useChicksHere } from "./chicksHere";
import "../../styles/nest.css";

// The parts of the sheets round a night that have to do with the chicks out of the nest: who goes along, and who has hatched or grown up.

/** Her two traits, by name. */
export const bothOf = ({ traits: [a, b] }: Pick<Chick, "traits">) => `${TRAITS[a].name} and ${TRAITS[b].name.toLowerCase()}`;

/** On the panel for extras, which of the chicks go along. */
export function ChickChoice({ game, loadout, all, onAlong }: { game: Game; loadout: readonly FlockId[]; all: readonly Chick[]; onAlong(kind: FlockId, along: boolean): void }) {
  return (
    <>
      <p className="fine">
        One who comes along takes the place of the grown one, on the same
        card. {game.belt ? "Cards cost nothing tonight, so a young one is only weaker." : "A young one costs less and does less."}
      </p>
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
    </>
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
