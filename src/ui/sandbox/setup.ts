import { SAND_YARDS, readFriend, type FriendId, laidOut, readLaid, readStood, readVisitor, readWeather, toolsOut, type Game, type Laid, type Stood, type VisitorId, type WeatherId } from "../../game";
import { store, stored } from "../save/store";

// How the sandbox was left, so that a flock that took a while to set out is still standing the next time. It is
// kept by itself, apart from the save and from the night that is waiting on the title, and touches neither.

export interface Setup {
  /** The night whose ground and raids are being tried, and the wave picked. */
  from: number;
  pick: number;
  /** The flock goes without its star upgrades. */
  bare: boolean;
  /** The weather that comes with every wave, if there is to be any. */
  weather?: WeatherId;
  /** Who is there to help. Everybody can be tried out. */
  friend?: FriendId;
  /** Whoever comes with every wave. */
  visitor?: VisitorId;
  flock: Laid[];
  tools: Stood[];
}

const KEY = "coop-troop/sandbox";

/** Makes a setup out of whatever was kept. What is missing or makes no sense is as it is the first time. */
export function readSetup(text = stored(KEY)): Setup {
  let o: Partial<Setup> = {};
  try {
    o = (JSON.parse(text ?? "{}") as Partial<Setup> | null) ?? {};
  } catch {
    /* the first time, then */
  }
  const from = SAND_YARDS.some((l) => l.id === o.from) ? o.from! : SAND_YARDS[0].id;
  return {
    from, pick: Number.isInteger(o.pick) ? o.pick! : 1, bare: o.bare === true, weather: readWeather(o.weather),
    friend: o.friend && readFriend(o.friend), visitor: readVisitor(o.visitor),
    flock: readLaid(o.flock), tools: readStood(o.tools),
  };
}

/** A setup with the yard as it stands just now. */
export const asItStands = (s: Setup, g: Game | null): Setup => (g?.sand ? { ...s, pick: g.sand.pick, flock: laidOut(g), tools: toolsOut(g) } : s);

export const keepSetup = (s: Setup) => void store(KEY, JSON.stringify(s));
