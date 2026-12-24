import { ROWS, scoreOf, stars, twistWords, type Game } from "../../game";

// The daily yard's result as a few lines of plain text, to paste wherever the player likes.
// It says how it went and what the day's twist was, and nothing more about who came or what was dealt, so it spoils nothing.

export interface DailyResult {
  /** The date, as the yard is known by. */
  key: string;
  won: boolean;
  stars: number;
  score: number;
  /** Bales never sent rolling. */
  bales: number;
  wave: number;
  waves: number;
  /** The day's twist, if it had one, and whether it had bales to keep. */
  twist?: string;
  bare?: boolean;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const whole = (n: number, lo: number, hi: number) => (Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.floor(n))) : lo);
/** `n` of `of`, as that many characters. */
const row = (n: number, of: number, on: string, off: string) => on.repeat(whole(n, 0, of)) + off.repeat(of - whole(n, 0, of));

function dateWords(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return MONTHS[m - 1] && y && d ? `${d} ${MONTHS[m - 1]} ${y}` : key;
}

export function shareLines(r: DailyResult): string {
  // Commas put in by hand, so that everyone's reads the same whatever their browser's language.
  const score = String(whole(r.score, 0, Number.MAX_SAFE_INTEGER)).replace(/\B(?=(\d{3})+$)/g, ",");
  const waves = Math.max(1, whole(r.waves, 1, 999));
  return [
    `Coop Troop, daily yard, ${dateWords(r.key)}`,
    ...(r.twist ? [`Today: ${r.twist}`] : []),
    `${!r.won ? "Not held" : r.bare ? "Held" : row(r.stars, 3, "★", "☆")}, score ${score}`,
    // How many bales, but not down which lanes: that would give away where the trouble is.
    `${r.bare ? "Wave" : `Bales ${row(r.bales, ROWS, "●", "○")}, wave`} ${whole(r.wave, 0, waves)} of ${waves}`,
  ].join("\n");
}

/** The text for a daily yard that has just ended. */
export const shareText = (key: string, g: Game) =>
  shareLines({
    key, won: g.status === "won", stars: stars(g), score: scoreOf(g), bales: g.bales.filter((b) => b.state === "ready").length, wave: g.wave,
    waves: g.plan.length, twist: twistWords(g.level)?.name, bare: g.level.hard,
  });
