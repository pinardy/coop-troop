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
export function ToolChip({ on, shut, onOpen }: { on: readonly ToolId[]; shut?: boolean; onOpen(): void }) {
  return (
    <button className="chip tool-chip" disabled={shut} aria-haspopup="dialog" aria-label={`Tools: ${on.length ? on.map((k) => TOOLS[k].name).join(" and ") : "none"}`} onClick={onOpen}>
      Tools:{on.length ? on.map((k) => <ToolPicture key={k} kind={k} size={26} />) : " none"}
    </button>
  );
}

/** `pal` is the other player, if there is one, who brings a kind too. */
export function ToolSheet({ game, on, pal, onToggle, onDone }: { game: Game; on: readonly ToolId[]; pal?: string; onToggle(id: ToolId): void; onDone(): void }) {
  return (
    <div className="sheet-wrap">
      <div className="sheet tool-sheet" role="dialog" aria-label="Tools">
        <h2>Tools</h2>
        <p className="fine">Things to stand in the yard that are not chickens. {pal ? `You bring one kind, and so does ${pal}. Either of you can put out both. There are two of each a night${game.level.endless ? ", and one more every ten waves" : ""}. Whoever puts one out pays.` : <>Take up to {TOOL_KINDS === 2 ? "two" : TOOL_KINDS} kinds, or none. There are {TOOL_EACH === 2 ? "two" : TOOL_EACH} of each a night{game.level.endless ? ", and one more every ten waves" : ""}.</>}</p>
        <div className="tool-grid">
          {TOOL_ORDER.map((k) => {
            const is = on.includes(k);
            return (
              <button key={k} className={is ? "tool on" : "tool"} aria-pressed={is} disabled={!pal && !is && on.length >= TOOL_KINDS} onClick={() => onToggle(k)}>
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
