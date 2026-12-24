import { TOOLS, TOOL_EACH, TOOL_KINDS, TOOL_ORDER, toolPrice, type Game, type ToolId } from "../../game";
import { drawTool } from "../../render/yard/tools";
import { Picture } from "../common/Picture";
import "../../styles/tools.css";

// Tools, as the sheet before a night shows them: a picture of each, and what they are picked on.

/** A picture of a tool, on a small canvas of its own. */
export function ToolPicture({ kind, size = 48 }: { kind: ToolId; size?: number }) {
  const draw = (ctx: CanvasRenderingContext2D) => {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // The sprinkler is the short one, and its spray goes off to one side.
    const low = kind === "sprinkler";
    ctx.translate(low ? 34 : 50, low ? 88 : 96);
    ctx.scale(low ? 1.25 : 1, low ? 1.25 : 1);
    drawTool(ctx, kind);
  };
  return <Picture size={size} of={[kind]} draw={draw} />;
}

/** The tools to pick from. `pal` is the other player, if there is one, who brings a kind too. */
export function ToolChoice({ game, on, pal, onToggle }: { game: Game; on: readonly ToolId[]; pal?: string; onToggle(id: ToolId): void }) {
  return (
    <>
      <p className="fine">
        Things to stand in the yard that are not
        chickens. {pal
          ? `You bring one kind, and so does ${pal}. Either of you can put out both. There are two of each a night${game.level.endless ? ", and one more every ten waves" : ""}. Whoever puts one out pays.`
          : <>
            Take up to {TOOL_KINDS === 2 ? "two" : TOOL_KINDS} kinds, or none. There are {TOOL_EACH === 2 ? "two" : TOOL_EACH} of each a
            night{game.level.endless ? ", and one more every ten waves" : ""}.
          </>}
      </p>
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
    </>
  );
}

/** On the sheet for the night that brings them. */
export function ToolNews() {
  return (
    <div className="meet tool-news">
      {TOOL_ORDER.map((k) => <ToolPicture key={k} kind={k} size={28} />)}
      <p><b>Tools!</b> Pick up to two kinds before a night, under Extras.</p>
    </div>
  );
}
