import { useEffect, useRef } from "react";
import { TOOLS, TOOL_EACH, TOOL_KINDS, TOOL_ORDER, toolPrice, type Game, type ToolId } from "../../game";
import { drawTool } from "../../render/yard/tools";
import { Icon } from "../common/Icon";
import "../../styles/tools.css";

// Tools, as the sheet before a night shows them: the button that says which are going along, and the sheet they are picked on.

/** A picture of a tool, on a small canvas of its own. */
export function ToolPicture({ kind, size = 48 }: { kind: ToolId; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const sharp = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(size * sharp);
    const ctx = canvas.getContext("2d")!;
    ctx.scale((size * sharp) / 100, (size * sharp) / 100);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // The sprinkler is the short one, and its spray goes off to one side.
    const low = kind === "sprinkler";
    ctx.translate(low ? 34 : 50, low ? 88 : 96);
    ctx.scale(low ? 1.25 : 1, low ? 1.25 : 1);
    drawTool(ctx, kind);
  }, [kind, size]);
  return <canvas ref={ref} className="portrait" style={{ width: size, height: size }} aria-hidden="true" />;
}

/** The button on the sheet before a night, with a picture of whatever is going along. */
export function ToolChip({ on, onOpen }: { on: readonly ToolId[]; onOpen(): void }) {
  return (
    <button className="chip tool-chip" aria-haspopup="dialog" aria-label={`Tools: ${on.length ? on.map((k) => TOOLS[k].name).join(" and ") : "none"}`} onClick={onOpen}>
      Tools:{on.length ? on.map((k) => <ToolPicture key={k} kind={k} size={26} />) : " none"}
    </button>
  );
}

export function ToolSheet({ game, on, onToggle, onDone }: { game: Game; on: readonly ToolId[]; onToggle(id: ToolId): void; onDone(): void }) {
  return (
    <div className="sheet-wrap">
      <div className="sheet tool-sheet" role="dialog" aria-label="Tools">
        <h2>Tools</h2>
        <p className="fine">Things to stand in the yard that are not chickens. Take up to {TOOL_KINDS === 2 ? "two" : TOOL_KINDS} kinds, or none. There are {TOOL_EACH === 2 ? "two" : TOOL_EACH} of each a night{game.level.endless ? ", and one more every ten waves" : ""}.</p>
        <div className="tool-grid">
          {TOOL_ORDER.map((k) => {
            const is = on.includes(k);
            return (
              <button key={k} className={is ? "tool on" : "tool"} aria-pressed={is} disabled={!is && on.length >= TOOL_KINDS} onClick={() => onToggle(k)}>
                <ToolPicture kind={k} size={58} />
                <strong>{TOOLS[k].name}</strong>
                <span>{toolPrice(game, k)} corn</span>
                <small>{TOOLS[k].lines.join(" ")}</small>
              </button>
            );
          })}
        </div>
        <button onClick={onDone} autoFocus><Icon name="done" />Done</button>
      </div>
    </div>
  );
}

/** On the sheet for the night that brings them. */
export function ToolNews() {
  return (
    <div className="meet tool-news">
      {TOOL_ORDER.map((k) => <ToolPicture key={k} kind={k} size={28} />)}
      <p><b>Tools!</b> Pick up to two kinds before a night.</p>
    </div>
  );
}
