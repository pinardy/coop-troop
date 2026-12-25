import { describe, expect, it, vi } from "vitest";
import { HZ, LEAD_YARDS, leadPack, newGame, playTick, type Game } from "../../game";
import { cellAt, makeLayout } from "../../render/layout";
import { Stage, type Ui } from "../../render/scene";
import { handFor, type LiveYard } from "./hand";
import { leadHint, leadOver, leadSay, leadTip } from "./leadWords";

function sitDown(n = 4) {
  const g = newGame(LEAD_YARDS[n - 1], 1);
  const pack = leadPack(g.level.lead!);
  const ui = { flock: [], pack, selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: true, focus: null } as unknown as Ui;
  const yard: LiveYard = {
    g, ui, layout: makeLayout(844, 390, pack.length), stage: new Stage(), phase: "play", lock: null, gone: false,
    note: { text: "", until: 0 }, lesson: { from: -1, learnt: false, gold: false }, peek: null, stood: [], redraw() {},
  };
  const hand = handFor(yard, { showPause() {}, onFast() {}, showLook() {} });
  const key = (k: string) => hand.key({ key: k, repeat: false, preventDefault() {} } as KeyboardEvent);
  for (let i = 0; i < 16 * HZ; i++) playTick(g);
  return { g, yard, key, row: () => cellAt(yard.layout, ui.pointer!.x, ui.pointer!.y)?.row };
}

describe("leading a raid from the keyboard", () => {
  it("picks a raider by number, a lane with up and down, and sends with Space", () => {
    const { g, yard, key, row } = sitDown();
    key("1");
    expect(yard.ui.sending).toBe("fox");
    key("ArrowDown");
    expect(row()).toBe(2);
    key("ArrowUp");
    key("ArrowUp");
    key("ArrowUp");
    expect(row()).toBe(0);
    key(" ");
    expect(g.raiders.map((r) => [r.kind, r.row])).toEqual([["fox", 0]]);
    // Still in hand, for another.
    expect(yard.ui.sending).toBe("fox");
  });

  it("sends nobody without a lane or a raider, and says which is missing", () => {
    const { g, yard, key } = sitDown();
    key(" ");
    expect(yard.note.text).toContain("Pick a raider");
    key("1");
    key("Enter");
    expect(yard.note.text).toContain("Pick a lane");
    expect(g.raiders).toEqual([]);
  });

  it("goes by the den's corn, and leaves the keeper's things alone", () => {
    const { g, yard, key } = sitDown();
    // There is no tray here to shake.
    const refuse = vi.spyOn(yard.stage, "refuse").mockImplementation(() => {});
    g.corn = 9000;
    g.lead!.corn = 10;
    const flock = g.birds.length;
    for (const k of ["1", "s", "z", "g", "u", "q"]) key(k);
    expect([yard.ui.sending ?? null, yard.ui.shooing, yard.ui.gilding ?? false, g.birds.length]).toEqual([null, false, false, flock]);
    expect(refuse).toHaveBeenCalled();
  });
});

describe("what is said to whoever leads the raid", () => {
  const lost = (n: number, change: (g: Game) => void) => {
    const g = newGame(LEAD_YARDS[n - 1], 1);
    g.lead = { corn: 0, clock: 1, sent: 9 };
    change(g);
    return leadTip(g);
  };

  it("teaches in two lines, and is quiet once somebody has gone", () => {
    const { g, yard } = sitDown();
    expect(leadHint(newGame(LEAD_YARDS[0], 1), yard.ui)).toContain("Nobody goes for another 15 seconds");
    expect(leadHint(g, yard.ui)).toContain("Pick a raider, then a lane");
    g.lead!.sent = 1;
    expect(leadHint(g, yard.ui)).toBe("");
  });

  it("has a tip for each way of losing", () => {
    expect(lost(1, (g) => (g.lead!.sent = 0))).toContain("sent nobody");
    expect(lost(1, (g) => (g.lead!.corn = 400))).toContain("400 corn left");
    expect(lost(1, (g) => (g.bales[3].state = "gone"))).toContain("the fourth lane had gone");
    expect(lost(4, () => {})).toContain("Rusty");
    expect(lost(5, (g) => (g.tally.placed = 99))).toContain("run out of chickens");
    expect(lost(5, () => {})).toContain("Every lane had somebody throwing");
  });

  it("tells a win and a loss from the raiders' side", () => {
    const g = newGame(LEAD_YARDS[0], 1);
    Object.assign(g, { status: "lost", lostTo: "weasel", lostRow: 0, tick: 100 * HZ });
    expect(leadOver(g)).toEqual({ head: "Into the henhouse", line: "Your weasel got in, down the top lane, with 1:40 of the night to go." });
    Object.assign(g, { status: "won" });
    g.lead!.sent = 4;
    expect(leadOver(g).line).toBe("The keeper saw off all 4 raiders you sent, with 3 of the 5 bales still standing.");
    g.lead!.sent = 2;
    expect(leadOver(g).line).toContain("saw off both raiders you sent");
  });

  it("reads the yard out lane by lane", () => {
    const said = leadSay(newGame(LEAD_YARDS[0], 1));
    expect(said).toContain("You have 150 corn. Dawn in 3:20.");
    expect(said).toContain("The top lane: Goldie, Henrietta times 2, no bale.");
    expect(said).toContain("The second lane: Goldie, bale there.");
  });
});
