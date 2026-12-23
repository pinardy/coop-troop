import type { Game, Raider, Terrain } from "../core/types";

// Paths that cross. At a crossing two lanes that are side by side change places: whoever comes down one of them on foot
// goes on down the other. It is where a raider stands that says which path it is on and nothing else, so one that is
// crowed back over the crossing goes back the way it came, and at every tick it is in one lane or the other.

/** The other lane at a crossing in this one, and how far along that is, or null where the lane runs straight. */
export function crossingIn(t: Terrain | undefined, row: number): { x: number; to: number } | null {
  for (const [upper, x] of t?.cross ?? []) if (row === upper || row === upper + 1) return { x, to: upper * 2 + 1 - row };
  return null;
}

/** On the ground, and so on the path. Whatever flies or tunnels keeps to its lane. */
const afoot = (r: Raider) => !r.flying && !r.under;

/** Puts a raider that has just come from `was` in the lane its path has taken it to. */
export function follow(g: Game, r: Raider, was: number) {
  const c = afoot(r) ? crossingIn(g.level.terrain, r.row) : null;
  if (c && was > c.x !== r.x > c.x) r.row = c.to;
}

/** The lane a raider will reach the henhouse end in, if nothing moves it but its feet. */
export function endsIn(t: Terrain | undefined, r: Raider): number {
  const c = afoot(r) ? crossingIn(t, r.row) : null;
  return c && r.x > c.x ? c.to : r.row;
}

/** How far either side of a crossing the paths bend, in squares. */
export const BEND = 1.4;

/** How far off the middle of its lane a path is at `x`, in lanes: half a lane at the crossing itself. Down is more. */
export function bendAt(t: Terrain | undefined, row: number, x: number): number {
  const c = crossingIn(t, row);
  if (!c) return 0;
  const near = Math.max(0, 1 - Math.abs(x - c.x) / BEND);
  // Eased away from the lane, and straight over the middle, so that the two halves meet without a kink.
  return (c.to - row) * 0.5 * near * near * (3 - near) * 0.5;
}
/** The same for a raider, who only bends if it is walking. */
export const bendOf = (t: Terrain | undefined, r: Raider) => (afoot(r) ? bendAt(t, r.row, r.x) : 0);
