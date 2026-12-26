import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEALT, ENDLESS, FLOCK, FLOCK_ORDER, LOADOUT, PAIR_NIGHTS, PAIR_TOOLS, RAIDER_ORDER, ROAD, SECOND_YEAR, WEEK_ID, WEEK_NIGHTS, afterWeekNight, levelById, newWeek, pairWeekSeed, pairWeekYard,
  readHands, readPairWeek, takeHands, todayKey, weekYard, VS_ID, VS_LULL, pairLevel, readTools, readWorn, swapSides, versusById,
  readVisitor, visited, visitorFor, type VisitorId, readWeather, weatherFor, weathered, peddled, pedlarFor, type FlockId,
  type FriendId, type Hands, type Level, type ToolId, type TrickId, type WeatherId, type Week,
} from "../../game";
import { NO_NIGHT, NetLink, RULES_VERSION, type Kept, type NetMessage } from "../../net/net";
import { setTheirHats } from "../../render/figures/hats";
import { setTheirLooks } from "../../render/figures/looks";
import { play } from "../../audio/sounds";
import { Battle } from "../battle/Battle";
import type { Outcome } from "../battle/outcome";
import { awaitReply, fromAddress, onMoved, sayMoved, whoseNight, type Has } from "./handoff";
import { Icon } from "../common/Icon";
import { Page } from "../common/Page";
import { tabFor } from "../pages/places";
import { PairNights, type PairPlace } from "./PairNights";
import { PairWeek } from "./PairWeek";
import { brings, endWeek, isPairOpen, keepUp, keepWeek, keptWeek, readBrings, sharedWeek } from "./pairopen";
import { Rejoin } from "./Rejoin";
import { NAME_MOST, flockFor, flockOf, friendsOf, tricksOf, hasTools, type Save } from "../save/save";
import { useNewHats } from "../flock/Wardrobe";
import { useNewTraits } from "../flock/Traits";
import { useNewChicks } from "../flock/Chicks";
import { InvitePanel, PasteBox, ReplyPanel, own } from "./Swap";
import { Portrait } from "../common/Portrait";
import { VS_LONG, scoreLine } from "./VersusSheets";
import "../../styles/puzzles.css";
import "../../styles/together.css";
import "../../styles/versus.css";

// Two players on two devices, with no server. One makes an invite and sends it by any messenger; the other
// opens it and sends a reply back; then the one who invited picks the nights, or a side in a versus night.

type Stage = "choose" | "hosting" | "joining" | "nights";

/** How long a link that has stopped answering is waited for before the player is offered another. It is still taken up if it comes back after that. */
const PATIENCE = 20000;

const tidy = (name: unknown) => (typeof name === "string" ? name.trim().slice(0, NAME_MOST) : "") || "Your friend";

/** The night as another device has sent it, with anything that is not as it should be put right or left out. */
function readKept(k: Kept | null): Kept | null {
  if (!k || typeof k !== "object" || !k.g) return null;
  const hand = (i: 0 | 1): FlockId[] => FLOCK_ORDER.filter((x) => Array.isArray(k.cards?.[i]) && k.cards[i].includes(x)).slice(0, LOADOUT);
  const kit = (i: 0 | 1) => readTools(k.tools?.[i]).slice(0, PAIR_TOOLS);
  return { g: k.g, speed: k.speed === 2 ? 2 : 1, met: RAIDER_ORDER.filter((x) => Array.isArray(k.met) && k.met.includes(x)), cards: [hand(0), hand(1)], tools: [kit(0), kit(1)] };
}

/** Whether there is such a night for two: one to hold together, or a versus night one way round or the other. */
const known = (id: number) => PAIR_NIGHTS.some((x) => x.id === id) || !!versusById(id);

/** A night being played: which, from what seed, and, if it is one from before the link dropped, the yard as it was. `round` goes up each time. */
interface Night {
  id: number;
  seed: number;
  kept: Kept | null;
  round: number;
  /** The host's device says what weather there is, if any. */
  weather?: WeatherId;
  /** And whether the pedlar is about. */
  pedlar?: boolean;
  /** And who drops by. */
  visitor?: VisitorId;
  /** A night of a busy week: how that stands, and who works tonight for each. Until those are settled it is the page they are picked on. */
  week?: Week;
  hands?: Hands;
}
/** The page between two nights of a week. */
const weekPage = (week: Week): Omit<Night, "round"> => ({ id: WEEK_ID, seed: pairWeekSeed(week), kept: null, week });
/** The same out of what the other device has sent: null if there is no such week, or it has not got to that night. */
function readWeekNight(m: { seed: number; week?: Week; hands?: Hands }): Omit<Night, "round"> | null {
  const week = readPairWeek(m.week);
  if (!week || pairWeekSeed(week) !== m.seed) return null;
  return { ...weekPage(week), hands: readHands(week, m.hands) ?? undefined };
}
/** The yard a night is held in, or null while it is only a page. */
const yardOf = ({ id, weather, pedlar, visitor, week, hands }: Night): Level | null => (id === WEEK_ID ? week && hands ? pairWeekYard(takeHands(week, hands)) : null
  : versusById(id) ?? visited(peddled(weathered(pairLevel(levelById(id)), weather), pedlar), visitor));
/** Whether there is a night after this one, in the year it is in. */
const comesNext = (id: number) => [ROAD, SECOND_YEAR].some((of) => [id, id + 1].every((n) => of.some((l) => l.id === n)));
/** What the host's device has drawn for a night, or had turned away. */
type Drawn = Pick<Night, "weather" | "pedlar" | "visitor">;

/** At most two of the three. The weather and the pedlar are drawn as if there were nobody else. */
function drawFor(level: Level, seed: number): Drawn {
  const weather = weatherFor(level, seed), pedlar = pedlarFor(level, seed);
  return { weather, pedlar, visitor: weather && pedlar ? undefined : visitorFor(level, seed) };
}

export function Together({ save, settings, onName, onHeld, onBack }: {
  save: Save; settings(close: () => void): React.ReactNode; onName(name: string): void; onHeld(level: number, o: Outcome, week?: Week): void; onBack(): void
}) {
  const [stage, setStage] = useState<Stage>("choose");
  const [me, setMe] = useState<0 | 1>(0);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState("");
  const [pal, setPal] = useState("Your friend");
  const [gone, setGone] = useState(false);
  /** The link has stopped answering, and may yet come back by itself. */
  const [shaky, setShaky] = useState(false);
  const [night, setNight] = useState<Night | null>(null);
  // Worked out once a night: a fresh one is a fresh yard, and this screen draws itself again when the result is saved.
  const level = useMemo(() => (night ? yardOf(night) : null), [night]);
  /** What the other can open of what opens one by one, and a week they have been left with. And the seed of any week that has been played since the link was made. */
  const [theirs, setTheirs] = useState<{ more: number[]; week: Week | null }>({ more: [], week: null });
  const weekHere = useRef(-1);
  /** The next night of a week, once tonight's has been held. */
  const after = useRef<Omit<Night, "round"> | null>(null);
  /** Who was picked on the page for a night of a week, should it be come back to. */
  const picks = useRef<{ seed: number; cards: FlockId[] } | null>(null);
  const [place, setPlace] = useState<PairPlace>(() => ({ tab: tabFor(save), again: false }));
  /** What the host is picking: a night to hold together, or a side in a versus night. And the versus nights won so far, the host's first. */
  const [mode, setMode] = useState<"together" | "versus">("together");
  const [score, setScore] = useState<[number, number]>([0, 0]);
  /** What there is to carry on with, as the yard on the screen has it. */
  const hold = useRef<(() => { kept: Kept | null } | null) | null>(null);
  /** The link is only thought to have gone, and is still there should it come back. */
  const written = useRef(false);
  /** The night on the screen has been held, or was one that never is. Until then another go at it has the same weather, and the pedlar if he was about. */
  const over = useRef(false);
  /** What this player was taking into the night that is up. The night is dealt again when the weather is turned down or the pedlar turned away, and that should not undo it. */
  const kit = useRef<{ id: number; cards: readonly FlockId[]; tools: readonly ToolId[]; trick: TrickId | null; friend: FriendId } | null>(null);
  const now = useRef({ night, gone, stage });
  now.current = { night, gone, stage };
  const link = useRef<NetLink | null>(null);
  const seat = useRef<0 | 1>(0);
  const name = useRef(save.name);
  name.current = save.name;
  const hats = useRef(save.hats);
  hats.current = save.hats;
  const looks = useRef(save.looks);
  looks.current = save.looks;
  const mine = useMemo(() => brings(save), [save]);
  const bring = useRef(mine);
  bring.current = mine;
  const news = useNewHats(save);
  const traits = useNewTraits(save);
  const chicks = useNewChicks(save);
  const can = typeof RTCPeerConnection === "function";

  const sit = (as: 0 | 1) => {
    seat.current = as;
    setMe(as);
  };
  /** The night there would be to carry on with, were the link to go now: the one that is up, with the yard as it is, or in a week the page that is up or comes next. */
  const standing = (): Omit<Night, "round"> | null => {
    const { night } = now.current;
    if (!night) return null;
    if (night.week && !night.hands) return night;
    const held = hold.current?.();
    return held ? { ...night, kept: held.kept } : after.current;
  };
  const has = (): Has | null => {
    const at = standing();
    return at && { seed: at.seed, seat: seat.current };
  };
  /** Puts a night up, or a page of a week. One that was left is written down again as it stands now, here as on the other device. */
  const put = (n: Night | null, pal: string) => {
    after.current = null;
    if (n?.week) {
      weekHere.current = n.week.seed;
      keepUp(n.week, pal);
    }
    setNight(n);
  };

  /** No more waiting for a link that has gone quiet. Nothing is hung up until there is a new one to put in its place. */
  const writeOff = () => {
    written.current = true;
    setGone(true);
  };

  const drop = () => {
    link.current?.close();
    link.current = null;
  };

  /** A new link, with everything it may say seen to. `asked` is whether it is this device's invite. */
  const open = useCallback((asked: boolean) => {
    drop();
    const l = new NetLink();
    link.current = l;
    written.current = false;
    setShaky(false);
    setWaiting(false);
    let up = false;
    /** Whose night is to be carried on with, once that is known. */
    let whose: ReturnType<typeof whoseNight> | null = null;
    const hello = (ask: boolean) => l.send({
      k: "hi", name: name.current, v: RULES_VERSION, ask, has: has(), hats: hats.current, looks: looks.current, more: bring.current, week: keptWeek()?.week ?? null,
    });
    l.onOpen = () => {
      up = true;
      setWaiting(false);
      setError("");
      setStage("nights");
      setGone(false);
      hello(true);
    };
    let patience = 0;
    /** Something has been heard after all. */
    const alive = () => {
      if (!written.current || link.current !== l) return;
      written.current = false;
      setGone(false);
    };
    l.onShaky = (on) => {
      if (link.current !== l || !up) return;
      setShaky(on);
      window.clearTimeout(patience);
      // Some browsers never do give up on a link by themselves.
      if (on) patience = window.setTimeout(() => link.current === l && writeOff(), PATIENCE);
      else alive();
    };
    l.onClose = () => {
      if (link.current !== l) return;
      written.current = false;
      setWaiting(false);
      setShaky(false);
      if (up) setGone(true);
      else setError("Could not connect. Check you are both online, then start again with a new invite. The same Wi-Fi is the surest.");
    };
    /** Takes up a night from before, here and on the other device alike: both start again from the same yard. */
    const carryOn = (n: Omit<Night, "round">) => put({ ...n, round: (now.current.night?.round ?? 0) + 1 }, called);
    /** What the other goes by. */
    let called = tidy("");
    l.subscribe((m: NetMessage) => {
      if (link.current !== l) return;
      if (m.k !== "bye") alive();
      if (m.k === "hi") {
        setPal(called = tidy(m.name));
        setTheirs({ more: readBrings(m.more), week: readPairWeek(m.week) });
        setTheirHats(readWorn(m.hats, FLOCK_ORDER));
        setTheirLooks(m.looks);
        if (m.v !== RULES_VERSION) {
          setError("You have different versions of the game. Both reload the page, and try again.");
          l.close();
          setGone(true);
          if (!now.current.night) setStage("choose");
          return;
        }
        if (m.ask) hello(false);
        if (whose !== null) return;
        whose = whoseNight(has(), m.has ?? null, asked);
        if (whose === "mine") {
          const at = standing()!;
          const { id, seed, kept, weather, pedlar, visitor, week, hands } = at;
          l.send({ k: "back", id, seed, seat: seat.current ? 0 : 1, kept, weather, pedlar, visitor, week, hands });
          carryOn(at);
        } else if (whose === "") {
          setNight(null);
          sit(asked ? 0 : 1);
        }
      } else if (m.k === "back" && whose === "theirs") {
        whose = "";
        sit(m.seat === 0 ? 0 : 1);
        const week = m.id === WEEK_ID ? readWeekNight(m) : null;
        if (!(week || known(m.id)) || !Number.isInteger(m.seed)) return setNight(null);
        // A page has no yard to go with it.
        if (week) carryOn({ ...week, kept: week.hands ? readKept(m.kept) : null });
        else carryOn({ id: m.id, seed: m.seed, kept: readKept(m.kept), weather: readWeather(m.weather), pedlar: m.pedlar === true, visitor: readVisitor(m.visitor) });
        sayMoved(m.seed, seat.current);
      } else if (m.k === "night" && seat.current === 1) {
        const { id, seed, weather, pedlar, visitor } = m;
        const week = id === WEEK_ID ? readWeekNight(m) : null;
        if (week) return put({ ...week, round: 0 }, called);
        const drawn = { weather: readWeather(weather), pedlar: pedlar === true, visitor: readVisitor(visitor) };
        setNight(known(id) && Number.isInteger(seed) ? { id, seed, kept: null, round: 0, ...drawn } : null);
      }
      else if (m.k === "bye") {
        written.current = false;
        setShaky(false);
        setGone(true);
      }
    });
    return l;
  }, []);

  /** Makes a code on a new link and shows it. That can take seconds, and by then the player may have given up on it or begun another. */
  const show = async (next: "hosting" | "joining", make: (l: NetLink) => Promise<string>, failed: string) => {
    setBusy(true);
    setError("");
    let l: NetLink | null = null;
    let made = "";
    try {
      l = open(next === "hosting");
      made = await make(l);
    } catch {
      /* said below */
    }
    if (link.current !== l) return;
    setBusy(false);
    if (!made) return setError(failed);
    setCode(made);
    setStage(next);
    setWaiting(next === "joining");
  };
  const host = () => void show("hosting", (l) => l.host(), "This browser could not make an invite.");
  const join = (invite: string) => void show("joining", (l) => l.join(invite), "That does not look like an invite. Copy the whole of it, and try again.");
  /** Takes a reply, pasted or passed on by the tab a camera opened. False if it is not for this invite. */
  const accept = async (reply: string, passed = false): Promise<boolean> => {
    if (now.current.stage !== "hosting" || !link.current) return false;
    try {
      const why = await link.current.accept(reply);
      if (why === "old" && passed) return false;
      setError(why === "old"
        ? "That is a reply to another invite. Have them scan or open the one on this page."
        : why === "used" && !passed ? "This invite has had its reply. If it does not connect, start again with a new one." : "");
      if (!why) setWaiting(true);
      return why !== "old";
    } catch {
      if (!passed) setError("That does not look like a reply. Copy the whole of it, and try again.");
      return false;
    }
  };
  /** Gives up on an invite or a reply. With a night kept, it is back to the sheet about that. */
  const cancel = () => {
    drop();
    setBusy(false);
    setWaiting(false);
    setError("");
    setStage(now.current.night ? "nights" : "choose");
  };
  // Opened from an invite. Leaving the screen for good hangs up; a double mount in development does not.
  const here = useRef(false);
  const first = useRef(true);
  useEffect(() => {
    here.current = true;
    if (first.current) {
      first.current = false;
      const invite = fromAddress("join");
      if (invite) join(invite);
    }
    // A link opened in this very tab: only the end of the address changes, and the page stays as it is.
    const onHash = () => {
      const reply = fromAddress("reply");
      if (reply) void accept(reply);
      const invite = fromAddress("join");
      if (invite && (now.current.stage !== "nights" || now.current.gone)) join(invite);
    };
    window.addEventListener("hashchange", onHash);
    const offReply = awaitReply((c) => accept(c, true));
    const offMoved = onMoved((seed, at) => {
      if (!now.current.gone || now.current.night?.seed !== seed || seat.current !== at) return;
      leave();
      setError("You carried on with that night in another tab.");
    });
    // Closing the tab hangs up too, or the other would sit waiting for half a minute.
    const hangUp = () => {
      const open = link.current?.open;
      link.current?.close();
      // Some browsers put a page away whole and bring it back as it was, all but the link.
      if (open) setGone(true);
    };
    window.addEventListener("pagehide", hangUp);
    return () => {
      window.removeEventListener("pagehide", hangUp);
      window.removeEventListener("hashchange", onHash);
      offReply();
      offMoved();
      here.current = false;
      window.setTimeout(() => !here.current && link.current?.close(), 0);
    };
  }, []);

  /** Picks a night for both. One the host has held for two may have weather, the pedlar, and somebody dropping by, unless `as` says how it is to be. */
  const pick = (id: number, as?: Drawn) => {
    play("tap");
    const seed = Math.floor(Math.random() * 0x7fffffff);
    const held = id === ENDLESS.id ? save.pairBest.waves > 0 : !!save.together[id] || !!save.pairMore[id];
    const drawn = as ?? (held ? drawFor(pairLevel(levelById(id)), seed) : {});
    over.current = false;
    link.current?.send({ k: "night", id, seed, ...drawn });
    setNight({ id, seed, kept: null, round: 0, ...drawn });
  };
  /** Puts up the page a week's next night is picked on, for both: a new week, or one there is to go on with. With hands picked it is that night. */
  const toWeek = (week: Week | null, hands?: Hands) => {
    play("tap");
    const n = { ...weekPage(week ?? newWeek(Math.floor(Math.random() * 0x7fffffff))), hands };
    link.current?.send({ k: "night", id: n.id, seed: n.seed, week: n.week, hands });
    put({ ...n, round: 0 }, pal);
  };
  /** One night of a week is over: it is on to the next, or there is no more of it. */
  const weekDone = (week: Week, hands: Hands, o: Outcome) => {
    const next = o.won && week.held + 1 < WEEK_NIGHTS ? afterWeekNight(takeHands(week, hands), o.bales) : null;
    after.current = next && weekPage(next);
    if (next) keepWeek({ week: next, pal });
    else endWeek(week);
  };
  /** Gives this one up for a new one. */
  const anotherWeek = (week: Week) => {
    endWeek(week);
    toWeek(null);
  };
  const toList = () => {
    if (me === 0) link.current?.send({ k: "night", id: NO_NIGHT, seed: 0 });
    setNight(null);
    if (me === 1 || gone) leave();
  };
  const leave = () => {
    cancel();
    setNight(null);
    setGone(false);
    setShaky(false);
    setStage("choose");
    setScore([0, 0]);
  };
  if (night && (level || night.week)) {
    const taken = kit.current?.id === night.id ? kit.current : null;
    const sheet = (
      <Rejoin
        pal={pal}
        me={me}
        at={stage === "hosting" || stage === "joining" ? stage : ""}
        code={code}
        busy={busy}
        waiting={waiting}
        error={error}
        begun={!!hold.current?.()?.kept}
        week={!!night.week?.held}
        onInvite={host}
        onJoin={join}
        onReply={(text) => void accept(text)}
        onCancel={cancel}
        onLeave={toList}
      />
    );
    const { week, hands } = night;
    if (!level) {
      return (
        <PairWeek
          key={`${night.seed}-${night.round}`} link={link.current!} me={me} pal={pal} week={week!} flock={flockFor(save, weekYard(week!))} best={save.pairWeek} start={picks} gone={gone} shaky={shaky}
          sheet={sheet} onPicks={(cards) => { picks.current = { seed: night.seed, cards }; }} onStop={writeOff} onBegin={(hands) => toWeek(week!, hands)} onBack={toList}
        />
      );
    }
    return (
      <Battle
        key={`${night.seed}-${night.round}`}
        level={level}
        settings={settings}
        pair={{
          link: link.current!, me, pal, seed: night.seed, gone, shaky, onStop: writeOff, kept: night.kept, hold, sheet,
          onCalm: me === 0 && !gone ? () => pick(night.id, { pedlar: night.pedlar, visitor: night.visitor }) : undefined,
          onAlone: me === 0 && !gone ? () => pick(night.id, { weather: night.weather, visitor: night.visitor }) : undefined,
          onNobody: me === 0 && !gone ? () => pick(night.id, { weather: night.weather, pedlar: night.pedlar }) : undefined, onKit: (k) => { kit.current = { id: night.id, ...k }; },
          vs: level.versus && { score, onSwap: () => pick(swapSides(night.id)) },
        }}
        // In a versus night whoever keeps the coop has the pick of the whole flock, so neither is the better off for what they have held.
        flock={level.versus ? DEALT : hands ? hands[me] : flockFor(save, level)}
        streak={week?.held}
        week={save.pairWeek}
        upgrades={[]}
        spend={0}
        saved={taken?.cards ?? save.loadout}
        auto={false}
        fast={false}
        slow={false}
        best={week ? save.pairWeek.nights : level.rush ? save.pairBest.time : level.endless ? save.pairBest.waves : 0}
        far={save.pairBest.rounds}
        tools={hasTools(save) && !level.versus ? taken?.tools ?? save.tools : undefined}
        trick={taken ? taken.trick : save.trick}
        tricks={tricksOf(save)}
        friend={taken ? taken.friend : save.friend}
        friends={friendsOf(save)}
        marks={save.marks}
        featDone={false}
        newHats={news.fresh}
        newTraits={traits.fresh}
        newChicks={chicks.fresh}
        prize={null}
        hasNext={week ? week.held + 1 < WEEK_NIGHTS : comesNext(night.id) && isPairOpen(night.id + 1, mine, theirs.more, todayKey())}
        onFast={() => {}}
        onDone={(o) => {
          kit.current = null;
          // A versus night is between the two of them, and nothing of it is kept. A night held is the keeper's.
          if (level.versus) return setScore(([a, b]) => ((level.versus!.keeper === 0) === o.won ? [a + 1, b] : [a, b + 1]));
          over.current = o.won || !!level.endless;
          news.before();
          traits.before();
          chicks.before();
          if (week) weekDone(week, hands!, o);
          onHeld(night.id, o, week);
        }}
        onNext={() => (after.current?.week ? toWeek(after.current.week) : pick(night.id + 1))}
        onRepick={week && me === 0 && !gone ? () => toWeek(week) : undefined}
        onAgain={() => (week ? anotherWeek(week) : pick(night.id, over.current ? undefined : { weather: night.weather, pedlar: night.pedlar, visitor: night.visitor }))}
        onExit={toList}
      />
    );
  }

  const left = keptWeek();
  /** A week they can go on with: one they are both in the middle of, or that both still have from before. */
  const shared = left && (left.week.seed === weekHere.current ? left.week : sharedWeek(left.week, theirs.week));

  return (
    <Page title="Two players" icon="pair" onBack={onBack}>
      <div className="together">
        {error && <p className="warn" role="alert">{error}</p>}
        {!can && <p className="warn">This browser cannot link up with another one.</p>}
        {stage === "choose" && (
          <>
            <p>
              Hold a night together, each on your own device: any night of either year, those off the main road and by the calendar, a busy week, the boss rush, or the night with no end. You
              take four chickens each and have your own corn, share your tools, and a good many more raiders come.
            </p>
            <p>Or play versus: one of you keeps the coop, and the other sends the raiders.</p>
            {!own() && <p className="fine">This looks like a preview of the game. Linking up may be blocked here; it is meant for a copy on its own web address.</p>}
            <label className="name">Your name <input value={save.name} maxLength={NAME_MOST} placeholder="Up to you" onChange={(e) => onName(e.target.value)} /></label>
            <div className="row"><button disabled={busy || !can} onClick={host}>{!busy && <Icon name="invite" />}{busy ? "One moment" : "Invite someone"}</button></div>
            <h3>Or join with an invite</h3>
            <p className="fine">Point your phone's camera at the code on their screen, or paste what they sent you:</p>
            <PasteBox label="Paste the invite here" go="Join" busy={busy || !can} onGo={join} />
          </>
        )}
        {stage === "hosting" && <InvitePanel code={code} waiting={waiting} onReply={(text) => void accept(text)} onCancel={cancel} />}
        {stage === "joining" && <ReplyPanel code={code} waiting={waiting} onCancel={cancel} />}
        {stage === "nights" && (
          <>
            {shaky && !gone && <p className="warn" role="status">Lost touch with {pal}. It may come back by itself.</p>}
            <div className="pair-head">
              <p role="status">{gone ? `${pal} has gone.` : me === 0 ? `You and ${pal}. Pick a ${mode === "versus" ? "side" : "night"}.` : `You and ${pal}, who picks what you play.`}</p>
            {!gone && me === 0 && (
              <div className="row modes" role="group" aria-label="What to play">
                <button className={mode === "together" ? "chip on" : "chip"} aria-pressed={mode === "together"} onClick={() => { play("tap"); setMode("together"); }}>Together</button>
                <button className={mode === "versus" ? "chip on" : "chip"} aria-pressed={mode === "versus"} onClick={() => { play("tap"); setMode("versus"); }}>Versus</button>
              </div>
            )}
            </div>
            {gone && <div className="row"><button onClick={leave}><Icon name="again" />Start again</button></div>}
            {!gone && me === 0 && mode === "versus" && (
              <>
                <p>One of you keeps the coop until dawn, {VS_LONG} away. The other has the den, and sends raiders down whichever lanes they like.</p>
                <div className="vs-sides">
                  <button className="vs-side" onClick={() => pick(VS_ID + 1)}>
                    <Portrait bird="henrietta" size={44} />
                    <strong>Keep the coop</strong>
                    <span>Six chickens, your own corn, and five bales.</span>
                  </button>
                  <button className="vs-side" onClick={() => pick(VS_ID + 2)}>
                    <Portrait raider="fox" size={44} />
                    <strong>Have the den</strong>
                    <span>Corn that comes in by itself, and a pack to spend it on.</span>
                  </button>
                </div>
                {score[0] + score[1] > 0 && <p className="vs-score">{scoreLine(score, 0, pal)}</p>}
                <p className="fine">
                  The den wins by getting one raider into the henhouse, which takes a lane whose bale has gone. The keeper wins by lasting the night. Nobody is sent for the first {VS_LULL} seconds.
                  Whoever keeps the coop has the pick of the whole flock. No upgrades.
                </p>
              </>
            )}
            {!gone && me === 0 && mode === "together" && (
              <>
                <PairNights
                  save={save} mine={mine} theirs={theirs.more} today={todayKey()} at={place} week={shared} pal={pal} stray={left && !shared ? left.pal : undefined}
                  onPlace={(at) => { play("tap"); setPlace(at); }} onPick={pick} onWeek={toWeek}
                />
              </>
            )}
            {(me === 1 || mode === "together") && <p className="fine">
              You bring your own chickens: {flockOf(save).map((k) => FLOCK[k].name).join(", ")}, and whoever the night you pick is made for. No
              upgrades.
            </p>}
          </>
        )}
      </div>
    </Page>
  );
}
