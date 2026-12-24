import { useEffect, useRef, useState } from "react";
import {
  PURSE_MOST, PURSE_YARD, RAIDERS, RAIDER_ORDER, WAY_STEPS, WINDING_NAME, wayAhead, wayBoss, wayMap, wayPlace,
  type Level, type RaiderId, type Way, type WayPlace,
} from "../../game";
import { play } from "../../audio/sounds";
import { Icon, type IconName } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import { useStage } from "../common/stage";
import { Page } from "../common/Page";
import type { Save } from "../save/save";
import { BoonList } from "./BoonSheet";
import { balesLeft } from "./DraftSheet";
import { WayFlock } from "./WayStop";
import "../../styles/way.css";

// The map of the winding road, from one end to the other, and the picking of where to go next. Every place is a button
// that says what is there, whether or not it can be gone to yet, so that a way can be planned to the end of the road.

const KIND: Record<WayPlace["kind"], { word: string; icon: IconName; line: string }> = {
  yard: { word: "Yard", icon: "yards", line: "Hold it, and pick one of three to take on." },
  hard: { word: "Hard yard", icon: "hard", line: `Hold it, and pick two of four, with ${PURSE_YARD.hard} corn more for your purse.` },
  rest: { word: "Rest", icon: "farm", line: "Put every bale back, or learn an upgrade. There is time for one of them." },
  trader: { word: "Trader", icon: "market", line: "Spend your purse on a chicken, a boon, an upgrade or a bale." },
  meet: { word: "Somebody by the road", icon: "how", line: "You will not know who until you get there. There is always a choice." },
  boss: { word: "The last yard", icon: "rush", line: "Hold it, and you have walked the winding road." },
};
const DAY_WORD = { day: "Afternoon", dusk: "Dusk", night: "Night" } as const;

const comingTo = (p: WayPlace): RaiderId[] => RAIDER_ORDER.filter((k) => p.level && (p.level.pool[k] || p.level.boss === k));
const key = (p: WayPlace) => `${p.step}-${p.across}`;
const groundOf = ({ terrain, storm }: Level) => [terrain?.fog !== undefined && "Fog", storm ? "Rain" : terrain?.mud && "Mud"];
/** The hour, what is hard about it, and what the ground is like, in a few words. */
const groundWords = (p: WayPlace) => (p.level ? [DAY_WORD[p.level.time], p.twist, ...groundOf(p.level).filter((w) => w !== p.twist)].filter(Boolean).join(" · ") : "");

/** Where a place is on the map, as shares of its width and its height. */
const spotOf = (p: WayPlace, of: number) => ({ x: (p.step + 0.5) / WAY_STEPS, y: (p.across + 0.5) / of });

export function WayMap({ way, best, waiting, onGo, onBack }: {
  way: Way;
  best: Save["way"];
  /** Another night that has been left and is waiting, which starting out on this gives up. */
  waiting?: { words: string; back(): void };
  onGo(across: number): void;
  onBack(): void;
}) {
  const map = wayMap(way.seed);
  const ahead = wayAhead(way);
  const here = wayPlace(way);
  const [at, setAt] = useState<WayPlace>(ahead[0]);
  const root = useRef<HTMLDivElement>(null);
  const big = useStage().h >= 560;
  const open = ahead.includes(at);
  /** Every place that can still be come to from here. */
  const within = new Set<WayPlace>();
  const reach = (p: WayPlace) => {
    within.add(p);
    if (p.step < WAY_STEPS - 1) for (const n of p.to) reach(map[p.step + 1][n]);
  };
  ahead.forEach(reach);
  const been = (p: WayPlace) => way.path[p.step] === p.across;

  const go = (p: WayPlace) => {
    if (ahead.includes(p)) onGo(p.across);
  };
  /** The first press on a place tells about it. Another, on one that can be gone to, goes there. */
  const press = (p: WayPlace) => {
    if (p === at && open) return go(p);
    play("tap");
    setAt(p);
  };
  const button = (p: WayPlace) => root.current?.querySelector<HTMLButtonElement>(`[data-place="${key(p)}"]`);
  const live = useRef({ at, press });
  live.current = { at, press };
  useEffect(() => {
    const show = (p?: WayPlace) => {
      if (!p) return;
      button(p)?.focus({ preventScroll: true });
      setAt(p);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const { at } = live.current;
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      const down = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
      if (step || down) {
        const col = map[at.step + step];
        // Along the road if there is any that way, and up and down within a step.
        if (col) show(down ? col[at.across + down] : step > 0 ? col[at.to[0]] : col.find((p) => p.to.includes(at.across)));
        e.preventDefault();
      } else if (Number(e.key) >= 1) show(ahead[Number(e.key) - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** What a screen reader is told of a place: all that the eye has from the map and the panel under it. */
  const say = (p: WayPlace) => {
    const n = ahead.indexOf(p);
    const place = map[p.step].length === 1 ? "" : `, ${map[p.step].length === 2 ? ["upper", "lower"][p.across] : ["upper", "middle", "lower"][p.across]}`;
    const next = p.step < WAY_STEPS - 1 && within.has(p)
      ? ` Leads to ${p.to.map((t) => map[p.step + 1][t]).map((t) => (t.level ? `${KIND[t.kind].word.toLowerCase()} ${t.name}` : KIND[t.kind].word.toLowerCase())).join(" and ")}.`
      : "";
    const name = p.level && p.kind !== "boss" ? `, ${p.name}` : "";
    const about = p.level ? ` ${groundWords(p)}. Coming: ${comingTo(p).map((k) => RAIDERS[k].name).join(", ")}.` : "";
    const reach = been(p) ? "You have been here." : n >= 0 ? "You can go here next." : within.has(p) ? "" : "Out of your way now.";
    return `Step ${p.step + 1}${place}. ${KIND[p.kind].word}${name}.${about} ${reach}${next}`;
  };

  const coming = comingTo(at);
  return (
    <Page
      title={WINDING_NAME} icon="way" back="Leave the run for now" onBack={onBack}
      aside={
        <div className="way-has">
          <WayFlock way={way} size={big ? 34 : 26} />
          <span className="way-purse" title={`Your purse holds ${PURSE_MOST} corn at most`}><Icon name="corn" />{way.corn}<span className="sr"> corn in your purse</span></span>
          <span className="way-purse"><i className="way-bale" aria-hidden="true" />{5 - way.gone.length}<span className="sr"> bales. {balesLeft(way)}.</span></span>
        </div>
      }
    >
      <div className="way" ref={root}>
        <div className="way-map" role="group" aria-label="The map, from the first step on the left to the last on the right">
          <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
            {map.slice(0, -1).flatMap((places, step) => places.flatMap((p) => p.to.map((n) => {
              const q = map[step + 1][n];
              const a = spotOf(p, places.length), b = spotOf(q, map[step + 1].length);
              const look = been(p) && been(q) ? "been" : p === here && ahead.includes(q) ? "next" : within.has(p) ? "" : "off";
              const mid = ((a.x + b.x) / 2) * 1000;
              return <path key={`${key(p)}-${n}`} className={look} d={`M${a.x * 1000} ${a.y * 1000}C${mid} ${a.y * 1000} ${mid} ${b.y * 1000} ${b.x * 1000} ${b.y * 1000}`} />;
            })))}
          </svg>
          {map.flat().map((p) => {
            const { x, y } = spotOf(p, map[p.step].length);
            const look = been(p) ? " been" : ahead.includes(p) ? " next" : within.has(p) ? "" : " off";
            return (
              <button
                key={key(p)} data-place={key(p)} className={`way-place is-${p.kind}${look}${p === at ? " on" : ""}`} style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
                aria-label={say(p)} aria-pressed={p === at} aria-current={p === here ? "step" : undefined} onClick={() => press(p)}
              >
                {p.kind === "boss" ? <Portrait raider={wayBoss(way.seed)} size={big ? 58 : 40} /> : <Icon name={been(p) ? "done" : KIND[p.kind].icon} />}
                {p.level && p.kind !== "boss"
                  && !been(p) && <span className="way-faces">{comingTo(p).filter((k) => k !== "fox").map((k) => <Portrait key={k} raider={k} size={big ? 26 : 19} />)}</span>}
              </button>
            );
          })}
        </div>
        <div className="way-foot">
          <div className="way-about" role="status">
            <h3>{at.level && at.kind !== "boss" ? at.name : KIND[at.kind].word}{at.level && <small>{at.kind !== "boss" && `${KIND[at.kind].word} · `}{groundWords(at)}</small>}</h3>
            <p className="fine">{at.kind === "hard" ? `${at.level!.line} ` : ""}{KIND[at.kind].line}</p>
          </div>
          {coming.length > 0 && (
            <div className="coming" aria-label={`Coming: ${coming.map((k) => RAIDERS[k].name).join(", ")}`}>
              {coming.map((k) => <Portrait key={k} raider={k} size={big ? 44 : 34} />)}
            </div>
          )}
          <button className="way-go" disabled={!open} onClick={() => go(at)}><Icon name="next" />{open ? "Go here" : been(at) ? "Been here" : within.has(at) ? "Further on" : "Out of reach"}</button>
        </div>
        {waiting ? (
          <p className="left-waiting">
            <span>Waiting: {waiting.words}. Setting out here gives it up.</span>
            <button className="ghost" onClick={waiting.back}>Go back to it</button>
          </p>
        ) : !here ? (
          <p className="fine way-note">Two hens set out. Pick a way across, and the flock grows as you go. The first yard lost ends it.{best.steps > 0 && ` ${bestWay(best)}.`}</p>
        ) : big && way.boons.length > 0 && <BoonList boons={way.boons} lines />}
      </div>
    </Page>
  );
}

/** How the best run went. */
export const bestWay = ({ steps, score }: Save["way"]) => `Best: ${steps === WAY_STEPS ? "all the way" : `${steps} of ${WAY_STEPS}`}, ${score.toLocaleString()}`;
