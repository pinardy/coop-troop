import { useEffect, useRef, type ReactNode } from "react";
import {
  BOONS, FLOCK, LOADOUT, ROWS, WAY_STEPS, WINDING_NAME, branchesOf, canTake, draftBoonLine, metBy, wayPlace,
  type Way, type WayDeal, type WayMove,
} from "../../game";
import { OLD_WAYS } from "../../game/birds/helpers";
import { play } from "../../audio/sounds";
import { Icon } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import { useStage } from "../common/stage";
import { BoonList, BoonPicture } from "./BoonSheet";
import { balesLeft } from "./DraftSheet";
import "../../styles/boons.css";
import "../../styles/draft.css";
import "../../styles/way.css";

// A run along the winding road, where it shows outside the yard and off the map: what there is to pick after a yard,
// at the trader, or from somebody by the road, and what the sheet before a yard says about the run. The rules are in
// game/nights/winding.ts, and the map is in WayMap.tsx.

const bales = (n: number) => (n === 1 ? "one bale" : `${["No", "One", "Two", "Three", "Four", "Every"][n].toLowerCase()} ${n === ROWS ? "bale" : "bales"}`);

/** What the sheet before a yard says of the run so far. */
export function WayBrief({ way }: { way: Way }) {
  return (
    <>
      {way.held === 0 && <p className="fine ground">
        Hold it and there is something to pick, and corn for your purse. A bale that rolls stays rolled. The first yard lost ends the run, and your
        own flock and its upgrades stay at home.
      </p>}
      {way.held > 0 && <p className="fine ground">{balesLeft(way)}.{way.path.length < WAY_STEPS && ` ${way.corn} corn in your purse, which is for the trader and not for the yard.`}</p>}
      <BoonList boons={way.boons} />
    </>
  );
}

/** Who has joined, with a mark on those who have an upgrade. */
export function WayFlock({ way, size = 30 }: { way: Way; size?: number }) {
  const say = way.birds.map((k) => (way.ups.includes(k) ? `${FLOCK[k].name}, with ${branchesOf(k)[Number(way.second.includes(k))].name}` : FLOCK[k].name));
  return (
    <div className="coming way-flock" role="img" aria-label={`Your flock: ${say.join("; ")}`}>
      {way.birds.map((k) => (
        <span
          key={k} className={way.ups.includes(k) ? "way-bird better" : "way-bird"}
          title={way.ups.includes(k) ? `${FLOCK[k].name}: ${branchesOf(k)[Number(way.second.includes(k))].line}` : FLOCK[k].name}
        >
          <Portrait bird={k} size={size} />
        </span>
      ))}
    </div>
  );
}

/** The top of the sheet: where the run is, what there is to do there, and a line about it. */
function headOf(way: Way): { head: string; line?: string } {
  const place = wayPlace(way)!;
  if (place.kind === "trader") return { head: "The trader", line: "Everything has a price, and it goes no lower. Buy what you like and go on." };
  if (place.kind === "rest") return { head: "A night in the hay barn", line: "There is time for one thing before morning." };
  if (place.kind === "meet") {
    const who = metBy(way.stock);
    if (who === "stray") return { head: "A stray at the gate", line: "She has walked a long way, and she would sooner not walk any further." };
    if (who === "cart") return { head: "A cart in the ditch", line: "The farmer is out of breath, and there is hay and corn all over the road." };
    return { head: "An old hen on a wall", line: "She has seen a great many foxes, and is in the mood to talk." };
  }
  const more = way.took.length > 0;
  return { head: more ? "And one more" : way.left > 1 ? "Pick two to take on" : "Pick one to take on" };
}

/** What one of the things on offer says on its card. */
function cardOf(way: Way, d: WayDeal): { kind: string; name: string; line: string; picture(size: number): ReactNode } {
  const met = wayPlace(way)!.kind === "meet" ? metBy(way.stock) : null;
  if (d.bird) {
    const bird = FLOCK[d.bird];
    return { kind: `Joins · ${bird.role}`, name: bird.name, line: `${OLD_WAYS[d.bird] ?? bird.tip} ${bird.cost} corn a time.`, picture: (size) => <Portrait bird={bird.id} size={size} /> };
  }
  if (d.up) {
    const { name, line } = branchesOf(d.up)[Number(!!d.second)];
    return { kind: `Upgrade · ${FLOCK[d.up].name}`, name, line, picture: (size) => <Portrait bird={d.up} size={size} /> };
  }
  if (d.boon) return { kind: "Boon", name: BOONS[d.boon].name, line: draftBoonLine(way, d.boon), picture: (size) => <BoonPicture id={d.boon!} size={size} /> };
  if (d.bales) {
    const n = Math.min(d.bales, way.gone.length);
    return {
      kind: "Bales", name: met ? "Help push it out" : "Fresh straw",
      line: n ? `${bales(n)[0].toUpperCase()}${bales(n).slice(1)} put back.` : "Every bale is standing.",
      picture: (size) => <BoonPicture id="bale" size={size} />,
    };
  }
  return {
    kind: "Corn", name: met === "stray" ? "Walk her home" : met === "cart" ? "Pick up the corn" : `${d.corn} corn`, line: `${d.corn} corn for your purse.`,
    picture: (size) => <span className="way-corn" style={{ width: size, height: size }}><Icon name="corn" size={size * 0.66} /></span>,
  };
}

/** Why one of them cannot be had, or "" when it can. */
function whyNot(way: Way, d: WayDeal, taken: boolean): string {
  if (taken) return "Taken";
  if (canTake(way, d)) return "";
  if (way.corn + (d.corn ?? 0) < 0) return "Not enough corn";
  if (d.bird && way.birds.length >= LOADOUT) return "The flock is full";
  return "No use to you";
}
/** What it asks for. */
const priceOf = (d: WayDeal) => ((d.corn ?? 0) < 0 ? `${-d.corn!} corn` : (d.bales ?? 0) < 0 ? "For one of your bales" : "");

/** What there is to pick or to buy where the run has come to. A screen of its own, as Scratch flock's is. */
export function WayStop({ way, onMove, onExit }: { way: Way; onMove(m: WayMove): void; onExit(): void }) {
  const sheet = useRef<HTMLDivElement>(null);
  const place = wayPlace(way)!;
  const shop = place.kind === "trader";
  const short = useStage().h < 450;
  const size = short ? 56 : 84;
  const take = (n: number) => {
    const d = way.stock[n];
    if (!d) return;
    if (whyNot(way, d, way.took.includes(n))) return play("guard");
    play("pick");
    onMove({ k: "take", n });
  };
  const live = useRef(take);
  live.current = take;
  useEffect(() => {
    // The sheet takes the focus and not a card, so that a key still on its way down from before picks nothing.
    sheet.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (Number(e.key) >= 1) return live.current(Number(e.key) - 1);
      const way = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!way) return;
      const cards = [...(sheet.current?.querySelectorAll<HTMLButtonElement>(".boon") ?? [])];
      const at = cards.indexOf(document.activeElement as HTMLButtonElement);
      cards[at < 0 ? (way > 0 ? 0 : cards.length - 1) : (at + way + cards.length) % cards.length]?.focus();
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const { head, line } = headOf(way);
  return (
    <div className="battle draft-yard">
      <div className="sheet-wrap">
        <div ref={sheet} className={`sheet boons draft way-stop of-${way.stock.length}`} role="dialog" aria-modal="true" aria-label={head} tabIndex={-1}>
          <p className="eyebrow">{WINDING_NAME}: {place.step + 1} of {WAY_STEPS}{place.level && `, ${place.name} held`}</p>
          <h2>{head}</h2>
          {line && <p className="fine">{line}</p>}
          <div className="boon-cards">
            {way.stock.map((d, i) => {
              const card = cardOf(way, d);
              const why = whyNot(way, d, way.took.includes(i));
              const price = priceOf(d);
              return (
                <button key={i} className={why ? "boon shut" : "boon"} aria-disabled={!!why} onClick={() => take(i)}>
                  <span className="boon-key" aria-hidden="true">{i + 1}</span>
                  <span className="draft-kind">{card.kind}</span>
                  {card.picture(size)}
                  <strong>{card.name}</strong>
                  <span className="boon-line">{card.line}</span>
                  {(price || why) && <span className="way-price">{why && why !== "Taken" && price ? `${price}. ${why}` : why || price}</span>}
                </button>
              );
            })}
          </div>
          <div className="way-has">
            <WayFlock way={way} />
            <span className="fine" role="status"><Icon name="corn" />{way.corn} corn · {balesLeft(way)}</span>
          </div>
          {!short && <BoonList boons={way.boons} />}
          <div className="row draft-ways">
            <button className="ghost" onClick={onExit}><Icon name="leave" />Leave for now</button>
            {shop ? <button onClick={() => { play("tap"); onMove({ k: "on" }); }}><Icon name="next" />On your way</button> : <span className="fine">The run waits for you on the title.</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
