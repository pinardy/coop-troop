import type { Who } from "../../game";
import { store, stored } from "../save/store";

// Getting an invite or a reply out of the address and to where it is wanted. A phone's camera opens a link in a
// tab of its own, but a reply is for the tab that made the invite, so the new tab passes it on: by a channel
// between the tabs, and by leaving it in storage, for a browser without the one or a tab that was asleep.

const CHANNEL = "coop-troop/link";
const KEY = "coop-troop/reply";
/** A reply that has lain about for longer than this is to an invite nobody is waiting on. */
const STALE = 10 * 60 * 1000;

type Note = { k: "reply"; code: string } | { k: "taken"; code: string } | { k: "moved"; seed: number; seat: Who };

/** The code in the address, if a link with one was opened. */
export const inAddress = (what: "join" | "reply" | "yard"): string => (location.hash.startsWith(`#${what}=`) ? location.hash.slice(what.length + 2) : "");

/** Takes it out as well, so that a reload does not try it again. */
export function fromAddress(what: "join" | "reply" | "yard"): string {
  const code = inAddress(what);
  if (code) history.replaceState(null, "", location.pathname + location.search);
  return code;
}

/** The reply that was left in storage, if it is a fresh one. */
function left(): string {
  try {
    const kept = JSON.parse(stored(KEY) ?? "null") as { code?: unknown; at?: unknown } | null;
    return kept && typeof kept.code === "string" && typeof kept.at === "number" && Math.abs(Date.now() - kept.at) < STALE ? kept.code : "";
  } catch {
    return "";
  }
}

/** A line to the other tabs, or one that does nothing where there is no such thing. */
function tabs(hear: (n: Note) => void): { say(n: Note): void; close(): void } {
  try {
    const c = new BroadcastChannel(CHANNEL);
    c.onmessage = (e) => e.data && typeof e.data === "object" && hear(e.data as Note);
    return { say: (n) => c.postMessage(n), close: () => c.close() };
  } catch {
    return { say: () => {}, close: () => {} };
  }
}

/** In the tab the camera opened: passes a reply on until some other tab says it has it. Returns a function that gives up asking, though the reply stays where a tab that wakes up will find it. */
export function passOn(code: string, onTaken: () => void): () => void {
  let done = false;
  const taken = () => {
    if (done) return;
    stop();
    onTaken();
  };
  const line = tabs((n) => n.k === "taken" && n.code === code && taken());
  // Whoever takes it clears it away.
  const onStorage = (e: StorageEvent) => e.key === KEY && e.newValue === null && taken();
  window.addEventListener("storage", onStorage);
  const say = () => line.say({ k: "reply", code });
  const timer = window.setInterval(say, 1000);
  const stop = () => {
    done = true;
    window.clearInterval(timer);
    window.removeEventListener("storage", onStorage);
    line.close();
  };
  store(KEY, JSON.stringify({ code, at: Date.now() }));
  say();
  return stop;
}

/** In the tab that is waiting: `take` is offered each reply that turns up, and says whether it was the one. */
export function awaitReply(take: (code: string) => Promise<boolean>): () => void {
  let turn = Promise.resolve();
  const offer = (code: string) => {
    if (!code) return;
    // One at a time, since the same one comes by both ways.
    turn = turn.then(async () => {
      if (!(await take(code).catch(() => false))) return;
      if (left() === code) store(KEY, null);
      line.say({ k: "taken", code });
    });
  };
  const line = tabs((n) => n.k === "reply" && typeof n.code === "string" && offer(n.code));
  const look = () => !document.hidden && offer(left());
  const onStorage = (e: StorageEvent) => e.key === KEY && offer(left());
  window.addEventListener("storage", onStorage);
  window.addEventListener("focus", look);
  window.addEventListener("pageshow", look);
  document.addEventListener("visibilitychange", look);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("focus", look);
    window.removeEventListener("pageshow", look);
    document.removeEventListener("visibilitychange", look);
    line.close();
  };
}

/** Tells the other tabs that a night is being carried on with in this one, so that an old one of the same player's can let it go. */
export function sayMoved(seed: number, seat: Who) {
  const line = tabs(() => {});
  line.say({ k: "moved", seed, seat });
  window.setTimeout(() => line.close(), 500);
}
export function onMoved(hear: (seed: number, seat: Who) => void): () => void {
  return tabs((n) => n.k === "moved" && hear(n.seed, n.seat)).close;
}

/** A night a device has kept from before the link went: which, and the seat it was played from. */
export interface Has {
  seed: number;
  seat: Who;
}
/** Whose night to carry on with, once two devices are linked: this one's, the other's, or neither. Both work it out for themselves and must agree. `asked` is whether this device made the invite. */
export function whoseNight(mine: Has | null, theirs: Has | null, asked: boolean): "mine" | "theirs" | "" {
  if (!mine || !theirs) return mine ? "mine" : theirs ? "theirs" : "";
  // The same night, and both still have it: the host's is the one that counts.
  if (mine.seed === theirs.seed && mine.seat !== theirs.seat) return mine.seat === 0 ? "mine" : "theirs";
  return asked ? "mine" : "theirs";
}
