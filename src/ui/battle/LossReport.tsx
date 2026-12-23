import { useMemo } from "react";
import { lossReport, type FlockId, type Game } from "../../game";
import { Meet } from "./Meet";
import "../../styles/yard.css";

/** What happened on a night that was lost: who got through and where, how it had gone till then, and what to try next. */
export function LossReport({ game, hand }: { game: Game; hand: readonly FlockId[] }) {
  // The yard has stopped by now, so once is enough.
  const r = useMemo(() => lossReport(game, hand), [game]);
  return (
    <div className="loss">
      <Meet raider={r.who} size={52} title={r.head}>{r.then}</Meet>
      <dl>
        {r.facts.map((f) => (
          <div key={f.name}>
            <dt>{f.name}</dt>
            <dd>{f.value}</dd>
          </div>
        ))}
      </dl>
      <p className="loss-advice">{r.advice}</p>
    </div>
  );
}
