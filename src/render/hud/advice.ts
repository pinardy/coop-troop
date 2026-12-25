import type { FlockId, Raider, RaiderId } from "../../game/core/types";
import { FLOCK } from "../../game/birds/flock";
import { TOOLS } from "../../game/nights/tools";
import { LATER, halfLines } from "./halfadvice";

// What to do about each raider, and who is good for it. The panel in the yard says it of one that has been tapped, and
// the sheet before a night of one that is still to come, so it is kept apart from the drawing of either.

/** A line about a raider, and the birds it is about. Without any of those in hand it is not worth saying. */
export type Tip = [line: string, ...needs: FlockId[]];

const DEAL: Record<RaiderId, readonly Tip[]> = {
  fox: [["Anything that throws will see it off."], ["Nine of Henrietta's eggs do it.", "henrietta"]],
  bucket: [
    ["The eggs have to break the bucket first."], ["Ziggy's quills go straight through it.", "ziggy"],
    ["Maggie pulls it off, from the next lane too.", "maggie"], ["Tom can hold it while they do.", "tom"], ["It wants two throwers in the lane."],
  ],
  weasel: [["Twice as quick as a fox, half as tough."], ["Tom stops it while the eggs land.", "tom"], ["Honey takes half its pace.", "clover"], ["Dolly has it over to a lane that can hit it.", "dolly"]],
  magpie: [["After corn. Pick yours up before it does."], ["Rusty's crow sends it home.", "rusty"], ["One of Dot's clods sends it home.", "dot"], ["Olive can hit one that is down behind her.", "olive"]],
  hawk: [
    ["Flies over one chicken and lands behind her."], ["It cannot fly over Tom.", "tom"], ["Rusty's crow brings it down.", "rusty"],
    ["One of Dot's clods brings it down.", "dot"], ["Olive throws back at one that has gone over her.", "olive"], ["Beside Flo, whoever it lands on can put up with it.", "flo"],
    ["Keep a second thrower well back."],
  ],
  badger: [
    ["Slow, tough, and bites hard."], ["A Pepper is usually enough by herself.", "pepper"], ["A Shelly in its way goes off under it.", "shelly"],
    ["Dolly has it over to your best lane.", "dolly"], ["It wants three throwers in the lane."],
  ],
  mole: [
    ["Nothing thrown can reach it down there."], ["Rusty's crow brings it up early.", "rusty"],
    ["It comes up in the second square. Leave a Shelly there.", "shelly"], ["Duke's boots reach it.", "duke"], ["Olive throws back at it once it is up.", "olive"],
    ["Beside Flo, whoever it comes up on can put up with it.", "flo"], ["It comes up in the second square."],
  ],
  wolf: [
    ["Honey and crowing only half work on it."], ["Pepper takes a third of it at a go.", "pepper"], ["A Shelly in its way goes off under it.", "shelly"],
    ["Dolly has it over to your best lane.", "dolly"], ["It wants everything you have in the lane."],
  ],
  coat: [
    ["Two pairs of rats in one coat, and two in each pair."], ["A Pepper gets the lot at once.", "pepper"],
    ["A Shelly in its way goes off under it.", "shelly"], ["Ziggy's quills go through them all.", "ziggy"], ["It wants two throwers in the lane."],
  ],
  rats: [["Two of them. See it off and there are two rats."], ["Ziggy's quills go through both.", "ziggy"], ["Tom holds them while the eggs land.", "tom"]],
  rat: [["Quick, and two eggs see it off."]],
  hedgehog: [
    ["Patches up every raider near it, but not itself."], ["Ziggy's quills go through to it.", "ziggy"], ["Duke's boots land on it.", "duke"],
    ["Dizzy from Rusty's crow, it can do nothing.", "rusty"], ["Pepper gets it and those round it.", "pepper"],
    ["See off whoever is in front, and it is next."],
  ],
  newt: [
    ["Mends as soon as it is let alone."], ["Pip's two eggs keep it busy.", "pip"], ["A Pepper gets it in one.", "pepper"],
    ["A Shelly in its way goes off under it.", "shelly"], ["Two throwers in the lane keep it busy."],
  ],
  stoat: [
    ["Hard to see on snow until it is close, or hit."], ["Dot's lantern shows it up.", "dot"], ["A Tom out in front spots it for the lane.", "tom"],
    ["A chicken out in front spots it for the lane."],
  ],
  sledge: [
    ["Quick once it is going. Three foxes fall off it."], ["A Pepper gets it and all three.", "pepper"],
    ["A Shelly in its way goes off under it.", "shelly"], ["Tom stops it dead.", "tom"], ["Any chicken in its way stops it dead."],
  ],
  raccoon: [["Carries off the first thing it can lift."], ["It cannot lift Tom.", "tom"], ["Rusty's crow makes it drop what it has.", "rusty"], ["See it off and it drops what it has."]],
  reynard: [
    ["Makes for the lane that throws least."], ["Tom stops his dash.", "tom"], ["Rusty's crow spoils his crouch.", "rusty"],
    ["Honey makes his dash a short one.", "clover"], ["Fidget can run over to meet him.", "fidget"], ["A bale only knocks him back."],
  ],
  bruin: [["Swats chickens flat, and changes lane."], ["A bale only knocks him back, so keep throwing."], ["Fidget can follow him from lane to lane.", "fidget"]],
  boreas: [
    ["Howls to hurry the rest, and to call for more."], ["Tom in front of him cuts it short.", "tom"], ["Rusty's crow spoils it.", "rusty"],
    ["A Pepper while his head goes back spoils it.", "pepper"], ["Hit him hard while his head goes back."],
  ],
  // He never comes the same way for long, so what to do goes by his plan: see SLY.
  slink: [["He has a plan. He always has."]],
  tusker: [
    ["Paws the ground, then charges down his lane."], ["Run into Tom, he reels. Hit him then.", "tom"],
    ["Honey trips him up. Hit him then.", "clover"], ["Rusty's crow puts him off for a moment.", "rusty"],
    ["Run into a fence or mud, he reels. Hit him then."],
  ],
  otter: [
    ["Dives in water, and throws go over it."], ["Puddles's stones skim along and hit it.", "puddles"], ["With honey on it, it cannot dive.", "clover"],
    ["Near Tom it has to come up.", "tom"], ["Near any chicken it has to come up."],
  ],
  toad: [
    ["Hops over the first chicken. Throws go under it."], ["With honey on its feet it cannot hop.", "clover"], ["It cannot clear Tom.", "tom"],
    ["Rusty's crow knocks it out of the air.", "rusty"], ["Keep a second thrower well back."],
  ],
  stilts: [
    ["Stops, draws her neck back, and stabs one square."], ["On Tom her beak sticks. Hit her then.", "tom"], ["Rusty's crow spoils it.", "rusty"],
    ["Shoo whoever is on it, and her beak sticks."],
  ],
  lizard: [
    ["Quick in the sun, and hardly moves in the shade."], ["Ziggy's quills get it tail and all.", "ziggy"], ["A Pepper gets it tail and all.", "pepper"],
    ["A Shelly in its way gets it tail and all.", "shelly"], ["Tom stops it while the eggs land.", "tom"], ["Honey takes half its pace.", "clover"],
    ["The first time it is beaten, it only drops its tail."],
  ],
  goat: [
    ["Butts the first chicken back a square."], ["Butting Tom, it sees stars. Hit it then.", "tom"], ["A Pepper gets it on the way.", "pepper"],
    ["Somebody right behind her keeps her where she is."],
  ],
  percival: [
    ["Opens his tail, and nobody in his lane can throw."], ["Rusty's crow shuts it.", "rusty"], ["A Pepper then does half as much again.", "pepper"],
    ["Duke's boots get him from the next lane.", "duke"], ["Beside Dolly he soon gives up.", "dolly"], ["Hit him hard while it is going up."],
  ],
};

/** What Stilts is getting ready for. */
const DOING = { stab: "She means the marked square.", fly: "She is off to the next lane.", call: "She is calling the river up." } as const;

/** One or two lines on what to do about a raider, as it is just now, with the cards there are. */
export function dealWith(r: Pick<Raider, "kind" | "under" | "flying" | "fleeing" | "loot" | "haul" | "leapt" | "wade" | "windup" | "shift" | "half">, hand: readonly FlockId[]): string[] {
  if (r.kind === "magpie" && r.fleeing) return [r.loot > 0 ? "It has your corn. Knock it down to get it back." : "On its way home with nothing."];
  if (r.kind === "raccoon" && r.fleeing)
    return r.haul
      ? [
        `It has ${r.haul.tool ? `your ${TOOLS[r.haul.tool.kind].name.toLowerCase()}` : FLOCK[r.haul.bird!.kind].name}. See it off before it gets away.`,
        ...(hand.includes("rusty") ? ["Rusty's crow makes it drop what it has."] : []),
      ]
      : ["On its way home with nothing."];
  if (r.kind === "mole" && !r.under) return ["Up, and behind your throwers.", hand.includes("olive") ? "An Olive in the lane is facing the right way for it." : hand.includes("tom") ? "Tom in the first square holds it up." : "A thrower in the first square can still hit it."];
  if (r.kind === "hawk" && !r.flying) return ["Down on the grass, and no tougher than a fox.", ...(hand.includes("olive") ? ["Olive throws back at it, if it is behind her."] : [])];
  if (r.kind === "toad" && r.leapt && !hand.includes("clover")) return ["It has done its leap, and now has to eat its way through."];
  if (r.wade && r.shift > 0) return ["Her beak is stuck fast.", "Everything does half as much again to her."];
  if (r.wade && r.windup > 0) {
    const crow = hand.includes("rusty") ? "Rusty's crow spoils it." : "A crow would spoil it.";
    if (r.wade.does === "stab" && (r.half?.to ?? -1) >= 0)
      return ["She means square 1, or 2 if 1 is empty.", hand.includes("tom") ? "If she stabs Tom, or nobody, her beak sticks." : "Shoo whoever is on both, and her beak sticks."];
    return [DOING[r.wade.does], r.wade.does === "stab" ? "Shoo whoever is on it, and her beak sticks." : crow];
  }
  if (r.kind === "lizard" && r.shift > 0) return ["Its tail is off, and it has no other.", "Three eggs will do it."];
  if (r.kind === "percival" && (r.windup > 0 || r.shift > 0)) {
    const has = (k: FlockId) => hand.includes(k);
    const three = r.half ? "three lanes" : "his lane";
    if (r.windup > 0) return [`Nobody in ${three} will be able to look at him.`, has("rusty") ? "Rusty's crow puts him off." : "Hit him hard before it is open and he gives up."];
    return [
      `Nobody in ${three} can throw. Hits do half as much again.`,
      has("rusty") ? "Rusty's crow shuts it." : has("pepper") ? "Pepper does not have to look."
        : has("shelly") ? "Shelly does not have to look." : has("duke") && !r.half ? "Duke can reach him from the next lane." : "Powers and golden cobs still work.",
    ];
  }
  const turned = halfLines(r, hand);
  if (turned) return turned;
  const [first, ...rest] = DEAL[r.kind];
  const next = rest.find(([, ...needs]) => needs.some((k) => hand.includes(k))) ?? rest.find((t) => t.length === 1);
  return next ? [first[0], next[0]] : [first[0]];
}

/** What to do about whoever has the egg basket: see nights/basket.ts. */
export const thiefLines = (hand: readonly FlockId[]): string[] =>
  ["It has the egg basket. Knock it down before it gets to the hedge.", hand.includes("rusty") ? "Rusty's crow makes it drop the basket." : "Then tap the basket to send it home."];

/** A raider as it sets out, before anything has been done to it. */
const settingOut = (kind: RaiderId) => ({ kind, under: kind === "mole", flying: kind === "hawk" || kind === "magpie", fleeing: false, loot: 0, windup: 0, shift: 0 });

/** Whoever of these is worth having against it, the best of them first. */
export const goodAgainst = (kind: RaiderId, hand: readonly FlockId[]): FlockId[] =>
  [...new Set(DEAL[kind].flatMap(([, ...needs]) => needs))].filter((k) => hand.includes(k));

/**
 * What there is to say of one that has not come yet: the lines, whoever is good against it, and those of them that the lines leave out.
 * `halfway` is whether a boss has more to it tonight once it is half beaten.
 */
export function adviceOn(kind: RaiderId, hand: readonly FlockId[], halfway = false) {
  const later = halfway && LATER[kind];
  const lines = [...dealWith(settingOut(kind), hand), ...(later ? [later] : [])];
  const good = goodAgainst(kind, hand);
  return { lines, good, also: good.filter((k) => !lines.some((l) => l.includes(FLOCK[k].name))) };
}
