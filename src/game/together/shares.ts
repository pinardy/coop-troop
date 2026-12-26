import type { Game, Who } from "../core/types";
import { sallyOf } from "../nights/siege";
import type { Act } from "./pair";

// Who saw to what. On a night with something to do besides hold the lanes either of the two may do it, so it is counted
// as it is done, for the sheet at the end to say whose hand was on the oil can. It changes nothing in the yard.

/** A treat is whatever a night by the calendar has lying on the grass to be tapped. */
export type ShareId = "oil" | "basket" | "post" | "bar" | "sally" | "wheel" | "treat";
/** In the order they are told. */
export const SHARE_ORDER: readonly ShareId[] = ["oil", "basket", "post", "bar", "sally", "wheel", "treat"];
/** How often each of the two has done each, the host first. What nobody has done is not there. */
export type Shares = Partial<Record<ShareId, [number, number]>>;

const isShare = (k: Act["k"]): k is Exclude<ShareId, "treat"> => (SHARE_ORDER as readonly string[]).includes(k);

const add = (g: Game, k: ShareId, who: Who, n: number) => void (((g.team!.did ??= {})[k] ??= [0, 0])[who] += n);

/** Puts something that has just been done down to whoever did it. Calling a chicken back from a den is not sending her. */
export function noteShare(g: Game, a: Act, who: Who, treats = 0) {
  // The day's treats are got by a tap like any other, so it goes by how many there were in it.
  if (g.team && a.k === "corn" && treats > 0) return add(g, "treat", who, treats);
  if (!g.team || !isShare(a.k) || (a.k === "sally" && sallyOf(g, a.id)?.doing !== "out")) return;
  add(g, a.k, who, 1);
}

/** The chickens each of the two has called out, the host's first. */
export function calledBy(g: Game): [number, number] {
  const sum = (of: Partial<Record<string, number>> = {}) => Object.values(of).reduce<number>((n, x) => n + (x ?? 0), 0);
  const guest = sum(g.tally.guest);
  return [sum(g.tally.calls) - guest, guest];
}
