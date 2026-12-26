import type { Game, Level } from "../core/types";
import { fork, next } from "../core/rng";
import { COLS, HZ, NOWHERE, fogFrom, ownRules, sec } from "../core/grid";
import { ENDLESS, ROAD, SPECIALS } from "./levels";
import { seedFor } from "./plan";
import { GUSTY, airOf, isOutdone, isOvercast } from "./vane";

// Weather that turns part way through a night, for one that has been held before. One plain rule for each kind, and
// each cuts both ways, so that a night with it is about as hard as a night without.
//
// Wind: it blows along the lanes, out towards the hedge the one time and in towards the henhouse the other, and takes
// with it whatever is light. With it behind them throws are quick and hit harder, but corn on the grass rolls off
// into the hedge. Against it they are slow and fall short, and the corn rolls home by itself.
// A clear moon: fog, snow and tall corn hide nobody while it is out. The raiders see their way as well, and hurry.
//
// It comes twice in a night, each time with a warning, never in the first two waves and never with the last. When, and
// which way the wind blows first, comes out of a box of its own, and never from the yard's own luck.

export type WeatherId = "wind" | "moon";
export const WEATHER_ORDER: readonly WeatherId[] = ["wind", "moon"];

export const WEATHER: Record<WeatherId, { name: string; line: string }> = {
  wind: { name: "wind", line: "Wind: at your back, throws hit harder and loose corn rolls off into the hedge. In your face, throws fall short and corn rolls home." },
  moon: { name: "a clear moon", line: "A clear moon: while it is out nobody can hide in fog, snow or tall corn, and raiders go a little quicker." },
};

/** Seconds of warning, and how long a spell lasts after that. */
export const WEATHER_WARNING = 5;
export const SPELL = 22;
/** What wind behind a throw does for its pace and its weight, and what wind against it leaves of its pace. */
export const GALE = { quick: 1.7, hard: 1.25, slow: 0.65 };
/** How far a throw carries against the wind, in squares past the middle of hers. */
export const CARRY = 5;
/** Squares a second corn rolls at, and how near either edge of the grass it is gone or home. */
export const ROLL = 0.5;
const EDGE = 0.3;
/** How much quicker raiders are by a clear moon. */
export const MOONLIT = 1.1;

/** How many spells a night has. The endless night has them for as long as it goes on. */
const SPELLS = 2;
/** The first wave there may be one in. */
const FIRST = 3;
/** Seconds into its wave a spell's warning may come. */
const LATEST = 6;
/** Of the nights that have been held, how many have weather. */
const SHARE = 1 / 3;
/** As high as a fox, where the corn rustles and there is no wind to do it. */
const STILL_AIR = 16;
/** Which of the things worked out from a night's seed this is, and which from the clock a night was opened at. */
const SKY = 0x736b79;
const CHANCE = 0x6f6464;

/** The weather a night has. Only a night with any has one. */
export interface Weather {
  /** The box all of it is drawn from. */
  seed: number;
  /** How many spells there have been, and how far into one it is, in ticks from the first sign of it: 0 between them. */
  n: number;
  t: number;
  /** Which way the wind blows, this time or next: 1 is out towards the hedge. */
  way: 1 | -1;
  /** The wave the next one comes in, or 0 when there are no more, and how many ticks into it. */
  wave: number;
  after: number;
}

/** Whether there is anything about a night that hides whoever is in it. */
const hides = (l: Level) => fogFrom(l) < NOWHERE || !!l.terrain?.stalks?.length || (!!l.cold && !!l.pool.stoat);

/**
 * The kinds a night may have. Wind only where there is no fog, since there is never both, and not on the night that says
 * there is none; the moon only once it is getting dark, and where there is somebody for it to show. None at all on the first three nights,
 * nor in a yard that is dealt, timed, somebody's own, part of a run or a puzzle, nor in the rain.
 */
export function weatherKinds(l: Level): WeatherId[] {
  if (l.belt || l.storm || l.leg || l.draft || l.way || l.daily || l.given || l.own || l.versus || l.rush || l.eggs || l.den || l.stand || ownRules(l)) return [];
  if (!l.sandbox && !((ROAD.some((o) => o.id === l.id) && l.id > 3 && l.id !== STILL_AIR) || SPECIALS.some((o) => o.id === l.id) || (l.endless && l.id === ENDLESS.id))) return [];
  return WEATHER_ORDER.filter((id) => (id === "wind" ? fogFrom(l) >= NOWHERE : l.time !== "day" && hides(l)));
}
export const takesWeather = (l: Level) => weatherKinds(l).length > 0;

export const readWeather = (x: unknown): WeatherId | undefined => WEATHER_ORDER.find((id) => id === x);

/** The same night with weather. One it does not take is left off, and the night is as it was. */
export const weathered = (level: Level, id: WeatherId | undefined): Level => (id && weatherKinds(level).includes(id) ? { ...level, weather: id } : level);

/** What weather a night that has been held is to have this time, if any. `seed` is anything that is not the same every time. */
export function weatherFor(level: Level, seed: number): WeatherId | undefined {
  const box = { seed: fork(seed, CHANCE) };
  const kinds = weatherKinds(level);
  return next(box) < SHARE ? kinds[Math.floor(next(box) * kinds.length)] : undefined;
}

/** Works out when the next spell is. One in each half of a night, or every few waves of one with no end. */
function comes(w: Weather, level: Level) {
  const [early, late] = [next(w), next(w)];
  w.after = sec(late * LATEST);
  if (level.endless) w.wave = (w.n ? w.wave + 5 : FIRST + 1) + Math.floor(early * 3);
  else {
    const half = Math.floor(level.waves / 2);
    const [from, to] = w.n ? [half + 2, level.waves - 1] : [FIRST, half];
    w.wave = w.n < SPELLS ? from + Math.floor(early * (to - from + 1)) : 0;
  }
}

export function newWeather(level: Level, seed: number): Weather {
  const w: Weather = { seed: fork(seedFor(level, seed), SKY), n: 0, t: 0, way: 1, wave: 0, after: 0 };
  if (next(w) < 0.5) w.way = -1;
  comes(w, level);
  return w;
}

/** Whether a spell is on, once the warning is over, and whether there is the warning of one. */
export const isSpell = (g: Game) => !!g.weather && g.weather.t > sec(WEATHER_WARNING);
export const spellComing = (g: Game) => !!g.weather && g.weather.t > 0 && !isSpell(g);
/** Seconds to go of the warning, or of the spell. */
export const spellLeft = (g: Game) => (!g.weather?.t ? 0 : (isSpell(g) ? sec(WEATHER_WARNING + SPELL) - g.weather.t : sec(WEATHER_WARNING) - g.weather.t) / HZ);

/** Which way the wind is blowing: 1 out to the hedge, -1 in to the henhouse, 0 with none. A weathervane has the say if one has been turned: see vane.ts. */
export const windOf = (g: Game): 1 | -1 | 0 => (airOf(g) === "wind" ? 1 : g.level.weather === "wind" && isSpell(g) && !isOutdone(g) ? g.weather!.way : 0);
export const isMoonlit = (g: Game) => g.level.weather === "moon" && isSpell(g) && !isOvercast(g);

/** What the wind makes of the pace of a throw, and of its weight. `to` is 1 for one thrown out towards the hedge, and -1 for one thrown back to the henhouse. */
export const gust = (g: Game, to: 1 | -1 = 1) => { const way = windOf(g) * to; return way > 0 ? GALE.quick : way < 0 ? GALE.slow : 1; };
export const gale = (g: Game, to: 1 | -1 = 1) => (windOf(g) * to > 0 ? GALE.hard : 1);

/** Corn that is on the grass goes with the wind. Returns "home" once it is at the henhouse, and "gone" once it is in the hedge. */
export function rolls(g: Game, d: { x: number }): "" | "home" | "gone" {
  const way = windOf(g);
  if (!way) return "";
  const x = d.x + (way * ROLL * (airOf(g) === "wind" ? GUSTY : 1)) / HZ;
  d.x = Math.max(EDGE, Math.min(COLS - EDGE, x));
  return way < 0 && x <= EDGE ? "home" : way > 0 && x >= COLS - EDGE ? "gone" : "";
}

/** One tick of the weather. Only called on a night that has some. */
export function weatherStep(g: Game) {
  const w = g.weather!;
  const say = (what: "coming" | "on" | "over") => !isOutdone(g) && g.events.push({ type: "weather", id: g.level.weather!, what, way: w.way });
  if (w.t === 0) {
    // In the sandbox there is some with every wave that is sent.
    const due = g.sand ? g.sand.on && g.waveClock === HZ : w.wave > 0 && (g.level.endless || g.wave < g.level.waves) && (g.wave > w.wave || (g.wave === w.wave && g.waveClock >= w.after));
    if (!due) return;
    say("coming");
  }
  w.t++;
  if (w.t === sec(WEATHER_WARNING) + 1) say("on");
  if (w.t < sec(WEATHER_WARNING + SPELL)) return;
  say("over");
  w.t = 0;
  w.n++;
  w.way = w.way > 0 ? -1 : 1;
  comes(w, g.level);
}
