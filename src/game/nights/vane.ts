import type { Game } from "../core/types";
import { COLS, NOWHERE, fogFrom, sec } from "../core/grid";

// The weathervane: something for the pocket that turns the weather for a while. This is what each of the three is, and
// which of them is on. The rules of the yard ask here, as they do of the night itself; how it is turned, and what comes of
// that on a night with weather of its own, is in turning.ts.
//
// Wind, at the flock's back: throws are quick and hit harder, and whoever is on the wing is blown back. But loose corn
// rolls off into the hedge, and Duke's boots come down long.
// Rain: whoever is on foot is slow, and nothing burns. But a Goldie is slower in it, unless a Brolly keeps her dry.
// Fog: raiders who are out in it have no idea where they are, and stop, and nobody else sets out until it lifts.
// But nobody in the flock can see in to throw at them either, so they are all still to be seen to.
//
// There is no luck in any of it, so it takes nothing from the yard's own. While it is turned the vane has the say, and
// whatever wind or moon the night had waits its turn.

export type AirId = "wind" | "rain" | "fog";
export const AIR_ORDER: readonly AirId[] = ["wind", "rain", "fog"];
export const readAir = (x: unknown): AirId | undefined => AIR_ORDER.find((id) => id === x);

interface AirDef {
  name: string;
  /** What it does for the flock, and what it does to it. */
  good: string;
  bad: string;
  /** Seconds it lasts. */
  lasts: number;
}
export const AIRS: Record<AirId, AirDef> = {
  wind: { name: "Wind", good: "Throws hit harder. Hawks are blown back.", bad: "Corn rolls away. Duke's boots land long.", lasts: 22 },
  rain: { name: "Rain", good: "Raiders on foot are slow. Fires go out.", bad: "Goldies are a third slower.", lasts: 22 },
  fog: { name: "Fog", good: "Raiders in it stop, and no more set out.", bad: "Nobody can throw into it.", lasts: 20 },
};

/** What rain leaves of the pace of a raider on foot. */
export const SODDEN_GROUND = 0.5;
/** While it rains on a Goldie, every one of this many ticks does not count towards her next cob. */
export const DRIPPING = 3;
/** Squares a second the wind takes whoever is on the wing back at. */
export const BLOWN = 0.35;
/** Squares too far a boot goes with it, which is enough to miss with. */
export const LONG = 1.1;
/** How much quicker than any other wind it rolls corn along. */
export const GUSTY = 2;
/** The first column in the fog. */
export const FOG_AT = 5;

/** The weather it has been turned to, for as long as that lasts. */
export interface Turned {
  to: AirId;
  /** Ticks to go. */
  left: number;
}

/** What the vane is turned to just now, or "" when the weather is the night's own. */
export const airOf = (g: Game): AirId | "" => g.pocket?.turned?.to ?? "";
/** Ticks to go of it. */
export const airLeft = (g: Game): number => g.pocket?.turned?.left ?? 0;
export const lasts = (id: AirId) => sec(AIRS[id].lasts);

/** The first column in the fog tonight, as things are just now, or NOWHERE. Wind takes away whatever the night came with. */
export function fogOf(g: Game): number {
  const air = airOf(g);
  const own = fogFrom(g.level);
  return air === "wind" ? NOWHERE : air === "fog" ? Math.min(own, FOG_AT) : own;
}
/** Whether the vane's own fog is down. The fog a night comes with, raiders know their way about in. */
export const isThick = (g: Game) => airOf(g) === "fog";
/** Whether there is a sun to be out in: not through rain, nor through fog. */
export const isOvercast = (g: Game) => airOf(g) === "rain" || airOf(g) === "fog";

/** Whether one of them has the better of the wind or the moon that a night came with. */
const outdoes = (to: AirId, g: Game) => (g.level.weather === "moon" ? to !== "wind" : to !== "rain");
/** Whether the night's own weather is out of it for now, so that nothing need be said of it. */
export const isOutdone = (g: Game): boolean => !!g.weather && !!g.pocket?.turned && outdoes(g.pocket.turned.to, g);

/** As far back as the wind takes anyone: just out of the hedge, and no further. */
export const BLOWN_TO = COLS + 0.3;
