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
import { goldieOff, nightGround, restWords, tiredWords } from "./weekWords";
import "../../styles/week.css";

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

export function WeekPage({ week, flock, upgrades, best, waiting, onTake, onBack }: {
  week: Week;
  /** Everybody there is, asleep or not. */
  flock: readonly FlockId[];
  upgrades: readonly FlockId[];
  best: Save["week"];
  /** Another night that has been left and is waiting, which starting this one gives up. */
  waiting?: { words: string; back(): void };
  onTake(cards: FlockId[]): void;
  onBack(): void;
}) {
  const { h } = useStage();
  const short = h <= 480;
  const [day, setDay] = useState(week.held);
  const [cards, setCards] = useState<readonly FlockId[]>(week.tonight ?? []);
  const sorts = weekSorts(week.seed);
  const nights = sorts.map((_, d) => weekNight(week.seed, d));
  const night = nights[day];
  const awake = flock.filter((k) => !isAsleep(week, k));
  const asking = useAsking(comingOn(night), flock);
  const now = asking.told.find((t) => t.kind === asking.asked);
  const today = dayOf(week);

  const toggle = (k: FlockId) => {
    if (!awake.includes(k) || (!cards.includes(k) && cards.length >= LOADOUT)) return play("guard");
    play("tap");
    setCards(FLOCK_ORDER.filter((x) => cards.includes(x) !== (x === k)));
  };
  const rows = flock.length > 20 ? 3 : 2;
  const face = short ? 28 : flock.length > 20 ? 64 : 84;
  return (
    <Page
      title={WEEK_NAME} icon="week" back="Leave the week for now" onBack={onBack}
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
            const on = cards.includes(k), asleep = isAsleep(week, k), good = asking.good.includes(k);
            const { short: how, long } = tiredWords(week, k, on);
            return (
              <button
                key={k} className={`pick${on ? " on" : ""}${asleep ? " asleep" : nightsOn(week, k) ? " tired" : ""}${good ? " good" : ""}`} aria-pressed={on}
                aria-disabled={asleep || (!on && cards.length >= LOADOUT)} title={`${FLOCK[k].name}. ${long}`}
                aria-label={`${FLOCK[k].name}, ${FLOCK[k].role}${upgrades.includes(k) ? ", with her upgrade" : ""}. ${long}${good ? ` Good against ${now!.name}.` : ""}`} onClick={() => toggle(k)}
              >
                <Portrait bird={k} size={face} asleep={asleep} />
                {asleep && <i className="week-zs" aria-hidden="true">z<b>z</b></i>}
                <span>{FLOCK[k].name}</span>
                {!short && <small className="week-role">{FLOCK[k].role}</small>}
                <small>{how}</small>
                {good && <i className="pick-good" aria-hidden="true">Good</i>}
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
          ) : <p className="fine" role="status">{cards.length > 0 && !cards.includes("goldie") ? goldieOff : restWords(week, flock, best)}</p>}
          <button className="ghost" onClick={() => { play("tap"); setCards(FLOCK_ORDER.filter((k) => pickLoadout(awake, nights[week.held]).includes(k))); }}>Pick for me</button>
          <button className="week-go" disabled={!cards.length} onClick={() => onTake([...cards])}><Icon name="next" />{today}: {cards.length} of {Math.min(LOADOUT, awake.length)}</button>
        </div>
      </div>
    </Page>
  );
}
