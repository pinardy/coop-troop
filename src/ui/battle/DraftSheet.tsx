import { useEffect, useRef } from "react";
import {
  BOONS, DRAFT_NAME, DRAFT_YARDS, FLOCK, ROWS, draftBoonLine, draftOffer, takeDraft,
  type Draft, type DraftPick as Pick,
} from "../../game";
import { OLD_WAYS } from "../../game/birds/helpers";
import { play } from "../../audio/sounds";
import { Icon } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import { useStage } from "../common/stage";
import { BoonList, BoonPicture } from "./BoonSheet";
import "../../styles/boons.css";
import "../../styles/draft.css";

// A run with a scratch flock, where it shows outside the yard: the choice of three between two yards, and what
// the sheet before a yard says about the run so far. The rules are in game/nights/draft.ts.

const COUNT = ["No bale", "One bale", "Two bales", "Three bales", "Four bales", "Every bale"] as const;
export const balesLeft = (d: { gone: readonly number[] }) => `${COUNT[ROWS - d.gone.length]} standing`;
const last = (d: Draft) => d.held === DRAFT_YARDS - 1;

/** What the sheet before a yard says of the run: how it works to begin with, and after that how it stands. */
export function DraftBrief({ draft }: { draft: Draft }) {
  if (!draft.held) {
    return (
      <p className="fine ground">
        Six yards, each worse than the last. Hold one and you pick a chicken or a boon to take on with you. A bale that rolls stays rolled until the
        last yard, and the first yard lost ends it. Your own flock and its upgrades stay at home.
      </p>
    );
  }
  return (
    <>
      <p className="fine ground">{last(draft) ? "Every bale is back for the last yard" : balesLeft(draft)}. Score so far: {draft.score.toLocaleString()}.</p>
      <BoonList boons={draft.boons} />
    </>
  );
}

/** The choice of three after a yard has been held. It is a screen of its own, since the yard it leads to is not made until the choice is. */
export function DraftPick({ draft, best, onPick, onExit }: { draft: Draft; best: number; onPick(next: Draft): void; onExit(): void }) {
  const offer = draftOffer(draft);
  const sheet = useRef<HTMLDivElement>(null);
  // Smaller pictures on a phone, where the sheet has the whole height of the screen and no more.
  const size = useStage().h < 450 ? 60 : 84;
  const take = (pick: Pick | undefined) => {
    if (!pick) return;
    play("pick");
    onPick(takeDraft(draft, pick));
  };
  const live = useRef(take);
  live.current = take;
  useEffect(() => {
    // The sheet takes the focus and not a card, so that a key still on its way down from the yard picks nothing.
    sheet.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      live.current(offer[Number(e.key) - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="battle draft-yard">
      <div className="sheet-wrap">
        <div ref={sheet} className="sheet boons draft" role="dialog" aria-modal="true" aria-label="Pick one to take on" tabIndex={-1}>
          <p className="eyebrow">{DRAFT_NAME}: {draft.held} of {DRAFT_YARDS} held</p>
          <h2>Pick one to take on</h2>
          <div className="boon-cards">
            {offer.map((pick, i) => {
              const bird = pick.bird && FLOCK[pick.bird];
              return (
                <button key={pick.bird ?? pick.boon} className="boon" onClick={() => take(pick)}>
                  <span className="boon-key" aria-hidden="true">{i + 1}</span>
                  <span className="draft-kind">{bird ? `Joins · ${bird.role}, ${bird.cost} corn` : "Boon"}</span>
                  {pick.bird ? <Portrait bird={pick.bird} size={size} /> : <BoonPicture id={pick.boon} size={size} />}
                  <strong>{bird ? bird.name : BOONS[pick.boon!].name}</strong>
                  <span className="boon-line">{bird ? OLD_WAYS[bird.id] ?? bird.tip : draftBoonLine(draft, pick.boon!)}</span>
                </button>
              );
            })}
          </div>
          <div className="coming" aria-label={`Your flock: ${draft.birds.map((k) => FLOCK[k].name).join(", ")}`}>
            <span>Your flock:</span>
            {draft.birds.map((k) => <Portrait key={k} bird={k} size={30} />)}
          </div>
          <BoonList boons={draft.boons} />
          <p className="fine">
            {last(draft) ? "Every bale is put back for the last yard" : balesLeft(draft)} ·
            Score {draft.score.toLocaleString()}{best > draft.score && ` · Best ${best.toLocaleString()}`}
          </p>
          <div className="row draft-ways">
            <button className="ghost" onClick={onExit}><Icon name="leave" />Leave for now</button>
            <span className="fine">The run waits for you on the title.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
