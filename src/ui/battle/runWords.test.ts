import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { callEarly, levelById, newGame, sec, step, type Game } from "../../game";
import { raider, ticks } from "../../game/testkit";
import type { LiveYard } from "./hand";
import { bestRun, sendWords, tellRun } from "./runWords";

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => void vi.unstubAllGlobals());

function quiet(id = 12): LiveYard {
  const g = newGame({ ...levelById(id), sky: 0 }, 3);
  g.plan = g.plan.map(() => ({ big: false, spawns: [] }));
  return { g, note: { text: "", until: 0 } } as Partial<LiveYard> as LiveYard;
}
const wait = (g: Game) => ticks(g, sec(g.level.gap / 3));
/** Sends for the next wave, and says what is then said under the tray. */
function send(yard: LiveYard): string {
  yard.note = { text: "", until: 0 };
  callEarly(yard.g);
  tellRun(yard, 100);
  step(yard.g);
  wait(yard.g);
  return yard.note.text;
}

describe("what is said about a run", () => {
  it("explains it after the first wave sent, until a run has been made once", () => {
    const yard = quiet();
    expect(send(yard)).toBe("Send the next early too: it pays 10 more. A spent bale ends it.");
    expect(send(yard)).toBe("");
    expect(yard.runSaid!.text).toBe("2 waves in a row sent early.");
    expect(send(quiet())).toBe("");
  });

  it("says what sending pays, the run's share and all, or that they are on their way", () => {
    const yard = quiet();
    expect(sendWords(yard.g)).toBe("Space sends for the next wave, for 55 corn.");
    send(yard);
    expect(sendWords(yard.g)).toBe("Space sends for the next wave, for 40 corn, 10 of it for the run.");
    send(yard);
    expect(sendWords(yard.g)).toBe("Space sends for the next wave, for 50 corn, 20 of it for the run. 2 in a row so far.");
    callEarly(yard.g);
    expect(sendWords(yard.g)).toBe("They are on their way. 3 in a row so far.");
    yard.g.status = "won";
    expect(sendWords(yard.g)).toBe("");
  });

  it("says why it is over", () => {
    const yard = quiet();
    const { g } = yard;
    send(yard);
    send(yard);
    raider(g, "fox", 1, -0.25);
    ticks(g, 60, () => g.events.some((e) => e.type === "runOver"));
    tellRun(yard, 100);
    expect(yard.note.text).toBe("A bale is gone. The run is over.");
    send(yard);
    send(yard);
    ticks(g, sec(g.level.gap), () => g.events.some((e) => e.type === "runOver"));
    tellRun(yard, 100);
    expect(yard.note.text).toBe("Nobody sent for that one. The run is over.");
  });

  it("tells of the best of them once the night is held, if it was long enough", () => {
    const yard = quiet();
    for (let i = 0; i < 4; i++) send(yard);
    expect(bestRun(yard.g)).toBe("");
    send(yard);
    expect(bestRun(yard.g)).toBe("5 waves in a row sent early, for 100 corn more.");
    expect(bestRun(quiet(101).g)).toBe("");
  });
});
