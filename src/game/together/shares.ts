import type { Game, Who } from "../core/types";
import { sallyOf } from "../nights/siege";
import type { Act } from "./pair";

// Who saw to what. On a night with something to do besides hold the lanes either of the two may do it, so it is counted
// as it is done, for the sheet at the end to say whose hand was on the oil can. It changes nothing in the yard.

export type ShareId = "oil" | "basket" | "post" | "bar" | "sally" | "wheel";
/** In the order they are told. */
export const SHARE_ORDER: readonly ShareId[] = ["oil", "basket", "post", "bar", "sally", "wheel"];
/** How often each of the two has done each, the host first. What nobody has done is not there. */
export type Shares = Partial<Record<ShareId, [number, number]>>;

const isShare = (k: Act["k"]): k is ShareId => (SHARE_ORDER as readonly string[]).includes(k);

/** Puts something that has just been done down to whoever did it. Calling a chicken back from a den is not sending her. */
export function noteShare(g: Game, a: Act, who: Who) {
  if (!g.team || !isShare(a.k) || (a.k === "sally" && sallyOf(g, a.id)?.doing !== "out")) return;
  (((g.team.did ??= {})[a.k] ??= [0, 0]))[who]++;
}

/** The chickens each of the two has called out, the host's first. */
export function calledBy(g: Game): [number, number] {
  const sum = (of: Partial<Record<string, number>> = {}) => Object.values(of).reduce<number>((n, x) => n + (x ?? 0), 0);
  const guest = sum(g.tally.guest);
  return [sum(g.tally.calls) - guest, guest];
}
