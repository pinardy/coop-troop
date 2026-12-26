import type { Aim, AimGoes, AimNews } from "../nights/aims";
import type { Barrow } from "../nights/barrow";
import type { Dog } from "../nights/dog";
import type { EarlyRun, RunEnds } from "../nights/earlyrun";
import type { Farm } from "../nights/farm";
import type { Flood, FloodRule } from "../nights/flood";
import type { Gate, GateRule } from "../nights/gate";
import type { HandicapId } from "../nights/handicaps";
import type { Harvest } from "../nights/harvest";
import type { BargainId, Pedlar } from "../nights/pedlar";
import type { Duo, DuoRule } from "../nights/duo";
import type { Ends, EndsRule } from "../nights/ends";
import type { Friend } from "../nights/friend";
import type { Heat, HeatRule } from "../nights/heat";
import type { Pocket, PocketId } from "../nights/pocket";
import type { AirId } from "../nights/vane";
import type { Won, WonNews } from "../nights/won";
import type { CowNews } from "../nights/cow";
import type { OwlNews } from "../nights/owl";
import type { Visitor, VisitorId } from "../nights/visitor";
import type { Popcorn } from "../nights/popcorn";
import type { Rush } from "../nights/rush";
import type { Siege, SiegeRule } from "../nights/siege";
import type { TwistId } from "../nights/twists";
import type { Weather, WeatherId } from "../nights/weather";
import type { JointId, Team } from "../together/team";
import type { Traits } from "../birds/traits";
import type { Chicks } from "../birds/chicks";
import type { Fete, FeteId, FeteNews, Treat } from "../nights/fete";
import type { Cart, CartNews, CartRule } from "../nights/cartway";
import type { Trot } from "../birds/fidget";
import type { Haul } from "../raiders/harvest";
import type { Wade } from "../raiders/basics";
import type { Half, HalfNews } from "../raiders/halfway";
import type { Rival, RivalGoes, RivalPlan } from "../raiders/rival";

// What the yard is made of. Nothing here touches the DOM.

export type Breed = "rooster" | "hen" | "chick";

export interface Palette {
  body: string;
  belly: string;
  wing: string;
  comb: string;
  beak: string;
  leg: string;
  tail: string;
  eye: string;
}

export interface Look {
  /** Comb height multiplier. 0 draws a tuft of fluff instead. */
  comb: number;
  wattle: number;
  tail: "plume" | "tuft" | "none";
  spots?: string;
  shell?: boolean;
  /** A lantern hanging from her beak. */
  lantern?: boolean;
  /** A little brazier of coals hanging from her beak. */
  brazier?: boolean;
  /** A nurse's apron with a red cross, a magnet hanging from her beak, or a frilled collar and a patch. */
  apron?: boolean;
  magnet?: boolean;
  frills?: string;
  /** A basket of olives on her back, or long legs with running shoes at the end of them and a band round her head. */
  basket?: boolean;
  runner?: boolean;
  /** An umbrella in one wing, and wellingtons of this colour. */
  wellies?: string;
  /** A jug of lemonade in one wing, and a straw hat to keep the sun off. */
  jug?: boolean;
}

/** What the chicken renderer needs to draw a bird: Pecking Order's shape, as Cluck & Cover has it. */
export interface ChickenDef {
  id: string;
  name: string;
  breed: Breed;
  colors: Palette;
  look: Look;
  /** How much of a chick there still is in her, from 1 as she hatches down to nothing. Only one out of the nest has it: see render/figures/chicks.ts. */
  young?: number;
}

export type FlockId = "goldie" | "henrietta" | "tom" | "shelly" | "pepper" | "clover" | "puddles" | "rusty" | "pip" | "ziggy" | "duke" | "dot" | "ember"
  | "flo" | "maggie" | "dolly" | "olive" | "fidget" | "brolly" | "minty";
export type RaiderId = "fox" | "bucket" | "weasel" | "magpie" | "hawk" | "badger" | "mole" | "wolf" | "coat" | "rats" | "rat" | "hedgehog" | "newt"
  | "stoat" | "sledge" | "raccoon" | "reynard" | "bruin" | "boreas" | "tusker" | "slink" | "otter" | "toad" | "stilts"
  | "lizard" | "goat" | "percival";
/** What can be different about an ordinary raider: see raiders/marks.ts. */
export type MarkId = "padded" | "quick" | "stubborn" | "sneaky" | "rowdy";
export type ShotKind = "egg" | "honey" | "quill" | "boot" | "stone" | "clod" | "nail" | "olive";
/** What can be picked in the endless night: see boons.ts. */
export type BoonId = "chilli" | "spade" | "brambles" | "honey" | "laces" | "yolks" | "quick" | "feathers" | "cobs" | "sack" | "lull" | "bale" | "ribbons" | "wings";

export interface FlockDef extends ChickenDef {
  id: FlockId;
  /** Corn to call it out, and seconds before it can be called again. */
  cost: number;
  recharge: number;
  hp: number;
  /** A word for the card, a line for when she is picked up, and a longer one for the almanac. */
  role: string;
  tip: string;
  blurb: string;
  /** Drawn this much bigger or smaller than the rest. */
  size: number;
}

export interface RaiderDef {
  id: RaiderId;
  name: string;
  blurb: string;
  hp: number;
  /** A bucket's worth of extra, which quills go straight through. */
  armor: number;
  /** Cells a second, on foot. */
  speed: number;
  /** Damage a bite, and seconds between bites. */
  bite: number;
  biteEvery: number;
  /** What it costs a raid to bring one. */
  weight: number;
  /** How much of a slowing or a shove gets through: 1 is all of it. */
  give: number;
}

/** Not promoted, or promoted one way or the other: see grow.ts. */
export type Rank = 0 | 1 | 2;
/** Whose doing something was. Only with two playing is it ever 1. */
export type Who = 0 | 1;

/** What a chicken has to show for herself: damage that came off a raider, corn of hers that was picked up, and the one other thing some of them are for. See doings.ts. */
export interface Doings {
  dealt: number;
  earned: number;
  helped: number;
}

export interface Bird {
  id: number;
  kind: FlockId;
  row: number;
  col: number;
  hp: number;
  maxHp: number;
  /** Ticks until it next does its thing. */
  cd: number;
  /** Ticks since it last did its thing, for the renderer. */
  act: number;
  hurt: number;
  age: number;
  /** Shelly: dug in and live. */
  armed: boolean;
  /** Pip: cheeps still to come in this volley. */
  volley: number;
  /** 0, or which of her two promotions she has had. */
  rank: Rank;
  /** Corn spent on her so far, for what comes back if she is shooed, and which player spent it. */
  paid: number;
  by: Who;
  /** Ticks left of throwing half as fast again, after a rallying crow. */
  rally: number;
  /** Throws still to come from a golden cob, and ticks for which nothing can hurt her. */
  fury: number;
  proof: number;
  did: Doings;
  /** Ticks until her power is ready, once she is promoted: see powers.ts. */
  power: number;
  /** Ember: ticks left of the bonfire a golden cob makes, which warms the whole yard. */
  blaze?: number;
  /** Ticks before a Flo can mend her again, for which she has a plaster on. */
  balm: number;
  /** Maggie: ticks until her magnet is ready, and what the bucket in front of her can still take. */
  pull: number;
  tin: number;
  /** Fidget: ticks before she can be sent somewhere else. Nobody has it who has not been: see birds/fidget.ts. */
  legs?: number;
  /** Ticks of sun there are in her, on a night with any. Nobody has it who has been in the shade all along: see nights/heat.ts. */
  sun?: number;
}

export interface Raider {
  id: number;
  kind: RaiderId;
  row: number;
  /** Where its nose is along the lane, in cells: 9 is the far edge of the grass, 0 the coop's. */
  x: number;
  hp: number;
  maxHp: number;
  armor: number;
  /** Ticks of honey left on its feet, and of the thick kind, which slows it more. */
  slow: number;
  thick: number;
  /** Ticks before a heavy egg can knock it back again. */
  knock: number;
  /** It has a golden cob on it, which falls where it does. */
  gold: boolean;
  biteCd: number;
  eating: boolean;
  flying: boolean;
  /** A hawk that has picked a bird to fly over lands here. Reynard: where the dash he is in the middle of ends. */
  landAt: number | null;
  hurt: number;
  /** Cells it still has to be shoved back, and ticks it then stands blinking. */
  push: number;
  daze: number;
  /** On ice: squares it still has to slide forward, whether the shove it is in the middle of has been made longer yet, and how many have been. See cold.ts. */
  slip?: number;
  skid?: boolean;
  slid?: number;
  /** Fern has sent it into another lane, which she does only once: see dog.ts. */
  herded?: boolean;
  /** Crows it has heard, and barks. Each moves it less than the last. */
  heard: number;
  /** A mole still under the grass: nothing thrown can touch it. */
  under: boolean;
  /** A magpie on its way out, and the corn it has in its beak. Once it is clear of the yard it is `fled`. */
  fleeing: boolean;
  loot: number;
  fled: boolean;
  /**
   * Three counts, which each kind of raider has its own use for. Mostly `roar` is ticks to the next time it does what it
   * is known for, `shift` ticks to some other change in it, and `windup` how far into giving the sign of one it is.
   *
   *               roar                              shift                                windup
   *   Bruin       to the next roar                  to the next change of lane           into a swat
   *   Reynard     above 0 until his weasels are out to the next crouch                   into that
   *   Boreas      to the next howl                  his health when he put his head back into the howl
   *   Tusker      to the next charge                left of reeling after the last       into pawing the ground
   *   Slink       goes at his trick left                                                 into the next
   *   Raccoon                                                                            into a tug
   *   Hedgehog                                      to its next round of leaves
   *   Newt                                          before it starts to mend
   *   Stoat                                         before it is lost sight of again
   *   Sledge                                        before it is at full speed
   *   Otter       1 in water, 2 with its head under before it can put its head under again   into looking at the next lane
   *   Toad        where its last hop was from       of sitting before its next hop       into a crouch
   *   Stilts      to the next stab                  left of getting her beak out         into whatever `wade` says
   *   Lizard      left of its dart                  1 once its tail is off
   *   Goat                                          before it will butt anybody again     into putting its head down
   *   Percival    to the next time his tail goes up  of it being open, or below 0 his health when it began to go up   into that
   *
   * They keep these names because nights that have been kept have them written down. Tusker's `landAt` is where a charge
   * ends, and a toad's where a hop does.
   */
  roar: number;
  shift: number;
  windup: number;
  /** How far it has walked, for its legs. */
  stride: number;
  /** Ticks left of going faster after a howl. Only those who have heard one have it: see raiders/winter.ts. */
  keen?: number;
  /** A fence has turned it into another lane, which works once. */
  turned?: boolean;
  /** What is different about it, if it is a marked one, and whether that is over: its cushion is off, or it has changed lanes. */
  mark?: MarkId;
  spent?: boolean;
  /** It has had enough of one end: on its way round to the other, and then there. See nights/ends.ts. */
  round?: "going" | "been";
  /** Slink on his own night: what he has come with this time, and in the last raid, which of his tricks he is at, from 0. See raiders/showdown.ts. */
  plan?: RivalPlan;
  grand?: number;
  /** What a raccoon is making off with: see raiders/harvest.ts. */
  haul?: Haul;
  /** A toad has gone over a chicken, which it does only once. */
  leapt?: true;
  /** Ticks left of a glass of Minty's lemonade, or 0 once it has had one: see birds/minty.ts. */
  sip?: number;
  /** What Stilts is up to: see raiders/spring.ts. */
  wade?: Wade;
  /** What a boss has had going on since half its health went, on a night where that changes anything: see raiders/halfway.ts. */
  half?: Half;
  /** Come as a ghost: 0 with the sheet on, the number of the chicken it is going through, or -1 once it is off. See nights/fete.ts. */
  sheet?: number;
  /** What it has arranged with another, for as long as that lasts: see raiders/together.ts. */
  with?: Tie;
  /** Which of those it came to do, if it came to do any. It is still written down once that is over, for whatever is said afterwards. */
  came?: ActId;
  /** On the road: how far along it the last wall it got over was, and ticks into getting over the next. See nights/cartway.ts. */
  stile?: number;
  climb?: number;
}

/** What raiders do together: see raiders/acts.ts. */
export type ActId = "rider" | "ladder" | "hole" | "howl";
export interface Tie {
  act: ActId;
  /** The other one, or 0 for whoever does it by himself. */
  id: number;
  /** Whoever goes in front, and whoever goes where that one does. */
  lead: boolean;
  /**
   * Ticks into it. A rider: 0 while she is still running to get up, 1 once she is. The ladder: since they stopped to put
   * it up. The hole: since the mole came out of it. The howl: of getting his breath, and below 0 while he has been shut up.
   */
  t: number;
  /** The chicken a ladder is up against. For a howl, his health when he sat down to it. */
  at?: number;
  /** Ticks he has been sat there. */
  sat?: number;
}
export type GangNews = "off" | "hop" | "vault" | "up" | "prop" | "over" | "drop" | "sit" | "howl" | "shush" | "rise" | "out" | "cavein" | "left";

/** What can be stood in the yard that is not a chicken: see nights/tools.ts. */
export type ToolId = "fence" | "sprinkler" | "scarecrow";

export interface Tool {
  id: number;
  kind: ToolId;
  row: number;
  col: number;
  hp: number;
  maxHp: number;
  hurt: number;
  age: number;
  /** Ticks since it last did its thing, for the renderer. */
  act: number;
  paid: number;
  /** With two playing, whose corn it was. */
  by?: Who;
  /** A fence: the lane it turns raiders into, as so many below its own. */
  way: 1 | -1;
}

/** The tools of a night that has them: those standing, how many of each kind have been put out, the squares they have made mud of, and how often any of that has dried. */
export interface Kit {
  out: Tool[];
  used: Record<ToolId, number>;
  wet: [number, number][];
  dried: number;
}

export interface Shot {
  id: number;
  kind: ShotKind;
  row: number;
  x: number;
  dmg: number;
  /** Raiders a quill has already gone through. */
  hit: number[];
  /** A boot goes up and comes down: where from, where to, and how far along it is. */
  lob: { from: number; to: number; t: number; dur: number } | null;
  /** What a promoted bird's shot does besides: knocks back, sticks harder, breaks buckets, or skips this many times. */
  heavy?: boolean;
  thick?: boolean;
  bust?: boolean;
  skips?: number;
  /** What an upgrade does besides. Of a stone's weight, how much is left after a skip, where that is not the usual; of an egg's, how much goes through to one raider more. */
  keep?: number;
  through?: number;
  /** How far either side a boot jolts when it lands, or runny honey splashes. */
  reach?: number;
  /** The bird who threw it, so that taking her back takes back what is still in the air. */
  from?: number;
  /** What kind she is, as she may be gone by the time it lands. */
  thrower?: FlockId;
  /** Thrown towards the henhouse, over a shoulder: see birds/olive.ts. */
  back?: true;
  /** It has been over the roof, and is coming down at the other end: see nights/ends.ts. */
  over?: true;
}

export interface Corn {
  id: number;
  /** In cells, across the grass and down it. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  restY: number;
  landed: boolean;
  /** Ticks it has left once it has landed. */
  life: number;
  value: number;
  /** A golden cob, which goes to a chicken and not into the store. */
  gold?: boolean;
  /** Popcorn, which only a tap picks up: see popcorn.ts. */
  pop?: boolean;
  /** Who scratched it up. Corn from the sky is nobody's. */
  by?: { id: number; kind: FlockId };
  /** Not corn at all but something the day has brought, and for a pancake, ticks of eating left in it: see nights/fete.ts. */
  treat?: Treat;
  left?: number;
}

/** An egg on the grass, in a yard of them, and who is in it. */
export interface Egg {
  id: number;
  row: number;
  col: number;
  bird?: FlockId;
  raider?: RaiderId;
  /** Speckled: a chicken for certain. */
  sure: boolean;
}

/** One player's corn and cards, when there are two. */
export interface Purse {
  corn: number;
  recharge: Record<FlockId, number>;
  /** Their own belt, on a night with one: see belt.ts. */
  belt?: OwnBelt;
}

/** The belt of whoever is not uppermost: what is on it, ticks to the next card, and every card it has brought. */
export interface OwnBelt {
  cards: BeltCard[];
  clock: number;
  dealt: FlockId[];
}

export interface Bale {
  state: "ready" | "rolling" | "gone";
  x: number;
  /** Times it has been built back up. A rebuilt bale guards the lane and earns no star. */
  rebuilt?: number;
  /** The wave it was last sent rolling in. */
  wave?: number;
}

/** The last bird a player put down, while she can still be taken back: see undo.ts. */
export interface Put {
  id: number;
  tick: number;
  /** The card she came off, on a night with a belt, and where along it. */
  card?: { id: number; at: number };
  /** There was tall corn on the square, which stands up again if she is taken back. */
  corn?: true;
}

export interface Spawn {
  /** Ticks after its wave starts. */
  at: number;
  kind: RaiderId;
  row: number;
  gold?: boolean;
  mark?: MarkId;
  /** It comes as one of a pair, or with something else arranged. `kind` is then whoever goes in front: see raiders/acts.ts. */
  act?: ActId;
}

export interface Wave {
  big: boolean;
  spawns: Spawn[];
}

export type Daylight = "day" | "dusk" | "night";

/** What is different about the ground. */
export interface Terrain {
  /** Squares too soft to stand a chicken on, as [row, column]. Raiders wade through at half speed. */
  mud?: [number, number][];
  /** Lanes that are water from end to end. Only Puddles can be put there. */
  pond?: number[];
  /** A column with a rail down it and one wheelbarrow on it. A chicken in the barrow can be wheeled to another lane: see barrow.ts. */
  barrow?: number;
  /** The first column lost in the fog. Throwers cannot see into it, except just in front of their own beaks. */
  fog?: number;
  /** Where paths cross and two neighbouring lanes change places, as [the upper of the two, how far along]: see crossing.ts. */
  cross?: [number, number][];
  /** Squares of ice, as [row, column]. A raider that is shoved or steps on to one slides. See cold.ts. */
  ice?: [number, number][];
  /** The pond has frozen over, so it bears any chicken. */
  frozen?: boolean;
  /** Squares of tall corn, as [row, column]. Throwers cannot see a raider in one until it has been cleared. */
  stalks?: [number, number][];
}

/** Something extra to try for on a night, beyond holding it. */
export type Challenge =
  | { kind: "noLoss" }
  | { kind: "maxBirds"; n: number }
  | { kind: "without"; birds: FlockId[] }
  | { kind: "early"; n: number }
  | { kind: "unbarred" };

/** A run with a scratch flock, as it stands between two of its yards: see nights/draft.ts. */
export interface Draft {
  /** What the yards and the offers are worked out from. */
  seed: number;
  /** Yards held so far, and picks made. One pick fewer than yards means there is one to make. */
  held: number;
  picked: number;
  /** Who has joined, Goldie and Henrietta among them, and the boons taken. */
  birds: FlockId[];
  boons: BoonId[];
  /** The lanes whose bale is spent. */
  gone: number[];
  /** What the yards so far have scored. */
  score: number;
}

/** Something on offer along the winding road, and all that comes with it: a chicken to join, an upgrade for one who has, a boon, bales put back or given up, and corn paid or asked. */
export interface WayDeal {
  bird?: FlockId;
  up?: FlockId;
  /** The upgrade is the second of her two. */
  second?: boolean;
  boon?: BoonId;
  bales?: number;
  corn?: number;
}

/** What can be done on the winding road: go to a place in the next step, hold a yard, take one of the things on offer, or go on from a stop. */
export type WayMove =
  | { k: "go"; to: number }
  | { k: "held"; gone: number[]; corn: number; score: number }
  | { k: "take"; n: number }
  | { k: "on" };

/** A run along the winding road, as it stands: see nights/winding.ts. */
export interface Way {
  /** What the map and everything on it are worked out from. */
  seed: number;
  /** Every move made, in order. The rest of this follows from the two of them. */
  log: WayMove[];
  /** The place gone to at each step so far. */
  path: number[];
  /** Whether there is a place to pick next, a yard to hold or something to see to where it is, or it is at its end. */
  at: "road" | "yard" | "stop" | "end";
  /** What is on offer here, which of those have been taken, and how many more can be. */
  stock: WayDeal[];
  took: number[];
  left: number;
  /** Who has joined, Goldie and Henrietta among them, those of them with an upgrade, and those whose upgrade is the second. */
  birds: FlockId[];
  ups: FlockId[];
  second: FlockId[];
  boons: BoonId[];
  /** The lanes whose bale is spent. */
  gone: number[];
  /** Corn in the purse, yards held, and what they have scored. */
  corn: number;
  held: number;
  score: number;
}

/** A busy week, as it stands: see nights/busyweek.ts. */
export interface Week {
  /** What the seven nights and their raids are worked out from. */
  seed: number;
  /** Nights held so far, who worked each of them, and the bales kept over them. */
  held: number;
  hands: FlockId[][];
  bales: number;
  /** Who has been picked for tonight, once that is settled. */
  tonight?: FlockId[];
}

export interface Level {
  id: number;
  name: string;
  line: string;
  time: Daylight;
  startCorn: number;
  /** Seconds between corn falling from the sky. */
  sky: number;
  /** Seconds before the first raiders, and between waves after that. */
  lull: number;
  gap: number;
  waves: number;
  /** A raid's size at the first wave and at the last. */
  from: number;
  to: number;
  /** Every this-many waves is a big raid. */
  bigEvery: number;
  /** Which raiders may come, their weights, and the wave (as a share of the night, 0 to 1) each first shows up in. */
  pool: Partial<Record<RaiderId, [weight: number, from: number]>>;
  /** Who joins the flock for holding this night. */
  unlock?: FlockId;
  /** The raider this night is the first to bring. */
  meet?: RaiderId;
  endless?: boolean;
  /** A night off the main road: known by its name and not a number, and open once night `after` has been held. */
  special?: boolean;
  after?: number;
  /** Cards come along a belt instead of being bought: seconds between them, how many it holds, and who may come with what weight. */
  belt?: { every: number; holds: number; deal: Partial<Record<FlockId, number>> };
  /** It is raining: seconds between the mud taking one more square, and the most squares it will ever hold. */
  storm?: { every: number; most: number };
  /** It snows, and cold snaps come: seconds from the end of one to the start of the next, and how long each lasts. */
  cold?: { every: number; lasts: number };
  /** It is harvest, and dry: seconds between one square catching fire and the next, and how long each burns. */
  fires?: { every: number; lasts: number };
  /** Who is in the wheelbarrow to begin with, on a yard that has one. */
  rider?: FlockId;
  terrain?: Terrain;
  /** Who comes with the last wave, on top of it. */
  boss?: RaiderId;
  challenge?: Challenge;
  /** The daily yard deals the flock instead of letting it be chosen, and is known by its date. */
  given?: FlockId[];
  /** Hard: there are no bales, and none can be built. */
  hard?: boolean;
  /** On Hard: how much more of a handful the later raids are than they would have been, 1 being the usual. The first are smaller. See swell.ts. */
  swell?: number;
  /** Easy: the first bale each lane spends is put back. See difficulty.ts. */
  easy?: boolean;
  /** Cards and promotions cost this many times as much. */
  price?: number;
  /** The daily yard's twist for the day, which has already been done to it: see twists.ts. */
  twist?: TwistId;
  /** Played by two, each with their own corn and cards. */
  pair?: boolean;
  /** A yard of eggs to crack: the first column with any in, who is in them, and how many of the chickens show. */
  eggs?: { from: number; birds: Partial<Record<FlockId, number>>; raiders: Partial<Record<RaiderId, number>>; sure: number };
  /** The foxes' turn: the chickens already standing, a letter for each square, and the raiders that can be sent. */
  den?: { rows: readonly string[]; pack: readonly RaiderId[] };
  daily?: string;
  /** Made in the yard editor, by the player or by somebody else: see ui/yardcode.ts. */
  own?: boolean;
  /** Last stand: every raid as it will come, by lane, and whether the boards say who is in which. The yard is still until the player says go: see stand.ts. */
  stand?: { raids: readonly (readonly string[])[]; timed?: boolean };
  /** Which night of the ten in one this is, from 1: see longnight.ts. */
  leg?: number;
  /** The handicaps it is played with, which have already been done to it: see handicaps.ts. */
  handicaps?: readonly HandicapId[];
  /** What has been built on the farm, where that counts, which has already been done to the night: see farm.ts. */
  farm?: Farm;
  /** Raiders are this much quicker, on their feet and with their teeth, and cards take this much longer to come back. */
  haste?: number;
  weary?: number;
  /** Birds who stay at home tonight, whoever has joined. */
  barred?: readonly FlockId[];
  /** One of two keeps the coop and the other sends the raiders: which of them keeps it. See versus.ts. */
  versus?: { keeper: Who };
  /** A yard of a run with a scratch flock, and the run as it came into it: see draft.ts. */
  draft?: Draft;
  /** A yard on the winding road, and the run as it came into it: see winding.ts. */
  way?: Way;
  /** For trying things out: corn without end, and nobody comes until they are sent for. See sandbox.ts. */
  sandbox?: true;
  /** One boss after another, against the clock: see rush.ts. */
  rush?: true;
  /** What the weather does part way through, on a night that has been held before: see weather.ts. */
  weather?: WeatherId;
  /** Slink is coming tonight: what with, and down which lane. See raiders/rival.ts. */
  rival?: Rival;
  /** Slink's own night: his tricks in the order he does them. See nights/showdown.ts. */
  showdown?: readonly Rival[];
  /** There is something to do besides hold the lanes: see aims.ts. */
  aim?: Aim;
  /** A sixth lane at the foot of the yard, behind a gate that comes open: see gate.ts. */
  gate?: GateRule;
  /** The dens in the hedge can be knocked down, and the night is won by it: see siege.ts. */
  siege?: SiegeRule;
  /** Lanes the river comes up into, and goes down out of again: see flood.ts. */
  flood?: FloodRule;
  /** The pedlar calls tonight: see pedlar.ts. */
  pedlar?: true;
  /** The sun is out, and there is only so much shade: see heat.ts. */
  heat?: HeatRule;
  /** They come from both ends of the yard, with the henhouse in the middle: see ends.ts. */
  ends?: EndsRule;
  /** Somebody drops by tonight who is on nobody's side: see visitor.ts. */
  visitor?: VisitorId;
  /** Half of the yard is each player's: see duo.ts. */
  duo?: DuoRule;
  /** The boss has something new to do once half its health is gone: see raiders/halfway.ts. */
  halfway?: true;
  /** A night of the road come round again: its number the first time, what sort of thing has changed since, and what that comes to in a sentence. See secondyear.ts. */
  second?: { was: number; kind: string; what: string };
  /** What there is about a night that comes round with the calendar: see fete.ts. */
  fete?: FeteId;
  /** The player leads the raid, and the stand-in keeps the yard: see raiders/lead.ts. */
  lead?: LeadRule;
  /** A night of a busy week, and the week as it came into it: see nights/busyweek.ts. */
  week?: Week;
  /** Which set of nights it is one of, where it is: see nights/sets.ts. */
  set?: SetId;
  /** What the raiders have arranged between them, wave by wave, on top of who comes anyway: see raiders/acts.ts. */
  gang?: readonly (readonly ActId[])[];
  /** The henhouse is on a cart, and the ground goes by under everybody: see nights/cartway.ts. */
  cart?: CartRule;
}

/** The sets of nights with a page and stars of their own: Slink's yards, the travelling coop, the gangs, and one night each for the flock. */
export type SetId = "led" | "cart" | "gang" | "hers";

/** A yard to be raided. Its keeper has the chickens the level is `given`. */
export interface LeadRule {
  /** What there is to know about it before going, from the raiders' side. */
  note: string;
  /** Seconds until it is light, and how soon somebody has to be in for three stars and for two. */
  dawn: number;
  by: readonly [three: number, two: number];
  /** Seconds the keeper takes to think of the next thing to do, and whether they know about promoting. */
  every: number;
  promotes?: true;
  /** How many chickens they have to put out. */
  most: number;
  /** Who is standing when the night begins, a letter for each square, as in the foxes' yards. */
  stands: readonly string[];
  /** Lanes whose bale has gone already. */
  gone?: readonly number[];
  /** What the den starts with, and the corn a second that comes in at dusk and at dawn. */
  den: { starts: number; from: number; to: number };
  /** Who can be sent and for how much, in the order they are on the tray. */
  pack: Partial<Record<RaiderId, number>>;
  /** Slink will go too, once, and this is what he brings. */
  slink?: RivalPlan;
}

/** The den's side of such a night: its corn, ticks until the next comes in, and how many have been sent. */
export interface Lead {
  corn: number;
  clock: number;
  sent: number;
}

/** A versus night: who keeps the coop, ticks until the other's next corn comes in, and how many raiders they have sent. */
export interface Versus {
  keeper: Who;
  clock: number;
  sent: number;
}

/** The sandbox: what its raids are worked out from, the wave picked to be sent next, and how the last one is going or went. */
export interface Sand {
  seed: number;
  pick: number;
  /** A wave is out, and has not been seen off or got in yet. */
  on: boolean;
  /** Raiders that have got into the henhouse, by lane, and the last of them. */
  inside: number[];
  last: { kind: RaiderId; row: number; tick: number } | null;
  /** The tick the last wave was over at, or 0. */
  over: number;
}

/** The marks that have come over the fence tonight, and how many who had one have been seen off. */
export interface Marks {
  met: MarkId[];
  down: number;
}

/** A card on the belt. `x` is where it is along it: 0 is the front, where it stops, and 1 a card further back. */
export interface BeltCard {
  id: number;
  kind: FlockId;
  x: number;
}

export type GameEvent =
  | { type: "throw"; kind: ShotKind; row: number; x: number }
  | { type: "hit"; kind: ShotKind; row: number; x: number; armor: boolean }
  | { type: "bite"; row: number; x: number }
  | { type: "birdDown"; row: number; col: number; kind: FlockId }
  | { type: "raiderDown"; row: number; x: number; kind: RaiderId; flying: boolean }
  | { type: "bucketOff"; row: number; x: number }
  | { type: "blast"; row: number; x: number; size: number }
  | { type: "crow"; row: number; col: number }
  | { type: "lay"; x: number; y: number }
  | { type: "collect"; x: number; y: number; value: number; pop?: boolean; treat?: Treat }
  | { type: "place"; row: number; col: number; kind: FlockId }
  | { type: "shoo"; row: number; col: number; back: number }
  | { type: "undo"; row: number; col: number; back: number }
  | { type: "armed"; row: number; col: number }
  | { type: "land"; row: number; x: number }
  | { type: "bale"; row: number }
  | { type: "wave"; big: boolean; last: boolean; n: number }
  | { type: "early"; bonus: number }
  /** A run of so many waves sent early is over: see nights/earlyrun.ts. */
  | { type: "runOver"; n: number; why: RunEnds }
  | { type: "steal"; row: number; x: number; fromStore: boolean }
  | { type: "surface"; row: number; x: number }
  | { type: "roar"; row: number; x: number }
  | { type: "swat"; row: number; col: number }
  | { type: "promote"; row: number; col: number; kind: FlockId }
  | { type: "rebuild"; row: number }
  | { type: "offer"; boons: BoonId[] }
  | { type: "boon"; boon: BoonId }
  | { type: "getUp"; row: number; col: number; kind: FlockId }
  /** `who` is whose belt it came along, where there are two. */
  | { type: "deal"; kind: FlockId; who?: Who }
  | { type: "mud"; row: number; col: number }
  | { type: "clear"; rows: number[] }
  | { type: "dash"; row: number; x: number }
  | { type: "goldDrop"; x: number; y: number }
  | { type: "popcorn"; x: number; y: number; gone: boolean }
  | { type: "golden"; row: number; col: number; kind: FlockId }
  | { type: "mend"; row: number; col: number; big?: true }
  | { type: "pull"; row: number; col: number; from: number; x: number }
  | { type: "lure"; row: number; x: number; from: number }
  | { type: "power"; row: number; col: number; kind: FlockId }
  | { type: "powerUp"; row: number; col: number }
  | { type: "give"; who: Who; n: number }
  | { type: "call"; who: Who; row: number; col: number }
  | { type: "joint"; joint: JointId; row: number; col: number; with: { row: number; col: number } }
  | { type: "hatch"; row: number; col: number; bird?: FlockId; raider?: RaiderId }
  | { type: "send"; row: number; x: number; kind: RaiderId }
  | { type: "nest"; row: number }
  | { type: "inside"; row: number }
  | { type: "wheel"; row: number; col: number }
  | { type: "parked"; row: number; col: number }
  | { type: "split"; row: number; x: number; kind: RaiderId }
  | { type: "leaves"; row: number; x: number }
  | { type: "leaf"; row: number; x: number; kind: RaiderId }
  | { type: "howl"; row: number; x: number; short: boolean }
  | { type: "hush"; row: number; x: number }
  | { type: "slide"; row: number; x: number; back: boolean }
  | { type: "snap"; what: "coming" | "on" | "over" }
  | { type: "flood"; what: "coming" | "on" | "over"; rows: number[] }
  | { type: "brolly"; row: number; col: number }
  | { type: "cloudburst"; rows: number[] }
  | { type: "singe"; row: number; x: number }
  | { type: "tool"; row: number; col: number; kind: ToolId }
  | { type: "toolDown"; row: number; col: number; kind: ToolId }
  | { type: "turn"; row: number; col: number }
  | { type: "turned"; row: number; x: number }
  | { type: "spook"; row: number; x: number }
  | { type: "dogOff"; row: number }
  | { type: "bark"; row: number; x: number }
  | { type: "dogUp"; row: number }
  /** Whoever is along in her place: sent to a lane, ready again, and what each of them does. See friend.ts. */
  | { type: "friendGo"; row: number; id: Friend["id"] }
  | { type: "friendUp"; row: number; id: Friend["id"] }
  | { type: "honk"; row: number; x: number; to: number }
  | { type: "gooseHiss"; row: number; x: number; to: number }
  | { type: "pounce"; row: number; x: number; how: "over" | "off" | "feet" }
  | { type: "unpad"; row: number; x: number }
  | { type: "sneak"; row: number; x: number; from: number }
  | { type: "bounty"; row: number; x: number }
  | { type: "rustle"; row: number; x: number }
  | { type: "cut"; row: number; col: number }
  | { type: "smoulder"; row: number; col: number }
  | { type: "alight"; row: number; col: number }
  | { type: "fireOut"; row: number; col: number; doused: boolean }
  | { type: "scorch"; row: number; x: number }
  | { type: "lift"; row: number; col: number }
  | { type: "letGo"; row: number; col: number }
  | { type: "trot" | "trotted"; row: number; col: number }
  /** A chicken handed over the fence, by whom and to which square; and a rope pulled, or both of them. */
  | { type: "pass"; who: Who; row: number; col: number; to: [row: number, col: number]; kind: FlockId }
  | { type: "bell"; who: Who; rung: boolean }
  | { type: "bothEnds" }
  | { type: "goesRound"; row: number; x: number; kind: RaiderId }
  | { type: "madeOff"; row: number; x: number }
  | { type: "charge"; row: number; x: number }
  | { type: "crash"; row: number; x: number; into: "tom" | "fence" | "mud" | "honey" | "cow" }
  | { type: "shove"; row: number; col: number; back: boolean }
  | { type: "splash"; row: number; x: number }
  | { type: "hop"; row: number; x: number; big: boolean }
  | { type: "plop"; row: number; x: number }
  | { type: "stab"; row: number; col: number; into: "bird" | "tom" | "tool" | "ground" }
  | { type: "wingbeat"; row: number; x: number; from: number }
  | { type: "riverCall"; row: number; x: number }
  | { type: "weather"; id: WeatherId; what: "coming" | "on" | "over"; way: 1 | -1 }
  | { type: "slink"; what: "comes" | "dig" | "beaten" | "bale" | "away"; plan: RivalPlan; row: number; x: number }
  | { type: "sally"; row: number; col: number; kind: FlockId }
  | { type: "turnBack"; row: number; col: number; kind: FlockId }
  | { type: "backHome"; row: number; col: number; kind: FlockId }
  | { type: "jab"; row: number; x: number; kind: FlockId; den: boolean }
  | { type: "denPiece"; row: number; left: number }
  | { type: "denDown"; row: number; left: number }
  /** On a night with something else to do: see aims.ts. */
  | { type: "aim"; what: AimNews; row: number; x: number }
  | { type: "gate"; what: "rattle" | "open" | "shut" | "bar" | "held"; row: number }
  | { type: "cow"; what: CowNews; row: number; x: number }
  | { type: "owl"; what: OwlNews; row: number; x: number }
  | { type: "pedlar"; what: "in" }
  | { type: "bargain"; id: BargainId | null }
  /** Something out of a pocket has been used, and a firework has got to the end of its lane: see nights/pocket.ts. */
  | { type: "pocket"; id: PocketId; row: number }
  | { type: "firework"; row: number; x: number }
  /** The weathervane has been turned to something, or that is over: see nights/turning.ts. */
  | { type: "vane"; what: "on" | "over"; to: AirId }
  /** What somebody who has been won over is up to: see nights/won.ts. */
  | { type: "wonOver"; what: WonNews; kind: RaiderId; row: number; x: number }
  /** What a boss that is half beaten is up to: see raiders/halfway.ts. */
  | { type: "halfway"; what: HalfNews; kind: RaiderId; row: number; x: number }
  /** Somebody in the sun has had all she can take, and somebody has been handed a glass: see heat.ts and minty.ts. */
  | { type: "wilt"; row: number; col: number }
  | { type: "pour"; row: number; x: number }
  /** What the raiders of summer do: see raiders/summer.ts. */
  | { type: "tailOff"; row: number; x: number }
  | { type: "butt"; row: number; col: number; into: "back" | "stay" | "tom" }
  | { type: "tail"; what: "open" | "shut" | "wet"; row: number; x: number }
  | { type: "fete"; what: FeteNews; row: number; x: number; n?: number }
  /** What the road has brought, or done to somebody: see cartway.ts. */
  | { type: "cart"; what: CartNews; row: number; x: number; n?: number }
  /** Corn brought home to the den, where the player is the one it goes to: see raiders/lead.ts. */
  | { type: "stash"; row: number; x: number; value: number }
  | { type: "won" }
  | { type: "lost"; row: number }
  /** What raiders who have arranged it between them are up to: see raiders/together.ts. */
  | { type: "gang"; what: GangNews; act: ActId; row: number; x: number };

export interface Game {
  level: Level;
  seed: number;
  tick: number;
  corn: number;
  birds: Bird[];
  raiders: Raider[];
  shots: Shot[];
  drops: Corn[];
  bales: Bale[];
  /** Ticks before each bird can be called out again. */
  recharge: Record<FlockId, number>;
  nextId: number;
  /** The plan for the night, and how far through it we are. */
  plan: Wave[];
  wave: number;
  waveClock: number;
  /** Spawns of the current wave still to come. */
  queue: Spawn[];
  skyClock: number;
  /** Birds with their upgrade, bought with stars. Fixed for the night. */
  upgrades: readonly FlockId[];
  /** Those of them whose upgrade is the second of her two, not the first. */
  second: readonly FlockId[];
  /** And those who have the other one as well. */
  both: readonly FlockId[];
  /** The trait each chicken has who has one, fixed for the night as well. Nobody has any on a night they do not count in: see traits.ts. */
  traits: Traits;
  /** The chicks that are along in place of the grown ones of their kind, fixed for the night too. There are none where traits do not count: see chicks.ts. */
  chicks: Chicks;
  /** Boons picked so far in the endless night, and the three on offer. The yard stands still while there is an offer. */
  boons: BoonId[];
  offer: BoonId[] | null;
  /** The wave the last offer came after. */
  offered: number;
  /** Lost chickens that have got back up, and in which wave: see boons.ts. */
  risen: { wave: number; n: number };
  /** The endless night's next wave, worked out one ahead so it can be shown. */
  upcoming: Wave | null;
  /** Cards on the belt, on a night that has one, and ticks to the next. */
  belt: BeltCard[] | null;
  beltClock: number;
  /** Every card the belt has brought, in order, which is what keeps the deal fair. */
  dealt: FlockId[];
  /** Squares that are mud now. It starts as the level's, and a storm adds to it. */
  mud: [number, number][];
  stormClock: number;
  /** The square the rain takes next, once it has started to show. */
  wet: [number, number] | null;
  /** Ticks each lane has left with its fog blown away. */
  clear: number[];
  /** Golden cobs in hand. */
  gold: number;
  /** Eggs still to crack, in a yard of them, or null. */
  eggs: Egg[] | null;
  /** The foxes' turn: the lanes whose nest has been robbed, or null. */
  nests: boolean[] | null;
  /** The wheelbarrow, on a yard with a rail: see barrow.ts. */
  barrow: Barrow | null;
  /** The popcorn still to come, on a night that has any: see popcorn.ts. */
  pop: Popcorn | null;
  /** Fidgets on their way from one square to another, once one has been sent. They are in no square, and not in `birds`: see birds/fidget.ts. */
  trots?: Trot[];
  /** With two playing: whose corn and cards `corn` and `recharge` are just now, and the other's. See pair.ts. */
  who: Who;
  mate: Purse | null;
  /** Only with two holding the coop together: what they do between them. See team.ts. */
  team?: Team;
  /** Only on a versus night: see versus.ts. */
  vs?: Versus;
  /** Only in the sandbox: see sandbox.ts. */
  sand?: Sand;
  /** Only in a boss rush: see rush.ts. */
  rush?: Rush;
  /** Only on a night that has tools: see tools.ts. */
  kit?: Kit;
  /** Fern, on a night that has her: see dog.ts. */
  dog?: Dog;
  /** Only on a night with marked raiders: see raiders/marks.ts. */
  marks?: Marks;
  /** Only on a night with tall corn or fires: see harvest.ts. */
  harvest?: Harvest;
  /** Only on a night with weather: see weather.ts. */
  weather?: Weather;
  /** Only on a night Slink comes to: whether he has yet, and what came of it. See raiders/rival.ts. */
  rival?: RivalGoes;
  /** Only on a night with something else to do: see aims.ts. */
  aim?: AimGoes;
  /** Only on a night with a gate: see gate.ts. */
  gate?: Gate;
  /** Only on a night with dens to knock down: see siege.ts. */
  siege?: Siege;
  /** Only on a night the river comes up: see flood.ts. */
  flood?: Flood;
  /** Only on a night the pedlar calls: see pedlar.ts. */
  pedlar?: Pedlar;
  /** Only on a night with the sun out: see heat.ts. */
  heat?: Heat;
  /** Only on a night they come from both ends: see ends.ts. */
  ends?: Ends;
  /** Whoever came along in Fern's place, if somebody did: see friend.ts. */
  friend?: Friend;
  /** What there is in a pocket tonight, if anything: see pocket.ts. */
  pocket?: Pocket;
  /** Only on a night somebody drops by: see visitor.ts. */
  visitor?: Visitor;
  /** Only on a night made for two: see duo.ts. */
  duo?: Duo;
  /** The flagged wave this night was gone back to after it had been lost, if it was: see again.ts. */
  again?: number;
  /** Only on a night where waves sent early in a row are worth more and more: see earlyrun.ts. */
  run?: EarlyRun;
  /** The next wave has been sent for. */
  called: boolean;
  status: "playing" | "won" | "lost";
  lostRow: number;
  /** Who got through. */
  lostTo: RaiderId | null;
  /** Each player's last bird, for taking back. */
  put: [Put | null, Put | null];
  autoCollect: boolean;
  /** What happened this tick, for the renderer and the sounds. Cleared at the start of each step. */
  events: GameEvent[];
  /**
   * `calls` is how many of each were called out, and `eaten` the throwers lost down each lane. `did` is what each kind
   * has done between them, how many of her there were and the corn spent on them. `guest` is how many of the calls were
   * the second player's, if there are two.
   */
  tally: {
    placed: number; lost: number; downed: number; corn: number; early: number; promoted: number; refund: number; used: FlockId[];
    calls: Partial<Record<FlockId, number>>; eaten: number[]; did: Partial<Record<FlockId, Doings & { n: number; spent: number }>>;
    guest?: Partial<Record<FlockId, number>>
  };
  /** Only on a night that comes round with the calendar: see fete.ts. */
  fete?: Fete;
  /** Only on a night the player leads the raid: see raiders/lead.ts. */
  lead?: Lead;
  /** Whoever has been won over with a treat, once anybody has. They are not among the raiders: see nights/won.ts. */
  won?: Won[];
  /** Only on a night the henhouse is on a cart: see nights/cartway.ts. */
  cart?: Cart;
}
