import type { RaiderDef, RaiderId } from "../core/types";

// What comes over the fence at night.

export const RAIDERS: Record<RaiderId, RaiderDef> = {
  fox: {
    id: "fox", name: "Fox", blurb: "Low, patient, and after the eggs. Nine of Henrietta's eggs put one off.",
    hp: 180, armor: 0, speed: 0.22, bite: 12, biteEvery: 0.5, weight: 1, give: 1,
  },
  bucket: {
    id: "bucket", name: "Bucket fox", blurb: "A fox that found a bucket. The bucket takes a lot of eggs before the fox takes any. Quills ignore it.",
    hp: 180, armor: 300, speed: 0.22, bite: 12, biteEvery: 0.5, weight: 2.6, give: 1,
  },
  weasel: {
    id: "weasel", name: "Weasel", blurb: "Twice as quick as a fox and half as tough. Arrives before you are ready.",
    hp: 90, armor: 0, speed: 0.5, bite: 9, biteEvery: 0.4, weight: 1.2, give: 1,
  },
  magpie: {
    id: "magpie", name: "Magpie",
    blurb: "After corn, not eggs. Takes a piece off the grass, or out of your store if there is none lying about. Knock it down on its way out and it drops what it took.",
    hp: 60, armor: 0, speed: 0.55, bite: 0, biteEvery: 1, weight: 1.3, give: 1,
  },
  hawk: {
    id: "hawk", name: "Hawk", blurb: "Flies over the first chicken in its lane and comes down behind her. Tom is too tall to clear, and Rusty's crow grounds it.",
    hp: 130, armor: 0, speed: 0.24, bite: 14, biteEvery: 0.5, weight: 2, give: 1,
  },
  badger: {
    id: "badger", name: "Badger", blurb: "Slow, heavy, and bites hard. Takes four foxes' worth of eggs.",
    hp: 800, armor: 0, speed: 0.15, bite: 20, biteEvery: 0.5, weight: 4.5, give: 0.6,
  },
  mole: {
    id: "mole", name: "Mole",
    blurb: "Tunnels under the whole yard and comes up two squares from the henhouse, behind your throwers. Rusty's crow brings it up early, and anything that shakes the ground reaches it.",
    hp: 150, armor: 0, speed: 0.2, bite: 12, biteEvery: 0.5, weight: 2.2, give: 1,
  },
  wolf: {
    id: "wolf", name: "Wolf", blurb: "Comes last, when the yard is already busy. Honey and crowing only half work on it.",
    hp: 2600, armor: 0, speed: 0.13, bite: 45, biteEvery: 0.5, weight: 13, give: 0.4,
  },
  coat: {
    id: "coat", name: "Coatful of rats",
    blurb: "Nobody that tall is that shape. See the coat off and two pairs of rats fall out of it, and each pair comes apart into two, quicker every time. A Pepper or a Shelly gets the lot at once.",
    hp: 260, armor: 0, speed: 0.2, bite: 14, biteEvery: 0.5, weight: 3.4, give: 1,
  },
  rats: {
    id: "rats", name: "Pair of rats", blurb: "One up on the other's shoulders, out of the same coat. There are two of them, so see them off twice.",
    hp: 100, armor: 0, speed: 0.28, bite: 10, biteEvery: 0.5, weight: 1.2, give: 1,
  },
  rat: {
    id: "rat", name: "Rat", blurb: "The last of the coat. Quick, and two eggs see it off.",
    hp: 40, armor: 0, speed: 0.4, bite: 8, biteEvery: 0.4, weight: 0.4, give: 1,
  },
  hedgehog: {
    id: "hedgehog", name: "Hedgehog",
    blurb: "Hangs back with a satchel of dock leaves and patches up every raider round it, but never itself. Ziggy's quills go through to it, Duke's boots land on it, and it cannot do a thing while it is dizzy from a crow.",
    hp: 240, armor: 0, speed: 0.19, bite: 8, biteEvery: 0.5, weight: 2, give: 1,
  },
  newt: {
    id: "newt", name: "Great newt", blurb: "Grows back whatever it loses, tail and all, as soon as it is let alone for a moment. Two throwers in the lane hardly give it one.",
    hp: 480, armor: 0, speed: 0.17, bite: 14, biteEvery: 0.5, weight: 3, give: 0.8,
  },
  stoat: {
    id: "stoat", name: "Stoat",
    blurb: "Quick, and in its white coat. Against the snow no chicken can pick it out to throw at until it is close or something has hit it, so look for two eyes, a black tail tip and a line of footprints. One chicken well out in front spots it for her whole lane, and so does Dot's lantern.",
    hp: 110, armor: 0, speed: 0.42, bite: 10, biteEvery: 0.4, weight: 1.8, give: 1,
  },
  sledge: {
    id: "sledge", name: "Sledge of foxes",
    blurb: "Three foxes on one sledge. It takes a while to get going and then nothing on foot can catch it, least of all on ice. The first chicken in the way stops it dead. Break it and three foxes roll off, into the lanes either side as well, all near enough for one Pepper.",
    hp: 320, armor: 0, speed: 0.42, bite: 18, biteEvery: 0.5, weight: 5.2, give: 0.7,
  },
  raccoon: {
    id: "raccoon", name: "Raccoon",
    blurb: "Takes the first thing it can lift, be it a chicken or a tool, and carries it off the way it came. It will go a lane out of its way for a tool, and no fence fools it. See it off, or have Rusty crow at it, and it puts down what it has. Tom is too heavy.",
    hp: 300, armor: 0, speed: 0.38, bite: 10, biteEvery: 0.5, weight: 2.4, give: 1,
  },
  reynard: {
    id: "reynard", name: "Reynard",
    blurb: "The oldest fox in the valley. Crouches, then dashes, or slips into the next lane if less is thrown down it. Tom stops a dash, Rusty's crow spoils the crouch, and honey makes the dash a short one. Calls in two weasels at half health. On his own night he then shams dead as well, to mend: put somebody down beside him and he is found out.",
    hp: 3300, armor: 0, speed: 0.16, bite: 30, biteEvery: 0.5, weight: 0, give: 0.4,
  },
  bruin: {
    id: "bruin", name: "Bruin", blurb: "The bear. Swats chickens flat, changes lane when he likes, and roars for more foxes. A bale only knocks him back. On his own night, once half beaten, he goes after any corn left lying, and it is easy to hit him while he eats.",
    hp: 8000, armor: 0, speed: 0.09, bite: 999, biteEvery: 1, weight: 0, give: 0.25,
  },
  boreas: {
    id: "boreas", name: "Boreas",
    blurb: "The white wolf, and the winter comes with him. Every so often he stops, puts his head back and howls: whoever is near him runs, and more come over the fence. Rusty's crow spoils it, so does a Pepper while his head is going back, and a Tom in front of him cuts it short. On his own night, once half beaten, it is the cold he howls for.",
    hp: 9000, armor: 0, speed: 0.115, bite: 80, biteEvery: 0.5, weight: 0, give: 0.3,
  },
  tusker: {
    id: "tusker", name: "Tusker",
    blurb: "The wild boar. He paws the ground, then charges, and the first chicken in his way goes back a square, or under him if there is nowhere to go. Run him into Tom, a fence or mud and he reels, and everything does more to him until he has got over it. Honey trips him up, and Rusty's crow puts him off. On his own night, once half beaten, he rolls in mud, and eggs do half until it is off him.",
    hp: 9500, armor: 0, speed: 0.115, bite: 60, biteEvery: 0.5, weight: 0, give: 0.3,
  },
  slink: {
    id: "slink", name: "Slink", blurb: "The fox in the red scarf. He has been watching, and he never comes without a plan.",
    hp: 1600, armor: 0, speed: 0.24, bite: 16, biteEvery: 0.5, weight: 7, give: 0.7,
  },
  otter: {
    id: "otter", name: "Otter",
    blurb: "On grass it is in no hurry. In water it goes twice as quick with its head under, and most of what is thrown goes over it, all but Puddles's stones. It comes up when it is hit, near a chicken, or with honey on it. With water in the lane beside it, it slips across.",
    hp: 220, armor: 0, speed: 0.2, bite: 11, biteEvery: 0.45, weight: 2, give: 1,
  },
  toad: {
    id: "toad", name: "Toad",
    blurb: "Sits, crouches, and hops. While it is up, what is thrown goes under it. It clears fences, mud and a dug-in Shelly, and the first chicken it comes to, but not Tom. With honey on its feet it cannot hop at all, and Rusty's crow knocks it out of the air.",
    hp: 420, armor: 0, speed: 0.19, bite: 16, biteEvery: 0.5, weight: 2.8, give: 0.9,
  },
  stilts: {
    id: "stilts", name: "Stilts",
    blurb: "A grey heron as tall as the henhouse. She steps over the first two chickens in a lane, then stops dead and stabs one marked square. Shoo whoever is on it, or leave Tom there, and her beak sticks fast: hit her then. Rusty's crow spoils it. Half beaten, she calls the river up and takes to her wings, and on her own night she marks two squares: the second is for if nobody is on the first.",
    hp: 9500, armor: 0, speed: 0.12, bite: 60, biteEvery: 0.5, weight: 0, give: 0.3,
  },
  lizard: {
    id: "lizard", name: "Lizard",
    blurb: "Runs on sunshine. Out in the sun nothing else on foot is as quick, and in the shade it can hardly lift its feet. The throw that would finish it only gets its tail, once, and off it darts without. Quills and blasts get the whole of it.",
    hp: 170, armor: 0, speed: 0.25, bite: 9, biteEvery: 0.4, weight: 1.8, give: 1,
  },
  goat: {
    id: "goat", name: "Goat",
    blurb: "Puts its head down at the first chicken it comes to and butts her back a square. With somebody or something right behind her she stays where she is, but takes the knock. Tom does not budge, and it is the goat that sees stars. It then eats like anyone else, until it has its breath back.",
    hp: 400, armor: 0, speed: 0.21, bite: 15, biteEvery: 0.5, weight: 2.8, give: 0.8,
  },
  percival: {
    id: "percival", name: "Percival",
    blurb: "A peacock, and he knows it. He stops, shakes out his tail and opens it, and nobody in his lane can look at him to throw. But a boot or an egg from the next lane, a blast, a power or a golden cob all get him, and do half as much again. Rusty's crow shuts it, and so does Fern. He will not open it in the wet, and beside Dolly he soon gives up. On his own night, once half beaten, it dazzles the lanes either side as well.",
    hp: 9500, armor: 0, speed: 0.12, bite: 55, biteEvery: 0.5, weight: 0, give: 0.3,
  },
};

/**
 * In the order they are met. What falls out of a coat is not here: nobody meets it any other way, and the coat speaks
 * for it. Nor is Slink, who comes when he likes and never the same way for long.
 */
export const RAIDER_ORDER: readonly RaiderId[] = [
  "fox", "bucket", "weasel", "magpie", "hawk", "badger", "mole", "wolf", "coat", "hedgehog", "newt", "stoat", "sledge", "raccoon", "reynard", "bruin",
  "boreas", "tusker", "otter", "toad", "stilts", "lizard", "goat", "percival",
];
