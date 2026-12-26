import { LEAD_ID, LEAD_LULL, LEAD_NAME, LEAD_YARDS, RAIDERS, SLINK_ASKS, gotIn, leadPack, leadStars, type Game, type Level, type RaiderId } from "../../game";
import { Icon } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import { LandingStars } from "./HowItWent";
import { SlinkPicture } from "./RivalLine";
import { SLINK_GOES, clockOf, leadOver, leadTip } from "./leadWords";
import { AskWho } from "./WhoDid";
import "../../styles/versus.css";
import "../../styles/sets.css";

// The sheets of a yard the player raids: who is in it and who there is to send, and afterwards how that went, told from
// the side of whoever sent them.

const eyebrow = (level: Level) => `${LEAD_NAME} · yard ${level.id - LEAD_ID} of ${LEAD_YARDS.length}`;

/** Everyone there is to send and what they ask. */
function Pack({ level }: { level: Level }) {
  const rule = level.lead!;
  const one = (k: RaiderId) => (
    <div key={k} className="vs-raider" title={RAIDERS[k].blurb}>
      {k === "slink" ? <SlinkPicture gear={rule.slink} size={40} /> : <Portrait raider={k} size={40} />}
      <span>{RAIDERS[k].name}</span>
      <small>{k === "slink" ? `${SLINK_ASKS}, once` : rule.pack[k]}</small>
    </div>
  );
  return <div className="vs-pack">{leadPack(rule).map(one)}</div>;
}

export function LeadBrief({ level, best, waiting, onStart, onExit }: {
  level: Level;
  /** The most stars there have been for it. */
  best: number;
  /** Another night that has been left, which starting this gives up. */
  waiting?: { words: string; back(): void };
  onStart(): void;
  onExit(): void;
}) {
  const rule = level.lead!;
  return (
    <div className="sheet-wrap">
      <div className="sheet brief wide versus lead" role="dialog" aria-label={level.name}>
        <div className="brief-main">
          <p className="eyebrow">{eyebrow(level)}</p>
          <h2>{level.name}</h2>
          <p>{level.line}</p>
          <p className="fine ground">Get one raider into the henhouse before dawn, {clockOf(rule.dawn)} away. The first down a lane only sets its bale rolling. Nobody goes for the first {LEAD_LULL} seconds.</p>
          <p className="fine ground">{rule.note}</p>
          <div className="coming" aria-label={`The keeper has ${rule.most} chickens: ${level.given!.join(", ")}`}>
            <span>The keeper's {rule.most}:</span>
            {level.given!.map((k) => <Portrait key={k} bird={k} size={30} />)}
          </div>
          <p className="fine lead-stars">
            <span>★★★ in by {clockOf(rule.by[0])}</span><span>★★ by {clockOf(rule.by[1])}</span><span>★ at all</span>{best > 0 && <span>Best so far: {"★".repeat(best)}</span>}
          </p>
        </div>
        <div className="brief-pick">
          <p className="pick-head">Yours to send</p>
          <Pack level={level} />
          <p className="fine">Your corn comes in by itself. A second of the same kind asks more while the first is still out, so mix them.</p>
          {rule.slink && <p className="fine">Slink goes himself, once. {SLINK_GOES[rule.slink]}</p>}
        </div>
        <div className="row brief-go">
          {waiting && (
            <p className="left-waiting">
              <span>Waiting: {waiting.words}. Starting this one gives it up.</span>
              <button className="ghost" onClick={waiting.back}>Go back to it</button>
            </p>
          )}
          <button className="ghost" onClick={onExit}><Icon name="back" />Back</button>
          <button onClick={onStart} autoFocus><Icon name="raiders" />Start the raid</button>
        </div>
      </div>
    </div>
  );
}

export function LeadOver({ game, onAgain, onNext, onExit }: { game: Game; onAgain(): void; /** On to the next yard, if there is one. */ onNext?(): void; onExit(): void }) {
  const won = gotIn(game);
  const { head, line } = leadOver(game);
  const stars = leadStars(game);
  const by = game.level.lead!.by;
  return (
    <div className="sheet-wrap"><AskWho game={game}>{(ask) => (
      <div className="sheet versus lead" role="dialog" aria-label={won ? `You got in: ${stars} of 3 stars` : "Nobody got in"}>
        <p className="eyebrow">{eyebrow(game.level)}</p>
        {won && <div className="won-said"><LandingStars stars={stars} /></div>}
        <h2>{head}</h2>
        <p>{line}</p>
        {won ? stars < 3 && <p className="fine">Be in by {clockOf(by[stars === 2 ? 0 : 1])} for {stars === 2 ? "three" : "two"} stars.</p> : <p className="lead-tip">{leadTip(game)}</p>}
        <div className="row">
          <button className="ghost" onClick={onExit}><Icon name="back" />The yards</button>
          <button className={won && onNext ? "ghost" : ""} onClick={onAgain} autoFocus={!won || !onNext}><Icon name="again" />{won ? "Again" : "Try again"}</button>
          {won && onNext && <button onClick={onNext} autoFocus><Icon name="next" />Next yard</button>}
        </div>
        {ask}
      </div>
    )}</AskWho></div>
  );
}
