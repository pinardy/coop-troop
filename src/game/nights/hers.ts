import type { FlockId, Level } from "../core/types";
import { FLOCK_ORDER } from "../birds/flock";

// A night of their own: a short one for each of the flock, made of what that chicken is best at. Whoever has left her on
// the bench finds out here what she is for, so she is always one of the few cards there are, and the rest of them are not
// enough without her. Nothing that anybody has bought or built counts, so they are the same for everybody.

/** They are numbered from here, in the order of the flock. */
export const HERS_ID = 940;

type Hers = Pick<Level, "name" | "line" | "time" | "startCorn" | "sky" | "pool" | "waves" | "from" | "to"> & Partial<Level> & {
  /** Who else there is to call out. She goes first. */
  beside: FlockId[];
  /** What there is to say once it has been held. */
  held: string;
};

const NIGHTS: Readonly<Record<FlockId, Hers>> = {
  goldie: {
    name: "Nothing falls",
    line: "Goldie has never seen anything fall out of the sky that she could not have dug up sooner. Tonight there is no corn but hers. She has asked for some room at the back, and for nobody to say thank you until she has finished.",
    held: "She finished at sunrise. Somebody said thank you. She said what for, and went on scratching.",
    time: "day", beside: ["henrietta"],
    startCorn: 325, sky: 0, waves: 6, from: 1, to: 6, gap: 25, lull: 28, pool: { fox: [1, 0], weasel: [0.3, 0.5] },
  },
  henrietta: {
    name: "Something in the lane",
    line: "Henrietta does nothing clever. She looks down her lane, and if there is something in it she throws an egg at it. Nobody else here tonight throws anything at all.",
    held: "Asked how she did it, Henrietta said there had been something in the lane. She did not seem to think there was any more to it.",
    time: "day", beside: ["goldie", "tom"],
    startCorn: 200, sky: 5, waves: 6, from: 1.5, to: 7, pool: { fox: [1, 0] },
  },
  tom: {
    name: "Standing there",
    line: "Tom does not throw, or peck, or chase. He stands in front of people. There is fog on the far squares, so nobody sees much of anything until it is close, and he would like to be put where close is.",
    held: "They bit him all night, and he had been meaning to mention it. Henrietta brought him a chair. He is standing in front of it.",
    time: "dusk", beside: ["henrietta", "goldie"],
    startCorn: 325, sky: 5, waves: 6, from: 1.5, to: 5, pool: { fox: [1, 0], hawk: [0.4, 0], badger: [0.3, 0.4] }, terrain: { fog: 1 },
  },
  shelly: {
    name: "Mind your step",
    line: "Shelly still has half her egg on, and would rather you did not bring it up. She can sit in a hole without a sound for as long as it takes. There are badgers about, and a badger never looks where it is putting its feet.",
    held: "There is a hole in the lawn, and one in the hedge the shape of a badger. Shelly has gone to bed in what is left of the egg.",
    time: "night", beside: ["goldie"],
    startCorn: 125, sky: 8, waves: 6, from: 4.5, to: 11, pool: { badger: [1, 0] },
  },
  pepper: {
    name: "All at once",
    line: "Pepper is one of the smallest in the yard, and has the shortest temper in it. They are coming in crowds tonight, shoulder to shoulder. Wait until they are good and close together. Pepper will find that harder than you do.",
    held: "Somebody told her to count to ten first. Pepper got to two, and by then there was nobody to count for.",
    time: "dusk", beside: ["goldie", "tom"],
    startCorn: 500, sky: 7, waves: 5, from: 1.5, to: 2.5, gap: 35, bigEvery: 1, pool: { fox: [1, 0], bucket: [0.8, 0] },
  },
  clover: {
    name: "No hurry",
    line: "Clover thinks that most people would be nicer if they slowed down. Toads who hop and weasels who run are just the sort she means. She has brought plenty of honey, and will see to it that they try.",
    held: "The last weasel took until breakfast to reach the gate. It said it had never noticed the flowers before.",
    time: "day", beside: ["goldie", "tom"],
    startCorn: 400, sky: 3, waves: 6, from: 1.5, to: 9, pool: { toad: [1, 0.2], weasel: [1, 0] },
  },
  puddles: {
    name: "Come on in",
    line: "Three lanes are under water, and Puddles has been telling everybody since breakfast. Nobody else will put so much as a toe in. She has a heap of flat stones and three ponds to herself, and says that this is how it should be.",
    held: "She was still in at sunrise. Henrietta held out a towel for a while, and then hung it up again.",
    time: "day", beside: ["henrietta", "goldie"],
    startCorn: 250, sky: 5, waves: 6, from: 1.5, to: 8, pool: { fox: [1, 0], otter: [0.4, 0.2] }, terrain: { pond: [1, 3, 4] },
  },
  rusty: {
    name: "The neighbours have written",
    line: "Rusty crows at sunrise, at sunset, and when somebody drops a spoon. The neighbours have written in about it. Moles cannot stand it either, and nor can hawks, and there are plenty of both about tonight.",
    held: "Not a mole in the ground, nor a hawk in the air. The neighbours have written in again, to say well done, and could he stop now.",
    time: "dusk", beside: ["henrietta", "goldie"],
    startCorn: 350, sky: 4, waves: 6, from: 2, to: 9.5, pool: { mole: [1, 0], hawk: [0.7, 0.2], fox: [0.5, 0] },
  },
  pip: {
    name: "Two at a time",
    line: "Pip throws two eggs in the time it takes Henrietta to throw one, and talks all the way through. They are quick tonight, and there are a lot of them, and Henrietta has the evening off. Pip has had a crumb for her tea and says she is full.",
    held: "Pip would like it written down that she threw more eggs than anybody ever has. It has been written down. She has asked to see it.",
    time: "day", beside: ["goldie", "tom"],
    startCorn: 450, sky: 3, waves: 6, from: 2, to: 16, pool: { fox: [1, 0], weasel: [0.5, 0.2], newt: [0.4, 0.3] },
  },
  ziggy: {
    name: "In at one side",
    line: "Ziggy combs his quills every evening, and again if he thinks somebody was watching. There is a bucket on every head tonight, and they are walking one behind another. One quill goes through the lot, and he would like that to be noticed.",
    held: "There is a bucket on the henhouse wall now, with a neat hole in each side. Ziggy walks past it more often than he needs to.",
    time: "dusk", beside: ["goldie", "tom"],
    startCorn: 500, sky: 3, waves: 6, from: 2.6, to: 18, pool: { bucket: [1, 0] },
  },
  duke: {
    name: "The other boot",
    line: "Duke has one boot. Nobody knows what became of the other, and nobody has asked him twice. Badgers and hedgehogs are on their way over, close together, and he has been up in the hayloft loosening his shoulder.",
    held: "In the morning he went out and fetched it back, as he always does. The lawn is flatter than it was, and so are one or two of the hedgehogs.",
    time: "night", beside: ["tom", "goldie"],
    startCorn: 750, sky: 3, waves: 6, from: 3, to: 18, pool: { badger: [1, 0.1], hedgehog: [0.5, 0.2], fox: [1, 0] },
  },
  dot: {
    name: "Out for a walk",
    line: "The fog has come right up to the henhouse. Dot has gone out in it with her lantern, the way other people go out for some air. The rest of them can only hit what she can see, so it matters which lane she is having her walk in.",
    held: "Dot says it was a quiet night and she saw everybody. Everybody says that this was the trouble with it.",
    time: "night", beside: ["henrietta", "goldie"],
    startCorn: 300, sky: 4, waves: 6, from: 2, to: 14, pool: { fox: [1, 0], hawk: [0.5, 0.2], weasel: [0.4, 0] }, terrain: { fog: 2 },
  },
  ember: {
    name: "Budge up",
    line: "It has been one cold snap after another, with hardly time to sneeze in between. Ember has the only fire in the yard, and cannot bear to see anybody sitting a long way from it. There is room for eight.",
    held: "They were all still round her at breakfast, and said they would be off in a minute. She has put another log on.",
    time: "night", beside: ["henrietta", "goldie"],
    startCorn: 300, sky: 4, waves: 6, from: 2, to: 18, pool: { fox: [1, 0], weasel: [0.5, 0], stoat: [0.4, 0.2] }, cold: { every: 8, lasts: 40 },
  },
  flo: {
    name: "Hold still",
    line: "Ember's fire only reaches as far as the next square, so she has to stand where the teeth are. Flo has seen worse. She says so to everybody, whatever it is, and she has a bag of plasters and knows how to use it.",
    held: "Nobody was as badly hurt as they made out. Flo has told them so, and tucked them in.",
    time: "day", beside: ["ember"],
    startCorn: 425, sky: 5, waves: 6, from: 2, to: 35, pool: { fox: [1, 0], badger: [0.3, 0.3] },
  },
  maggie: {
    name: "Any old iron",
    line: "Maggie never passes a scrapyard, and tonight there is one on its way to her. There is a bucket on every head. She would like as many as she can reach, and has not said what for.",
    held: "The henhouse is full of buckets, and nobody can get to the door. Maggie says that they will come in useful, and that is how she got them in.",
    time: "dusk", beside: ["henrietta", "goldie"],
    startCorn: 375, sky: 4, waves: 6, from: 2.6, to: 28, pool: { bucket: [1, 0] },
  },
  dolly: {
    name: "All eyes",
    line: "Three of the lanes are mud from end to end, and nobody can stand in them to see anybody off. Dolly has not noticed the mud. She has done her feathers, and is sure that whoever is out there would much sooner come over and look.",
    held: "They came over and looked. Dolly says she had no idea there was anybody there.",
    time: "day", beside: ["henrietta", "goldie"],
    startCorn: 475, sky: 4, waves: 6, from: 1, to: 6, pool: { fox: [1, 0] },
    terrain: { mud: [0, 2, 4].flatMap((r) => Array.from({ length: 9 }, (_, c): [number, number] => [r, c])) },
  },
  olive: {
    name: "The right way round",
    line: "Olive has her back to the yard again, and nobody has liked to say anything. But it is all mud beside the henhouse, where nobody else can stand, and that is where the moles are coming up. She may have been facing the right way all along.",
    held: "Olive never saw one of them. She asked in the morning whether anybody had come.",
    time: "dusk", beside: ["henrietta", "goldie"],
    startCorn: 250, sky: 5, waves: 6, from: 2, to: 14, pool: { mole: [1, 0], hawk: [1, 0], fox: [0.3, 0] },
    terrain: { mud: [0, 1, 2, 3, 4].flatMap((r) => [0, 1].map((c): [number, number] => [r, c])) },
  },
  fidget: {
    name: "Only one of her",
    line: "There are five lanes, and corn for one or two chickens. Fidget has been up and down all five since you began to read this. They are coming a few at a time, so she need only be in the right place, and then in the next one.",
    held: "Fidget sat down at sunrise. It went on for about as long as it takes to say so.",
    time: "day", beside: ["henrietta"],
    startCorn: 200, sky: 0, waves: 7, from: 1, to: 2.5, gap: 16, pool: { fox: [1, 0], weasel: [0.3, 0.3] },
  },
  brolly: {
    name: "Room for eight",
    line: "The river has been in and out of all five lanes since Monday. Brolly has never once been caught in the rain, and does not mean to begin now. There are eight dry squares round her, for anybody who does not mind being poked.",
    held: "By morning everything in the yard was wet through, but for whoever had stood next to Brolly. She shook herself anyway, to be polite.",
    time: "day", beside: ["henrietta", "goldie"],
    startCorn: 375, sky: 4, waves: 6, from: 2, to: 23, pool: { fox: [1, 0], weasel: [0.2, 0.2] }, flood: { lanes: [0, 1, 2, 3, 4], every: 8, lasts: 26, wide: 4 },
  },
  minty: {
    name: "Help yourselves",
    line: "There is next to no shade, and everybody has begun to wilt. Minty has made lemonade, and pours it for whoever comes up, which is a kindness to the chickens. The foxes have to stop and drink theirs as well, and nobody has told her about sugar.",
    held: "Every glass came back empty, and every fox went home early. Minty takes that as a good sign, and is making some more.",
    time: "day", beside: ["henrietta", "goldie"],
    startCorn: 400, sky: 4, waves: 6, from: 2, to: 14, pool: { fox: [1, 0], lizard: [0.4, 0] }, heat: { from: 1, to: 0 },
  },
};

export const HER_NIGHTS: readonly Level[] = FLOCK_ORDER.map((k, i) => {
  const { beside, held: _, ...night } = NIGHTS[k];
  return { lull: 20, gap: 21, bigEvery: 3, ...night, id: HERS_ID + 1 + i, set: "hers", given: [k, ...beside] };
});
/** Whose night one of them is. */
export const herOf = (level: Pick<Level, "id">): FlockId => FLOCK_ORDER[level.id - HERS_ID - 1];
/** What is said of her once it has been held. */
export const herHeld = (level: Pick<Level, "id">): string => NIGHTS[herOf(level)].held;
