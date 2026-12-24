import { useEffect, useRef } from "react";
import { FLOCK, GOLDEN_LINE, GOLDEN_NAME, POWERS, RANKS, pairingsOf, type FlockId, type TraitId } from "../../game";
import { drawRosette } from "../../render/figures/chicken";
import { drawBolt } from "../../render/hud/power";
import { drawGoldCob, oval } from "../../render/yard/things";
import { INK, STRAW } from "../../palette";
import { Icon } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import { flockOf, toSpend, type Save } from "../save/save";
import { Purse, UpgradeMark, UpgradeRow, healthOf, priceOf, readyOf, type Buying } from "./Upgrade";
import { MemoryLines, TraitMark, TraitRow } from "./Traits";
import "../../styles/birdsheet.css";

// All there is to know about one bird: what the flock page has room for, and what can be done for her in the yard.

/** The small marks the yard uses: the rosettes of the two promotions, red and blue, and the golden cob. */
export function Badge({ of, size = 34 }: { of: 1 | 2 | "cob" | "power"; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const sharp = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(size * sharp);
    const ctx = canvas.getContext("2d")!;
    ctx.scale((size * sharp) / 40, (size * sharp) / 40);
    if (of === "cob") drawGoldCob(ctx, 20, 20, 13, 0);
    else if (of === "power") {
      oval(ctx, 20, 20, 15, 15, STRAW);
      drawBolt(ctx, 20, 20, 15, INK);
    }
    else drawRosette(ctx, 20, 15, 11.5, of);
  }, [of, size]);
  return <canvas ref={ref} className="badge" style={{ width: size, height: size }} aria-hidden="true" />;
}

const Extra = ({ of, name, line }: { of: 1 | 2 | "cob" | "power"; name: string; line: string }) => (
  <div className="extra">
    <Badge of={of} />
    <p>
      {name && <strong>{name}</strong>}
      {line}
    </p>
  </div>
);

export function BirdSheet({ save, bird, onHat, onTurn, onBuy, onBoth, onReturn, onTrait, onBack }: { save: Save; bird: FlockId; onTrait(k: FlockId, id: TraitId): void; onHat(): void; onTurn(k: FlockId): void; onBack(): void } & Buying) {
  const def = FLOCK[bird];
  const upgraded = save.upgrades.includes(bird);
  const ranks = RANKS[bird];
  const pairs = pairingsOf(bird);
  const trait = save.memory[bird]?.trait;
  const mine = flockOf(save);
  const turn = (by: number) => onTurn(mine[(mine.indexOf(bird) + by + mine.length) % mine.length]);
  const keys = useRef({ turn, onBack });
  keys.current = { turn, onBack };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") keys.current.onBack();
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") keys.current.turn(e.key === "ArrowLeft" ? -1 : 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="sheet-wrap bird-wrap" onClick={(e) => e.target === e.currentTarget && onBack()}>
      <div className="sheet bird-sheet" role="dialog" aria-modal="true" aria-label={def.name}>
        <div className="almanac bird-cols">
          <section>
            <div className="bird-head">
              <span className="face">
                <Portrait bird={bird} size={72} />
                {upgraded && <UpgradeMark both={save.both.includes(bird)} />}
                {trait && <TraitMark id={trait} />}
              </span>
              <h2>{def.name} <span className="tag">{def.role}</span></h2>
            </div>
            <p>{def.blurb}</p>
            <p className="fine">{priceOf(bird, save)} corn · ready again in {readyOf(bird, save)}s · health {healthOf(bird, save).toLocaleString()}</p>
            <MemoryLines save={save} bird={bird} />
            {pairs.length > 0 && <h3>Next to others</h3>}
            {pairs.map((p) => <p key={p.name} className="pairing"><strong>{p.name}</strong>{p.line}</p>)}
          </section>
          <section>
            <h3>{ranks ? `Promote in the yard, one way or the other, for ${priceOf(bird, save) * 2} corn` : "No promotions"}</h3>
            {ranks ? ranks.map((r, i) => <Extra key={r.name} of={(i + 1) as 1 | 2} name={r.name} line={`${r.line}.`} />) : <p className="fine">{def.name} goes off once and is gone.</p>}
            {POWERS[bird] && <Extra of="power" name={`Then tap for a power: ${POWERS[bird].name}`} line={`${POWERS[bird].line} Every ${POWERS[bird].every} seconds.`} />}
            <h3>Give a golden cob</h3>
            {GOLDEN_LINE[bird] ? <Extra of="cob" name={GOLDEN_NAME[bird]} line={GOLDEN_LINE[bird]} /> : <p className="fine">Gone too soon to eat one.</p>}
          </section>
          <UpgradeRow save={save} bird={bird} onBuy={onBuy} onBoth={onBoth} onReturn={onReturn} />
          <TraitRow save={save} bird={bird} onTrait={onTrait} />
        </div>
        <div className="bird-foot">
          <Purse n={toSpend(save)} />
          <button className="ghost hat-button" onClick={onHat}><Icon name="hat" />Hat</button>
          <button className="ghost" aria-label="The bird before" onClick={() => turn(-1)}><Icon name="back" /></button>
          <button className="ghost" aria-label="The next bird" onClick={() => turn(1)}><Icon name="on" /></button>
          <button onClick={onBack} autoFocus><Icon name="done" />Done</button>
        </div>
      </div>
    </div>
  );
}
