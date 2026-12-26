import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  DEALT, DUO_NIGHTS, ENDLESS, FLOCK, FLOCK_ORDER, LEVELS, LOADOUT, PAIR_NIGHTS, PAIR_SPECIALS, PAIR_TOOLS, RAIDER_ORDER, ROAD, ROUNDS, RUSH, WINTER, HARVEST, SPRING, SUMMER, clockWords,
  levelById, VS_ID, VS_LULL, nightLabel, pairLevel, readTools, readWorn, swapSides, versusById,
  readVisitor, visited, visitorFor, type VisitorId, readWeather, weatherFor, weathered, peddled, pedlarFor, type FlockId,
  type FriendId, type Level, type ToolId, type TrickId, type WeatherId,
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
import { Stars, signOf } from "../pages/Menus";
import { many } from "../pages/goals";
import { Rejoin } from "./Rejoin";
import { DUO_AFTER, NAME_MOST, flockFor, flockOf, friendsOf, hasDuo, tricksOf, hasTools, type Save } from "../save/save";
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
}
/** What the host's device has drawn for a night, or had turned away. */
type Drawn = Pick<Night, "weather" | "pedlar" | "visitor">;

/** At most two of the three. The weather and the pedlar are drawn as if there were nobody else. */
function drawFor(level: Level, seed: number): Drawn {
  const weather = weatherFor(level, seed), pedlar = pedlarFor(level, seed);
  return { weather, pedlar, visitor: weather && pedlar ? undefined : visitorFor(level, seed) };
}

export function Together({ save, settings, onName, onHeld, onBack }: {
  save: Save; settings(close: () => void): React.ReactNode; onName(name: string): void; onHeld(level: number, o: Outcome): void; onBack(): void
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
  const level = useMemo(() => (night ? versusById(night.id) ?? visited(peddled(weathered(pairLevel(levelById(night.id)), night.weather), night.pedlar), night.visitor) : null), [night]);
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
  const news = useNewHats(save);
  const traits = useNewTraits(save);
  const chicks = useNewChicks(save);
  const can = typeof RTCPeerConnection === "function";

  const sit = (as: 0 | 1) => {
    seat.current = as;
    setMe(as);
  };
  const has = (): Has | null => (now.current.night && hold.current?.() ? { seed: now.current.night.seed, seat: seat.current } : null);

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
    const hello = (ask: boolean) => l.send({ k: "hi", name: name.current, v: RULES_VERSION, ask, has: has(), hats: hats.current, looks: looks.current });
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
    const carryOn = (id: number, seed: number, kept: Kept | null, drawn: Drawn) =>
      setNight((n) => ({ id, seed, kept, round: (n?.round ?? 0) + 1, ...drawn }));
    l.subscribe((m: NetMessage) => {
      if (link.current !== l) return;
      if (m.k !== "bye") alive();
      if (m.k === "hi") {
        setPal(tidy(m.name));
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
          const { id, seed, weather, pedlar, visitor } = now.current.night!;
          const { kept } = hold.current!()!;
          l.send({ k: "back", id, seed, seat: seat.current ? 0 : 1, kept, weather, pedlar, visitor });
          carryOn(id, seed, kept, { weather, pedlar, visitor });
        } else if (whose === "") {
          setNight(null);
          sit(asked ? 0 : 1);
        }
      } else if (m.k === "back" && whose === "theirs") {
        whose = "";
        sit(m.seat === 0 ? 0 : 1);
        if (!known(m.id) || !Number.isInteger(m.seed)) return setNight(null);
        carryOn(m.id, m.seed, readKept(m.kept), { weather: readWeather(m.weather), pedlar: m.pedlar === true, visitor: readVisitor(m.visitor) });
        sayMoved(m.seed, seat.current);
      } else if (m.k === "night" && seat.current === 1) {
        const { id, seed, weather, pedlar, visitor } = m;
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
    const held = id === ENDLESS.id ? save.pairBest.waves > 0 : !!save.together[id];
    const drawn = as ?? (held ? drawFor(pairLevel(levelById(id)), seed) : {});
    over.current = false;
    link.current?.send({ k: "night", id, seed, ...drawn });
    setNight({ id, seed, kept: null, round: 0, ...drawn });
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
  if (night && level) {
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
        onInvite={host}
        onJoin={join}
        onReply={(text) => void accept(text)}
        onCancel={cancel}
        onLeave={toList}
      />
    );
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
        flock={level.versus ? DEALT : flockFor(save, level)}
        upgrades={[]}
        spend={0}
        saved={taken?.cards ?? save.loadout}
        auto={false}
        fast={false}
        slow={false}
        best={level.rush ? save.pairBest.time : level.endless ? save.pairBest.waves : 0}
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
        hasNext={ROAD.some((l) => l.id === night.id + 1) && ROAD.some((l) => l.id === night.id)}
        onFast={() => {}}
        onDone={(o) => {
          kit.current = null;
          // A versus night is between the two of them, and nothing of it is kept. A night held is the keeper's.
          if (level.versus) return setScore(([a, b]) => ((level.versus!.keeper === 0) === o.won ? [a + 1, b] : [a, b + 1]));
          over.current = o.won || !!level.endless;
          news.before();
          traits.before();
          chicks.before();
          onHeld(night.id, o);
        }}
        onNext={() => pick(night.id + 1)}
        onAgain={() => pick(night.id, over.current ? undefined : { weather: night.weather, pedlar: night.pedlar, visitor: night.visitor })}
        onExit={toList}
      />
    );
  }

  const { pairBest } = save;
  const nights = (list: readonly Level[], sign?: ReactNode) => (
    <ol className="pair-nights">
      {list.map((l) => (
        <li key={l.id}>
          <button className={`night puzzle at-${l.time}`} title={l.special ? signOf(l).line : undefined} onClick={() => pick(l.id)}>
            <span className="night-no">{sign ?? (l.special ? <Icon name={signOf(l).icon} /> : l.id)}</span>
            <span className="night-name">{l.name}</span>
            <Stars n={save.together[l.id] ?? 0} label={`${nightLabel(l)}: ${save.together[l.id] ?? 0} of 3 stars for two`} />
          </button>
        </li>
      ))}
    </ol>
  );

  return (
    <Page title="Two players" icon="pair" onBack={onBack}>
      <div className="together">
        {error && <p className="warn" role="alert">{error}</p>}
        {!can && <p className="warn">This browser cannot link up with another one.</p>}
        {stage === "choose" && (
          <>
            <p>
              Hold a night together, each on your own device: any of the ten, the winter, the harvest, the spring, the summer, those off the main road, the boss rush, or the night with no end. You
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
            <p role="status">{gone ? `${pal} has gone.` : me === 0 ? `You and ${pal}. Pick a ${mode === "versus" ? "side" : "night"}.` : `You and ${pal}, who picks what you play.`}</p>
            {gone && <div className="row"><button onClick={leave}><Icon name="again" />Start again</button></div>}
            {!gone && me === 0 && (
              <div className="row modes" role="group" aria-label="What to play">
                <button className={mode === "together" ? "chip on" : "chip"} aria-pressed={mode === "together"} onClick={() => { play("tap"); setMode("together"); }}>Together</button>
                <button className={mode === "versus" ? "chip on" : "chip"} aria-pressed={mode === "versus"} onClick={() => { play("tap"); setMode("versus"); }}>Versus</button>
              </div>
            )}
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
                {nights(LEVELS)}
                <h3>Winter</h3>
                {nights(WINTER)}
                <h3>Harvest</h3>
                {nights(HARVEST)}
                <h3>Spring</h3>
                {nights(SPRING)}
                <h3>Summer</h3>
                {nights(SUMMER)}
                <h3>Special</h3>
                {nights(PAIR_SPECIALS)}
                <h3>Made for two</h3>
                {hasDuo(save) ? (
                  <>
                    <p className="fine">A fence across the yard, and a side each. Nobody holds one of these alone.</p>
                    {nights(DUO_NIGHTS, <Icon name="pair" />)}
                  </>
                ) : (
                  <p className="fine">
                    A fence across the yard, and a side each. These open once {DUO_AFTER} nights have been held together: {Object.values(save.together).filter(Boolean).length} so far.
                  </p>
                )}
                <h3>Without stars</h3>
                <ul className="pair-nights">
                  <li>
                    <button className="night puzzle at-night" onClick={() => pick(RUSH.id)}>
                      <span className="night-no"><Icon name="rush" /></span>
                      <span className="night-name">{RUSH.name}</span>
                      <small>{pairBest.time ? `Best ${clockWords(pairBest.time, true)}` : pairBest.rounds ? `Best ${pairBest.rounds} of ${ROUNDS.length} rounds` : "Against the clock"}</small>
                    </button>
                  </li>
                  <li>
                    <button className="night puzzle at-night" onClick={() => pick(ENDLESS.id)}>
                      <span className="night-no"><Icon name="endless" /></span>
                      <span className="night-name">{ENDLESS.name}</span>
                      <small>{pairBest.waves ? `Best ${many(pairBest.waves, "wave")}` : "No last wave"}</small>
                    </button>
                  </li>
                </ul>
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
