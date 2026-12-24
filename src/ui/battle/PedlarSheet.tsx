import { useRef } from "react";
import { BARGAINS, PEDLAR, costsOf, goesHome, stillStruck, type BargainId, type Game } from "../../game";
import { pedlarFace, pedlarPicture } from "../../render/figures/pedlar";
import { drawBargain, drawStruck, drawTurned } from "../../render/hud/pedlar";
import { Picture } from "../common/Picture";
import { useDeaf } from "./deaf";
import { helloWords } from "./pedlarWords";
import "../../styles/pedlar.css";

// Mr Pye: his two bargains, the choice before a night of having him call or not, and what has been struck with him so far.

/** What the sheet before a night needs to know of him: he is about tonight, he has not been turned away, and how to do that. A guest has no say in it. */
export interface Caller {
  on: boolean;
  onFlip?(): void;
}

export function PedlarPicture({ size, face }: { size: number; face?: boolean }) {
  return <Picture size={size} of={[face]} draw={face ? pedlarFace : pedlarPicture} />;
}

function Side({ game, id, side }: { game: Game; id: BargainId; side: "gets" | "costs" }) {
  const who = goesHome(game)?.kind;
  return (
    <span className={`bargain-side ${side}`}>
      <Picture size={52} of={[id, side, who]} draw={(ctx) => drawBargain(ctx, id, side, who)} />
      <span>
        <small>{side === "gets" ? "You get" : "The catch"}</small>
        {side === "gets" ? BARGAINS[id].gets : costsOf(game, id)}
      </span>
    </span>
  );
}

/** The two of them, and no thank you. With two playing, `pal` is the other's name, and `theirs` is that it is their turn to say. */
export function PedlarSheet({ game, pal, theirs = false, onStrike }: { game: Game; pal?: string; theirs?: boolean; onStrike(id: BargainId | null): void }) {
  const sheet = useRef<HTMLDivElement>(null);
  const offer = game.pedlar!.offer!;
  const { ready, may } = useDeaf(sheet, { cards: ".bargain, .no-thanks", shut: theirs, onKey: (n) => n <= offer.length + 1 && onStrike(offer[n - 1] ?? null) });
  return (
    <div className="sheet-wrap">
      <div ref={sheet} className="sheet pedlar" role="dialog" aria-modal="true" aria-label={`${PEDLAR} has two bargains`} aria-describedby="pye-said" tabIndex={-1}>
        <div className="pedlar-says">
          <PedlarPicture size={76} />
          <div>
            <p className="eyebrow">After wave {game.wave}</p>
            <h2>{theirs ? `${pal} is bargaining` : `${PEDLAR} has two bargains`}</h2>
            <p id="pye-said">"{helloWords(game)}"</p>
          </div>
        </div>
        {pal && <p className="fine">{theirs ? "It is for you both. You see to him the next time." : `It is for you both. ${pal} sees to him the next time.`}</p>}
        <div className={ready ? "bargains" : theirs ? "bargains deaf theirs" : "bargains deaf"}>
          {offer.map((id, i) => (
            <button key={id} className="bargain" aria-disabled={!ready} onClick={() => may() && onStrike(id)}>
              <strong><span className="bargain-key" aria-hidden="true">{i + 1}</span>{BARGAINS[id].name}</strong>
              <Side game={game} id={id} side="gets" />
              <Side game={game} id={id} side="costs" />
            </button>
          ))}
        </div>
        {!theirs && <button className="ghost no-thanks" aria-disabled={!ready} onClick={() => may() && onStrike(null)}>No, thank you</button>}
      </div>
    </div>
  );
}

/** Before a night: have him call, or not. */
export function PedlarChoice({ on, pair, onFlip }: Caller & { pair?: boolean }) {
  const pick = (want: boolean) => (
    <button className={on === want ? "tool on" : "tool"} aria-pressed={on === want} disabled={!onFlip} onClick={() => on !== want && onFlip?.()}>
      <Picture size={64} of={[want]} draw={want ? pedlarPicture : drawTurned} />
      <strong>{want ? "Let him call" : "Not tonight"}</strong>
      <small>{want ? "Once or twice, between two waves, with two bargains. Take one, or neither." : "The night as it was the first time."}</small>
    </button>
  );
  return (
    <>
      <p className="fine">{PEDLAR} is a magpie with a cart, and has gone straight. Every bargain has a catch, and he says what it is.{pair && " Whoever sent the invite may turn him away."}</p>
      <div className="tool-grid two">{pick(true)}{pick(false)}</div>
    </>
  );
}

/** What has been struck and still counts, for the pause sheet. */
export function StruckList({ game }: { game: Game }) {
  const all = stillStruck(game);
  if (!all.length) return null;
  return (
    <ul className="boon-list lines struck" aria-label={`Struck with ${PEDLAR}`}>
      {all.map(({ id, line }) => (
        <li key={id}>
          <Picture size={34} of={[id]} draw={(ctx) => drawStruck(ctx, id)} />
          <span><strong>{BARGAINS[id].name}</strong><small>{line}</small></span>
        </li>
      ))}
    </ul>
  );
}
