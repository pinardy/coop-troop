import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  SETS, SET_NAMES, SET_ORDER, LONG_NAME, BOTH_COST, DAILY_ID, DIFFICULTIES, DIFFICULTY_NAMES, DRAFT_ID, DRAFT_NAME, DRAFT_YARDS, ENDLESS, LONG_ID, FLOCK, FLOCK_ORDER,
  GOLDEN_LINE, LEVELS, MARKS, MARK_ORDER, RAIDERS, RAIDER_ORDER, RANKS, ROUNDS, SHOWDOWN, SHOWDOWN_ID, RUSH, RUSH_ID, SPECIALS, UPGRADE_COST,
  WAY_STEPS, WEEK_ID, WEEK_NAME, WEEK_NIGHTS,
  WINDING_ID, WINDING_NAME, WINTER, HARVEST, SPRING, SUMMER, challengeText, clockWords, dailyLevel, isHarvest, isSpring, isSummer, isWinter, nightLabel, todayKey, twistWords,
  ROAD, SECOND_YEAR, YEAR_TWO, levelById, wasNight, type FlockId, type HatId, type Level, type SetId, type TraitId, type Nest,
} from "../../game";
import { Badge, BirdSheet } from "../flock/BirdSheet";
import { SET_PAGES } from "./setPages";
import { CalendarNights } from "./CalendarNights";
import { Demo } from "./Demo";
import { FarmButton } from "./FarmButton";
import { FullButton } from "../common/FullButton";
import { useEscape } from "../common/hooks";
import { Icon, type IconName } from "../common/Icon";
import { Page } from "../common/Page";
import { Portrait } from "../common/Portrait";
import { Stars } from "../common/Stars";
import { many } from "./goals";
import { groupsOf, isSecondFrom, tabFor, type Group, type Offer, type Tab } from "./places";
import {
  HANDICAP_MOST, STARRED, canUpgradeAny, flockOf, handicapTotal, medalsOf, showdownIn, streakOn, toSpend, type Save, winterWaits, harvestWaits, springWaits,
  summerWaits, traitsWaiting, hasSecond, isSecondOpen, secondHeld, secondStars, dateWaits,
} from "../save/save";
import { HANDICAP_SIGN } from "../battle/HandicapSheet";
import { Medal, MedalRow } from "../battle/Difficulty";
import { Purse, SpendDot, UpgradeMark, UpgradeRow, priceOf, readyOf, type Buying } from "../flock/Upgrade";
import { Wardrobe } from "../flock/Wardrobe";
import { TraitDot, TraitMark, TraitWaits } from "../flock/Traits";
import { NestDot, NestPage } from "../flock/NestPage";
import "../../styles/nights.css";
import "../../styles/winter.css";
import "../../styles/rival.css";
import "../../styles/harvest.css";
import "../../styles/aims.css";
import "../../styles/rush.css";
import "../../styles/siege.css";
import "../../styles/ends.css";
import "../../styles/gate.css";
import "../../styles/spring.css";
import "../../styles/summer.css";
import "../../styles/secondyear.css";
import "../../styles/sets.css";

// Everything that is not the yard: the title, the list of nights and the almanac.

/** Where the title's buttons go. The special nights are a tab of the Nights page. */
export type Place = "nights" | "special" | "daily" | "puzzles" | "together" | "flock" | "farm" | "goals" | "how";

export function Title({ save, offer, carryOn, group, onGroup, onPlay, onOpen, onSettings, under }: {
  save: Save;
  offer: Offer;
  /** Stands in for the big button while a night is waiting to be gone back to, or before the first. */
  carryOn?: ReactNode;
  /** The group of places that is open, and how another is. */
  group: Group | null;
  onGroup(open: Group | null): void;
  onPlay(): void;
  onOpen(page: Place): void;
  onSettings(): void;
  /** The settings are over it, so its buttons are out of sight and out of the way of the keyboard. */
  under?: boolean;
}) {
  const gear = useRef<HTMLButtonElement>(null);
  const was = useRef(under);
  useEffect(() => {
    if (was.current && !under) gear.current?.focus();
    was.current = under;
  }, [under]);
  const heads = useRef<Partial<Record<Group, HTMLButtonElement | null>>>({});
  useEscape(() => {
    if (under || !group) return;
    heads.current[group]?.focus();
    onGroup(null);
  });
  /** There is something new to be told about, once the ten are held, and again once the winter, the harvest and the spring are. */
  const fresh = winterWaits(save) ? <NewDot />
    : harvestWaits(save) ? <NewDot of="harvest" /> : springWaits(save) ? <NewDot of="spring" /> : summerWaits(save) && <NewDot of="summer" />;
  /** And while there is a night on that comes round with the calendar, and it has not been held. A group shows only one mark, and a new season's goes first. */
  const fete = dateWaits(save, todayKey()) && <NewDot of="fete" />;
  const traits = traitsWaiting(save).length;
  const spend = <>{canUpgradeAny(save) && <SpendDot n={toSpend(save)} />}{traits > 0 && <TraitDot n={traits} />}</>;
  const place = (at: Place, icon: IconName, name: string, mark?: ReactNode) => <button className="ghost" onClick={() => onOpen(at)}><Icon name={icon} />{name}{mark}</button>;
  /** What is in each group, and the mark on its button. That is there for as long as the group is shut, and then it is on the place it is about. */
  const groups: Record<Group, { name: string; icon: IconName; mark: ReactNode; places: ReactNode }> = {
    play: {
      name: "More to play", icon: "nights", mark: fresh || fete,
      places: (
        <>
          {place("nights", "nights", "Nights", fresh)}
          {place("daily", "daily", "Daily yard", save.daily?.key === todayKey() && save.daily.won ? " ✓" : "")}
          {place("special", "cross", "Special nights", fete)}
          {place("puzzles", "puzzles", "Puzzles")}
          {place("together", "pair", "Two players")}
        </>
      ),
    },
    farmyard: {
      name: "Your farmyard", icon: "farm", mark: spend,
      places: (
        <>
          {place("flock", "flock", "The flock", spend)}
          {place("farm", "farm", "The farm")}
          {place("goals", "goals", "Goals")}
        </>
      ),
    },
  };
  return (
    <div className="title">
      <Demo />
      <div className="title-shade" />
      <div className="title-card" style={under ? { visibility: "hidden" } : undefined}>
        <h1>
          Coop <span>Troop</span>
        </h1>
        <p className="tagline">Place your chickens. Keep the foxes out.</p>
        <div className="title-buttons">
          {carryOn ?? (offer.kind === "next" && (
            <button className="big" onClick={onPlay}>
              <span><Icon name={offer.icon} />{offer.word}</span>
              <small>{offer.line}</small>
            </button>
          ))}
          <div className="row title-groups">
            {groupsOf(save).map((k) => (
              <button
                key={k} ref={(el) => { heads.current[k] = el; }} className={k === group ? "ghost open" : "ghost"} aria-expanded={k === group}
                aria-controls="title-places" onClick={() => onGroup(k === group ? null : k)}
              >
                <Icon name={groups[k].icon} />{groups[k].name}{k !== group && groups[k].mark}
              </button>
            ))}
          </div>
          <div className={group ? "row title-places" : "row title-places shut"} id="title-places" role="group" aria-label={group ? groups[group].name : undefined}>{group && groups[group].places}</div>
        </div>
        <div className="title-corner left"><FullButton /></div>
        <div className="title-corner">
          <button onClick={() => onOpen("how")}><Icon name="how" />How to play</button>
          <button onClick={onSettings} ref={gear}><Icon name="settings" />Settings</button>
        </div>
      </div>
    </div>
  );
}

/** Beside winter, until a night of it has been held by someone who has held the ten, and then beside the harvest, the spring and the summer. */
const NewDot = ({ of = "" }: { of?: string }) => <span className={`new-dot ${of}`}>{of === "fete" ? "On now" : "New"}</span>;

export { Stars };

/** The marks by a night: whether its challenge has been met, and the medals it has been held for. */
function Marks({ save, level: { id, challenge } }: { save: Save; level: Level }) {
  const mark = (sign: string, on: boolean, title: string, label: string) => <span className={on ? "feat on" : "feat"} title={title} aria-label={label}>{sign}</span>;
  return (
    <>
      {challenge && mark("✦", save.feats[id], `Challenge: ${challengeText(challenge)}`, save.feats[id] ? "Challenge met" : "Challenge not met yet")}
      <MedalRow medals={medalsOf(save, id)} />
      {save.handicaps[id] > 0 && <span
        className="handicap-best" title="The most it has been held for with handicaps on" aria-label={`Held with ${save.handicaps[id]} in handicaps`}
      >{HANDICAP_SIGN} {save.handicaps[id]}</span>}
    </>
  );
}

const DAY_WORD = { day: "Afternoon", dusk: "Dusk", night: "Night" } as const;

/** How each night off the main road looks in the list, and what it is in a line. */
export function signOf(level: Level): { look: string; icon: IconName; line: string } {
  if (level.storm) return { look: "wet", icon: "storm", line: "It rains, and the mud spreads." };
  if (level.rider) return { look: "rail", icon: "barrow", line: "One wheelbarrow, for whichever lane needs it." };
  if (level.gate) return { look: "gate", icon: "gate", line: level.id === 108 ? "A sixth lane, behind a gate that will not stay shut." : "The same gate, and worse people behind it." };
  if (level.terrain?.cross) return { look: "cross", icon: "cross", line: "Two pairs of paths that change lanes." };
  if (level.aim) switch (level.aim.kind) {
    case "chicks": return { look: "chicks", icon: "signpost", line: "Six chicks to see home across the yard." };
    case "lantern": return { look: "lantern", icon: "lantern", line: "Keep one lantern burning in the fog." };
    case "basket": return { look: "basket", icon: "eggbasket", line: "Thieves carry the eggs off the wrong way." };
  }
  if (level.ends) return { look: "ends", icon: "ends", line: level.ends.turns ? "Both hedges, and badgers who change their minds." : "A hedge at either end, and they use both." };
  if (level.siege) return { look: "siege", icon: "den", line: level.siege.mends ? "Three dens, and builders in all of them." : "Three dens in the hedge, to be knocked down." };
  return { look: "market", icon: "market", line: "No corn. Cards come along a belt." };
}

/** One of the special nights. `best` is how it stands. */
function Special({ look = "", icon, name, line, best, shut, onPick }: { look?: string; icon: IconName; name: ReactNode; line: string; best?: ReactNode; shut?: boolean; onPick(): void }) {
  return (
    <button className={`night night-special ${shut ? "locked" : look}`} disabled={shut} onClick={onPick}>
      <span className="night-no"><Icon name={icon} /></span>
      <span className="night-name">{name}</span>
      <span className="night-foot">
        <span>{line}</span>
        {best && <span>{best}</span>}
      </span>
    </button>
  );
}

/** A night of the second year: what has changed since the first, or if it is still shut, what opens it. */
function SecondCard({ save, level, onPick }: { save: Save; level: Level; onPick(id: number): void }) {
  const n = secondStars(save, level.id), open = isSecondOpen(save, level.id);
  const why = `Hold ${nightLabel(ROAD[wasNight(level.id) - 1]).toLowerCase()} first`;
  return (
    <li>
      <button
        className={open ? `night again at-${level.time}${n ? " held" : ""}` : "night again locked"} disabled={!open} onClick={() => onPick(level.id)}
        aria-label={`${nightLabel(level)}: ${level.name}. ${open ? `${level.line} ${n ? `Held, ${n} of 3 stars` : "Not held yet"}` : why}`}
      >
        <span className="night-no">{wasNight(level.id)}</span>
        <span className="night-name">{level.name}</span>
        {open && <span className="night-line">{level.line}</span>}
        <span className="night-foot">{open ? <><span>{DAY_WORD[level.time]}</span>{n ? <Stars n={n} /> : <span className="unheld">Not held yet</span>}</> : <span>{why}</span>}</span>
      </button>
    </li>
  );
}

/** One of the ten nights, or of winter's five or the harvest's, the spring's or the summer's, which have room for a line about them. */
function NightCard({ save, level, onPick }: { save: Save; level: Level; onPick(id: number): void }) {
  const n = save.stars[level.id] ?? 0;
  return (
    <li>
      <button
        className={`night at-${level.time}${n ? " held" : ""}`} onClick={() => onPick(level.id)}
        aria-label={`${nightLabel(level)}: ${level.name}. ${n ? `Held, ${n} of 3 stars` : "Not held yet"}`}
      >
        <span className="night-no">{level.id}<Marks save={save} level={level} /></span>
        <span className="night-name">{level.name}</span>
        {(isWinter(level.id) || isHarvest(level.id) || isSpring(level.id) || isSummer(level.id)) && <span className="night-line">{level.line}</span>}
        <span className="night-foot">
          <span>{DAY_WORD[level.time]}</span>
          {n ? <Stars n={n} /> : <span className="unheld">Not held yet</span>}
        </span>
      </button>
    </li>
  );
}

const TABS: readonly [Tab, IconName, string][] = [
  ["ten", "nights", "Ten nights"], ["winter", "winter", "Winter"], ["harvest", "harvest", "Harvest"], ["spring", "spring", "Spring"], ["summer", "summer", "Summer"],
  ["special", "cross", "Special"],
];
/** The nights of each season, for the tabs that have one. */
const SEASONS: Partial<Record<Tab, readonly Level[]>> = { ten: LEVELS, winter: WINTER, harvest: HARVEST, spring: SPRING, summer: SUMMER };

/** Which year the nights of a season are shown from. */
export const YearPick = ({ again, onPick }: { again: boolean; onPick(again: boolean): void }) => (
  <div className="row chips year-pick" role="group" aria-label="Which year">
    {[false, true].map((two) => (
      <button key={+two} className={two === again ? "chip on" : "chip"} aria-pressed={two === again} onClick={() => onPick(two)}>{two ? "Second year" : "First year"}</button>
    ))}
  </div>
);
/** What the second year comes to. It is counted by itself, and nothing in it goes on the flock. */
const SecondTally = ({ save }: { save: Save }) => (
  <p className="tally nights-tally">
    <span>★ {SECOND_YEAR.reduce((n, l) => n + secondStars(save, l.id), 0)} of {SECOND_YEAR.length * 3} stars in the second year</span>
    <span>{secondHeld(save)} of {SECOND_YEAR.length} nights held</span>
    <span>These stars are not for spending</span>
  </p>
);

/** `from` is the yard just come away from, if there was one, and `open` a tab that was asked for. */
export function Nights({ save, from, open, onPick, onSet, onFarm, onBack }: { save: Save; from?: number; open?: Tab; onPick(id: number): void; onSet(set: SetId): void; onFarm(): void; onBack(): void }) {
  const [tab, setTab] = useState<Tab>(() => open ?? tabFor(save, from));
  const [again, setAgain] = useState(() => isSecondFrom(from));
  const season = SEASONS[tab], second = again && !!season;
  const count = (of: (id: number) => unknown) => STARRED.filter((l) => of(l.id)).length;
  const total = STARRED.reduce((n, l) => n + (save.stars[l.id] ?? 0), 0);
  const fresh: Partial<Record<Tab, ReactNode>> = {
    winter: winterWaits(save) && <NewDot />, harvest: harvestWaits(save) && <NewDot of="harvest" />, spring: springWaits(save) && <NewDot of="spring" />,
    summer: summerWaits(save) && <NewDot of="summer" />,
  };
  const list = (look: string, levels: readonly Level[]) => (
    <ol className={`nights ${look}`}>
      {levels.map((level) => <NightCard key={level.id} save={save} level={level} onPick={onPick} />)}
    </ol>
  );
  return (
    <Page
      title="Nights" icon="nights" onBack={onBack} more={<FarmButton save={save} onOpen={onFarm} />}
      aside={
        <div className="row chips nights-tabs">
          {TABS.map(([k, icon, name]) => <button key={k} className={tab === k ? "chip on" : "chip"} aria-pressed={tab === k} onClick={() => setTab(k)}><Icon name={icon} />{name}{fresh[k]}</button>)}
        </div>
      }
    >
      {season && hasSecond(save) && <YearPick again={again} onPick={setAgain} />}
      {!season ? <Specials save={save} onPick={onPick} onSet={onSet} /> : second ? (
        <ol className={`nights ${tab} second-year`}>
          {season.map((l) => <SecondCard key={l.id} save={save} level={levelById(YEAR_TWO + l.id)} onPick={onPick} />)}
        </ol>
      ) : list(tab, season)}
      {second ? <SecondTally save={save} /> : <p className="tally nights-tally">
        <span>★ {total} of {STARRED.length * 3} stars</span>
        <span>✦ {count((id) => save.feats[id])} challenges</span>
        {DIFFICULTIES.map((d) => <span key={d} title={`Held on ${DIFFICULTY_NAMES[d]}`}><Medal of={d} won /> {count((id) => medalsOf(save, id)[d])} {DIFFICULTY_NAMES[d]}</span>)}
        <span title={`The best of every night, out of ${HANDICAP_MOST}`}>{HANDICAP_SIGN} {handicapTotal(save)} in handicaps</span>
      </p>}
    </Page>
  );
}

/** Everything off the main road: the four with a rule of their own and stars to win, and those that go on for as long as the player does. */
function Specials({ save, onPick, onSet }: { save: Save; onPick(id: number): void; onSet(set: SetId): void }) {
  const today = todayKey();
  const twist = twistWords(dailyLevel(today));
  const played = save.daily?.key === today ? save.daily : null;
  const streak = streakOn(save, today);
  const { nights, bales } = save.long;
  const left = showdownIn(save);
  return (
    <>
      <CalendarNights save={save} today={today} onPick={onPick} />
      <h3 className="specials-head">A rule of their own</h3>
      <div className="specials two">
        {SPECIALS.map((level) => {
          const name = <><span>{level.name}<Marks save={save} level={level} /></span><Stars n={save.stars[level.id] ?? 0} /></>;
          return <Special key={level.id} {...signOf(level)} name={name} onPick={() => onPick(level.id)} />;
        })}
        {(save.showdown > 0 || !!save.rival?.beaten) && (
          <Special
            look="showdown" icon="raiders" shut={left > 0} name={<span>{SHOWDOWN.name}<MedalRow medals={medalsOf(save, SHOWDOWN_ID)} /></span>}
            line={left
              ? `Beat him ${left === 1 ? "once" : left === 2 ? "twice" : `${left} times`} more, and he will want to settle it.`
              : "All five of his tricks, and everybody he knows."} onPick={() => onPick(SHOWDOWN_ID)}
          />
        )}
      </div>
      <h3 className="specials-head">How far can you get?</h3>
      <div className="specials">
        <Special
          icon="daily" name="Daily yard" line={twist ? `Today: ${twist.name}.` : "Six birds dealt, the same for all."} onPick={() => onPick(DAILY_ID)}
          best={`${!played ? "Not played today" : `${played.won ? "Held" : "Not held yet"} · ${played.best.toLocaleString()}`}${streak > 1 ? ` · ${streak} days running` : ""}`}
        />
        <Special
          look="endless" icon="endless" name={ENDLESS.name} line="No last wave, and boons to pick." onPick={() => onPick(0)}
          best={save.endless > 0 && `Best: ${many(save.endless, "wave")}`}
        />
        <Special
          look="long" icon="long" name={LONG_NAME} line="All ten in a row. One loss ends it." onPick={() => onPick(LONG_ID)}
          best={nights > 0 && `Best: ${many(nights, "night")}, ${many(bales, "bale")}`}
        />
        <Special
          look="draft" icon="flock" name={DRAFT_NAME} line="Two hens to start. Pick as you go." onPick={() => onPick(DRAFT_ID)}
          best={save.draft.score > 0 && `Best: ${save.draft.score.toLocaleString()}, ${save.draft.yards} of ${DRAFT_YARDS} yards`}
        />
        <Special
          look="way" icon="way" name={WINDING_NAME} line="Pick your way over a map of yards." onPick={() => onPick(WINDING_ID)}
          best={save.way.score > 0 && `Best: ${save.way.steps === WAY_STEPS ? "all the way" : `${save.way.steps} of ${WAY_STEPS}`}, ${save.way.score.toLocaleString()}`}
        />
        <Special
          look="week" icon="week" name={WEEK_NAME} line="Seven nights, and somebody always asleep." onPick={() => onPick(WEEK_ID)}
          best={save.week.nights > 0 && `Best: ${save.week.nights === WEEK_NIGHTS ? "all seven" : many(save.week.nights, "night")}, ${many(save.week.bales, "bale")}`}
        />
        <Special
          look="rush" icon="rush" name={RUSH.name} line="Boss after boss, against the clock." onPick={() => onPick(RUSH_ID)}
          best={save.rush.rounds > 0 && (save.rush.time ? `Best: ${clockWords(save.rush.time, true)}` : `Best: ${save.rush.rounds} of ${ROUNDS.length} rounds`)}
        />
      </div>
      <h3 className="specials-head">Further afield</h3>
      <div className="specials two">
        {SET_ORDER.filter((set) => SETS[set].length).map((set) => {
          const stars = SETS[set].reduce((n, l) => n + (save[set][l.id] ?? 0), 0);
          return (
            <Special
              key={set} look={set} icon={SET_PAGES[set].icon} name={SET_NAMES[set]} line={SET_PAGES[set].line} onPick={() => onSet(set)}
              best={stars > 0 && `${stars} of ${SETS[set].length * 3} stars`}
            />
          );
        })}
      </div>
    </>
  );
}

export function Almanac({ save, onBuy, onBoth, onReturn, onTrait, onNest, onWear, onBack }: {
  save: Save; /** Does something to the nest, given the save as it is when it is done. */ onNest(turn: (save: Save) => Nest): void;
  onTrait(k: FlockId, id: TraitId): void; onWear(k: FlockId, hat: HatId | "none"): void; onBack(): void
} & Buying) {
  const [tab, setTab] = useState<"flock" | "raiders">("flock");
  /** The bird that is open. */
  const [bird, setBird] = useState<FlockId | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  /** The hats are open, and who for if not the first of them. */
  const [hats, setHats] = useState<{ bird?: FlockId } | null>(null);
  const mine = flockOf(save);
  const waiting = traitsWaiting(save);
  const joinsAfter = (k: FlockId) => {
    const level = STARRED.find((l) => l.unlock === k);
    return !level || level.special ? level?.name : `night ${level.id}`;
  };
  /** The nest is open. */
  const [nesting, setNesting] = useState(false);
  if (nesting) return <NestPage save={save} onNest={onNest} onBack={() => setNesting(false)} />;
  if (hats) return <Wardrobe save={save} first={hats.bird} onWear={onWear} onBack={() => setHats(null)} />;
  return (
    <Page
      title="The flock"
      icon="flock"
      onBack={onBack}
      aside={
        <div className="row chips">
          <button className="chip" onClick={() => setHats({})}><Icon name="hat" />Hats</button>
          <button className="chip" onClick={() => setNesting(true)}><Icon name="nest" />Nest<NestDot save={save} /></button>
          <Purse n={toSpend(save)} />
          <button className={tab === "flock" ? "chip on" : "chip"} aria-pressed={tab === "flock"} onClick={() => setTab("flock")}><Icon name="flock" />Chickens</button>
          <button className={tab === "raiders" ? "chip on" : "chip"} aria-pressed={tab === "raiders"} onClick={() => setTab("raiders")}><Icon name="raiders" />Raiders</button>
        </div>
      }
    >
      {tab === "flock" && <p className="fine purse-note">
        Each ★ earned is 1 to spend, and so is each ✦ challenge met and each night held on Hard. Each chicken has two upgrades. {UPGRADE_COST} ★ gives
        her one or the other, and you can swap them. Then a third step, for {BOTH_COST} ★ more, adds the one she is missing, so that she has both.
        Anything can be taken back for all it cost.
      </p>}
      {tab === "flock" ? (
        <ul className="almanac flock">
          {FLOCK_ORDER.map((k) => {
            const def = FLOCK[k];
            const have = mine.includes(k);
            const upgraded = save.upgrades.includes(k);
            return (
              <li key={k} className={!have ? "unmet" : upgraded ? "upgraded" : ""}>
                <span className="face">
                  <Portrait bird={k} size={64} dim={!have} />
                  {upgraded && <UpgradeMark both={save.both.includes(k)} />}
                  {have && save.memory[k]?.trait && <TraitMark id={save.memory[k].trait} />}
                </span>
                <div>
                  <h3>
                    {have
                      ? <button className="open-bird" aria-label={`More about ${def.name}`} onClick={(e) => { opener.current = e.currentTarget; setBird(k); }}>{def.name}</button>
                      : "Not yet met"} {have && <span className="tag">{def.role}</span>}
                  </h3>
                  {have ? (
                    <>
                      <p>{def.blurb}</p>
                      <p className="fine">{priceOf(k, save)} corn · ready again in {readyOf(k, save)}s</p>
                      {waiting.includes(k) && <TraitWaits />}
                    </>
                  ) : (
                    <p className="fine">{joinsAfter(k) ? `Joins when ${joinsAfter(k)} is held.` : "Joins further on."}</p>
                  )}
                </div>
                {have && (
                  <span className="bird-marks" aria-hidden="true">
                    {RANKS[k] && <Badge of={1} size={18} />}
                    {RANKS[k] && <Badge of={2} size={18} />}
                    {GOLDEN_LINE[k] && <Badge of="cob" size={18} />}
                  </span>
                )}
                {have && <UpgradeRow save={save} bird={k} onBuy={onBuy} onBoth={onBoth} onReturn={onReturn} />}
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="almanac">
          {RAIDER_ORDER.map((k) => {
            const def = RAIDERS[k];
            const seen = save.met.includes(k);
            return (
              <li key={k} className={seen ? "" : "unmet"}>
                <Portrait raider={k} size={76} dim={!seen} />
                <div>
                  <h3>{seen ? def.name : "Not yet seen"}</h3>
                  <p className={seen ? "" : "fine"}>{seen ? def.blurb : "Something you have not had in the yard yet."}</p>
                </div>
              </li>
            );
          })}
          <li className="marks-head">
            <h3>Marked raiders</h3>
            <p>From night 4 on, now and then one of them has a badge and something different about it. Next shows who. See it off for corn.</p>
          </li>
          {MARK_ORDER.map((k) => {
            const def = MARKS[k];
            const seen = save.marks.includes(k);
            return (
              <li key={k} className={seen ? "" : "unmet"}>
                <Portrait raider={def.on[0]} mark={k} size={76} dim={!seen} />
                <div>
                  <h3>{seen ? def.name : "Not yet seen"}</h3>
                  <p className={seen ? "" : "fine"}>{seen ? `${def.line} ${def.answer}` : "A mark nobody in your yard has had yet."}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {bird && <BirdSheet
        save={save} bird={bird} onHat={() => setHats({ bird })} onTurn={setBird} onBuy={onBuy} onBoth={onBoth} onReturn={onReturn} onTrait={onTrait}
        onBack={() => { setBird(null); opener.current?.focus({ preventScroll: true }); }}
      />}
    </Page>
  );
}
