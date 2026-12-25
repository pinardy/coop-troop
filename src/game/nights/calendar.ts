import type { Level } from "../core/types";

// Nights that come round with the calendar: each is on for a few days of the year, and once held can be gone back to at
// any time. There are nine, set so that there is seldom more than about six weeks between the end of one and the start of
// the next. Three go by Easter, which has to be worked out. The rule each has is in fete.ts, and how it looks in the
// render folder.
//
// A day is written the way the daily yard writes it, "2026-12-25", and is always the player's own. Nothing here asks what
// day it is: it is told.

/** They are numbered from here. */
export const CALENDAR_ID = 800;

/** A day on its own, as "2026-12-25". Two of them can be told apart, and put in order, as they are. */
export type Day = string;

// ---- The nights ----

export const CALENDAR: readonly Level[] = [
  {
    id: 801, name: "Midwinter", line: "Somebody has put a snowman in every lane. No fox alive can walk past one.", time: "night", special: true, after: 10, fete: "snowmen",
    startCorn: 225, sky: 9, lull: 26, gap: 24, waves: 12, from: 1.5, to: 30, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.4, 0.1], hawk: [0.2, 0.3], badger: [0.35, 0.25], wolf: [0.06, 0.7] },
    cold: { every: 34, lasts: 9 },
  },
  {
    id: 802, name: "Pancake day", line: "They are being tossed over the hedge, and not all of them are being caught.", time: "day", special: true, after: 10, fete: "pancakes",
    startCorn: 200, sky: 13, lull: 24, gap: 23, waves: 12, from: 1.5, to: 53, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.4, 0.1], weasel: [0.45, 0.1], hawk: [0.2, 0.3], badger: [0.35, 0.25] },
  },
  {
    id: 803, name: "Egg hunt", line: "Nothing from the sky today. The corn is where the eggs are, and the eggs are in the grass.", time: "day", special: true, after: 10, fete: "eggs",
    startCorn: 200, sky: 0, lull: 24, gap: 23, waves: 12, from: 1.5, to: 64, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.4, 0.15], weasel: [0.5, 0.1], hawk: [0.25, 0.3], badger: [0.3, 0.3] },
  },
  {
    id: 804, name: "May Day", line: "There is a band, and there is dancing. When it strikes up, everybody changes places.", time: "day", special: true, after: 10, fete: "band",
    startCorn: 200, sky: 9, lull: 26, gap: 23, waves: 12, from: 1.5, to: 23, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.45, 0.1], hawk: [0.15, 0.3], badger: [0.35, 0.25] },
  },
  {
    id: 805, name: "Midsummer", line: "The longest day there is. The sun comes in between the old stones, one lane at a time.", time: "dusk", special: true, after: 10, fete: "sun",
    startCorn: 200, sky: 9, lull: 24, gap: 18, waves: 16, from: 1.5, to: 25, bigEvery: 5,
    pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.45, 0.1], hawk: [0.25, 0.25], badger: [0.35, 0.25] },
  },
  {
    id: 806, name: "Falling stars", line: "Get under one and wish. Do not get under one and be a fox.", time: "night", special: true, after: 10, fete: "stars",
    startCorn: 200, sky: 11, lull: 26, gap: 23, waves: 12, from: 1.5, to: 55, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.45, 0.1], hawk: [0.25, 0.3], badger: [0.35, 0.25], wolf: [0.06, 0.7] },
  },
  {
    id: 807, name: "Harvest moon", line: "The moon is up, the corn is as high as a fox, and whoever cuts it can keep it.", time: "dusk", special: true, after: 10, fete: "corn",
    startCorn: 175, sky: 20, lull: 26, gap: 24, waves: 12, from: 1.5, to: 24, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.45, 0.1], badger: [0.35, 0.25], hedgehog: [0.12, 0.4] },
    terrain: {
      stalks: [
        [0, 4], [0, 5], [0, 7], [0, 8], [1, 5], [1, 6], [1, 7], [2, 4], [2, 5], [2, 7], [2, 8], [3, 5], [3, 6], [3, 7], [4, 4], [4, 5], [4, 7], [4, 8],
      ],
    },
  },
  {
    id: 808, name: "Halloween", line: "Some of them have come as ghosts. It is a bedsheet, and it is not even a clean one.", time: "night", special: true, after: 10, fete: "sheets",
    startCorn: 200, sky: 10, lull: 26, gap: 23, waves: 12, from: 1.5, to: 27, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.4, 0.1], weasel: [0.45, 0.1], hawk: [0.15, 0.3], badger: [0.35, 0.25], wolf: [0.06, 0.7] },
  },
  {
    id: 809, name: "Bonfire night", line: "Somebody has left the rockets lying about in the grass. Stand well back, and then do not.", time: "night", special: true, after: 10, fete: "rockets",
    startCorn: 200, sky: 10, lull: 26, gap: 23, waves: 12, from: 1.5, to: 45, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.5, 0.1], hawk: [0.2, 0.3], badger: [0.35, 0.25], wolf: [0.06, 0.7] },
  },
];

/** Whether a number is one of these nights'. */
export const isCalendar = (id: number) => CALENDAR.some((l) => l.id === id);

// ---- Days ----

const DAY = 24 * 60 * 60 * 1000;
/** Days counted from one long ago, and back again. In universal time, where a day is always as long as the next and no clock is ever put on. */
const count = (year: number, month: number, day: number) => Math.round(Date.UTC(year, month - 1, day) / DAY);
const countOf = (day: Day) => { const [y, m, d] = day.split("-").map(Number); return count(y, m, d); };
const dayOf = (n: number): Day => new Date(n * DAY).toISOString().slice(0, 10);

/** Easter Sunday: the first Sunday after the first full moon of spring, as the church works it out. */
export function easter(year: number): Day {
  const golden = year % 19;
  const century = Math.floor(year / 100), rest = year % 100;
  // Days from 21 March to that full moon, and from there to the Sunday.
  const moon = (19 * golden + century - Math.floor(century / 4) - Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3) + 15) % 30;
  const sunday = (32 + 2 * (century % 4) + 2 * Math.floor(rest / 4) - moon - (rest % 4)) % 7;
  const late = Math.floor((golden + 11 * moon + 22 * sunday) / 451);
  return dayOf(count(year, 3, 22) + moon + sunday - 7 * late);
}

/** The days a night is on in one year, the first and the last, both of them in it. */
export interface Days {
  from: Day;
  to: Day;
}

type Spell = readonly [from: readonly [month: number, day: number], to: readonly [month: number, day: number]] | readonly [from: number, to: number];
/** When each is on: between two dates, or so many days from Easter. None goes over the end of a year. */
const WHEN: Readonly<Record<number, Spell>> = {
  801: [[12, 20], [12, 31]],
  // Pancake day itself is the last of them, forty-seven days before Easter.
  802: [-54, -47],
  803: [-7, 1],
  // The latest there is ever an egg to be found is 26 April.
  804: [[4, 28], [5, 7]],
  805: [[6, 17], [6, 28]],
  806: [[8, 8], [8, 17]],
  807: [[9, 18], [9, 28]],
  808: [[10, 25], [10, 31]],
  809: [[11, 1], [11, 7]],
};

export function daysOf(id: number, year: number): Days {
  const [from, to] = WHEN[id];
  const at = (when: number | readonly [number, number]) => dayOf(typeof when === "number" ? countOf(easter(year)) + when : count(year, ...when));
  return { from: at(from), to: at(to) };
}

export interface On extends Days {
  level: Level;
}
const yearOf = (day: Day) => Number(day.slice(0, 4));
/** All there are in a year, in order. */
const inYear = (year: number): On[] => CALENDAR.map((level) => ({ level, ...daysOf(level.id, year) })).sort((a, b) => (a.from < b.from ? -1 : 1));

/** The one that is on, if any is. There are never two. */
export const nightOn = (day: Day): On | undefined => inYear(yearOf(day)).find((n) => n.from <= day && day <= n.to);

/** The next one to start after a day, which may not be until the year is out. */
export const nextNight = (day: Day): On => [...inYear(yearOf(day)), ...inYear(yearOf(day) + 1)].find((n) => n.from > day)!;

/** How many days there are to go, counting neither the day it is nor any other: 0 on the last. */
export const daysTo = (day: Day, last: Day): number => countOf(last) - countOf(day);

/** Whether a night can be begun on a day: it is on, or it has been held before. */
export const isOpenOn = (id: number, day: Day, held: Partial<Record<number, number>>): boolean => !!held[id] || nightOn(day)?.level.id === id;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;
/** A day as it is said: "31 December". */
export const dayWords = (day: Day): string => `${Number(day.slice(8))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;

/** How long there is, said the way anybody would. */
export function untilWords(today: Day, last: Day): string {
  const n = daysTo(today, last);
  return n === 0 ? "Last day today" : n === 1 ? `On until tomorrow, ${dayWords(last)}` : `On until ${dayWords(last)}: ${n} days to go`;
}
