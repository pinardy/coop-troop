import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { RAIDER_ORDER, isHarvest, isSpring, isSummer, isWinter, levelById, wasNight, todayKey, type Level, type RaiderId } from "../../game";
import { Medal } from "../battle/Difficulty";
import { SlinkPicture } from "../battle/RivalLine";
import { Icon, type IconName } from "../common/Icon";
import { Page } from "../common/Page";
import { Portrait } from "../common/Portrait";
import { allDone, goalRows, runs, withinReach, type Goal, type GoalRow, type Reach, type Run, type Start } from "./goals";
import type { Save } from "../save/save";
import "../../styles/goals.css";

// What to do next, and under it everything there is to do. Three things within reach are at the top, each with a button that
// goes there. The rest is put away by kind, a line for each that says how much of it is done, and opens to a box for every
// night. A box starts what it stands for, or says why it cannot yet.

/** What each kind is about. */
const PICTURE: Record<GoalRow["id"] | "night" | "run", IconName> = {
  stars: "star", feats: "feat", hard: "hard", eggs: "puzzles", den: "raiders", together: "pair", handicaps: "handicap", year2: "tally", night: "nights", run: "again",
};
const RUN_PICTURE: Record<Run["id"], IconName> = { daily: "daily", endless: "endless", basket: "puzzles", den: "raiders", long: "long", draft: "flock", rush: "rush", way: "way", week: "week" };
/** The nights off the main road go by their signs on the Nights page, having no numbers. */
const SIGN: Record<number, IconName> = {
  101: "market", 102: "storm", 103: "barrow", 104: "cross", 105: "signpost", 106: "lantern", 107: "eggbasket", 108: "gate", 109: "gate",
  110: "den", 111: "den", 114: "pair", 115: "pair", 116: "pair", 112: "ends", 113: "ends",
};

/** Whoever a night is known for: the one who leads it, the one first met there, or the worst of those who come. */
const faceOf = ({ boss, meet, pool }: Level): RaiderId => boss ?? meet ?? [...RAIDER_ORDER].reverse().find((k) => pool[k]) ?? "fox";

function ReachPicture({ of }: { of: Reach }) {
  if (of.kind === "showdown") return <SlinkPicture size={52} />;
  if (of.kind === "night" || of.kind === "stars" || of.kind === "hard" || of.kind === "year2") return <Portrait raider={faceOf(levelById(of.start.level!))} size={52} />;
  return <span className="reach-sign"><Icon name={of.run ? RUN_PICTURE[of.run] : PICTURE[of.kind]} size="1.9em" /></span>;
}

const StarsSoFar = ({ n }: { n: number }) => <span className="goal-stars" aria-hidden="true">{[1, 2, 3].map((i) => <span key={i} className={i <= n ? "on" : ""}>★</span>)}</span>;

/** One of the three, as big as there is room for. */
function ReachCard({ of, first, onStart }: { of: Reach; first: boolean; onStart(s: Start): void }) {
  const id = useId();
  return (
    <li className={first ? "reach first" : "reach"}>
      <ReachPicture of={of} />
      <p id={id}>
        <strong>{of.line}</strong>
        <small>{!!of.stars && <StarsSoFar n={of.stars} />}{of.stands}</small>
      </p>
      <button className={first ? "" : "ghost"} aria-describedby={id} aria-label={`Go: ${of.line}`} onClick={() => onStart(of.start)}><Icon name="play" />Go</button>
    </li>
  );
}

/** What is on a night: its number or its sign, coloured by its season. */
function NightNo({ id }: { id: number }) {
  const season = isWinter(id) ? " winter" : isHarvest(id) ? " harvest" : isSpring(id) ? " spring" : isSummer(id) ? " summer" : "";
  return <span className={`goal-no${season}`}>{SIGN[id] ? <Icon name={SIGN[id]} /> : wasNight(id)}</span>;
}

/** How a goal stands, in a box. */
function Standing({ kind, goal }: { kind: GoalRow["id"]; goal: Goal }) {
  if (kind === "stars" || kind === "together" || kind === "year2") return <StarsSoFar n={goal.stars!} />;
  if (kind === "hard") return <span className="goal-medal"><Medal of="hard" won={goal.done} /></span>;
  if (kind === "handicaps") return <span className="goal-points">{goal.points}/{goal.most}</span>;
  return <span className="goal-mark">✦</span>;
}

function Box({ row, goal, onStart, onShut }: { row: GoalRow; goal: Goal; onStart(s: Start): void; onShut(why: string): void }) {
  const how = goal.shut || (goal.most ? `${goal.points} of ${goal.most} points` : goal.done ? "Done" : goal.stars ? `${goal.stars} of 3 stars` : "Not done yet");
  /** The puzzles have names and not numbers, so theirs are wider. */
  const named = row.id === "eggs" || row.id === "den";
  return (
    <button
      className={`goal${named ? " named" : ""}${goal.done ? " done" : goal.stars || goal.points ? " part" : ""}`} aria-disabled={!!goal.shut}
      title={`${goal.line}. ${how}.`} aria-label={`${goal.line}. ${how}.`}
      onClick={() => (goal.shut ? onShut(`${goal.line}. ${goal.shut}.`) : onStart(goal.start))}
    >
      {named ? <><strong>{levelById(goal.id).name}</strong><small>{how}</small></> : <><NightNo id={goal.id} /><Standing kind={row.id} goal={goal} /></>}
    </button>
  );
}

/** One kind of goal: its name and how much of it is done, and its boxes for as long as it is open. */
function Fold({ icon, name, have, want, said, open, onFlip, children }: {
  icon: IconName;
  name: string;
  have: number;
  want: number;
  said: string;
  open: boolean;
  onFlip(): void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className={`goal-fold${open ? " open" : ""}${have === want ? " all" : ""}`}>
      <h3>
        <button className="ghost" aria-expanded={open} aria-controls={id} onClick={onFlip}>
          <Icon name={icon} />
          <span className="fold-name">{name}</span>
          <span className="fold-bar" aria-hidden="true" style={{ "--done": have / want } as CSSProperties}><i /></span>
          <small>{said}</small>
          <span className="fold-arrow" aria-hidden="true" />
        </button>
      </h3>
      <div id={id} className="goal-boxes" role="group" aria-label={name} hidden={!open}>{open && children}</div>
    </section>
  );
}

const PRAISE = {
  all: "That is every goal there is, and all of them done. The foxes have asked if you would consider a hobby.",
  alone: "That is everything one farmer can do alone, and all of it done. The rest wants a friend.",
};

export function Goals({ save, onStart, onBack }: { save: Save; onStart(s: Start): void; onBack(): void }) {
  const [why, setWhy] = useState("");
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const flip = (id: string) => setOpen((was) => new Set(was.has(id) ? [...was].filter((x) => x !== id) : [...was, id]));
  const today = todayKey();
  const all = runs(save, today);
  const tried = all.filter((r) => r.tried).length;
  const rows = goalRows(save).map((r) => (
    <Fold key={r.id} icon={PICTURE[r.id]} name={r.name} have={r.have} want={r.want} said={`${r.have} of ${r.want}`} open={open.has(r.id)} onFlip={() => flip(r.id)}>
      {r.goals.map((g) => <Box key={g.id} row={r} goal={g} onStart={onStart} onShut={setWhy} />)}
    </Fold>
  ));
  // The runs go before the handicaps.
  rows.splice(rows.findIndex((r) => r.key === "handicaps"), 0, (
    <Fold key="runs" icon={PICTURE.run} name="Runs" have={tried} want={all.length} said={`${tried} of ${all.length} tried`} open={open.has("runs")} onFlip={() => flip("runs")}>
      {all.map((r) => (
        <button key={r.id} className={r.tried ? "goal named part" : "goal named"} disabled={!!r.shut} onClick={() => onStart(r.start)}>
          <strong>{r.name}</strong>
          <small>{r.shut || r.line}</small>
        </button>
      ))}
    </Fold>
  ));
  const done = allDone(save);
  return (
    <Page title="Goals" icon="goals" onBack={onBack}>
      <div className="goals">
        {done && <p className="goal-praise">{PRAISE[done]}</p>}
        <ul className="reaches" aria-label="Within reach">
          {withinReach(save, today).map((r, i) => <ReachCard key={r.line} of={r} first={!i} onStart={onStart} />)}
        </ul>
        {rows}
        <p className="goal-why fine" role="status">{why || (open.size > 0 && "Tap a box to play what it stands for.")}</p>
      </div>
    </Page>
  );
}
