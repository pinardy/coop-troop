import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BREATHS, idlePose, restOf } from "./figures/pose";
import { Pictures } from "./pictures";

describe("a bird at rest", () => {
  it("is only ever in a few poses, or blinking", () => {
    const seen = new Set<number>();
    for (let t = 0; t < 2000; t++) {
      const pose = idlePose(t, 3);
      expect(restOf(pose) < 0).toBe(pose.eye === "closed");
      if (restOf(pose) >= 0) seen.add(restOf(pose));
    }
    expect(seen.size).toBe(BREATHS);
  });

  it("breathes as she would without steps, as near as can be seen", () => {
    for (let t = 0; t < 500; t++) expect(Math.abs(idlePose(t, 1).by - Math.sin(t * 0.11 + 2) * 1.2)).toBeLessThan(0.16);
  });

  it("is not at rest when she is doing something else", () => {
    expect(restOf({ ...idlePose(20, 0) })).toBe(-1);
  });
});

describe("pictures", () => {
  const room = { left: 10, right: 10, up: 10, down: 10 };
  const pen = new Proxy({}, { get: () => () => {}, set: () => true });
  let copies = 0;
  const screen = { drawImage: () => copies++ } as unknown as CanvasRenderingContext2D;
  beforeEach(() => {
    copies = 0;
    vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("are drawn once and copied from then on, until the size changes", () => {
    const pictures = new Pictures();
    const draw = vi.fn();
    const frame = (k: number, at: number) => {
      pictures.begin(k);
      return pictures.show(screen, 50, 50, { key: "cob", room, at, many: 3, draw });
    };
    for (let i = 0; i < 9; i++) expect(frame(2, i % 3)).toBe(true);
    expect(draw).toHaveBeenCalledTimes(3);
    expect(copies).toBe(9);
    frame(3, 0);
    expect(draw).toHaveBeenCalledTimes(4);
  });

  it("are not kept when there is no room, and take the room of ones nobody asks for", () => {
    const pictures = new Pictures();
    const draw = vi.fn();
    const big = (key: string) => pictures.show(screen, 0, 0, { key, room, draw });
    pictures.begin(100);
    expect(big("a")).toBe(true);
    // 2000 by 2000 is four million pixels, and there is room for six.
    expect(big("b")).toBe(false);
    expect(draw).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 700; i++) pictures.begin(100);
    expect(big("b")).toBe(true);
    expect(big("a")).toBe(false);
  });
});
