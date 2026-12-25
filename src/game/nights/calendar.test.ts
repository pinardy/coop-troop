import { describe, expect, it } from "vitest";
import {
  CALENDAR, CALENDAR_ID, FETES, ROAD, SPECIALS, dayWords, daysOf, daysTo, difficultiesOf, easter, groundFor, hasDifficulty, isCalendar, isOpenOn, newGame, nextNight, nightOn, untilWords, type Day,
} from "..";

const DAY = 24 * 60 * 60 * 1000;
/** The day some way on from another, worked out apart from the calendar's own sums. */
const from = (day: Day, n: number): Day => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const YEARS = Array.from({ length: 16 }, (_, i) => 2025 + i);

/** Easter Sunday as it is printed in the tables. */
const EASTERS: Record<number, string> = {
  2025: "04-20", 2026: "04-05", 2027: "03-28", 2028: "04-16", 2029: "04-01", 2030: "04-21", 2031: "04-13", 2032: "03-28", 2033: "04-17", 2034: "04-09", 2035: "03-25", 2036: "04-13",
  2037: "04-05", 2038: "04-25", 2039: "04-10", 2040: "04-01",
};

describe("Easter", () => {
  it("falls when the tables say it does, from 2025 to 2040", () => {
    for (const year of YEARS) expect(easter(year), String(year)).toBe(`${year}-${EASTERS[year]}`);
  });

  it("is right at its earliest and its latest, and where the sum has an exception", () => {
    for (const day of ["1818-03-22", "1943-04-25", "1954-04-18", "1981-04-19", "2000-04-23", "2049-04-18", "2076-04-19", "2285-03-22"]) expect(easter(Number(day.slice(0, 4)))).toBe(day);
  });

  it("is always a Sunday", () => {
    for (let year = 1950; year < 2150; year++) expect(new Date(`${easter(year)}T00:00:00Z`).getUTCDay(), String(year)).toBe(0);
  });
});

describe("when each night is on", () => {
  it("is as it says for the winter this began in, and for the year after", () => {
    const days = (id: number, year: number) => Object.values(daysOf(id, year)).map((d) => d.slice(5)).join(" ");
    expect(CALENDAR.map((l) => days(l.id, 2027))).toEqual([
      "12-20 12-31", "02-02 02-09", "03-21 03-29", "04-28 05-07", "06-17 06-28", "08-08 08-17", "09-18 09-28", "10-25 10-31", "11-01 11-07",
    ]);
    expect(days(801, 2026)).toBe("12-20 12-31");
  });

  it("is from the first of its days to the last, and neither the day before nor the one after", () => {
    for (const year of YEARS) for (const { id } of CALENDAR) {
      const { from: first, to: last } = daysOf(id, year);
      const long = (Date.parse(last) - Date.parse(first)) / DAY + 1;
      expect(long, `${id} in ${year}`).toBeGreaterThanOrEqual(7);
      expect(long, `${id} in ${year}`).toBeLessThanOrEqual(14);
      expect(nightOn(first)?.level.id).toBe(id);
      expect(nightOn(last)?.level.id).toBe(id);
      expect(nightOn(from(first, -1))?.level.id).not.toBe(id);
      expect(nightOn(from(last, 1))?.level.id).not.toBe(id);
    }
  });

  it("is never two at once, and never very long with none", () => {
    for (const year of YEARS) {
      const all = CALENDAR.map((l) => daysOf(l.id, year)).sort((a, b) => (a.from < b.from ? -1 : 1));
      all.push(daysOf(802, year + 1));
      for (let i = 1; i < all.length; i++) {
        expect(all[i].from > all[i - 1].to, `${year}: ${all[i].from}`).toBe(true);
        // About six weeks at most, but for the wait for pancakes when Easter is late.
        expect(daysTo(all[i - 1].to, all[i].from), `${year}: before ${all[i].from}`).toBeLessThanOrEqual(i === all.length - 1 ? 62 : 44);
      }
    }
  });

  it("has a day of 29 February like any other, and pancakes on the right Tuesday either side of one", () => {
    expect(daysTo("2028-02-28", "2028-03-01")).toBe(2);
    expect(daysTo("2027-02-28", "2027-03-01")).toBe(1);
    expect(nightOn("2028-02-29")?.level.id).toBe(802);
    expect(daysOf(802, 2028).to).toBe("2028-02-29");
    for (const year of YEARS) expect(new Date(`${daysOf(802, year).to}T00:00:00Z`).getUTCDay()).toBe(2);
  });
});

describe("what comes next", () => {
  it("goes over the end of the year", () => {
    expect(nightOn("2026-12-25")).toMatchObject({ level: { id: 801 }, to: "2026-12-31" });
    expect(nextNight("2026-12-25")).toMatchObject({ level: { id: 802 }, from: "2027-02-02" });
    expect(nightOn("2027-01-01")).toBeUndefined();
    expect(nextNight("2027-01-01").from).toBe("2027-02-02");
    expect(nextNight("2026-12-19").level.id).toBe(801);
    expect(nextNight("2026-12-20").level.id).toBe(802);
  });

  it("is always after today, whatever today is", () => {
    for (let i = 0, day = "2026-01-01"; i < 800; i++, day = from(day, 1)) {
      const next = nextNight(day);
      expect(next.from > day, day).toBe(true);
      expect(nightOn(next.from)?.level.id).toBe(next.level.id);
      for (const n of [1, 2, 3]) if (from(day, n) < next.from && !nightOn(day)) expect(nightOn(from(day, n)), day).toBeUndefined();
    }
  });

  it("counts the days that are left, none on the last", () => {
    expect(daysTo("2026-12-25", "2026-12-31")).toBe(6);
    expect(daysTo("2026-12-31", "2026-12-31")).toBe(0);
    // Over the weekend the clocks change, here and there.
    expect(daysTo("2027-03-27", "2027-03-29")).toBe(2);
  });

  it("says a day the way anybody would", () => {
    expect(["2026-12-31", "2027-02-02", "2027-05-07"].map(dayWords)).toEqual(["31 December", "2 February", "7 May"]);
    expect(["2026-12-25", "2026-12-30", "2026-12-31"].map((d) => untilWords(d, "2026-12-31"))).toEqual(["On until 31 December: 6 days to go", "On until tomorrow, 31 December", "Last day today"]);
  });
});

it("opens a night on its own days, and for good once it is held", () => {
  expect(isOpenOn(801, "2026-12-31", {})).toBe(true);
  expect(isOpenOn(801, "2027-01-01", {})).toBe(false);
  expect(isOpenOn(801, "2027-01-01", { 801: 1 })).toBe(true);
  expect(isOpenOn(802, "2026-12-31", { 801: 1 })).toBe(false);
});

describe("the nights", () => {
  it("are nine, each with a rule nobody else has, and are in none of the other lists", () => {
    expect(CALENDAR.map((l) => l.id)).toEqual(Array.from({ length: 9 }, (_, i) => CALENDAR_ID + 1 + i));
    expect(CALENDAR.map((l) => l.fete)).toEqual(FETES);
    for (const l of [...ROAD, ...SPECIALS]) expect(l.fete || isCalendar(l.id), l.name).toBeFalsy();
    for (const l of CALENDAR) expect([l.challenge, l.unlock, l.meet, l.special]).toEqual([undefined, undefined, undefined, true]);
  });

  it("are to be had on Easy and on Normal, and not on Hard", () => {
    for (const l of CALENDAR) {
      expect(hasDifficulty(l)).toBe(true);
      expect(difficultiesOf(l)).toEqual(["easy", "normal"]);
    }
  });

  it("leave room for a chicken in every lane from the start", () => {
    for (const l of CALENDAR) {
      const g = newGame(l, 1);
      for (let row = 0; row < 5; row++) for (const col of [0, 1, 2, 3]) expect(groundFor(g, "goldie", row, col), `${l.name} ${row} ${col}`).toBe("");
    }
  });
});
