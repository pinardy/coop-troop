import type { Game, Level } from "../core/types";

// Who comes along to help. It was only ever Fern, who has a file of her own: see dog.ts. The others take her place.

export type FriendId = "fern" | "goose" | "cat";
export const FRIEND_ORDER: readonly FriendId[] = ["fern", "goose", "cat"];

export interface Friend {
  id: Exclude<FriendId, "fern">;
}

export const readFriend = (x: unknown): FriendId => FRIEND_ORDER.find((k) => k === x) ?? "fern";
/** The nights somebody else may come along on in Fern's place. */
export const takesFriend = (_level: Level): boolean => false;

/** Once a tick, when Fern would have had her turn. */
export function friendStep(_g: Game) {}
