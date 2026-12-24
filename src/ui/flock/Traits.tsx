import { useRef } from "react";
import { FLOCK, FLOCK_ORDER, GROWN_AFTER, OFFERS, TRAITS, TRAIT_AFTER, his, memoryWords, traitStage, type FlockId, type Memories, type TraitId } from "../../game";
import { Icon } from "../common/Icon";
import type { Save } from "../save/save";
import "../../styles/traits.css";

// The parts of the menus and the sheets that have to do with what the flock remembers, and the traits that come of it.

/** The small heart on a chicken who has a trait. */
export const TraitMark = ({ id }: { id: TraitId }) => <span className="trait-mark" role="img" aria-label={`Trait: ${TRAITS[id].name}`}><Icon name="heart" /></span>;

/** On the title, how many chickens have a trait to pick. */
export const TraitDot = ({ n }: { n: number }) => <span className="spend-dot" aria-label={`, ${n} with a trait to pick`}>{n} <Icon name="heart" /></span>;

/** On a chicken's card on the flock's page, while she has one to pick. */
export const TraitWaits = () => <p className="trait-waits"><Icon name="heart" />A trait to pick</p>;

/** On her own sheet: the nights she remembers and, until she has been through enough of them, how many more it takes. */
export function MemoryLines({ save, bird }: { save: Save; bird: FlockId }) {
  const m = save.memory[bird];
  const [nights, did] = memoryWords(bird, m);
  const more = TRAIT_AFTER - (m?.nights ?? 0);
  return (
    <div className="memory">
      <p><strong>{nights}</strong> {did}</p>
      {more > 0 && <p className="fine">Hold {more}{m && " more"} with {his(bird) ? "him, and he" : "her, and she"} has a trait to pick.</p>}
    </div>
  );
}

/** The traits she can pick from, once she has earned one. Another can be picked at any time, for nothing. */
export function TraitRow({ save, bird, onTrait }: { save: Save; bird: FlockId; onTrait(k: FlockId, id: TraitId): void }) {
  const m = save.memory[bird];
  const stage = traitStage(m);
  if (!stage) return null;
  const { name } = FLOCK[bird];
  return (
    <div className="traits" role="group" aria-label={`${name}'s trait`}>
      <h3>
        {m!.trait ? `${name}'s trait. Change it whenever you like` : `${name} has a trait to pick. You can always change it`}{stage < 2 && m!.trait && `. It grows a little at ${GROWN_AFTER} nights`}
      </h3>
      {OFFERS[bird].map((id) => {
        const on = m!.trait === id;
        return (
          <button key={id} className={on ? "trait on" : "trait"} aria-pressed={on} onClick={() => !on && onTrait(bird, id)}>
            <strong>{TRAITS[id].name}{on && <Icon name="heart" />}</strong>
            {TRAITS[id].line(bird, stage > 1)}
          </button>
        );
      })}
    </div>
  );
}

/** A chicken who has just earned a trait, or whose trait has just grown. */
export interface TraitTold {
  kind: FlockId;
  grown: boolean;
}

/** Tells who has come to a trait over the night just held from who had before. `before` is called as the night ends, ahead of it being saved. */
export function useNewTraits(save: Save): { fresh: TraitTold[]; before(): void } {
  const had = useRef<Memories | null>(null);
  return { fresh: had.current ? toldOf(had.current, save.memory) : [], before: () => void (had.current = save.memory) };
}
export function toldOf(was: Memories, now: Memories): TraitTold[] {
  // One that has grown is only worth telling of if she has it.
  return FLOCK_ORDER.filter((k) => traitStage(now[k]) > traitStage(was[k]) && (traitStage(now[k]) === 1 || now[k]!.trait)).map((kind) => ({ kind, grown: traitStage(now[kind]) === 2 }));
}

/** So many names, and how many more there are. */
function names(of: readonly TraitTold[]): string {
  const all = of.map(({ kind }) => FLOCK[kind].name);
  const said = all.length > 3 ? [...all.slice(0, 2), `${all.length - 2} more`] : all;
  return said.length > 1 ? `${said.slice(0, -1).join(", ")} and ${said[said.length - 1]}` : said[0];
}

/** On the sheet at the end of a night: who has a trait to pick, in one line. */
export function TraitNews({ of = [] }: { of?: readonly TraitTold[] }) {
  const fresh = of.filter((t) => !t.grown), grown = of.filter((t) => t.grown);
  if (!of.length) return null;
  return (
    <p className="trait-news">
      <Icon name="heart" />
      {fresh.length > 0 && <>{names(fresh)} {fresh.length > 1 ? "have" : "has"} a trait to pick in The flock.</>}
      {grown.length > 0 && <> {names(grown)}: {grown.length > 1 ? "traits" : "trait"} grown a little.</>}
    </p>
  );
}
