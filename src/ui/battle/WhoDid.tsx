import { useState, type ReactNode } from "react";
import { FLOCK, whoWorked, type Game } from "../../game";
import { Icon } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import "../../styles/whodid.css";

/** What each kind of chicken has done tonight, the ones who have done most first. Their bars are shares: of all the damage, or, for corn, of all there was picked up. */
function WhoDid({ game, onDone }: { game: Game; onDone(): void }) {
  const rows = whoWorked(game);
  const most = Math.max(0.01, ...rows.map((r) => r.share));
  const paid = rows.some((r) => r.perCorn !== null);
  return (
    <div className="sheet who-did" role="dialog" aria-label="Who did what">
      <div className="who-head">
        <h2>Who did what</h2>
        <button onClick={onDone} autoFocus><Icon name="back" />Back</button>
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col" colSpan={2}>Chicken</th>
            <th scope="col" colSpan={2}>Share of the <b className="of-damage">damage</b> or the <b className="of-corn">corn</b></th>
            <th scope="col">Did</th>
            {paid && <th scope="col">Per corn spent</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ kind, n, words, of, share, perCorn }) => (
            <tr key={kind}>
              <td><Portrait bird={kind} size={30} /></td>
              <th scope="row">{FLOCK[kind].name}{n > 1 && <small> ×{n}</small>}</th>
              <td className="who-bar" aria-hidden="true">{share > 0 && <span><i className={`of-${of}`} style={{ width: `${(share / most) * 100}%` }} /></span>}</td>
              <td className="who-share">{share >= 0.005 ? `${Math.round(share * 100)}%` : ""}</td>
              <td>{words || "Nothing this time"}</td>
              {paid && <td className="who-paid">{perCorn === null ? "" : `${perCorn.toFixed(1)} ${of}`}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * The inside of a sheet about a night, with a button in its corner that puts who did what in its place for a while.
 * It is only there once somebody has been called out.
 */
export function AskWho({ game, children }: { game: Game; children(button: ReactNode): ReactNode }) {
  const [asked, setAsked] = useState(false);
  if (asked) return <WhoDid game={game} onDone={() => setAsked(false)} />;
  return children(whoWorked(game).length > 0 && (
    <button className="ghost who-ask" onClick={() => setAsked(true)} title="Who did what" aria-label="Who did what"><Icon name="tally" /></button>
  ));
}
