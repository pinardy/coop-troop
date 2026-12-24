import { afterEach, describe, expect, it, vi } from "vitest";
import { flipFull, wayFull } from "./fullscreen";

/** A browser, as far as the whole screen goes. `mode` is how the page is being shown. */
function browser({ can = true, old = false, mode = "browser", standalone = false, refuses = false } = {}) {
  const doc: Record<string, unknown> = {};
  const root: Record<string, unknown> = {};
  const locked: string[] = [];
  const el = old ? "webkitFullscreenElement" : "fullscreenElement";
  const go = async () => {
    if (refuses) throw new TypeError("not now");
    doc[el] = root;
  };
  const out = async () => void (doc[el] = null);
  if (can) {
    doc[old ? "webkitFullscreenEnabled" : "fullscreenEnabled"] = true;
    root[old ? "webkitRequestFullscreen" : "requestFullscreen"] = go;
    doc[old ? "webkitExitFullscreen" : "exitFullscreen"] = out;
  }
  doc.documentElement = root;
  vi.stubGlobal("document", doc);
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q === `(display-mode: ${doc[el] ? "fullscreen" : mode})` }));
  vi.stubGlobal("navigator", { standalone });
  vi.stubGlobal("screen", { orientation: { lock: (way: string) => (locked.push(way), Promise.reject(new Error("not on this one"))) } });
  return { locked };
}

describe("the button for the whole screen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is the way in, and then the way out", async () => {
    for (const old of [false, true]) {
      browser({ old });
      expect(wayFull()).toBe("in");
      await flipFull(false);
      expect(wayFull()).toBe("out");
      await flipFull(false);
      expect(wayFull()).toBe("in");
    }
  });

  it("is not there where it cannot be done, as on an iPhone or in a frame that does not allow it", () => {
    browser({ can: false });
    expect(wayFull()).toBeNull();
    browser();
    (document as unknown as { fullscreenEnabled: boolean }).fullscreenEnabled = false;
    expect(wayFull()).toBeNull();
  });

  it("is not there where the game has the screen already", () => {
    for (const mode of ["fullscreen", "standalone"]) {
      browser({ mode });
      expect(wayFull()).toBeNull();
    }
    browser({ standalone: true });
    expect(wayFull()).toBeNull();
  });

  it("asks a phone to stay on its side, and does not mind being refused", async () => {
    const phone = browser();
    await flipFull(true);
    expect(phone.locked).toEqual(["landscape"]);
    expect(wayFull()).toBe("out");
    const desk = browser();
    await flipFull(false);
    expect(desk.locked).toEqual([]);
  });

  it("does nothing if the browser will not have it", async () => {
    const { locked } = browser({ refuses: true });
    await flipFull(true);
    expect(wayFull()).toBe("in");
    expect(locked).toEqual([]);
  });
});
