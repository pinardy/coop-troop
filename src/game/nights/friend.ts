import type { Game, Level, Raider, RaiderId } from "../core/types";
import { cowFor, moveCow } from "./cow";
import { HZ, isWater, rowsOf, sec } from "../core/grid";
import { isFlooded } from "../core/ground";
import { USED_TO } from "../core/numbers";
import { hurt, wake } from "../core/yard";
import { STOAT, isBig, isStubborn } from "../raiders/basics";
import { RAIDERS } from "../raiders/raiders";
import { isHidden } from "../raiders/winter";
import { dogReady, mindsDog, newDog, sendDog, takesTrick, whyNotDog, type TrickId } from "./dog";

// Who comes along to help. It was only ever Fern, who has a file of her own: see dog.ts. The others take her place.
//
// Mildred, a goose, is posted in a lane and stands guard there. She does everything by herself: honks at whoever sneaks,
// digs, hides or flies, in her lane or one beside it, so that it shows and stands still, and hisses at anybody else who
// gets close in her own. All there is to decide is which lane she is in, and she can be moved whenever anyone likes.
//
// Tibbs, a barn cat, has a lane to sit in as well, and from there goes after whatever is small and quick. Two he bowls
// over, and the third he carries off, and then it is the first again. After each he goes home and sleeps. He can be called
// to a lane while he is awake, and gets under the feet of whoever is there. Nothing about either of them is left to luck.

export type FriendId = "fern" | "goose" | "cat";
export const FRIEND_ORDER: readonly FriendId[] = ["fern", "goose", "cat"];

export const FRIENDS: Record<FriendId, { name: string; what: string; line: string; use: string; after: number }> = {
  fern: {
    name: "Fern", what: "the sheepdog", line: "Barks at whoever is nearest on foot, and back they go.", use: "Send her when a lane needs it. Then she rests.", after: 0,
  },
  goose: {
    name: "Mildred", what: "the goose", line: "Honks at whoever digs, flies or sneaks: it shows, and stops. Hisses at the rest, close to.",
    use: "Send her to a lane. She minds it, and those beside it.", after: 9,
  },
  cat: {
    name: "Tibbs", what: "the barn cat", line: "Hunts weasels, rats, stoats and newts near his lane. Carries off every third.",
    use: "Call him to a lane to trip up anyone smaller than a badger. Then he sleeps.", after: 14,
  },
};

export const GOOSE = {
  /** Lanes a second along the henhouse. She waddles. */
  along: 2.4,
  /** How far up a lane she honks at somebody, and how near anyone else has to be for a hiss, in squares. */
  reach: 7.2,
  near: 1.7,
  /** Squares they go back, and seconds they then stand there. */
  honk: { shove: 0.5, hold: 2.4 },
  hiss: { shove: 0.55, hold: 0.6 },
  /** Seconds before she has the breath for another of either. */
  honked: 9,
  hissed: 8,
  /** Ticks she has her neck out for. */
  shows: 40,
};

export const CAT = {
  along: 6,
  run: 7,
  trot: 3.4,
  /** How far up a lane he goes for what he hunts, and for whoever he has been called to. */
  reach: 7,
  /** Ticks he crouches before he goes, with his eye on it, and ticks he is at it when he gets there. */
  stalk: 36,
  pounce: 34,
  /** How far in front of a nose he pulls up, in squares. */
  stop: 0.4,
  /** What being bowled over takes off one, how far back it goes, in squares, and seconds before it is up again. */
  dmg: 45,
  shove: 0.5,
  pin: 2.2,
  /** Seconds somebody stands who has him under its feet. */
  trip: 2,
  /** One in so many he carries off. */
  every: 3,
  /** Seconds he sleeps after either, and sits after finding nobody left. */
  sleep: 15,
  brief: 3,
};
/** What he hunts, and how much of a shove has to get through to somebody for him to think of getting under its feet. */
export const CAT_HUNTS: readonly RaiderId[] = ["weasel", "rats", "rat", "stoat", "newt"];
const LIGHT = 0.7;

export const FRIEND_DOES = ["", "honk", "hiss", "over", "off", "feet"] as const;
export type FriendDid = (typeof FRIEND_DOES)[number];

export interface Friend {
  id: Exclude<FriendId, "fern">;
  /** The lane it has been told to be in. */
  row: number;
  /** Where it is down the henhouse, in lanes, and along a lane, in squares. She never leaves the henhouse end. */
  at: number;
  x: number;
  /** She is always at home. He is, or has his eye on somebody, or is on his way there, at it, or on his way back. */
  doing: "home" | "stalk" | "out" | "act" | "back";
  /** Ticks left of stalking or being at it. */
  t: number;
  /** Ticks left before she has her breath back, or he has slept. */
  rest: number;
  /** Which raider he is after, or 0, and the lane it is in. */
  prey: number;
  to: number;
  /** How many he has caught tonight. For her, how many she has honked at. */
  n: number;
  /** What it did last, which is how it looks while it is at it, and what he has in his mouth on the way home. */
  did: FriendDid;
}

export const HELPER_HOME = -0.27;

export const readFriend = (x: unknown): FriendId => FRIEND_ORDER.find((k) => k === x) ?? "fern";
/**
 * The nights somebody else may come along on in Fern's place: those she may do a trick on, so none where everybody has to
 * set out level. Only she knows the way through the henhouse to its other side.
 */
export const takesFriend = (level: Level): boolean => takesTrick(level) && !level.ends;

export const newFriend = (id: Friend["id"]): Friend => ({ id, row: 2, at: 2, x: HELPER_HOME, doing: "home", t: 0, rest: 0, prey: 0, to: 2, n: 0, did: "" });

/** Has somebody come along tonight, with whatever Fern is to do if it is her. It is for before the night begins. */
export function bringFriend(g: Game, id: FriendId, trick?: TrickId | null) {
  if (!takesFriend(g.level)) return;
  if (id === "fern") {
    delete g.friend;
    g.dog ??= newDog();
    if (trick) g.dog.trick = trick;
    else delete g.dog.trick;
    return;
  }
  delete g.dog;
  if (g.friend?.id !== id) g.friend = newFriend(id);
}
/** Who that is, or null on a night with nobody. */
export const whoHelps = (g: Game): FriendId | null => (g.friend ? g.friend.id : g.dog ? "fern" : null);

// ---- Who minds whom ----

/** Whether a raider is up to something she would honk at: under the grass or over it, in a coat, in the snow or under water, or about to slip into another lane. */
export const isSneaking = (g: Game, r: Raider): boolean =>
  r.hp > 0 && !r.fled && !r.fleeing && !isBig(r) && !isStubborn(r) && (
    r.under || r.flying || r.kind === "coat" || r.kind === "slink" || (r.mark === "sneaky" && !r.spent) || isHidden(g, r)
      || ((r.kind === "otter" || r.kind === "newt") && (isWater(g.level, r.row) || isFlooded(g, r.row))));

const nearest = (rs: Raider[]) => rs.reduce<Raider | null>((a, b) => (!a || b.x < a.x ? b : a), null);
const near = (a: number, b: number) => Math.abs(a - b) <= 1;

/** Whoever she would honk at from a lane, or failing that hiss at. */
export const honksAt = (g: Game, row: number) => nearest(g.raiders.filter((r) => near(r.row, row) && r.x <= GOOSE.reach && isSneaking(g, r)));
export const hissesAt = (g: Game, row: number) => nearest(g.raiders.filter((r) => r.row === row && r.x <= GOOSE.near && mindsDog(r)));

/** What he would hunt from a lane, and whoever he would trip up in one if he were called there. */
export const hunts = (g: Game, row: number) => nearest(g.raiders.filter((r) => near(r.row, row) && r.x <= CAT.reach && CAT_HUNTS.includes(r.kind) && mindsDog(r)));
export const trips = (g: Game, row: number) =>
  nearest(g.raiders.filter((r) => r.row === row && r.x <= CAT.reach && mindsDog(r) && (CAT_HUNTS.includes(r.kind) || RAIDERS[r.kind].give > LIGHT)));

/** Whether the next he catches is one he carries off. */
export const carriesNext = (f: Friend) => f.n % CAT.every === CAT.every - 1;
/** How long this one rests at most just now, for the clock that shows it. */
export const friendRest = (f: Friend) => sec(f.id === "goose" ? GOOSE.honked : CAT.sleep);

// ---- Sending one ----

/** Why it cannot be sent to a lane, or "" when it can. "there" is that it is there already, with nothing to do. */
export function whyNotFriend(g: Game, row: number): "" | "over" | "off" | "out" | "rest" | "there" {
  const f = g.friend;
  if (!f || g.status !== "playing") return "over";
  if (!Number.isInteger(row) || row < 0 || row >= rowsOf(g.level)) return "off";
  if (f.id === "goose") return row === f.row && !cowFor(g, row) ? "there" : "";
  if (f.doing !== "home" && f.doing !== "stalk") return "out";
  if (f.rest > 0) return "rest";
  return row === f.row && !trips(g, row) ? "there" : "";
}

/** Whoever is along tonight that a cow goes home for, if anybody is. */
export const shooer = (g: Game): string => (g.friend?.id === "goose" ? FRIENDS.goose.name : g.dog ? FRIENDS.fern.name : "");

/** Whether whoever is helping could be sent somewhere now. */
export const friendReady = (g: Game) => {
  const f = g.friend;
  return !!f && g.status === "playing" && (f.id === "goose" || ((f.doing === "home" || f.doing === "stalk") && f.rest <= 0));
};

function sendFriend(g: Game, row: number): boolean {
  if (whyNotFriend(g, row)) return false;
  const f = g.friend!;
  f.row = f.to = row;
  g.events.push({ type: "friendGo", row, id: f.id });
  // A cow goes home for a goose who has been sent to see to it, as for a dog. A cat has never moved a cow in his life.
  if (f.id === "goose" && cowFor(g, row)) moveCow(g);
  if (f.id === "cat") {
    const r = trips(g, row);
    Object.assign(f, { prey: r?.id ?? 0, doing: r ? "out" : "home", t: 0 });
  }
  return true;
}

/** Sends whoever is helping tonight down a lane, or to it. */
export const sendHelper = (g: Game, row: number): boolean => (g.friend ? sendFriend(g, row) : sendDog(g, row));
/** Whether whoever is helping tonight, Fern or anyone else, can be taken in hand. */
export const helperReady = (g: Game) => (g.friend ? friendReady(g) : dogReady(g));
export const whyNotHelper = (g: Game, row: number) => (g.friend ? whyNotFriend(g, row) : whyNotDog(g, row));

// ---- A tick of each ----

/** Along the henhouse towards a lane. Returns whether it is there. */
function goAlong(f: Friend, row: number, pace: number): boolean {
  const left = row - f.at;
  const step = pace / HZ;
  f.at = Math.abs(left) <= step ? row : f.at + Math.sign(left) * step;
  return f.at === row;
}

/** What is left of a shove for somebody who has heard as much as this one has. Crows, barks, honks and hisses are all the same sort of noise. */
const gives = (r: Raider) => RAIDERS[r.kind].give * Math.pow(USED_TO, r.heard++);

function gooseStep(g: Game, f: Friend) {
  if (f.t > 0) f.t--;
  if (f.rest > 0 && --f.rest === 0) g.events.push({ type: "friendUp", row: f.row, id: f.id });
  if (!goAlong(f, f.row, GOOSE.along) || f.rest > 0) return;
  const sneak = honksAt(g, f.row);
  const r = sneak ?? hissesAt(g, f.row);
  if (!r) return;
  const { shove, hold } = sneak ? GOOSE.honk : GOOSE.hiss;
  Object.assign(f, { t: GOOSE.shows, rest: sec(sneak ? GOOSE.honked : GOOSE.hissed), to: r.row, n: f.n + (sneak ? 1 : 0), did: sneak ? "honk" : "hiss" });
  g.events.push({ type: sneak ? "honk" : "gooseHiss", row: f.row, x: r.x, to: r.row });
  // A magpie wants no more to do with it, as with a crow.
  if (r.kind === "magpie") return void (r.fleeing = true);
  wake(g, r, shove, hold, gives(r));
  if (!sneak) return;
  // It has been seen, and there is no slipping off anywhere after that.
  if (r.mark === "sneaky") r.spent = true;
  if (r.kind === "stoat") r.shift = sec(STOAT.seen);
}

/** He has got to whoever it was. */
function pounce(g: Game, f: Friend, r: Raider) {
  const small = CAT_HUNTS.includes(r.kind);
  const off = small && carriesNext(f);
  const did = off ? "off" : small ? "over" : "feet";
  Object.assign(f, { doing: "act", t: CAT.pounce, rest: sec(CAT.sleep), n: f.n + (small ? 1 : 0), did });
  g.events.push({ type: "pounce", row: r.row, x: r.x, how: did });
  // All of it, a pair of rats and whatever is inside a pair of rats.
  if (off) return void hurt(g, r, 1e6, true);
  if (small) hurt(g, r, CAT.dmg, true);
  wake(g, r, small ? CAT.shove : 0, small ? CAT.pin : CAT.trip, gives(r));
}

function catStep(g: Game, f: Friend) {
  switch (f.doing) {
    case "home": {
      const there = goAlong(f, f.row, CAT.along);
      if (f.rest > 0) {
        if (--f.rest === 0) g.events.push({ type: "friendUp", row: f.row, id: f.id });
        return;
      }
      const r = there ? hunts(g, f.row) : null;
      if (r) Object.assign(f, { doing: "stalk", t: CAT.stalk, prey: r.id, to: r.row });
      return;
    }
    case "stalk":
      if (--f.t <= 0) f.doing = "out";
      return;
    case "act":
      if (--f.t <= 0) f.doing = "back";
      return;
    case "back":
      f.prey = 0;
      f.x = Math.max(HELPER_HOME, f.x - CAT.trot / HZ);
      if (f.x <= HELPER_HOME && goAlong(f, f.row, CAT.along)) f.doing = "home";
      return;
  }
  const r = g.raiders.find((o) => o.id === f.prey && mindsDog(o));
  if (!r || r.x > CAT.reach + 1) {
    // Gone before he got there, which he takes to be what he meant all along.
    Object.assign(f, { doing: "back", rest: sec(CAT.brief), did: "" });
    return;
  }
  // It may have changed lanes since, and he goes after it from wherever he is.
  f.to = r.row;
  if (!goAlong(f, r.row, CAT.along)) return;
  f.x = Math.max(f.x, Math.min(r.x - CAT.stop, f.x + CAT.run / HZ));
  if (f.x >= r.x - CAT.stop) pounce(g, f, r);
}

/** Once a tick, when Fern would have had her turn. */
export function friendStep(g: Game) {
  const f = g.friend!;
  if (f.id === "goose") gooseStep(g, f);
  else catStep(g, f);
}
