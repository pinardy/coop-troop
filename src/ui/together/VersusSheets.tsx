import {
  FLOCK, HZ, LOADOUT, RAIDERS, ROWS, VS_LULL, VS_NIGHT, VS_PACK, VS_PRICE, costOf, keptBales, vsWinner, type FlockId, type Game,
} from "../../game";
import { Icon } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import type { About } from "../battle/words";
import { GuestWaits } from "./Rejoin";
import { AskWho } from "../battle/WhoDid";
import "../../styles/versus.css";

// The sheets of a versus night, where what is said goes by which side of it the player is on: the one before it,
// with chickens to choose or a pack to look over, and the one after, with the way to another go.

/** The night's length as it is said: "four minutes". */
export const VS_LONG = `${["no", "one", "two", "three", "four", "five", "six"][VS_NIGHT / 60] ?? VS_NIGHT / 60} minutes`;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const LANES = ["top", "second", "middle", "fourth", "bottom"] as const;

/** What the two have won between them, this player's first. */
export const scoreLine = (score: readonly [number, number], me: 0 | 1, pal: string) => `You ${score[me]} · ${pal} ${score[me ? 0 : 1]}`;

interface Told {
  about: About;
  game: Game;
  onExit(): void;
}

export function VersusBrief({ about, game, flock, loadout, other, ready, onToggle, onStart, onExit }: Told & {
  /** Every bird the keeper may pick from, and the cards taken. */
  flock: readonly FlockId[];
  loadout: readonly FlockId[];
  /** The other's cards and whether they are ready, and whether this player is. */
  other: { cards: readonly FlockId[]; ready: boolean };
  ready: boolean;
  onToggle(k: FlockId): void;
  onStart(): void;
}) {
  const pair = about.pair!;
  const keeping = pair.me === game.vs!.keeper;
  const most = Math.min(LOADOUT, flock.length);
  const pack = (
    <div className={keeping ? "vs-pack small" : "vs-pack"}>
      {VS_PACK.map((k) => (
        <div key={k} className="vs-raider" title={RAIDERS[k].blurb}>
          <Portrait raider={k} size={keeping ? 30 : 40} />
          <span>{RAIDERS[k].name}</span>
          <small>{VS_PRICE[k]}</small>
        </div>
      ))}
    </div>
  );
  return (
    <div className="sheet-wrap">
      <div className="sheet brief wide versus" role="dialog" aria-label="Versus">
        <div className="brief-main">
          <p className="eyebrow">Versus{pair.vs && pair.vs.score[0] + pair.vs.score[1] > 0 ? ` · ${scoreLine(pair.vs.score, pair.me, pair.pal)}` : ""}</p>
          <h2>{keeping ? "Keep the coop" : "Raid the coop"}</h2>
          {keeping ? (
            <>
              <p>{pair.pal} has the den, and sends the raiders. Last until dawn, {VS_LONG} away, and see off whoever is still on the grass.</p>
              <p className="fine ground">The first raider down a lane sets its bale rolling. One that gets in after that ends the night. Nobody comes for the first {VS_LULL} seconds.</p>
              <p className="pick-head">{pair.pal} can send</p>
              {pack}
            </>
          ) : (
            <>
              <p>{pair.pal} keeps the coop. Get one raider into the henhouse before dawn, {VS_LONG} away.</p>
              <p className="fine ground">The first down a lane only sets its bale rolling, so it takes two. Anyone still on the grass at dawn may finish what they started.</p>
              <p className="fine ground">Your corn comes in by itself, faster as the night goes on. Pick a raider, then tap a lane. Nobody goes for the first {VS_LULL} seconds.</p>
            </>
          )}
        </div>
        <div className="brief-pick">
          {keeping ? (
            <>
              <p className="pick-head">Take six: {loadout.length} of {most}</p>
              <div className="pick-grid">
                {flock.map((k) => {
                  const on = loadout.includes(k);
                  return (
                    <button key={k} className={on ? "pick on" : "pick"} aria-pressed={on} disabled={ready || (!on && loadout.length >= most)} onClick={() => onToggle(k)} title={FLOCK[k].blurb}>
                      <Portrait bird={k} size={40} />
                      <span>{FLOCK[k].name}</span>
                      <small>{FLOCK[k].role} · {costOf(game, k)}</small>
                    </button>
                  );
                })}
              </div>
              <p className="fine">Your corn is your own, and so is {pair.pal}'s.{other.ready ? ` ${pair.pal} is ready.` : ""}</p>
            </>
          ) : (
            <>
              <p className="pick-head">Yours to send</p>
              {pack}
              <div className="coming pal">
                <span>{pair.pal}{other.ready ? " is ready, with:" : other.cards.length ? " takes:" : " is choosing"}</span>
                {other.cards.map((k) => <Portrait key={k} bird={k} size={30} pal />)}
              </div>
            </>
          )}
        </div>
        <div className="row brief-go">
          {pair.me === 0 && <button className="ghost" onClick={onExit}><Icon name="back" />Back</button>}
          <button disabled={keeping && !loadout.length} onClick={onStart} autoFocus>
            {!ready && <Icon name="done" />}
            {ready ? `Waiting for ${pair.pal}` : "Ready"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** How it ended, for the one who is looking at it. */
function overWords(g: Game, me: 0 | 1, pal: string): { head: string; line: string } {
  const keeping = me === g.vs!.keeper;
  const { sent } = g.vs!;
  const all = `${sent === 1 ? "the one raider" : `all ${sent} raiders`}`;
  if (g.status === "won") {
    const bales = keptBales(g);
    const left = `${bales === ROWS ? "Every bale" : `${bales} of the ${ROWS} bales`} still standing.`;
    return keeping
      ? { head: "Held until dawn", line: sent ? `${pal} sent ${sent}, and not one got in. ${left}` : `${pal} sent nobody at all.` }
      : { head: "Home hungry", line: sent ? `${pal} saw off ${all} you sent. ${left}` : "You sent nobody at all." };
  }
  const who = RAIDERS[g.lostTo ?? "fox"].name.toLowerCase();
  const when = `down the ${LANES[g.lostRow] ?? "middle"} lane, with ${clock(Math.max(0, VS_NIGHT - g.tick / HZ))} of the night to go`;
  return keeping ? { head: "They got the eggs", line: `A ${who} got in ${when}.` } : { head: "Into the henhouse", line: `Your ${who} got in ${when}.` };
}

export function VersusOver({ about, game, onAgain, onExit }: Told & { onAgain(): void }) {
  const pair = about.pair!;
  const won = vsWinner(game) === pair.me;
  const { head, line } = overWords(game, pair.me, pair.pal);
  return (
    <div className="sheet-wrap"><AskWho game={game}>{(ask) => (
      <div className="sheet versus" role="dialog" aria-label={won ? "You won" : "You lost"}>
        <p className="eyebrow">Versus · {won ? "you won" : `${pair.pal} won`}</p>
        <h2>{head}</h2>
        <p>{line}</p>
        {pair.vs && <p className="vs-score" aria-label={`Nights won: ${scoreLine(pair.vs.score, pair.me, pair.pal)}`}>{scoreLine(pair.vs.score, pair.me, pair.pal)}</p>}
        <div className="row">
          {pair.me === 1 ? <GuestWaits pal={pair.pal} gone={pair.gone} to="pick what is next" onLeave={onExit} /> : (
            <>
              <button className="ghost" onClick={onExit}><Icon name="back" />Back</button>
              <button className="ghost" onClick={onAgain}><Icon name="again" />Same sides</button>
              {pair.vs && <button onClick={pair.vs.onSwap} autoFocus><Icon name="pair" />Swap sides</button>}
            </>
          )}
        </div>
        {pair.me === 0 && <p className="fine">Swap, and you {game.vs!.keeper === 0 ? "have the den" : "keep the coop"} next.</p>}
        {ask}
      </div>
    )}</AskWho></div>
  );
}
