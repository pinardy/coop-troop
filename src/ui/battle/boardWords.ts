import { RAIDERS, boardOf, isStill, laneName, lanesOf, shadeIn, type Game } from "../../game";

// The boards of a last stand, and the lines there are on the grass where the shade will be, for a reader of the screen.

/** All that is up while the yard is being set out, or "" once it is not. */
export function boardWords(g: Game): string {
  if (!isStill(g)) return "";
  const { level } = g;
  const lanes = lanesOf(level).map((row) => {
    const who = boardOf(level, row).map(({ kind, n, raid }) => `${raid ? `raid ${raid}, ` : ""}${RAIDERS[kind].name.toLowerCase()}${n > 1 ? `, ${n} of them` : ""}`);
    const lane = laneName(row, level).slice(4);
    return `${lane[0].toUpperCase()}${lane.slice(1)}: ${who.join("; ") || "nobody"}.`;
  });
  if (level.heat) lanes.push(`Squares of shade in each raid: ${Array.from({ length: level.waves }, (_, i) => shadeIn(level, i + 1)).join(", ")}.`);
  return lanes.join(" ");
}
