import { useState, type ReactNode } from "react";
import {
  FLOCK, FLOCK_ORDER, ROAD, actsOf, GOLDIE_PAYS, RAIDERS, RAIDER_ORDER, challengeStands, challengeText, costOf, herHeld, isPuzzle, nightLabel, takesTools, takesTraits, twistWords, teamsUp,
  WEATHER, AIM_LOST, countsAs, aimNext, aimSoFar, aimWent, type Difficulty, type FriendId, type TrickId, type FlockId, type Game, type HandicapId, type HatId,
  type RaiderId, type ToolId, type PocketId,
} from "../../game";
import { BriefHead, ComingRow, useAsking } from "./Coming";
import { cartTally } from "./cartWords";
import { feteTally } from "./feteWords";
import { DifficultyLine, DifficultyPick, MedalNews } from "./Difficulty";
import type { Extras } from "./extras";
import { ExtrasChip, ExtrasSheet } from "./ExtrasSheet";
import { HandicapLine, HandicapsHeld } from "./HandicapSheet";
import { HowItWent, LandingStars } from "./HowItWent";
import { useLanding } from "./landing";
import type { Outcome } from "./outcome";
import type { Theirs } from "./usePairing";
import type { Night } from "../save/resume";
import type { FarmHere, Medals, Save } from "../save/save";
import { BarnNews, FarmOff } from "./FarmLines";
import { BoonList } from "./BoonSheet";
import { DraftBrief } from "./DraftSheet";
import { WayBrief } from "./WayStop";
import { WeekBrief, WeekDone } from "./WeekLines";
import { StruckList, type Caller } from "./PedlarSheet";
import { sidesLine } from "./duoWords";
import { dealingsWords } from "./pedlarWords";
import { pocketWords } from "./pocket";
import type { Sky } from "./WeatherChoice";
import { RivalLine, RivalNews, ShowdownBrief, ShowdownNews } from "./RivalLine";
import { CopyResult } from "./CopyResult";
import { Icon } from "../common/Icon";
import { LineupSheet, LineupsChip } from "./LineupSheet";
import { LossReport } from "./LossReport";
import { RushBrief, RushClock } from "./RushSheet";
import { Meet } from "./Meet";
import { Portrait } from "../common/Portrait";
import { GuestWaits } from "../together/Rejoin";
import { shareText } from "./share";
import { UpgradeMark } from "../flock/Upgrade";
import { HatNews } from "../flock/Wardrobe";
import { LookNews, type LookWon } from "../flock/Looks";
import { FriendNews } from "./FriendSheet";
import { alongWords } from "./friendWords";
import { TrickNews } from "./TrickSheet";
import { TraitMark, TraitNews, type TraitTold } from "../flock/Traits";
import { ToolNews, ToolPicture } from "./ToolSheet";
import { ChickNews } from "../flock/Chicks";
import { useChicksHere } from "../flock/chicksHere";
import { AskWho } from "./WhoDid";
import type { Guest } from "./VisitorChoice";
import "../../styles/again.css";
import { shareNotes } from "./pairWords";
import { bestRun } from "./runWords";
import { againLine, eyebrowOf, featLine, groundNotes, heldHead, heldLine, lostWords, teamWords, type About } from "./words";

// The sheets that go over the yard before a night, while it is paused, and once it is over.

/** What the player had when a go at a night began. */
export interface Before {
  /** The best so far on the endless night or today's daily yard, to beat. In a boss rush it is a time, in ticks. */
  best: number;
  /** The most rounds of a boss rush seen off so far. */
  far?: number;
  /** The best run along the winding road so far. */
  way?: Save["way"];
  /** And the best busy week. */
  week?: Save["week"];
  featDone: boolean;
  /** The medals the night has, if it is one with any. */
  medals?: Medals;
  /** The most points the night has been held for with handicaps on. */
  handicapBest?: number;
  /** Who joins if this night is held for the first time. */
  prize: FlockId | null;
  /** Holding this night opens the tools. */
  newTools?: boolean;
  /** And what it would teach Fern. */
  newTrick?: TrickId | null;
  /** Or whoever else it would bring to help. */
  newFriend?: FriendId | null;
}

/** What every sheet is told. */
interface Told {
  about: About;
  game: Game;
  before: Before;
  onAgain(): void;
  onExit(): void;
}
/** And one for a night that is over. */
interface Ended extends Told {
  result: Outcome;
  newHats: readonly HatId[];
  newTraits?: readonly TraitTold[];
  /** What Slink knows by now, this night included. */
  rival?: Save["rival"];
}

/** With a `game`, who did what in it can be asked for from the corner. `told` is the id of what a screen reader is to read out as it comes up. */
function Sheet({ label, className = "sheet", told, game, children }: { label: string; className?: string; told?: string; game?: Game; children: ReactNode }) {
  const inside = (ask?: ReactNode) => <div className={className} role="dialog" aria-label={label} aria-describedby={told}>{children}{ask}</div>;
  return <div className="sheet-wrap">{game ? <AskWho game={game}>{inside}</AskWho> : inside()}</div>;
}

/** A row of portraits after a word or two. `say` is the same for a screen reader, if it wants more. */
function Faces({ word, say = word, birds = [], raiders = [], size = 38 }: { word: string; say?: string; birds?: readonly FlockId[]; raiders?: readonly RaiderId[]; size?: number }) {
  const names = [...raiders.map((k) => RAIDERS[k].name), ...birds.map((k) => FLOCK[k].name)];
  return (
    <div className="coming" aria-label={`${say} ${names.join(", ")}`}>
      <span>{word}</span>
      {raiders.map((k) => <Portrait key={k} raider={k} size={size} />)}
      {birds.map((k) => <Portrait key={k} bird={k} size={size} />)}
    </div>
  );
}

function ChallengeLine({ word, done, children }: { word?: string; done?: boolean; children: string }) {
  return (
    <p className={done ? "challenge done" : "challenge"}>
      <span aria-hidden="true">✦</span> {word}{word && ": "}{children}
    </p>
  );
}

/** The same part way through a night, with how it stands. */
function ChallengeSoFar({ game, done }: { game: Game; done: boolean }) {
  const at = challengeStands(game);
  if (!at) return null;
  const { word, so } = featLine(game, at, done);
  return <ChallengeLine word={word} done={done || at.state === "met"}>{`${challengeText(game.level.challenge!)}. ${so}`.trim()}</ChallengeLine>;
}

/** With two: what they did for each other. */
function TeamLine({ about, game }: { about: About; game: Game }) {
  const words = teamWords(about, game);
  return words ? <p className="fine">{words}</p> : null;
}

/** The buttons under a night that is over. A guest has none, and waits for the host. */
function Ways({ about: { level, own, pair }, to, onExit, children }: { about: About; to: string; onExit(): void; children: ReactNode }) {
  if (pair?.me === 1) return <div className="row"><GuestWaits pal={pair.pal} gone={pair.gone} to={to} onLeave={onExit} /></div>;
  const puzzle = isPuzzle(level);
  return (
    <div className="row">
      <button className="ghost" onClick={onExit}><Icon name={own ? "yards" : puzzle ? "puzzles" : "nights"} />{own ? own.back : puzzle ? "Puzzles" : "Nights"}</button>
      {own?.extra}
      {children}
    </div>
  );
}

export function Brief({
  about, game, flock, loadout, most, choosing, before, upgraded, setOut, other, ready, waiting, handicaps, farm, tools, friend, trick, sky, caller, pocket, guest, onToggle,
  onTake, onDifficulty, onHandicap, onTool, onFriend, onTrick, onPocket, onStart, onExit,
}: Told & {
  /** Every bird there is to pick from, the cards taken, and how many there may be. */
  flock: readonly FlockId[];
  loadout: readonly FlockId[];
  most: number;
  choosing: boolean;
  /** The player has upgrades, which not every yard allows. */
  upgraded: boolean;
  /** The yard is set out as it was on the last go. */
  setOut: boolean;
  /** With two: the other's cards and whether they are ready, and whether this player is. */
  other: Theirs;
  ready: boolean;
  waiting?: { words: string; back(): void };
  /** On a night that takes handicaps: those that are on, and those there are to take. */
  handicaps?: { on: readonly HandicapId[]; open: readonly HandicapId[] };
  farm?: FarmHere;
  /** The tools that are going along, where there are any to be had. */
  tools?: readonly ToolId[];
  onTool?(id: ToolId): void;
  /** Who comes along to help, and who there is. */
  friend?: { on: FriendId; open: readonly FriendId[] };
  onFriend?(id: FriendId): void;
  /** What Fern will do tonight, and what she has learnt. */
  trick?: { on: TrickId | null; open: readonly TrickId[] };
  onTrick?(id: TrickId | null): void;
  /** What is going in the pocket, where there may be anything. */
  pocket?: Extras["pocket"];
  onPocket?(id: PocketId | null): void;
  /** On a night that may have weather. */
  sky?: Sky;
  /** On a night the pedlar may call on. */
  caller?: Caller;
  /** On a night somebody may drop by. */
  guest?: Guest;
  onToggle(k: FlockId): void;
  /** Takes a whole hand in place of the one that is picked. */
  onTake(cards: FlockId[]): void;
  onDifficulty(d: Difficulty): void;
  onHandicap?(id: HandicapId): void;
  onStart(): void;
}) {
  const { level, hard, own, pair } = about;
  const { best, featDone, medals } = before;
  const twist = twistWords(level);
  /** Held before one way or another, so that whoever is in it needs no telling about. */
  const known = !!medals && Object.values(medals).some(Boolean);
  const coming = RAIDER_ORDER.filter((k) => level.pool[k] || k === level.boss || level.eggs?.raiders[k]);
  /** Who is in the eggs, to be let out. */
  const inside = FLOCK_ORDER.filter((k) => level.eggs?.birds[k]);
  const dealt = FLOCK_ORDER.filter((k) => level.belt?.deal[k]);
  /** Someone on the belt who has not joined yet. */
  const stranger = dealt.find((k) => !flock.includes(k));
  // In one long night they have all been met before.
  const meet = level.meet && !level.leg ? RAIDERS[level.meet] : null;
  const plain = !isPuzzle(level) && !pair && !own && !level.given && !level.special && !level.second && !level.week;
  const newest = plain && !choosing && !meet && flock.length > 2 && level.id > 1 ? FLOCK[flock[flock.length - 1]] : null;
  const picking = choosing || !!level.given || (!!pair && !level.belt && !level.week);
  /** There is a farm, and it is no use in a yard that is the same for everyone, where upgrades are none either. */
  const same = !!(level.daily || level.stand || level.set === "hers");
  const dry = !!level.terrain?.pond?.length && !level.terrain.frozen && !loadout.includes("puddles") && !other.cards.includes("puddles");
  const { all, onAlong } = useChicksHere();
  /** Whatever the night may have beyond the cards and the difficulty, and whether the panel where that is changed is open. */
  const extras = { tools, friend, trick, handicaps: handicaps && { ...handicaps, best: before.handicapBest ?? 0 }, sky, caller, pocket, guest,
    chicks: onAlong && all.length && takesTraits(level) ? all : undefined,
  };
  /** Whoever is to be had tonight one way or another, to say who is good against what is coming. */
  const had = level.given ?? (level.eggs ? inside : level.belt ? dealt : flock);
  const asking = useAsking(coming.length > 1 ? coming : [], level.rider ? [...had, level.rider] : had, level.halfway, actsOf(level));
  /** With two there are four cards each, and what is good beside one friend is not beside another, so no hands are kept. */
  const hands = choosing && !pair ? { level, flock, most, loadout } : null;
  const [over, setOver] = useState<"" | "extras" | "lineups">("");
  if (over === "lineups" && hands) return <LineupSheet tonight={hands} onTake={onTake} onDone={() => setOver("")} />;
  if (over === "extras") {
    return (
      <ExtrasSheet
        game={game} pal={pair?.pal} guest={pair?.me === 1} extras={extras}
        onTool={(id) => onTool?.(id)} onFriend={(id) => onFriend?.(id)} onTrick={(id) => onTrick?.(id)} onHandicap={(id) => onHandicap?.(id)} onWeather={sky?.onFlip}
        onCaller={caller?.onFlip} onPocket={onPocket} onVisitor={guest?.onFlip}
        onAlong={onAlong} loadout={loadout} onDone={() => setOver("")}
      />
    );
  }
  return (
    <Sheet label={level.name} className={!picking ? "sheet brief" : `sheet brief wide${(level.given ?? flock).length > 12 ? " many" : ""}${(level.given ?? flock).length > 18 ? " crowd" : ""}`}>
      <div className="brief-main">
        <p className="eyebrow">{eyebrowOf(about)}</p>
        <BriefHead level={level} asking={asking} />
        {level.second && <p className="twist"><strong>What has changed:</strong> {level.second.what}</p>}
        {twist && <p className="twist"><strong>Today: {twist.name}</strong> {twist.line}</p>}
        {coming.length > 1 && <ComingRow word={level.eggs ? "In the eggs:" : "Coming:"} asking={asking} />}
        {level.gang && <ComingRow word="Together:" acts asking={asking} />}
        <RivalLine rival={level.rival} />
        {level.showdown && <ShowdownBrief acts={level.showdown} />}
        {level.leg === 1 && <p className="fine ground">All ten nights, one after another. Each starts from a clear yard, and you pick your cards again. The first one lost ends it.</p>}
        {level.draft && <DraftBrief draft={level.draft} />}
        {level.way && <WayBrief way={level.way} />}
        {level.week && <WeekBrief week={level.week} mine={pair && loadout} />}
        {level.rush && <RushBrief best={best} far={before.far ?? 0} pair={!!pair} />}
        {level.stand && <p className="fine ground">You have {level.startCorn} corn, and that is all there will ever be.{setOut && " Your yard is set out as it was."}</p>}
        <DifficultyLine level={level} hard={hard} />
        {meet && !known && <Meet raider={meet.id} title={level.id === 1 ? meet.name : `New: ${meet.name}`}>{meet.blurb}</Meet>}
        {newest && <Meet bird={newest.id} title={`With you tonight: ${newest.name}`}>{newest.blurb}</Meet>}
        {inside.length > 0 && <Faces word="And to help:" birds={inside} />}
        {level.eggs && <p className="fine ground">Tap an egg to crack it. A chicken comes along as a card, free. Speckled eggs always have one in. There are no bales.</p>}
        {level.den && (
          <>
            <Faces word="Yours:" say="Yours to send:" raiders={level.den.pack} />
            <p className="fine ground">You have {level.startCorn} corn to send raiders with. Get one into the henhouse down every lane. A Goldie eaten pays {GOLDIE_PAYS}.</p>
          </>
        )}
        {level.rider && !known && (
          <Meet bird={level.rider} size={52} title={`In the wheelbarrow: ${FLOCK[level.rider].name}`}>
            {FLOCK[level.rider].tip} She is there to begin with, whoever you take.
          </Meet>
        )}
        {level.belt && !level.eggs && <Faces word="On the belt:" birds={dealt} />}
        {stranger && <Meet bird={stranger} title={`New: ${FLOCK[stranger].name}`}>{FLOCK[stranger].blurb}</Meet>}
        {[...groundNotes(level, !game.friend), ...(pair ? shareNotes(level) : [])].map((n) => <p key={n} className="fine ground">{n}</p>)}
        {level.challenge && <ChallengeLine word={featDone ? "Challenge met" : "Challenge"} done={featDone}>{challengeText(level.challenge)}</ChallengeLine>}
        {level.endless && best > 0 && <p className="fine">Your best: {best} {best === 1 ? "wave" : "waves"} turned back.</p>}
        {same && (upgraded || farm?.built) && <p className="fine">No upgrades here{farm?.built && ", and nothing from the farm"}: the yard is the same for everyone.</p>}
        {!same && farm && <FarmOff farm={farm} level={level} />}
        {level.daily && best > 0 && <p className="fine">Your best today: {best.toLocaleString()}.</p>}
      </div>
      {picking && (
        <div className="brief-pick">
          <div className="pick-row">
            <p className="pick-head">
              {!level.given
                ? `Take ${pair ? "four" : most > 6 ? "seven" : "six"}: ${loadout.length} of ${Math.min(most, flock.length)}`
                : own ? "The cards you are dealt" : level.daily ? "Dealt today" : "Yours to call"}
            </p>
            {hands && <LineupsChip tonight={hands} onOpen={() => setOver("lineups")} />}
          </div>
          <div className="pick-grid">
            {(level.given ?? flock).map((k) => {
              const on = loadout.includes(k);
              const better = game.upgrades.includes(k);
              const good = asking.good.includes(k);
              return (
                <button
                  key={k}
                  className={`pick${on ? " on" : ""}${better ? " upgraded" : ""}${good ? " good" : ""}`}
                  aria-pressed={on}
                  disabled={!!level.given || ready || (!on && loadout.length >= most)}
                  onClick={() => onToggle(k)}
                  title={FLOCK[k].blurb}
                >
                  <Portrait bird={k} size={40} />
                  <span>{FLOCK[k].name}</span>
                  {good && <em className="pick-good">Good</em>}
                  <small><span className="pick-role">{FLOCK[k].role} · </span>{costOf(game, k)}</small>
                  {better && <UpgradeMark both={game.both.includes(k)} />}
                  {game.traits[k] && <TraitMark id={game.traits[k].id} />}
                </button>
              );
            })}
          </div>
          {pair && <p className="fine">{game.duo ? sidesLine(game, pair.me, pair.pal) : "You each have your own corn. Whoever picks a cob up, you both get it."}</p>}
          {pair && teamsUp(level) && <p className="fine">Tap {pair.pal}'s corn to give some. Use a power right after theirs for a joint move.</p>}
          {dry && <p className="fine warn">No Puddles: nothing of yours can stand in the flooded lane.</p>}
        </div>
      )}
      <div className="row brief-go">
        {waiting && (
          <p className="left-waiting">
            <span>Waiting: {waiting.words}. Starting this one gives it up.</span>
            <button className="ghost" onClick={waiting.back}>Go back to it</button>
          </p>
        )}
        {pair?.me !== 1 && <button className="ghost" onClick={onExit}><Icon name="back" />Back</button>}
        {pair && (
          <div className="coming pal">
            <span>{pair.pal}{other.ready ? " is ready:" : other.cards.length ? " takes:" : level.belt ? " is not ready" : " is choosing"}</span>
            {other.cards.map((k) => <Portrait key={k} bird={k} size={30} pal />)}
            {takesTools(level) && other.tools.map((k) => <ToolPicture key={k} kind={k} size={30} />)}
          </div>
        )}
        {own?.extra}
        {!pair && (medals || level.second || level.fete || level.set) && <DifficultyPick level={level} on={hard ? "hard" : level.easy ? "easy" : "normal"} medals={medals} onPick={onDifficulty} />}
        {(tools || friend || trick || handicaps || sky || caller || pocket || guest || extras.chicks) && <ExtrasChip extras={extras} shut={!!pair && ready} onOpen={() => setOver("extras")} />}
        <button disabled={(choosing || (!!pair && !level.belt)) && !loadout.length} onClick={onStart} autoFocus>
          {!ready && <Icon name={pair ? "done" : "play"} />}
          {!pair ? "Start" : ready ? `Waiting for ${pair.pal}` : "Ready"}
        </button>
      </div>
    </Sheet>
  );
}

export function Paused({ about: { level, hard, streak, own, pair }, game, before, fresh, reunited, stays, onGo, onAgain, onSettings, onExit }: Told & {
  /** It has just been gone back to from the sheet for a night that was lost. */
  fresh: boolean;
  /** The other player has only just come back, and the pause is so that both can find their feet. */
  reunited: boolean;
  /** The night is kept if it is left. */
  stays: boolean;
  onGo(): void;
  onSettings?: () => void;
}) {
  const label = nightLabel(level);
  // A whole road is a lot to lose to one tap.
  const [sure, setSure] = useState(false);
  return (
    <Sheet label="Paused" game={game}>
      <h2>{reunited ? "Both back" : fresh ? `Back before wave ${game.again}` : "Paused"}</h2>
      <p className="fine">{label === level.name ? label : `${label}: ${level.name}`}{hard ? ", on Hard" : level.easy ? ", on Easy" : ""}</p>
      {!!game.again && <p>{againLine(game, hard, fresh)}</p>}
      {game.aim && <p>{aimSoFar(game)}</p>}
      {game.wave > 0 && feteTally(game) && <p className="fine">{feteTally(game)}</p>}
      {game.wave > 0 && cartTally(game) && <p className="fine">{cartTally(game)}</p>}
      <ChallengeSoFar game={game} done={before.featDone} />
      {level.twist && <p className="fine">Today: {twistWords(level)!.name}.</p>}
      {level.weather && !level.sandbox && <p className="fine">Weather: {WEATHER[level.weather].name}.</p>}
      {game.friend && !level.sandbox && <p className="fine">{alongWords(game)}</p>}
      <HandicapLine on={level.handicaps} />
      {pocketWords(game) && <p className="fine">{pocketWords(game)}</p>}
      {reunited && <p>The yard is just as it was. Either of you can set it going.</p>}
      <div className="col">
        <button onClick={onGo} autoFocus><Icon name="play" />Carry on</button>
        {pair?.me !== 1 && !level.sandbox && <button className="ghost" aria-live="polite" onClick={() => ((level.way || level.week) && !sure ? setSure(true) : onAgain())}>
          <Icon name="again" />{sure ? `Sure? This ${level.week ? "week" : "road"} is lost`
            : level.week ? "Start another week" : level.way ? "Set out on another" : streak ? "Start the run again" : "Start again"}
        </button>}
        {onSettings && <button className="ghost" onClick={onSettings}><Icon name="settings" />Settings</button>}
        <button className="ghost" onClick={onExit}><Icon name="leave" />Leave the yard</button>
      </div>
      {stays && <p className="fine">Leave, and the night waits for you on the title.</p>}
      {level.sandbox && <p className="fine">Your flock will be standing just as it is when you come back.</p>}
      {own && <p className="fine">Leaving ends it. A yard like this one is not kept part way.</p>}
      <BoonList boons={game.boons} lines />
      <StruckList game={game} />
    </Sheet>
  );
}

export function Won({ about, game, result, before, newHats, look, newTraits, rival, spend, barn, hasNext, onAgain, onNext, onExit }: Ended & {
  /** Stars to spend on the flock, or 0 if that needs no saying. */
  spend: number;
  look?: LookWon;
  /** What is in the barn now, tonight's included. */
  barn?: number;
  hasNext: boolean;
  onNext(corn: number): void;
}) {
  const { level, hard, streak, own } = about;
  const { stars, feat } = result;
  const { prize, newTools, newTrick, newFriend, featDone, medals } = before;
  const played: Difficulty = countsAs(hard ? "hard" : level.easy ? "easy" : "normal", game.again);
  const puzzle = isPuzzle(level);
  const line = heldLine(about, result, before, hasNext);
  const starry = !level.hard && !puzzle && !own && !level.rush && !level.showdown;
  // Kept here and not lower down, so that a look at who did what does not have it all told again.
  const over = useLanding(starry ? stars : 0);
  /** What was won besides the stars. */
  const lines = (
    <>
      {medals && !medals[played] && <MedalNews of={played} />}
      {level.challenge && (
        <ChallengeLine
          word={feat ? "Challenge met" : featDone ? "Challenge already met" : game.again ? "Challenge not counted" : "Challenge missed"}
          done={feat || featDone}
        >{challengeText(level.challenge)}</ChallengeLine>
      )}
      <HandicapsHeld points={result.handicaps ?? 0} best={before.handicapBest ?? 0} />
    </>
  );
  /** And whoever and whatever is new. */
  const news = (
    <>
      {prize && <Meet bird={prize} title={`${FLOCK[prize].name} joins the flock`}>{FLOCK[prize].blurb}</Meet>}
      {newTools && <ToolNews />}
      {newTrick && <TrickNews trick={newTrick} />}
      {newFriend && <FriendNews id={newFriend} />}
      {look && <LookNews {...look} />}
      <HatNews hats={newHats} />
      <TraitNews of={newTraits} />
      <ChickNews />
      {level.showdown ? <ShowdownNews first={!!medals && !Object.values(medals).some(Boolean)} /> : <RivalNews goes={game.again ? undefined : game.rival} beaten={rival?.beaten ?? 0} />}
      <BarnNews corn={result.barn} all={barn} />
      {spend > 0 && <p className="fine spend-note">You have {spend} ★ to spend on the flock.</p>}
    </>
  );
  return (
    <Sheet label="Night held" className="sheet won" told="won-said" game={game}>
      <HowItWent id="won-said" stars={starry ? stars : 0} over={over} lines={lines} news={news}>
        <p className="eyebrow">{puzzle ? eyebrowOf(about) : `${nightLabel(level)} held${hard ? " on Hard" : level.easy ? " on Easy" : ""}`}</p>
        <h2>{heldHead(about, stars, result.again)}</h2>
        {level.set === "hers" && <p>{herHeld(level)}</p>}
        {level.rush && <RushClock time={result.time ?? 0} best={before.best} />}
        {starry && <LandingStars stars={stars} />}
        {line ? <p>{line}</p> : !level.showdown && (
          <p className="fine">
            {game.aim ? `${aimWent(game)} ${aimNext(game)}` : stars === 3 ? "Every bale still standing." : `Keep all ${level.gate ? "six" : level.ends ? "ten" : "five"} bales for three stars.`}
            {!game.aim && stars < 3 && game.bales.some((b) => b.rebuilt) && " Rebuilt ones do not count."}
            {game.siege && ` The last den was down by wave ${game.wave}.`}
            {!!game.marks?.down && ` ${game.marks.down === 1 ? "One bounty" : `${game.marks.down} bounties`} earned.`}
          </p>
        )}
        {level.second?.was === ROAD.length && <p className="fine">There is no third year. The foxes have asked.</p>}
        {feteTally(game) && !game.team?.did?.treat && <p className="fine">{feteTally(game)}</p>}
        {cartTally(game) && <p className="fine">{cartTally(game)}</p>}
        {level.week && !hasNext && <WeekDone week={level.week} />}
        {bestRun(game) && <p className="fine">{bestRun(game)}</p>}
        {dealingsWords(game) && <p className="fine">{dealingsWords(game)}</p>}
        {pocketWords(game, true) && <p className="fine">{pocketWords(game, true)}</p>}
        <TeamLine about={about} game={game} />
        {level.daily && <CopyResult text={shareText(level.daily, game)} />}
      </HowItWent>
      <Ways about={about} to="pick the next one" onExit={onExit}>
        {streak === undefined && <button className="ghost" onClick={onAgain}><Icon name="again" />Again</button>}
        {hasNext && <button onClick={() => onNext(result.corn)} autoFocus><Icon name="next" />{level.way ? "What it brought" : level.draft ? "Pick one" : puzzle ? "Next yard" : "Next night"}</button>}
      </Ways>
    </Sheet>
  );
}

export function Lost({ about, game, result, before, hand, newHats, newTraits, rival, barn, offers, onBack, onAgain, onExit }: Ended & {
  /** The night as it was at a flag or two, to go back to in place of starting over, the last one first. */
  offers: readonly Night[];
  onBack(night: Night): void;
  /** What is in the barn now. The endless night puts some in, though it is never held. */
  barn?: number;
  /** Every card there was to play tonight, between both players if there are two. */
  hand: readonly FlockId[];
}) {
  const { eyebrow, head, line } = lostWords(about, result, before.best, before.far, before.way);
  const { daily } = about.level;
  return (
    <Sheet label="Night lost" className={offers.length > 1 ? "sheet two-flags" : "sheet"} game={game}>
      <p className="eyebrow">{eyebrow}</p>
      <h2>{game.aim?.failed ? AIM_LOST[game.aim.kind] : head}</h2>
      {line && <p>{line}</p>}
      <TeamLine about={about} game={game} />
      <LossReport game={game} hand={hand} />
      <BoonList boons={game.boons} />
      {daily && <CopyResult text={shareText(daily, game)} />}
      <HatNews hats={newHats} />
      <TraitNews of={newTraits} />
      <ChickNews />
      {!about.level.showdown && <RivalNews goes={game.again ? undefined : game.rival} beaten={rival?.beaten ?? 0} />}
      <BarnNews corn={result.barn} all={barn} />
      <Ways about={about} to="try again" onExit={onExit}>
        {offers.length > 0 && <p className="again-said" id="again-said">From a flag, a win is worth one star at most{about.hard && ", and no gold medal"}.</p>}
        {[...offers].reverse().map((night) => (
          <button key={night.g.again} className="ghost" aria-describedby="again-said" onClick={() => onBack(night)}><Icon name="flag" />From wave {night.g.again}</button>
        ))}
        <button onClick={onAgain} autoFocus><Icon name="again" />{about.level.way ? "Set out again" : about.level.week ? "Another week" : about.streak ? "Start over" : "Try again"}</button>
      </Ways>
    </Sheet>
  );
}
