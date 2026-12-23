import { describe, expect, it } from "vitest";
import { BARS, steady, type Box } from "./steady";

const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });
const phone = box(30, 0, 770, 360);

describe("keeping the game's size while a phone shows its bars", () => {
  it("keeps it when the status bar takes a strip off the top", () => {
    expect(steady(phone, box(30, 0, 770, 336))).toEqual(phone);
    expect(steady(phone, box(30, 24, 770, 336))).toEqual(phone);
  });

  it("keeps it when the buttons take a strip off the side as well, and through every step on the way", () => {
    for (let d = 0; d <= 48; d += 4) expect(steady(phone, box(30, 0, 770 - d, 360 - d / 2))).toEqual(phone);
  });

  it("is back where it was once the bars go", () => {
    expect(steady(steady(phone, box(30, 24, 722, 336)), phone)).toEqual(phone);
  });

  it("follows a page that has moved to clear the notch by itself", () => {
    expect(steady(phone, box(0, 0, 770, 336))).toEqual(box(0, 0, 770, 360));
  });

  it("takes a larger screen at once", () => {
    const started = box(30, 24, 722, 336);
    expect(steady(started, phone)).toEqual(phone);
  });

  it("takes a turned phone, either way round", () => {
    for (const now of [box(0, 30, 360, 770), box(0, 0, 770, 360)]) expect(steady(phone, now)).toEqual(now);
  });

  it("takes a split screen, or anything else too large to be a bar", () => {
    for (const now of [box(0, 0, 385, 360), box(30, 0, 770, 360 - BARS - 1)]) expect(steady(phone, now)).toEqual(now);
  });
});
