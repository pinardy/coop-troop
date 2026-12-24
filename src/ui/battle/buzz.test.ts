import { afterEach, describe, expect, it, vi } from "vitest";
import { buzz, hasBuzz, setBuzz } from "../../audio/buzz";
import { cuePlayer } from "./canvas";

const phone = (hidden = false) => {
  const vibrate = vi.fn(() => true);
  vi.stubGlobal("navigator", { vibrate });
  vi.stubGlobal("document", { hidden });
  return vibrate;
};

describe("the buzz", () => {
  afterEach(() => {
    setBuzz(false);
    vi.unstubAllGlobals();
  });

  it("comes with a bale going, and with nothing else that is heard", () => {
    const vibrate = phone();
    setBuzz(true);
    const hear = cuePlayer();
    hear(["wallop", "boom", "thump"], 0);
    expect(vibrate).not.toHaveBeenCalled();
    hear(["bale"], 100);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it("comes once for two bales in the same breath", () => {
    const vibrate = phone();
    setBuzz(true);
    cuePlayer()(["bale", "bale"], 0);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it("does not come if it has been turned off, or while the page is out of sight", () => {
    const quiet = phone();
    setBuzz(false);
    buzz();
    expect(quiet).not.toHaveBeenCalled();
    const away = phone(true);
    setBuzz(true);
    buzz();
    expect(away).not.toHaveBeenCalled();
  });

  it("does no harm where there is no such thing", () => {
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("document", { hidden: false });
    setBuzz(true);
    expect(hasBuzz()).toBe(false);
    expect(buzz).not.toThrow();
  });
});
