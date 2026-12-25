import {
  BELL_REST, FLOCK, bellIn, birdAt, his, mayAt, ownerOf, passIn, whyNotLand, whyNotPass, whyNotPull, type Act, type Bird, type FlockId,
} from "../../game";
import { CELL, cellAt, endOf, inRect, turnedTo } from "../../render/layout";
import { ANYONE, inPass } from "../../render/yard/duo";
import { play } from "../../audio/sounds";
import type { LiveYard } from "./hand";
import { unmetWords } from "./duoWords";
import { stepped } from "./trot";

// The player's hand on a night with a fence across the yard: handing a chicken over it, the rope of the bell, and what is
// said when they reach for something on the other side. A chicken is dragged over; or it is the button, then her, then the
// square she is to go to. Where the henhouse is what is between the two she is sent through that in the same way. With
// the keys, H takes the one that is pointed at in hand, or the next who could go, the arrows move the square, and Enter
// sends her.

type Cell = { row: number; col: number };
const theirs = (yard: LiveYard, cell: Cell | null): cell is Cell => !!yard.g.duo && !!cell && !mayAt(yard.g, cell.row, cell.col);

export function fenceHand(yard: LiveYard, { does, tell, dropAll, showLane }: {
  does(a: Act): boolean;
  tell(text: string, ms?: number): void;
  dropAll(): void;
  /** Plants a flag there for the other player. */
  showLane(at: Cell): void;
}) {
  const at = (cell: Cell | null) => (cell && birdAt(yard.g, cell.row, cell.col)) ?? null;
  const held = () => inPass(yard.g, yard.ui.passing);
  const on = () => !!yard.ui.passing;
  const her = (kind: FlockId) => (his(kind) ? "him" : "her");

  /** Why somebody cannot be handed over just now. */
  const refuse = (b: Bird) => {
    const { name } = FLOCK[b.kind];
    const why = whyNotPass(yard.g, b);
    if (why === "wait") tell(`You can pass another in ${passIn(yard.g)}.`);
    if (why === "alone") tell(unmetWords(yard.ui.pal));
    if (why === "busy") tell(`${name} is busy just now.`);
    if (why === "far") tell(`${name} is too far from the fence. Two squares is as far as ${his(b.kind) ? "he" : "she"} will flutter.`);
    if (why === "theirs") tell(`${name} is ${yard.ui.pal}'s.`);
    play("guard");
  };

  const pick = (b: Bird, drag = false) => {
    dropAll();
    yard.ui.passing = b.id;
    yard.ui.dragging = drag;
    yard.note.until = 0;
    if (!drag) play("tap");
  };

  /** Sends whoever is in hand to a square of theirs. Where she cannot go she stays in hand, and it says why. */
  const sendTo = ({ row, col }: Cell): boolean => {
    const b = held();
    if (!b) {
      yard.ui.passing = null;
      return false;
    }
    const why = whyNotLand(yard.g, b, row, col);
    if (!why) {
      yard.ui.passing = null;
      yard.note.until = 0;
      return does({ k: "pass", row: b.row, col: b.col, toRow: row, toCol: col });
    }
    if (why === "ours") tell(`Send ${her(b.kind)} to a square ${yard.g.ends ? "at" : "on"} ${yard.ui.pal}'s ${yard.g.ends ? "end" : "side"}.`);
    if (why === "taken") tell("There is somebody there, or on her way.");
    if (why === "barren") tell("Nothing grows over there for a Goldie to scratch up.");
    play("guard");
    return false;
  };

  /** The button: takes it in hand, or puts it back. */
  const button = () => {
    if (on()) {
      dropAll();
      return play("tap");
    }
    if (passIn(yard.g)) {
      tell(`You can pass another in ${passIn(yard.g)}.`);
      return play("guard");
    }
    dropAll();
    yard.ui.passing = ANYONE;
    play("tap");
  };

  /** A press on the yard while passing is what is in hand. */
  const press = (cell: Cell | null) => {
    const b = at(cell);
    if (!cell) return void (yard.ui.passing = null);
    if (!held()) {
      // Whoever was in hand may have been eaten since, and then it is as if the button had just been pressed.
      if (!b) return void (yard.ui.passing = null);
      return whyNotPass(yard.g, b) ? refuse(b) : pick(b);
    }
    if (b?.id === yard.ui.passing) return void (yard.ui.passing = null);
    if (b && ownerOf(yard.g, cell.row, cell.col) !== (yard.g.who ? 0 : 1)) return whyNotPass(yard.g, b) ? refuse(b) : pick(b);
    sendTo(cell);
  };

  /** Whether somebody on a square could be dragged over, for a finger that has just come down on her. */
  const could = (cell: Cell | null) => {
    const b = yard.g.duo ? at(cell) : null;
    return b && !whyNotPass(yard.g, b) ? b.id : 0;
  };
  /** That finger has got to the other side with her, and until then it might have been after corn. */
  const crosses = (id: number, cell: Cell | null): boolean => {
    const b = theirs(yard, cell) ? inPass(yard.g, id) : null;
    if (b) pick(b, true);
    return !!b;
  };

  /** With a card, Shoo or a golden cob in hand, a tap over the fence points the place out to whoever could do something there. */
  const beckon = (cell: Cell | null): boolean => {
    if (!theirs(yard, cell)) return false;
    showLane(cell);
    tell(`That is ${yard.ui.pal}'s ${yard.g.ends ? "end" : "side"}. You have shown them where.`);
    return true;
  };

  const point = ({ row, col }: Cell) => {
    const l = endOf(yard.layout, row);
    yard.ui.pointer = turnedTo(l, { x: l.fx + (col + 0.5) * CELL, y: l.fy + (row + 0.5) * CELL });
  };
  /** H: the one pointed at, or whoever is next after the one in hand, and after the last of them nobody. */
  const next = () => {
    const { g, ui, layout: l } = yard;
    const can = g.birds.filter((b) => !whyNotPass(g, b)).sort((a, b) => a.row - b.row || b.col - a.col);
    if (!can.length) {
      const none = g.level.duo?.house ? "You have nobody to send just now." : "Nobody of yours is near enough to the fence.";
      tell(passIn(g) ? `You can pass another in ${passIn(g)}.` : g.birds.some((b) => whyNotPass(g, b) === "alone") ? unmetWords(ui.pal) : none);
      return play("guard");
    }
    const under = !held() && ui.pointer ? at(cellAt(l, ui.pointer.x, ui.pointer.y)) : null;
    const b = under && can.includes(under) ? under : can[can.findIndex((o) => o.id === ui.passing) + 1];
    if (!b) return dropAll();
    pick(b);
    point(b);
  };

  /** A tap on the bell, or B. */
  const pull = () => {
    const why = whyNotPull(yard.g);
    if (!why) {
      if (yard.g.duo!.bell!.down[yard.g.who ? 0 : 1] <= 0) tell(`Now for ${yard.ui.pal}'s rope.`, 2500);
      return void does({ k: "pull" });
    }
    if (why === "rest") tell(`The bell is still humming. ${bellIn(yard.g)} seconds of ${BELL_REST} to go.`);
    if (why === "down") tell(`Your rope is down. It wants ${yard.ui.pal}'s as well.`);
    play("guard");
  };
  /** Whether a press was for the bell. */
  const rope = (x: number, y: number): boolean => {
    if (!yard.g.duo?.bell || !yard.layout.bell || !inRect(yard.layout.bell, x, y)) return false;
    pull();
    return true;
  };

  /** A key, if it is one of these. Says whether it was. */
  const key = (k: string): boolean => {
    if (!yard.g.duo) return false;
    if (k === "h") next();
    else if (k === "b" && yard.g.duo.bell) pull();
    else if (!held()) return false;
    else {
      const l = yard.layout, { pointer } = yard.ui;
      const here = (pointer && cellAt(l, pointer.x, pointer.y)) ?? held()!;
      const step = { arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1] }[k];
      if (step) point(stepped(endOf(l, here.row), here, step[0], step[1]));
      else if (k === "enter") sendTo(here);
      else return false;
    }
    return true;
  };

  return { on, button, press, sendTo, could, crosses, beckon, rope, key };
}
