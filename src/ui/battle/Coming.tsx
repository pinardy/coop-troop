import { useEffect, useRef, useState } from "react";
import { ACTS, FLOCK, RAIDERS, type ActId, type FlockId, type Level, type RaiderId } from "../../game";
import { adviceOn } from "../../render/hud/advice";
import { adviceOnAct } from "../../render/hud/gangadvice";
import { Portrait } from "../common/Portrait";
import { store, stored } from "../save/store";
import { useBriefHere } from "./briefHere";
import "../../styles/coming.css";

// Who is coming, on the sheet before a night. Each of them can be asked about, and what there is to say then stands
// where the name of the night was: over the row, where it cannot push anything about, and in sight on the smallest phone.

/** Where it is kept that somebody has been asked about once, after which the line that says so has done its work. */
const ASKED = "coop-troop/asked";

export interface Asking {
  /** Who has been asked about, if anybody. */
  asked: RaiderId | ActId | null;
  ask(k: RaiderId | ActId): void;
  /** What there is to say of each, by those the player could have tonight. What they do together comes after whoever comes alone. */
  told: { kind: RaiderId | ActId; act?: ActId; name: string; words: string; good: FlockId[] }[];
  /** Whoever is good against the one that has been asked about. */
  good: readonly FlockId[];
  /** The player has yet to find out that they can. */
  hint: boolean;
}

/** `hand` is every chicken there is to be had tonight, and `acts` whatever the raiders have arranged between them. */
export function useAsking(raiders: readonly RaiderId[], hand: readonly FlockId[], halfway = false, acts: readonly ActId[] = []): Asking {
  const { met } = useBriefHere();
  const [asked, setAsked] = useState<RaiderId | ActId | null>(null);
  const [hint] = useState(() => stored(ASKED) === null);
  const alone = raiders.map((kind) => {
    const { name } = RAIDERS[kind];
    // The sheet shows what it looks like, and that is all there is to know until it has been.
    if (!met.includes(kind)) return { kind, name, good: [], words: "Not met yet. Once you have, this says who is good to have along." };
    const { lines, good, also } = adviceOn(kind, hand, halfway);
    const more = also.map((k) => FLOCK[k].name).join(", ").replace(/, ([^,]*)$/, " and $1");
    return { kind, name, good, words: [...lines, ...(more ? [`Also good: ${more}.`] : [])].join(" ") };
  });
  // These are told of whether they have been met or not: nobody could guess at a ladder.
  const together = acts.map((act) => {
    const { lines, good } = adviceOnAct(act, hand);
    return { kind: act, act, name: ACTS[act].name, good, words: lines.join(" ") };
  });
  const told: Asking["told"] = [...alone, ...together];
  const ask = (k: RaiderId | ActId) => {
    setAsked(asked === k ? null : k);
    store(ASKED, "1");
  };
  return { asked, ask, told, hint, good: told.find((t) => t.kind === asked)?.good ?? [] };
}

/**
 * The name of the night and its line, or in their place what there is to say of whoever has been asked about. All of it
 * is laid out one thing over another from the start, so the sheet is the same height whichever of them is to be seen.
 */
export function BriefHead({ level, asking: { asked, told, hint } }: { level: Level; asking: Asking }) {
  const top = useRef<HTMLDivElement>(null);
  // The row may have been scrolled up to, and this out of sight.
  useEffect(() => {
    if (asked) top.current?.scrollIntoView({ block: "nearest" });
  }, [asked]);
  const now = told.find((t) => t.kind === asked);
  return (
    <div className="brief-head" ref={top}>
      <div className={now ? "away" : undefined}>
        <h2>{level.name}</h2>
        <p>{level.line}</p>
        {hint && told.length > 0 && <p className="fine">Tap a raider to see who is good against it.</p>}
      </div>
      {told.map((t) => (
        <div key={t.kind} className={t === now ? "advice" : "advice away"} aria-hidden="true">
          <strong>{t.name}</strong>
          <p>{t.words}</p>
        </div>
      ))}
      <p className="sr" role="status">{now && `${now.name}. ${now.words}`}</p>
    </div>
  );
}

/** The row of them, each a button: whoever comes, or with `acts` whatever they do together. */
export function ComingRow({ word, acts = false, asking: { asked, ask, told } }: { word: string; acts?: boolean; asking: Asking }) {
  const here = told.filter((t) => !!t.act === acts);
  return (
    <div className="coming asks" role="group" aria-label={acts ? "Coming together tonight" : "Coming tonight"}>
      <span aria-hidden="true">{word}</span>
      {here.map(({ kind, act, name }) => (
        <button key={kind} className={kind === asked ? "ask on" : "ask"} aria-pressed={kind === asked} aria-label={name} title={name} onClick={() => ask(kind)}>
          {act ? <Portrait act={act} size={38} /> : <Portrait raider={kind as RaiderId} size={here.length > 5 ? 32 : 38} />}
        </button>
      ))}
    </div>
  );
}
