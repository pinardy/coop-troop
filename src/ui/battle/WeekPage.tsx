import { useState, type CSSProperties } from "react";
import {
  DAY_NAMES, FLOCK, FLOCK_ORDER, LOADOUT, RAIDER_ORDER, RAIDERS, WEEK_NAME, WEEK_NIGHTS, dayOf, isAsleep, nightsOn, pickLoadout, sortWord, weekNight, weekSorts,
  type FlockId, type Level, type RaiderId, type Week, type WeekSort,
} from "../../game";
import { play } from "../../audio/sounds";
import { Icon } from "../common/Icon";
import { Page } from "../common/Page";
import { Portrait } from "../common/Portrait";
import { useStage } from "../common/stage";
import type { Save } from "../save/save";
import { ComingRow, useAsking } from "./Coming";
import { goldieOff, nightGround, palWords, restWords, tiredWords } from "./weekWords";
import "../../styles/week.css";
import "../../styles/pairnights.css";

// A busy week between two nights: the seven days in a row with what is coming on each, and the picking of who works
// tonight. Any day can be looked at, and any raider on it asked about, so that whoever is wanted then can be left to
// sleep now. The rules are in game/nights/busyweek.ts.

/** Whose face a day goes by. The wet one and the foggy one go by the weather. */
const FACE: Partial<Record<WeekSort, RaiderId>> = { hawks: "hawk", moles: "mole", badgers: "badger", crowd: "wolf" };
const comingOn = (l: Level): RaiderId[] => RAIDER_ORDER.filter((k) => l.pool[k] || l.boss === k);

/** Rain on water, and fog, for the days that have those in place of a face. */
function Sky({ of, size }: { of: WeekSort; size: number }) {
  return (
    <svg className="week-sky" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {of === "wet" ? (
        <>
          <path d="M6 3l-1.6 4M12 2l-1.6 4M18 3l-1.6 4M9 8l-1.6 4M15 8l-1.6 4" fill="none" stroke="#dff1fb" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M2 16.5c2.5-2.4 4.2 2.4 6.7 0s4.2 2.4 6.7 0 4.2 2.4 6.6 0M2 21c2.5-2.4 4.2 2.4 6.7 0s4.2 2.4 6.7 0 4.2 2.4 6.6 0"
            fill="none" stroke="#6fb4dd" strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : <path d="M3 6h12M8 10.5h13M3 15h11M9 19.5h12M18.5 6H21M3 10.5h1.6M17.5 15H21M3 19.5h2.6" fill="none" stroke="#e8e6dc" strokeWidth="2.4" strokeLinecap="round" />}
    </svg>
  );
}

/** What the page is told of the other player, with two at it. Then the cards are not the page's own to keep, since both are shown them as they are picked. */
export interface WeekForTwo {
  pal: string;
  most: number;
  cards: readonly FlockId[];
  onCards(cards: FlockId[]): void;
  /** Some for whoever would rather not choose. */
  some(): FlockId[];
  ready: boolean;
  onReady(): void;
  /** What the other has picked, and whether they are ready. */
  theirs: readonly FlockId[];
  palReady: boolean;
  /** It is the host who may leave it, for both. */
  host: boolean;
}

export function WeekPage({ week, flock, upgrades, best, waiting, two, onTake, onBack }: {
  week: Week;
  /** Everybody there is, asleep or not. */
  flock: readonly FlockId[];
  upgrades: readonly FlockId[];
  best: Save["week"];
  /** Another night that has been left and is waiting, which starting this one gives up. */
  waiting?: { words: string; back(): void };
  two?: WeekForTwo;
  onTake?(cards: FlockId[]): void;
  onBack(): void;
}) {
  const { h } = useStage();
  const short = h <= 480;
  const [day, setDay] = useState(week.held);
  const [own, setOwn] = useState<readonly FlockId[]>(week.tonight ?? []);
  const cards = two?.cards ?? own, setCards = two?.onCards ?? setOwn;
  const most = two?.most ?? LOADOUT, theirs = two?.theirs ?? [];
  /** Everybody who has been picked, whoever by. */
  const out = [...cards, ...theirs];
  const some = () => two?.some() ?? FLOCK_ORDER.filter((k) => pickLoadout(awake, nights[week.held]).includes(k));
  const sorts = weekSorts(week.seed);
  const nights = sorts.map((_, d) => weekNight(week.seed, d));
  const night = nights[day];
  const awake = flock.filter((k) => !isAsleep(week, k));
  const asking = useAsking(comingOn(night), flock);
  const now = asking.told.find((t) => t.kind === asking.asked);
  const today = dayOf(week);

  const toggle = (k: FlockId) => {
    if (!awake.includes(k) || theirs.includes(k) || two?.ready || (!cards.includes(k) && cards.length >= most)) return play("guard");
    play("tap");
    setCards(FLOCK_ORDER.filter((x) => cards.includes(x) !== (x === k)));
  };
  const rows = flock.length > 20 ? 3 : 2;
  const face = short ? 28 : flock.length > 20 ? 64 : 84;
  return (
    <Page
      title={two ? `${WEEK_NAME}, with ${two.pal}` : WEEK_NAME} icon="week" back={two && !two.host ? `Leave ${two.pal}` : "Leave the week for now"} onBack={onBack}
      aside={<p className="tally week-tally">{week.held} of {WEEK_NIGHTS} nights held{week.held > 0 && ` · ${week.bales} ${week.bales === 1 ? "bale" : "bales"} kept`}</p>}
    >
      <div className="week">
        <div className="week-days" role="group" aria-label="The week ahead">
          {nights.map((l, d) => {
            const sort = sorts[d];
            const raider = l.boss ?? FACE[sort];
            const state = d < week.held ? "held" : d === week.held ? "tonight" : "";
            return (
              <button
                key={d} className={`week-day at-${l.time} ${state}${d === day ? " on" : ""}`} aria-pressed={d === day} aria-current={d === week.held ? "date" : undefined}
                aria-label={`${DAY_NAMES[d]}, ${state || "to come"}: ${l.name}. ${nightGround(l)}. Coming: ${comingOn(l).map((k) => RAIDERS[k].name).join(", ")}.`}
                onClick={() => { play("tap"); setDay(d); }}
              >
                <span className="week-name">{DAY_NAMES[d].slice(0, 3)}{state === "held" && <Icon name="done" />}{state === "tonight" && <em>Tonight</em>}</span>
                <span className="week-what">
                  {raider ? <Portrait raider={raider} size={short ? 22 : 44} /> : <Sky of={sort} size={short ? 22 : 44} />}
                  <span>{l.boss ? RAIDERS[l.boss].name : sortWord(sort)}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="week-about">
          <div className="week-said" role="status">
            {now ? <p><strong>{now.name}.</strong> {now.words}</p> : (
              <>
                <h3>{DAY_NAMES[day]}: {night.name}<small>{nightGround(night)}</small></h3>
                <p>{night.line}{asking.hint && " Tap a raider to see who is good against it."}</p>
              </>
            )}
          </div>
          <ComingRow word="Coming:" asking={asking} />
        </div>
        <div className="week-flock" role="group" aria-label={`Who works ${today}`} style={{ "--across": Math.ceil(flock.length / rows) } as CSSProperties}>
          {flock.map((k) => {
            const on = cards.includes(k), pals = theirs.includes(k), asleep = isAsleep(week, k), good = asking.good.includes(k);
            const { short: how, long: about } = tiredWords(week, k, on || pals);
            const long = pals ? `Working for ${two!.pal} tonight. ${about}` : about;
            return (
              <button
                key={k} className={`pick${on ? " on" : pals ? " pals" : ""}${asleep ? " asleep" : nightsOn(week, k) ? " tired" : ""}${good ? " good" : ""}`} aria-pressed={on}
                aria-disabled={asleep || pals || two?.ready || (!on && cards.length >= most)} title={`${FLOCK[k].name}. ${long}`}
                aria-label={`${FLOCK[k].name}, ${FLOCK[k].role}${upgrades.includes(k) ? ", with her upgrade" : ""}. ${long}${good ? ` Good against ${now!.name}.` : ""}`} onClick={() => toggle(k)}
              >
                <Portrait bird={k} size={face} asleep={asleep} />
                {asleep && <i className="week-zs" aria-hidden="true">z<b>z</b></i>}
                <span>{FLOCK[k].name}</span>
                {!short && <small className="week-role">{FLOCK[k].role}</small>}
                <small>{how}</small>
                {pals && <i className="week-pals" aria-hidden="true">{two!.pal}</i>}
                {good && !pals && <i className="pick-good" aria-hidden="true">Good</i>}
              </button>
            );
          })}
        </div>
        <div className="week-foot">
          {waiting ? (
            <p className="left-waiting">
              <span>Waiting: {waiting.words}. Starting this one gives it up.</span>
              <button className="ghost" onClick={waiting.back}>Go back to it</button>
            </p>
          ) : <p className="fine" role="status">
            {two && <strong>{palWords(two)} </strong>}{cards.length > 0 && !out.includes("goldie") && (!two || theirs.length > 0) ? goldieOff : restWords(week, flock, best, !!two)}
          </p>}
          <button className="ghost" disabled={two?.ready} onClick={() => { play("tap"); setCards(some()); }}>Pick for me</button>
          {two ? (
            <button className="week-go" disabled={!cards.length} aria-pressed={two.ready} onClick={two.onReady}>
              {!two.ready && <Icon name="done" />}{two.ready ? `Waiting for ${two.pal}` : `Ready: ${cards.length} of ${most}`}
            </button>
          ) : <button className="week-go" disabled={!cards.length} onClick={() => onTake?.([...cards])}><Icon name="next" />{today}: {cards.length} of {Math.min(LOADOUT, awake.length)}</button>}
        </div>
      </div>
    </Page>
  );
}
