import { ROWS, isLamp, lyingBasket, oilPrice, whyNotFill, type Act, type Game } from "../../game";
import { CELL, cellAt, type Layout } from "../../render/layout";
import { postAt } from "../../render/yard/aims";

// What taps and keys do about the aim of a night: turn the signpost, fill the lantern, fetch the basket.

/** Something to do, or something to say because it cannot be done. */
export type Meant = { act: Act } | { say: string } | null;

/** How near a tap has to be to a basket on the grass, in squares. */
const NEAR = 0.62;

const oil = (g: Game): Meant => {
  const why = whyNotFill(g);
  if (!why) return { act: { k: "oil" } };
  if (why === "none" || g.aim?.kind !== "lantern") return null;
  if (why === "other") return { say: "A can has just gone in. One at a time." };
  return { say: why === "full" ? "The lantern is full enough for now." : `A can of oil costs ${oilPrice(g.aim)} corn.` };
};

/** What a press on the yard means. `held` is that there is something in hand for a square of it. */
export function aimTap(g: Game, l: Layout, x: number, y: number, held: boolean): Meant {
  const a = g.aim;
  if (!a) return null;
  if (a.kind === "chicks") {
    const row = postAt(l, x, y, held);
    return row < 0 || row === a.post ? null : { act: { k: "post", row } };
  }
  if (a.kind === "lantern") {
    const cell = cellAt(l, x, y);
    return cell && isLamp(g, cell.row, cell.col) ? oil(g) : null;
  }
  const at = lyingBasket(g);
  // It is drawn standing up from the foot of its lane.
  return at && Math.hypot((x - l.fx) / CELL - at.x, (y - l.fy) / CELL - at.row - 0.62) < NEAR ? { act: { k: "basket" } } : null;
}

/** The arrows turn the signpost, and O sees to the lantern or the basket. */
export function aimKey(g: Game, key: string): Meant {
  const a = g.aim;
  if (a?.kind === "chicks" && (key === "arrowup" || key === "arrowdown")) {
    const row = a.post + (key === "arrowup" ? -1 : 1);
    return row < 0 || row >= ROWS ? null : { act: { k: "post", row } };
  }
  if (key !== "o") return null;
  if (a?.kind === "lantern") return oil(g);
  return a?.kind === "basket" && lyingBasket(g) ? { act: { k: "basket" } } : null;
}
