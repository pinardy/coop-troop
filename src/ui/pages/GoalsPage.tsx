import { Fragment, useState } from "react";
import { ROAD, isHarvest, isWinter, todayKey } from "../../game";
import { Icon, type IconName } from "../common/Icon";
import { Page } from "../common/Page";
import { goalRows, nextGoal, runs, type Goal, type GoalRow, type Run, type Start } from "./goals";
import type { Save } from "../save/save";
import "../../styles/goals.css";
import "../../styles/draft.css";
import "../../styles/rush.css";
import "../../styles/way.css";

// Everything there is to do, on one page: a line for each kind of thing with a square for every night, and the runs
// that have no end beside the puzzles. A square starts what it stands for, or says why it cannot yet.

const MARK: Partial<Record<GoalRow["id"], string>> = { feats: "✦", hard: "●", handicaps: "✚" };
/** What each line is about. */
const PICTURE: Record<GoalRow["id"], IconName> = { stars: "star", feats: "feat", hard: "hard", eggs: "puzzles", den: "raiders", together: "pair", handicaps: "handicap" };
/** The heads of the columns: the ten nights, winter's five, the harvest's, and the four off the main road by their signs on the Nights page. */
const HEADS = [...ROAD.map((l) => l.id), <Icon name="market" />, <Icon name="storm" />, <Icon name="barrow" />, <Icon name="cross" />];

function Square({ row, goal, no, onStart, onShut }: { row: GoalRow; goal: Goal; no: number; onStart(s: Start): void; onShut(why: string): void }) {
  const how = goal.shut || (goal.most ? `${goal.points} of ${goal.most} points` : goal.done ? "Done" : goal.stars ? `${goal.stars} of 3 stars` : "Not done yet");
  return (
    <button
      className={goal.done ? "goal done" : goal.stars || goal.points ? "goal part" : "goal"} aria-disabled={!!goal.shut}
      title={`${goal.line}. ${how}.`} aria-label={`${goal.line}. ${how}.`}
      onClick={() => (goal.shut ? onShut(`${goal.line}. ${goal.shut}.`) : onStart(goal.start))}
    >
      {goal.points ? <span className="goal-points">{goal.points}</span> : goal.stars === undefined ? MARK[row.id] ?? no : goal.shut ? "★" : (
        <span className="goal-stars">{[1, 2, 3].map((n) => <span key={n} className={n <= goal.stars! ? "on" : ""}>★</span>)}</span>
      )}
    </button>
  );
}

export function Goals({ save, onStart, onBack }: { save: Save; onStart(s: Start): void; onBack(): void }) {
  const [why, setWhy] = useState("");
  const rows = goalRows(save);
  const today = todayKey();
  const next = nextGoal(save, today);
  const [daily, endless, basket, den, long, draft, rush, way] = runs(save, today);
  const run = (r: Run, look = "goal run") => (
    <button className={look} disabled={!!r.shut} onClick={() => onStart(r.start)}>
      <strong>{r.name}</strong>
      <small>{r.shut || r.line}</small>
    </button>
  );
  return (
    <Page title="Goals" icon="goals" onBack={onBack} aside={<button className="goal-next" onClick={() => onStart(next.start)}><Icon name="next" /><small>Next</small> {next.line}</button>}>
      <div className="goals">
        <span className="goal-heads" aria-hidden="true">Night</span>
        {HEADS.map((h, i) => <span key={i} className={isWinter(i + 1) ? "goal-head winter" : isHarvest(i + 1) ? "goal-head harvest" : "goal-head"} aria-hidden="true">{h}</span>)}
        {rows.map((r) => (
          <Fragment key={r.id}>
            <h3 className={r.have === r.want ? "all" : ""}>
              <Icon name={PICTURE[r.id]} />
              <span>{r.name}<small>{r.have} of {r.want}</small></span>
            </h3>
            {r.goals.map((g, i) => <Square key={g.id} row={r} goal={g} no={i + 1} onStart={onStart} onShut={setWhy} />)}
            {r.id === "together" && <div className="goal-runs" style={{ gridColumn: `${r.goals.length + 2} / -1` }}>{run(long)}</div>}
            {r.id === "eggs" && <div className="goal-runs" style={{ gridColumn: `${r.goals.length + 2} / -1` }}>{run(draft, "goal run draft")}{run(way, "goal run way")}{run(basket)}{run(daily)}</div>}
            {r.id === "den" && <div className="goal-runs" style={{ gridColumn: `${r.goals.length + 2} / -1` }}>{run(rush, "goal run rush")}{run(den)}{run(endless)}</div>}
          </Fragment>
        ))}
      </div>
      <p className="goal-why fine" role="status">{why || "Tap a square to play what it stands for."}</p>
    </Page>
  );
}
