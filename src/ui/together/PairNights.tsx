import type { ReactNode } from "react";
import {
  DAY_NAMES, DUO_NIGHTS, ENDLESS, HARVEST, LEVELS, PAIR_SPECIALS, ROAD, ROUNDS, RUSH, SPRING, SUMMER, WEEK_ID, WEEK_NAME, WEEK_NIGHTS, WINTER, YEAR_TWO, clockWords, levelById, nightLabel,
  nightOn, untilWords, wasNight, type Day, type Level, type Week,
} from "../../game";
import { Icon, type IconName } from "../common/Icon";
import { FetePicture } from "../pages/CalendarNights";
import { Stars, YearPick, signOf } from "../pages/Menus";
import { many } from "../pages/goals";
import type { Tab } from "../pages/places";
import { DUO_AFTER, hasDuo, pairHeld, type Save } from "../save/save";
import { datesOpen, isPairOpen } from "./pairopen";
import "../../styles/pairnights.css";

// What the host of two picks from: the tabs the Nights page has, with the same switch between its two years, and over
// them whatever will not wait, which is the night that is on by the calendar and a week the two have left.

const TABS: readonly [Tab, IconName, string][] = [
  ["ten", "nights", "Ten nights"], ["winter", "winter", "Winter"], ["harvest", "harvest", "Harvest"], ["spring", "spring", "Spring"], ["summer", "summer", "Summer"], ["special", "cross", "Special"],
];
const SEASONS: Partial<Record<Tab, readonly Level[]>> = { ten: LEVELS, winter: WINTER, harvest: HARVEST, spring: SPRING, summer: SUMMER };

/** Where in the list the host is. It is kept outside, so that they come back to the same place from a night. */
export interface PairPlace {
  tab: Tab;
  again: boolean;
}

/** The day a week has got to, and how much of it is behind them. */
const weekAt = ({ held }: Week) => `${DAY_NAMES[held]} next, ${held} of ${WEEK_NIGHTS} held`;

export function PairNights({ save, mine, theirs, today, at, week, pal, stray, onPlace, onPick, onWeek }: {
  save: Save;
  /** The nights of the second year and by the calendar each of the two can open. */
  mine: readonly number[];
  theirs: readonly number[];
  today: Day;
  at: PairPlace;
  /** A week these two have left, to go on with. */
  week: Week | null;
  pal: string;
  /** Somebody else a week is waiting for, which a new one would take the place of. */
  stray?: string;
  onPlace(at: PairPlace): void;
  onPick(id: number): void;
  /** Goes on with the week that is there, or begins another. */
  onWeek(week: Week | null): void;
}) {
  const { pairBest, pairWeek } = save;
  const on = nightOn(today);
  const open = (id: number) => isPairOpen(id, mine, theirs, today);
  const starsOf = (id: number) => save.together[id] ?? save.pairMore[id] ?? 0;
  const season = SEASONS[at.tab], second = at.again && !!season;
  const nights = (list: readonly Level[], sign?: ReactNode) => (
    <ol className="pair-nights">
      {list.map((l) => {
        const shut = !open(l.id), n = starsOf(l.id);
        return (
          <li key={l.id}>
            <button
              className={`night puzzle at-${l.time}${shut ? " locked" : ""}`} disabled={shut} title={l.second?.what ?? (l.special && !l.fete ? signOf(l).line : undefined)} onClick={() => onPick(l.id)}
            >
              <span className="night-no">{sign ?? (l.fete ? <FetePicture level={l} /> : l.special ? <Icon name={signOf(l).icon} /> : wasNight(l.id))}</span>
              <span className="night-name">{l.name}</span>
              {shut ? <small>Hold night {wasNight(l.id)} first</small> : <Stars n={n} label={`${nightLabel(l)}: ${n} of 3 stars for two`} />}
            </button>
          </li>
        );
      })}
    </ol>
  );
  const far = (id: number, icon: IconName, name: string, best: string, onGo = () => onPick(id)) => (
    <li>
      <button className="night puzzle at-night" onClick={onGo}>
        <span className="night-no"><Icon name={icon} /></span>
        <span className="night-name">{name}</span>
        <small>{best}</small>
      </button>
    </li>
  );
  const dates = datesOpen(mine, theirs, today);
  return (
    <>
      {(on || week) && (
        <div className="pair-now">
          {on && (
            <button className="fete-now" onClick={() => onPick(on.level.id)}>
              <FetePicture level={on.level} />
              <span className="fete-words">
                <span className="fete-name">{on.level.name}<Stars n={starsOf(on.level.id)} label={`${starsOf(on.level.id)} of 3 stars for two`} /></span>
                <span className="fete-until">{untilWords(today, on.to)}</span>
              </span>
            </button>
          )}
          {week && (
            <button className="night night-special week" onClick={() => onWeek(week)}>
              <span className="night-no"><Icon name="week" /></span>
              <span className="night-name">Your week with {pal}</span>
              <span className="night-foot"><span>{weekAt(week)}</span></span>
            </button>
          )}
        </div>
      )}
      <div className="pair-which">
        <div className="row chips pair-tabs" role="group" aria-label="Which nights">
          {TABS.map(([k, icon, name]) => (
            <button key={k} className={at.tab === k ? "chip on" : "chip"} aria-pressed={at.tab === k} onClick={() => onPlace({ ...at, tab: k })}><Icon name={icon} />{name}</button>
          ))}
        </div>
        {season && ROAD.some((l) => open(YEAR_TWO + l.id)) && <YearPick again={at.again} onPick={(again) => onPlace({ ...at, again })} />}
      </div>
      {season ? (
        <>
          {second && <p className="fine">The same nights, each with one thing changed. One of you has to have held it in the first year.</p>}
          {nights(second ? season.map((l) => levelById(YEAR_TWO + l.id)) : season)}
        </>
      ) : (
        <>
          <h3>How far can you get?</h3>
          <ul className="pair-nights">
            {far(WEEK_ID, "week", week ? "Another busy week" : WEEK_NAME, pairWeek.nights
              ? `Best ${pairWeek.nights === WEEK_NIGHTS ? "all seven" : many(pairWeek.nights, "night")}, ${many(pairWeek.bales, "bale")}` : "Seven nights, one flock", () => onWeek(null))}
            {far(RUSH.id, "rush", RUSH.name, pairBest.time ? `Best ${clockWords(pairBest.time, true)}` : pairBest.rounds ? `Best ${pairBest.rounds} of ${ROUNDS.length} rounds` : "Against the clock")}
            {far(ENDLESS.id, "endless", ENDLESS.name, pairBest.waves ? `Best ${many(pairBest.waves, "wave")}` : "No last wave")}
          </ul>
          {(stray || week) && <p className="fine">A busy week is waiting for you and {stray || pal}. Holding the first night of another takes its place.</p>}
          {dates.length > 0 && <h3>By the calendar</h3>}
          {dates.length > 0 && nights(dates)}
          <h3>A rule of their own</h3>
          {nights(PAIR_SPECIALS)}
          <h3>Made for two</h3>
          {hasDuo(save) ? (
            <>
              <p className="fine">A fence across the yard, and a side each. Nobody holds one of these alone.</p>
              {nights(DUO_NIGHTS, <Icon name="pair" />)}
            </>
          ) : <p className="fine">A fence across the yard, and a side each. These open once {DUO_AFTER} nights have been held together: {pairHeld(save)} so far.</p>}
        </>
      )}
    </>
  );
}
