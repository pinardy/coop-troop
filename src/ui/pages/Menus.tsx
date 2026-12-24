import { useEffect, useRef, useState, type ReactNode } from "react";
import { BOTH_COST, DAILY_ID, DIFFICULTIES, DIFFICULTY_NAMES, DRAFT_ID, DRAFT_NAME, DRAFT_YARDS, ENDLESS, LONG_ID, FLOCK, FLOCK_ORDER, GOLDEN_LINE, LEVELS, MARKS, MARK_ORDER, RAIDERS, RAIDER_ORDER, RANKS, ROAD, RUSH_ID, SPECIALS, UPGRADE_COST, WAY_STEPS, WINDING_ID, WINDING_NAME, WINTER, HARVEST, challengeText, dailyLevel, isHarvest, isWinter, nightLabel, todayKey, twistWords, type FlockId, type HatId, type Level, type TraitId, type Nest } from "../../game";
import { Badge, BirdSheet } from "../flock/BirdSheet";
import { Demo } from "./Demo";
import { FarmButton } from "./FarmButton";
import { Icon, type IconName } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import { many, nextGoal } from "./goals";
import { RushTile } from "./RushTile";
import { HANDICAP_MOST, STARRED, canUpgradeAny, flockOf, handicapTotal, held, medalsOf, reach, streakOn, toSpend, type Save, winterWaits, harvestWaits, traitsWaiting } from "../save/save";
import { HANDICAP_SIGN } from "../battle/HandicapSheet";
import { Medal, MedalRow } from "../battle/Difficulty";
import { Purse, SpendDot, UpgradeMark, UpgradeRow, priceOf, readyOf, type Buying } from "../flock/Upgrade";
import { Wardrobe } from "../flock/Wardrobe";
import { TraitDot, TraitMark, TraitWaits } from "../flock/Traits";
import { NestDot, NestPage } from "../flock/NestPage";
import "../../styles/nights.css";
import "../../styles/winter.css";
import "../../styles/harvest.css";

// Everything that is not the yard: the title, the list of nights and the almanac.

export function Title({ save, carryOn, onPlay, onDaily, onOpen, onFarm, onSettings, under }: {
  save: Save;
  /** Stands in for the big button while a night is waiting to be gone back to. */
  carryOn?: ReactNode;
  onPlay(): void;
  onDaily(): void;
  onOpen(page: "nights" | "puzzles" | "together" | "flock" | "goals" | "how"): void;
  onFarm(): void;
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
  const next = reach(save);
  const done = held(save) >= ROAD.length;
  /** The ten are held, and there is something new to be told about. */
  const winter = winterWaits(save);
  /** And the same once the winter is held. */
  const harvest = harvestWaits(save);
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
          {carryOn ?? (
            <button className="big" onClick={onPlay}>
              <span><Icon name={done ? "next" : winter ? "winter" : harvest ? "harvest" : "play"} />{done ? "Next" : winter ? "Winter is here" : harvest ? "Harvest is here" : held(save) ? "Carry on" : "Play"}</span>
              <small>{done ? nextGoal(save, todayKey()).line : `Night ${next}: ${ROAD[next - 1].name}`}</small>
            </button>
          )}
          <div className="row">
            <button className="ghost" onClick={() => onOpen("nights")}><Icon name="nights" />Nights{winter ? <NewDot /> : harvest && <NewDot of="harvest" />}</button>
            <button className="ghost" onClick={onDaily}><Icon name="daily" />Daily yard{save.daily?.key === todayKey() && save.daily.won ? " ✓" : ""}</button>
            <button className="ghost" onClick={() => onOpen("puzzles")}><Icon name="puzzles" />Puzzles</button>
            <button className="ghost" onClick={() => onOpen("together")}><Icon name="pair" />Two players</button>
          </div>
          <div className="row quiet">
            <button onClick={() => onOpen("flock")}><Icon name="flock" />The flock{canUpgradeAny(save) && <SpendDot n={toSpend(save)} />}{traitsWaiting(save).length > 0 && <TraitDot n={traitsWaiting(save).length} />}</button>
            <button onClick={onFarm}><Icon name="farm" />The farm</button>
            <button onClick={() => onOpen("goals")}><Icon name="goals" />Goals</button>
            <button onClick={() => onOpen("how")}><Icon name="how" />How to play</button>
            <button onClick={onSettings} ref={gear}><Icon name="settings" />Settings</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Page({ title, icon, back = "Back to the title", onBack, children, more, aside }: { title: string; icon?: IconName; back?: string; onBack(): void; children: ReactNode; /** A button to somewhere else, before the aside. */ more?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="page">
      <header>
        <button className="ghost back" onClick={onBack} aria-label={back}><Icon name="back" /></button>
        <h2>{icon && <Icon name={icon} />}{title}</h2>
        {more}
        {aside}
      </header>
      <div className="page-body">{children}</div>
    </div>
  );
}

/** Beside winter, until a night of it has been held by someone who has held the ten, and then beside the harvest. */
const NewDot = ({ of = "" }: { of?: string }) => <span className={`new-dot ${of}`}>New</span>;

/** Three stars, as many of them lit as there are. */
export const Stars = ({ n, label = `${n} of 3 stars` }: { n: number; label?: string }) => (
  <span className="stars small" aria-label={label}>
    {[1, 2, 3].map((i) => <span key={i} className={i <= n ? "on" : ""}>★</span>)}
  </span>
);

/** The marks by a night: whether its challenge has been met, and the medals it has been held for. */
function Marks({ save, level: { id, challenge } }: { save: Save; level: Level }) {
  const mark = (sign: string, on: boolean, title: string, label: string) => <span className={on ? "feat on" : "feat"} title={title} aria-label={label}>{sign}</span>;
  return (
    <>
      {challenge && mark("✦", save.feats[id], `Challenge: ${challengeText(challenge)}`, save.feats[id] ? "Challenge met" : "Challenge not met yet")}
      <MedalRow medals={medalsOf(save, id)} />
      {save.handicaps[id] > 0 && <span className="handicap-best" title="The most it has been held for with handicaps on" aria-label={`Held with ${save.handicaps[id]} in handicaps`}>{HANDICAP_SIGN} {save.handicaps[id]}</span>}
    </>
  );
}

const DAY_WORD = { day: "Afternoon", dusk: "Dusk", night: "Night" } as const;

/** How each night off the main road looks in the list, and what it is in a line. */
function signOf(level: Level): { look: string; icon: IconName; line: string } {
  if (level.storm) return { look: "wet", icon: "storm", line: "It rains, and the mud spreads." };
  if (level.rider) return { look: "rail", icon: "barrow", line: "One wheelbarrow, for whichever lane needs it." };
  if (level.terrain?.cross) return { look: "cross", icon: "cross", line: "Two pairs of paths that change lanes." };
  return { look: "market", icon: "market", line: "No corn. Cards come along a belt." };
}

/** One of the eight below the ten nights. `best` is how it stands. */
function Special({ look = "", icon, name, line, best, onPick }: { look?: string; icon: IconName; name: ReactNode; line: string; best?: ReactNode; onPick(): void }) {
  return (
    <button className={`night night-special ${look}`} onClick={onPick}>
      <span className="night-no"><Icon name={icon} /></span>
      <span className="night-name">{name}</span>
      <span className="night-foot">
        <span>{line}</span>
        {best && <span>{best}</span>}
      </span>
    </button>
  );
}

/** One of the ten nights, or of winter's five or the harvest's, which have room for a line about them. */
function NightCard({ save, level, onPick }: { save: Save; level: Level; onPick(id: number): void }) {
  const n = save.stars[level.id] ?? 0;
  return (
    <li>
      <button className={`night at-${level.time}${n ? " held" : ""}`} onClick={() => onPick(level.id)} aria-label={`${nightLabel(level)}: ${level.name}. ${n ? `Held, ${n} of 3 stars` : "Not held yet"}`}>
        <span className="night-no">{level.id}<Marks save={save} level={level} /></span>
        <span className="night-name">{level.name}</span>
        {(isWinter(level.id) || isHarvest(level.id)) && <span className="night-line">{level.line}</span>}
        <span className="night-foot">
          <span>{DAY_WORD[level.time]}</span>
          {n ? <Stars n={n} /> : <span className="unheld">Not held yet</span>}
        </span>
      </button>
    </li>
  );
}

/** `from` is the yard just come away from, if there was one. */
export function Nights({ save, from, onPick, onFarm, onBack }: { save: Save; from?: number; onPick(id: number): void; onFarm(): void; onBack(): void }) {
  // Opens where the next night to hold is, or back where the player was. Whoever has just held the last of ten, or of the winter, is shown what comes after it.
  const [tab, setTab] = useState<"ten" | "winter" | "harvest">(() => {
    const back = from !== undefined && from !== LEVELS.length && from !== WINTER[WINTER.length - 1].id;
    const at = back ? from : held(save) < ROAD.length ? reach(save) : 0;
    return isHarvest(at) ? "harvest" : isWinter(at) || at === RUSH_ID ? "winter" : "ten";
  });
  const count = (of: (id: number) => unknown) => STARRED.filter((l) => of(l.id)).length;
  const total = STARRED.reduce((n, l) => n + (save.stars[l.id] ?? 0), 0);
  const today = todayKey();
  const twist = twistWords(dailyLevel(today));
  const played = save.daily?.key === today ? save.daily : null;
  const streak = streakOn(save, today);
  const { nights, bales } = save.long;
  const head = {
    title: "Nights", icon: "nights", onBack, more: <FarmButton save={save} onOpen={onFarm} />,
    aside: (
      <>
        <div className="row chips nights-tabs">
          <button className={tab === "ten" ? "chip on" : "chip"} aria-pressed={tab === "ten"} onClick={() => setTab("ten")}><Icon name="nights" />Ten nights</button>
          <button className={tab === "winter" ? "chip on" : "chip"} aria-pressed={tab === "winter"} onClick={() => setTab("winter")}><Icon name="winter" />Winter{winterWaits(save) && <NewDot />}</button>
          <button className={tab === "harvest" ? "chip on" : "chip"} aria-pressed={tab === "harvest"} onClick={() => setTab("harvest")}><Icon name="harvest" />Harvest{harvestWaits(save) && <NewDot of="harvest" />}</button>
        </div>
        <p className="tally">★ {total} of {STARRED.length * 3} · ✦ {count((id) => save.feats[id])} · {DIFFICULTIES.map((d) => <span key={d} className="tally-medal" aria-label={`${count((id) => medalsOf(save, id)[d])} held on ${DIFFICULTY_NAMES[d]}`}><Medal of={d} won /> {count((id) => medalsOf(save, id)[d])}</span>)} · <span title={`Handicaps: the best of every night, out of ${HANDICAP_MOST}`} aria-label={`${handicapTotal(save)} in handicaps`}>{HANDICAP_SIGN} {handicapTotal(save)}</span></p>
      </>
    ),
  } as const;
  if (tab === "harvest") {
    return (
      <Page {...head}>
        <ol className="nights harvest">
          {HARVEST.map((level) => <NightCard key={level.id} save={save} level={level} onPick={onPick} />)}
        </ol>
      </Page>
    );
  }
  if (tab === "winter") {
    return (
      <Page {...head}>
        <ol className="nights winter">
          {WINTER.map((level) => <NightCard key={level.id} save={save} level={level} onPick={onPick} />)}
        </ol>
        <div className="specials"><RushTile save={save} onPick={onPick} /></div>
      </Page>
    );
  }
  return (
    <Page {...head}>
      <ol className="nights">
        {LEVELS.map((level) => <NightCard key={level.id} save={save} level={level} onPick={onPick} />)}
      </ol>
      <div className="specials">
        {SPECIALS.map((level) => {
          const name = <><span>{level.name}<Marks save={save} level={level} /></span><Stars n={save.stars[level.id] ?? 0} /></>;
          return <Special key={level.id} {...signOf(level)} name={name} onPick={() => onPick(level.id)} />;
        })}
        <Special
          icon="daily" name="Daily yard" line={twist ? `Today: ${twist.name}.` : "Six birds dealt, the same for all."} onPick={() => onPick(DAILY_ID)}
          best={`${!played ? "Not played today" : `${played.won ? "Held" : "Not held yet"} · ${played.best.toLocaleString()}`}${streak > 1 ? ` · ${streak} days running` : ""}`}
        />
        <Special
          look="endless" icon="endless" name={ENDLESS.name} line="No last wave, and boons to pick." onPick={() => onPick(0)}
          best={save.endless > 0 && `Best: ${many(save.endless, "wave")}`}
        />
        <Special
          look="long" icon="long" name="One long night" line="All ten in a row. One loss ends it." onPick={() => onPick(LONG_ID)}
          best={nights > 0 && `Best: ${many(nights, "night")}, ${many(bales, "bale")}`}
        />
        <Special
          look="draft" icon="flock" name={DRAFT_NAME} line="Two hens to start. Pick the rest as you go." onPick={() => onPick(DRAFT_ID)}
          best={save.draft.score > 0 && `Best: ${save.draft.score.toLocaleString()}, ${save.draft.yards} of ${DRAFT_YARDS} yards`}
        />
        <Special
          look="way" icon="way" name={WINDING_NAME} line="Pick your way over a map of yards." onPick={() => onPick(WINDING_ID)}
          best={save.way.score > 0 && `Best: ${save.way.steps === WAY_STEPS ? "all the way" : `${save.way.steps} of ${WAY_STEPS}`}, ${save.way.score.toLocaleString()}`}
        />
      </div>
    </Page>
  );
}

export function Almanac({ save, onBuy, onBoth, onReturn, onTrait, onNest, onWear, onBack }: { save: Save; /** Does something to the nest, given the save as it is when it is done. */ onNest(turn: (save: Save) => Nest): void; onTrait(k: FlockId, id: TraitId): void; onWear(k: FlockId, hat: HatId | "none"): void; onBack(): void } & Buying) {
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
      {tab === "flock" && <p className="fine purse-note">Each ★ earned is 1 to spend, and so is each ✦ challenge met and each night held on Hard. Each chicken has two upgrades. {UPGRADE_COST} ★ gives her one or the other, and you can swap them. Then a third step, for {BOTH_COST} ★ more, adds the one she is missing, so that she has both. Anything can be taken back for all it cost.</p>}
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
                    {have ? <button className="open-bird" aria-label={`More about ${def.name}`} onClick={(e) => { opener.current = e.currentTarget; setBird(k); }}>{def.name}</button> : "Not yet met"} {have && <span className="tag">{def.role}</span>}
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
      {bird && <BirdSheet save={save} bird={bird} onHat={() => setHats({ bird })} onTurn={setBird} onBuy={onBuy} onBoth={onBoth} onReturn={onReturn} onTrait={onTrait} onBack={() => { setBird(null); opener.current?.focus({ preventScroll: true }); }} />}
    </Page>
  );
}
