import { useRef, useState } from "react";
import { FLOCK, HATS, hatById, hatOn, his, type FlockId, type HatId } from "../../game";
import { drawHatAlone, hatBox } from "../../render/figures/hats";
import { play } from "../../audio/sounds";
import { Picture } from "../common/Picture";
import { useEscape } from "../common/hooks";
import { Page } from "../common/Page";
import { Portrait } from "../common/Portrait";
import { deeds, flockOf, hatsOf, looksWon, type Save } from "../save/save";
import { useStage } from "../common/stage";
import { LOOK_NAMES, lookHow } from "./Looks";
import "../../styles/hats.css";

// The hats: who wears what, what there is to win, and what wins it. Any of them can be tried on, but only
// those that have been won stay on.

/** One hat by itself. */
function HatPic({ hat, size }: { hat: HatId; size: number }) {
  const draw = (ctx: CanvasRenderingContext2D) => {
    const { x, y, w, h } = hatBox(hat);
    // Filling the picture, but no one of them made a giant of.
    const z = Math.min(0.86 / Math.max(w, h), 0.42);
    ctx.translate(0.5 - (x + w / 2) * z, 0.5 - (y + h / 2) * z);
    drawHatAlone(ctx, hat, z);
  };
  return <Picture size={size} of={[hat]} units={1} className="hat-pic" draw={draw} />;
}

export function Wardrobe({ save, first, onWear, onLook, onBack }: {
  save: Save; first?: FlockId; onWear(k: FlockId, hat: HatId | "none"): void; onLook(k: FlockId, on: boolean): void; onBack(): void
}) {
  const flock = flockOf(save);
  const [bird, setBird] = useState<FlockId>(first ?? flock[0]);
  /** A hat that has not been won, held up to see how it looks. */
  const [trying, setTrying] = useState<HatId | null>(null);
  /** The same with a look of her own. */
  const [peeking, setPeeking] = useState(false);
  const { w, h } = useStage();
  useEscape(onBack);

  const won = hatsOf(save);
  const done = deeds(save);
  const wears = hatOn(save.hats, bird);
  const shown = trying ?? wears;
  const howFar = (id: HatId) => {
    const { how, far } = hatById(id);
    const [have, want] = far(done);
    return want > 1 ? `${how}: ${have} of ${want}.` : `${how}.`;
  };
  const has = looksWon(save).includes(bird), dressed = peeking || save.looks.includes(bird);
  const dress = () => {
    play(!has ? "guard" : dressed ? "tap" : "pick");
    if (has) onLook(bird, !dressed);
    else setPeeking(!peeking);
  };
  const pick = (hat: HatId | null) => {
    if (hat && !won.includes(hat)) {
      play("guard");
      return setTrying(trying === hat ? null : hat);
    }
    setTrying(null);
    play(hat === wears ? "tap" : "pick");
    onWear(bird, hat ?? "none");
  };
  return (
    <Page title="Hats" icon="hat" back="Back to the flock" onBack={onBack} aside={<p className="tally">{won.length} of {HATS.length}</p>}>
      <div className="wardrobe">
        <ul className="hat-birds" aria-label="Who is it for?">
          {flock.map((k) => (
            <li key={k}>
              <button
                className={k === bird ? "hat-bird on" : "hat-bird"} aria-pressed={k === bird} aria-label={FLOCK[k].name} title={FLOCK[k].name}
                onClick={() => { play("tap"); setBird(k); setTrying(null); setPeeking(false); }}
              >
                <Portrait bird={k} size={44} />
              </button>
            </li>
          ))}
        </ul>
        <section className="hat-glass">
          <Portrait bird={bird} size={Math.round(Math.max(168, Math.min(h * 0.42, w * 0.2)))} hat={shown} look={dressed} />
          <h3>{FLOCK[bird].name}</h3>
          <p role="status">
            <strong>{shown ? hatById(shown).name : `Nothing on ${his(bird) ? "his" : "her"} head`}{trying && ", not won yet"}</strong>
            {trying ? howFar(trying) : peeking && lookHow(bird)}
          </p>
          <button
            className={`look-on${dressed ? " on" : ""}${has ? "" : " locked"}`} aria-pressed={dressed} onClick={dress}
            aria-label={`A look of ${his(bird) ? "his" : "her"} own: ${LOOK_NAMES[bird].toLowerCase()}${has ? "" : ", not won yet"}`}
          >
            {LOOK_NAMES[bird]}
          </button>
        </section>
        <ul className="hat-shelf" aria-label="Hats">
          <li>
            <button className={shown ? "hat" : "hat on"} aria-pressed={!shown} onClick={() => pick(null)}>
              <span className="hat-none" aria-hidden="true" />
              <span><strong>No hat</strong></span>
            </button>
          </li>
          {HATS.map((h) => {
            const mine = won.includes(h.id);
            const [have, want] = h.far(done);
            return (
              <li key={h.id}>
                <button className={`hat${shown === h.id ? " on" : ""}${mine ? "" : " locked"}`} aria-pressed={shown === h.id} onClick={() => pick(h.id)}>
                  <HatPic hat={h.id} size={40} />
                  <span>
                    <strong>{h.name}</strong>
                    {!mine && <small>{h.how}{want > 1 && <em> {have}/{want}</em>}</small>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </Page>
  );
}

/** Tells the hats a night has just won from those there were already. `before` is called as the night ends, ahead of it being saved. */
export function useNewHats(save: Save): { fresh: HatId[]; before(): void } {
  const had = useRef<HatId[] | null>(null);
  const now = hatsOf(save);
  return { fresh: had.current ? now.filter((h) => !had.current!.includes(h)) : [], before: () => void (had.current = now) };
}

/** On the sheet at the end of a night: what it has won, in one line. */
export function HatNews({ hats }: { hats: readonly HatId[] }) {
  if (!hats.length) return null;
  const names = hats.map((h) => hatById(h).name.toLowerCase());
  return (
    <p className="hat-news">
      {hats.map((h) => <HatPic key={h} hat={h} size={30} />)}
      <span>
        <strong>
          New {hats.length > 1 ? "hats" : "hat"}: {names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0]}.
        </strong> Try {hats.length > 1 ? "them" : "it"} on
        in The flock.
      </span>
    </p>
  );
}
