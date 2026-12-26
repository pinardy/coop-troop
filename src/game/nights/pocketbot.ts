import type { Game, Raider } from "../core/types";
import { HZ, sec } from "../core/grid";
import { usePocket, whyNotPocket } from "./pocket";
import { AIR_ORDER, FOG_AT, airOf, type AirId } from "./vane";

// What the stand-in player does with whatever is in the pocket: keeps it until a lane is going wrong, as most would.

/** A lane, worst off first: who is coming down it, how near the nearest is, and by how much it is losing. */
interface Lane {
  row: number;
  rs: Raider[];
  closest: number;
  short: number;
}

/** What there has to be in a lane, in health, for a firework, and how near the henhouse. With no bale left there it goes for less. */
const WORTH = 500;
const NEAR = 1.8;
/** Raiders this near in this many lanes, and it is time for the flour. */
const PRESSED = 3;
/** Lanes that are losing before it rings the bell or hands the lollies out. */
const LOSING = 2;

/** So many still out past where the vane's fog would begin, and it is worth having them wait there. */
const FAR_OFF = 5;

const bulk = (rs: readonly Raider[]) => rs.reduce((n, r) => n + Math.min(r.hp + r.armor, 900), 0);

/** Uses it, if this is the time. Says whether it did. */
export function pocketBot(g: Game, lanes: readonly Lane[], air?: AirId): boolean {
  if (!g.pocket || whyNotPocket(g)) return false;
  const open = (row: number) => g.bales[row].state !== "ready";
  const losing = lanes.filter((n) => n.rs.length && n.short > 0);
  switch (g.pocket.id) {
    case "firework": {
      const lane = lanes.filter((n) => n.closest < NEAR && (open(n.row) ? n.closest < 1 : bulk(n.rs) >= WORTH)).sort((a, b) => bulk(b.rs) - bulk(a.rs))[0];
      return !!lane && usePocket(g, lane.row);
    }
    case "flour": {
      const near = lanes.filter((n) => n.closest < PRESSED);
      return (near.length >= LOSING && losing.length >= LOSING || near.some((n) => open(n.row) && n.closest < 1)) && usePocket(g);
    }
    // Not until the next raid is nearly due, or there is no telling whether it will be wanted.
    case "bell": return losing.length >= LOSING && g.waveClock > sec(g.level.gap) - 3 * HZ && usePocket(g);
    case "lolly": return losing.length >= LOSING && g.birds.length > 9 && lanes.some((n) => n.closest < 4) && usePocket(g);
    case "vane": {
      if (airOf(g) || losing.length < LOSING) return false;
      const to = air ?? AIR_ORDER.find((o) => !whyNotPocket(g, undefined, o) && helps(g, o));
      return !!to && helps(g, to) && usePocket(g, undefined, to);
    }
  }
}

/** Whether one of the vane's three would do some good just now: something in the air or not far off for wind, somebody on foot who is close for rain, and a crowd that is not yet for fog. */
function helps(g: Game, to: AirId): boolean {
  const near = g.raiders.filter((r) => r.x < 4);
  switch (to) {
    case "wind": return near.length > 0;
    case "rain": return near.some((r) => !r.flying && !r.under);
    case "fog": return g.raiders.filter((r) => r.x > FOG_AT).length >= FAR_OFF;
  }
}
