import { FLOCK, birdAt, otherEnd, passIn, toolAt, whyNotGo, whyNotLand, whyNotPass, whyNotStop, type Act, type Bird } from "../../game";
import { CELL, cellAt, endOf, turnedTo, type Layout } from "../../render/layout";
import { inHand, restLeft } from "../../render/yard/trot";
import { play } from "../../audio/sounds";
import { unmetWords } from "./duoWords";
import type { LiveYard } from "./hand";

// Sending Fidget somewhere. One tap takes her in hand and the next, on the grass, is where she goes; or she is dragged
// there. A second tap on her is about her power or her promotion, as a first is with anyone else. With the keys, M takes
// her in hand, the arrows move the square that is pointed at, and Enter sends her to it.

type Cell = { row: number; col: number };

/** The square next to one, as it looks on the screen: at the far end of a yard with two that is the other way about, and past the henhouse is the other end. */
export function stepped(l: Layout, { row, col }: Cell, down: number, right: number): Cell {
  const to = col + (l.turned ? -right : right);
  if (to < 0 && l.mid) return { row: otherEnd(row), col: 0 };
  return { row: Math.max(l.first, Math.min(l.first + l.rows - 1, row + down)), col: Math.max(0, Math.min(l.cols - 1, to)) };
}

/** Why she cannot stop somewhere, where it takes saying. */
const NO_STOP: Partial<Record<ReturnType<typeof whyNotStop>, string>> = {
  mud: "Too muddy there for Fidget.",
  water: "Only Puddles can go on the water.",
  rail: "Fidget keeps off the rail.",
  fire: "Fidget will not stand in a fire.",
  wall: "There is a wall there.",
  hedge: "There is a hedge there.",
  bough: "Fidget would be swept straight off.",
  taken: "There is somebody there, or on her way.",
};

const resting = (b: Bird) => `${FLOCK.fidget.name} is getting her breath back: ${restLeft(b)} ${restLeft(b) === 1 ? "second" : "seconds"}.`;

export function trotHand(yard: LiveYard, { does, tell, dropAll }: { does(a: Act): boolean; tell(text: string, ms?: number): void; dropAll(): void }) {
  const held = () => inHand(yard.g, yard.ui.trotting);
  const at = (cell: Cell | null) => (cell && birdAt(yard.g, cell.row, cell.col)) ?? null;

  /** Takes the one on a square in hand, if there is one who could go. Says whether it did. */
  const take = (b: Bird | null): boolean => {
    if (!b || whyNotGo(yard.g, b) || yard.g.lead || (yard.g.vs && yard.ui.pack)) return false;
    dropAll();
    yard.ui.trotting = b.id;
    yard.note.until = 0;
    play("tap");
    return true;
  };

  /** Sends whoever is in hand to a square. If she cannot stop there she stays in hand, and it says why. */
  const sendTo = ({ row, col }: Cell) => {
    const b = held();
    if (!b) return void (yard.ui.trotting = null);
    const why = whyNotStop(yard.g, row, col);
    // Through the henhouse to the other player's end she goes as anybody would, and is theirs from then on.
    if (why === "fence" && yard.g.level.duo?.house) {
      if (!whyNotPass(yard.g, b) && !whyNotLand(yard.g, b, row, col)) {
        yard.ui.trotting = null;
        yard.note.until = 0;
        return void does({ k: "pass", row: b.row, col: b.col, toRow: row, toCol: col });
      }
      tell(passIn(yard.g) ? `You can pass another in ${passIn(yard.g)}.`
        : whyNotPass(yard.g, b) === "alone" ? unmetWords(yard.ui.pal) : NO_STOP.taken!);
      return play("guard");
    }
    if (why) {
      if (NO_STOP[why]) tell(NO_STOP[why]);
      return play("guard");
    }
    yard.ui.trotting = null;
    yard.note.until = 0;
    does({ k: "trot", row: b.row, col: b.col, toRow: row, toCol: col });
  };

  /**
   * A press on the yard while she is in hand. "sent" if it was for her, "again" if it was on her, and "" if it was for something else, which
   * puts her down and goes on as it would have.
   */
  const press = (cell: Cell | null): "sent" | "again" | "" => {
    const b = held();
    if (b && cell?.row === b.row && cell.col === b.col) {
      yard.ui.trotting = null;
      return "again";
    }
    if (b && cell && !at(cell) && !toolAt(yard.g, cell.row, cell.col)) {
      sendTo(cell);
      return "sent";
    }
    yard.ui.trotting = null;
    return "";
  };

  /** Says how long there is to wait, if there is a Fidget on a square who is resting. */
  const sayRest = (cell: Cell | null) => {
    const b = at(cell);
    if (b?.kind === "fidget" && b.legs) tell(resting(b), 2600);
  };

  /** M: the one pointed at, or whoever is next after the one in hand, and after the last of them nobody. */
  const next = () => {
    const { g, ui, layout: l } = yard;
    const all = g.birds.filter((b) => b.kind === "fidget");
    if (!all.length) return;
    const pointed = !held() && ui.pointer ? at(cellAt(l, ui.pointer.x, ui.pointer.y)) : null;
    const can = all.filter((b) => !whyNotGo(g, b));
    if (!can.length) {
      const soonest = all.reduce((a, b) => ((b.legs ?? 0) < (a.legs ?? 0) ? b : a));
      if (soonest.legs) tell(resting(soonest));
      return play("guard");
    }
    const n = can.findIndex((b) => b.id === ui.trotting) + 1;
    const b = pointed && can.includes(pointed) ? pointed : can[n];
    if (!b) {
      play("tap");
      return dropAll();
    }
    take(b);
    point({ row: b.row, col: b.col });
  };
  const point = ({ row, col }: Cell) => {
    const l = endOf(yard.layout, row);
    yard.ui.pointer = turnedTo(l, { x: l.fx + (col + 0.5) * CELL, y: l.fy + (row + 0.5) * CELL });
  };

  /** A key, if it is one of hers. Says whether it was. */
  const key = (k: string): boolean => {
    if (k === "m") {
      if (!yard.g.lead && !(yard.g.vs && yard.ui.pack)) next();
      return true;
    }
    if (!held()) return false;
    const { pointer } = yard.ui, l = yard.layout;
    const on = (pointer && cellAt(l, pointer.x, pointer.y)) ?? held()!;
    const step = { arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1] }[k];
    if (step) point(stepped(endOf(l, on.row), on, step[0], step[1]));
    else if (k === "enter") sendTo(on);
    else return false;
    return true;
  };

  return { take: (cell: Cell | null) => take(at(cell)), sendTo, press, sayRest, key };
}
