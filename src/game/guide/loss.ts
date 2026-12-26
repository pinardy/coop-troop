import type { FlockId, Game, Level, RaiderId } from "../core/types";
import { duoAdvice } from "./duoloss";
import { halfLoss } from "./halfloss";
import { inBarrow } from "../core/ground";
import { crossingIn } from "../nights/crossing";
import { isBoss } from "../raiders/basics";
import { rebuildPrice } from "../birds/grow";
import { PADDOCK, ROWS, downYard, isFar, isWater } from "../core/grid";
import { barPrice } from "../nights/gate";
import { GOLDIE_PAYS } from "../puzzles/puzzles";
import { RAIDERS } from "../raiders/raiders";
import { THROWS, throwsAhead } from "../core/numbers";
import { densLeft } from "../nights/siege";
import { isFlooded, isSodden } from "../nights/flood";
import { isHot } from "../nights/heat";
import { FULL_BY } from "../nights/swell";
import { pocketLeft, type Pocket } from "../nights/pocket";
import { canBeWon } from "../nights/won";
import { shooer } from "../nights/friend";
import { planOf } from "../raiders/rival";
import { aimLoss } from "./aims";
import { COW, cowLane, cowOut } from "../nights/cow";
import { OWL, owlOf, tooNear } from "../nights/owl";
import { endsLoss, sideName } from "./ends";
import { cartLoss } from "./cartloss";
import { feteLoss } from "./feteloss";
import { gangLoss } from "./gangloss";
import { sunLoss } from "./sunloss";

// What to say about a night that has been lost: what happened, in numbers, and the one thing most worth
// doing about it. It goes by what the yard recorded and nothing else.

export interface LossReport {
  /** Who got through, for the picture. */
  who: RaiderId;
  head: string;
  /** What had become of the bale, or of the eggs that are left. */
  then: string;
  facts: { name: string; value: string }[];
  advice: string;
}

const LANES = ["top", "second", "middle", "fourth", "bottom"] as const;
/** With a hedge at either end a lane has two, so there it wants the level as well, to say which. */
export const laneName = (row: number, level?: Level) => (row === PADDOCK ? "the paddock" : `the ${LANES[downYard(row)] ?? "last"} lane${isFar(row) || level?.ends ? ` on the ${sideName(row)}` : ""}`);

const WORDS = ["No", "One", "Two", "Three", "Four"] as const;
const some = (n: number) => WORDS[n] ?? String(n);
/** Fewer Goldies than this by the wave after it, and the corn was never going to stretch. */
const FEW_GOLDIES = 3;
const GOLDIES_BY = 4;
/** Corn that had no business being left over. */
const PLENTY = 300;
/** The same in a last stand, where it is enough for one more that throws. */
const UNSPENT = 100;
/** This many chickens lost to fires is a good part of a yard. */
const BURNT = 4;

const named = (kind: RaiderId, a = "A") => (isBoss(kind) || kind === "slink" ? RAIDERS[kind].name : `${a} ${RAIDERS[kind].name.toLowerCase()}`);

/** A few names one after another, as they are said. */
const listed = (names: readonly string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0]);

/** What had become of the bale in the lane that was lost. */
function baleWords(g: Game): string {
  if (g.eggs) return "There are no bales in a yard of eggs.";
  if (g.level.hard) return "With no bales, one is all it takes.";
  const { wave, rebuilt } = g.bales[g.lostRow];
  if (!wave) return "There was no bale left there.";
  return `The bale ${rebuilt ? "built back up " : ""}there had gone ${wave === g.wave ? "earlier in the same wave" : `on wave ${wave}`}.`;
}

export function lossReport(g: Game, hand: readonly FlockId[]): LossReport {
  const { tally, level } = g;
  const count = (n: number) => n.toLocaleString("en-GB");
  const lost = { name: "Chickens lost", value: count(tally.lost) };
  const downed = { name: "Raiders seen off", value: count(tally.downed) };
  const advice = lossAdvice(g, hand);
  if (g.nests) {
    const left = g.nests.flatMap((robbed, row) => (robbed ? [] : [LANES[row]]));
    const where = left.length === ROWS ? "every lane" : `the ${listed(left)} lane${left.length > 1 ? "s" : ""}`;
    const facts = [
      { name: "Nests robbed", value: `${ROWS - left.length} of ${ROWS}` },
      { name: "Chickens eaten", value: lost.value },
      { name: "Raiders lost", value: downed.value },
      { name: "Corn left", value: count(g.corn) },
    ];
    return { who: level.den!.pack[0], head: "Nobody left to send.", then: `Eggs still in ${where}.`, facts, advice };
  }
  if (g.aim?.failed) {
    const { fact, ...said } = aimLoss(g);
    return { who: g.raiders.find((r) => r.row === g.lostRow)?.kind ?? "fox", ...said, facts: [fact, { name: "Wave", value: `${g.wave} of ${g.plan.length}` }, lost, downed] };
  }
  const who = g.lostTo ?? "fox";
  const head = `${named(who)} got through ${laneName(g.lostRow, level)}.`;
  const then = baleWords(g);
  if (g.eggs) return { who, head, then, facts: [{ name: "Eggs left", value: count(g.eggs.length) }, lost, downed], advice };
  const facts = [{ name: g.rush ? "Round" : "Wave", value: level.endless ? String(g.wave) : `${g.wave} of ${g.plan.length}` }, lost, downed];
  if (g.siege) {
    const { length } = g.siege.dens;
    facts[0] = { name: "Dens down", value: `${length - densLeft(g)} of ${length}` };
    facts.push({ name: "Wave", value: String(g.wave) });
  } else if (level.stand) facts.push({ name: "Corn left", value: count(g.corn) });
  else if (!g.belt) facts.push({ name: "Corn gathered", value: count(tally.corn) });
  return { who, head, then, facts, advice };
}

/** On a night with dens, whether it was lost for want of going out to them. "" when it was not. */
function siegeAdvice(g: Game): string {
  const { dens, trips } = g.siege!;
  const whole = g.level.siege!.hp;
  if (!trips) return "Nobody was sent out, and the raids do not stop while a den stands. Tap a chicken in a lane with one, and send her.";
  const hurt = dens.filter((d) => d.hp > 0 && d.hp < whole);
  if (hurt.length > 1) return `${hurt.length === 2 ? "Two" : "Three"} dens were damaged and still standing. See to one at a time: once it is down, nobody else comes out of that lane.`;
  if (g.level.siege!.mends && densLeft(g) === dens.length) return "Not one den came down, as each was built back up. Have the next chicken there before the last one is home.";
  // For two there is about twice as much of each den.
  const { pair } = g.level;
  if (trips >= TOO_FEW * (pair ? 2 : 1)) return "";
  return `You sent somebody out only ${trips === 1 ? "once" : `${trips} times`}. A den takes about ${pair ? "twenty" : "ten"} trips, so go whenever a lane is quiet.`;
}
/** As many waves sent for in a row as this, and the last of them came too soon. */
const LONG_RUN = 3;
/** Fewer trips than this and no den was ever going to come down. */
const TOO_FEW = 9;

/** A lane beside this one with twice the throwers in it, three at the least, and no Dolly: where she would have done some good. */
const strongBeside = (g: Game, row: number): number | undefined => {
  const n = (r: number) => g.birds.filter((b) => b.row === r && throwsAhead(b.kind)).length;
  return [row - 1, row + 1].find((r) => r >= 0 && n(r) >= Math.max(3, n(row) * 2) && !g.birds.some((b) => b.row === r && b.kind === "dolly"));
};

/** What was still in the pocket, and what it would have done about it. */
function pocketLoss({ id, used }: Pocket, who: RaiderId, lane: string): string {
  switch (id) {
    case "firework": return `There was a firework in your pocket. It would have ${isBoss(who) || who === "slink" ? `given ${named(who)} a fright` : `cleared ${lane}`}.`;
    case "bell": return "There was a supper bell in your pocket. Ring it between two raids that come too close together.";
    case "lolly": return "There were lollies in your pocket. They make every card and power ready at once.";
    case "treats": return used
      ? "There was a treat left in the tin. A badger or a goat that has had one will stand in a lane and hold it for you."
      : `There was a tin of treats in your pocket. ${canBeWon(who) ? `The ${RAIDERS[who].name.toLowerCase()} that got in` : "Somebody near the front"} could have been on your side.`;
    case "flour": return "There was a bag of flour in your pocket. It stops everybody in the yard for a few seconds.";
    case "vane": return used ? "There was another turn left in the weathervane. The second is best kept for the last big raid."
      : "There was a weathervane in your pocket. Rain slows whoever is on foot, and throws hit harder with the wind behind them.";
  }
}

/** One line of advice that follows from what happened. The first that fits is the one, so the plainest mistakes come first. `hand` is the cards there were. */
export function lossAdvice(g: Game, hand: readonly FlockId[]): string {
  const { tally } = g;
  const has = (k: FlockId) => hand.includes(k);
  if (g.nests) {
    const goldies = g.birds.filter((b) => b.kind === "goldie").length;
    if (goldies) return `${goldies === 1 ? "One Goldie was" : `${some(goldies)} Goldies were`} never reached. Each one eaten pays ${GOLDIE_PAYS} corn, so go for those first.`;
    return "Every Goldie paid up. Try the cheaper raiders where a lane will let them through.";
  }
  if (g.aim?.failed) return aimLoss(g).advice;
  const apart = duoAdvice(g);
  if (apart) return apart;
  const row = g.lostRow;
  const who = g.lostTo ?? "fox";
  const lane = laneName(row, g.level);
  const throwing = g.birds.filter((b) => b.row === row && throwsAhead(b.kind)).length;
  const never = !throwing && !tally.eaten[row];
  const waiting = g.belt?.length ?? 0;
  if (g.eggs) {
    if (never) return `Nothing in ${lane} could throw. Put a chicken in a lane before cracking the eggs there.`;
    const out = g.raiders.filter((r) => r.hp > 0).length;
    if (out >= 4) return `There were ${out} raiders out at once. Crack an egg, see to what comes out, then crack the next.`;
    if (waiting >= 2) return `There were ${waiting} chickens still waiting on the belt. Set them down before cracking any more.`;
    return "Crack the furthest out first, and in a lane with something in it that throws.";
  }
  if (g.ends) {
    const line = endsLoss(g, has, lane);
    if (line) return line;
  }
  if (never && isWater(g.level, row)) {
    if (has("puddles")) return "There was no Puddles in the flooded lane, and nobody else can stand on water.";
    if (g.level.week) return "Only Puddles can stand in the flooded lane. Another week, have her fresh for the wet night.";
    // Some yards deal the cards, and it is no use asking for others.
    return `Only Puddles can stand in the flooded lane${g.level.given ? ", and she was not among the cards dealt." : ". Take her next time."}`;
  }
  if (never && isFlooded(g, row))
    return `The river was up in ${lane} and nobody was there. Only Puddles and Brolly can be set down in a flood, so put a thrower in every lane before it comes.`;
  if (never && g.barrow) {
    const rider = inBarrow(g);
    if (!rider) return `Nothing in ${lane} could throw, and the wheelbarrow was empty. A thrower in it can be in whichever lane needs her.`;
    if (THROWS[rider.kind]) return `Nothing in ${lane} could throw. The wheelbarrow holds one lane at a time, so wheel it to whoever is furthest along.`;
  }
  if (never && row === PADDOCK) return "Nobody in the paddock could throw. The sign on the gate says when it will open next, so have somebody there by then, or bar it.";
  const cross = crossingIn(g.level.terrain, row);
  if (never && cross) return `Nothing in ${lane} could throw. Whoever starts in ${laneName(cross.to)} comes out there, past the crossing.`;
  if (never && !g.ends && g.birds.some((b) => b.row === row && b.kind === "olive"))
    return `Olive throws behind her, so nothing in ${lane} could throw at what was in front. She wants a thrower with her.`;
  const road = g.cart ? cartLoss(g, row, lane, has) : "";
  if (road) return road;
  if (never)
    return !g.belt && g.corn >= 100
      ? `Nothing in ${lane} could throw, and there were ${g.corn} corn unspent.`
      : `Nothing in ${lane} could throw. Put one thrower in every lane before a second in any.`;
  if (g.siege) {
    const line = siegeAdvice(g);
    if (line) return line;
  }
  if (g.level.stand && isBoss(who) && has("pepper") && (tally.calls.pepper ?? 0) < 2) return `Two or three Peppers, one after another, take most of ${named(who)}. Keep the corn back for them.`;
  if (g.level.stand && g.heat) {
    const line = sunLoss(g, has, lane);
    if (line) return line;
  }
  if (g.level.stand && g.corn >= UNSPENT) return `There were ${g.corn} corn unspent, and there is no tomorrow to keep it for.`;
  if (waiting >= 4) return `There were ${waiting} cards waiting on the belt. They are free, so keep setting them down.`;
  if (!g.belt && !g.level.hard && g.corn >= rebuildPrice(g)) return `You had ${g.corn} corn, and a new bale there was ${rebuildPrice(g)}. Tap where one stood to build it back up.`;
  if (g.gold > 0) return `There was a golden cob still in hand. A chicken in ${lane} could have used it.`;
  if (g.pocket && pocketLeft(g.pocket)) return pocketLoss(g.pocket, who, lane);
  const day = g.fete ? feteLoss(g, row, lane, has) : "";
  if (day) return day;
  if (row === PADDOCK && !g.gate!.bars) return `The gate was never barred. The first bar is ${barPrice(g)} corn, and while it holds nobody comes down the paddock.`;
  const cow = cowOut(g);
  if (cow && throwing && cowLane(cow) === row)
    return `${COW} was standing in ${lane}, and nothing thrown got past her. ${shooer(g) ? `${shooer(g)} can send her home, or a little` : "A little"} corn left near her will bring her along.`;
  const between = gangLoss(g, has, lane);
  if (between) return between;
  if (who === "mole") {
    if (has("olive")) return "Moles come up behind the throwers. Olive throws that way, so stand her a few squares out in any lane they make for.";
    if (has("shelly")) return "Moles come up behind the throwers. A Shelly in the second square of a lane is waiting for them.";
    if (has("rusty")) return "Moles come up behind the throwers. Rusty's crow brings them up early, in front of him.";
    return "Moles come up in the second square. A thrower in the first one still gets a go at them.";
  }
  if (who === "hawk")
    return has("olive") && !has("tom") ? "Hawks land behind the first chicken in a lane. If that is Olive, it is just where she throws." : has("tom") ? "Hawks fly over the first chicken in a lane, but not over Tom. Stand him in front." : "Hawks land behind the first chicken in a lane. Keep a second thrower well back.";
  if (who === "coat" || who === "rats" || who === "rat") {
    if (has("pepper")) return "Rats come out of the coat two at a time. A Pepper while it still has the coat on gets every one of them.";
    if (has("shelly")) return "Rats come out of the coat two at a time. A Shelly under the coat gets every one of them.";
    return `There are four rats to a coat, and they all have to be seen off. ${has("ziggy") ? "Ziggy's quills go through them all." : "Two throwers to a lane will keep up with them."}`;
  }
  const goldies = tally.calls.goldie ?? 0;
  if (!g.belt && has("goldie") && g.wave >= GOLDIES_BY && goldies < FEW_GOLDIES)
    return `${some(goldies)} ${goldies === 1 ? "Goldie" : "Goldies"} all night. Five or six, early on, pay for everyone else.`;
  const tall = g.harvest?.stalks.filter(([r]) => r === row).length ?? 0;
  if (g.harvest && g.harvest.burnt >= BURNT)
    return `${some(g.harvest.burnt)} chickens were lost to fires. ` + (has("puddles")
      ? "Nothing burns on the squares round a Puddles, so stand her in the middle of the rest."
      : "Shoo whoever is on straw that smokes, and half her corn comes back.");
  // Three of them have more to do with it than the water has, and are seen to further down.
  if (isFlooded(g, row) && who !== "otter" && who !== "toad" && who !== "stilts" && g.birds.some((b) => b.row === row && isSodden(g, b)))
    return `The river was up in ${lane}, and whoever sat there threw at half pace. ` + (has("brolly")
      ? "They stay dry on the squares round a Brolly."
      : has("puddles") ? "Puddles does not mind it, so give her a lane that floods." : "A second thrower there makes up for it.");
  const hot = g.birds.filter((b) => b.row === row && isHot(g, b)).length;
  if (hot && hot * 2 >= g.birds.filter((b) => b.row === row && THROWS[b.kind]).length)
    return `${hot === 1 ? "Somebody" : some(hot)} in ${lane} had wilted in the sun, and threw at half pace. ` + (has("minty")
      ? "Everyone on the squares round a Minty stays cool."
      : has("brolly") ? "Brolly's umbrella shades the square in front of her." : "Put throwers in the shade first, and mind where it is going.");
  if (tall >= 2)
    return `There was still tall corn in ${lane}, and nobody can throw at what she cannot see. ` + (has("dot")
      ? "Dot's lantern shows who is in it, and a chicken set down on it treads it flat."
      : "Set a chicken down on it to tread it flat.");
  if (!throwing)
    return `Everything that threw in ${lane} was eaten. ` + (has("tom")
      ? "Stand a Tom in front of the throwers."
      : has("flo") ? "Have Flo next to them before they are bitten." : "Keep the throwers further back.");
  if (!g.belt && g.corn >= PLENTY) return `There were ${g.corn} corn unspent. Tap a thrower in a lane that is struggling to promote her.`;
  const late = halfLoss(g, who, has);
  if (late) return late;
  if (who === "bruin") return "Bruin changes lane when he likes, so every lane needs throwers, and well back.";
  if (who === "reynard")
    return has("tom") ? "Reynard makes for the lane that throws least. A Tom in front stops his dash." : "Reynard makes for the lane that throws least, so leave none of them thin.";
  if (who === "boreas") {
    if (has("rusty")) return "Boreas stops before he howls. Rusty's crow in that moment spoils it, so keep his power for it.";
    return has("tom")
      ? "Boreas stops before he howls. A Tom right in front of him cuts it short, and nobody comes when he calls."
      : "Boreas stops before he howls. Hit him hard enough while his head goes back and nothing comes of it.";
  }
  if (who === "slink") switch (planOf(g, g.raiders.filter((r) => r.kind === "slink").sort((a, b) => a.x - b.x)[0])) {
    case "bucket":
      return "Slink's bucket takes a lot of eggs. " + (has("ziggy")
        ? "Ziggy's quills go straight through it."
        : has("maggie") ? "Maggie pulls it off him." : has("pepper") ? "A Pepper does not notice it." : "It wants three throwers in his lane.");
    case "edge": return "Slink goes over to a lane that throws less, once. Have as many throwers at the edges as in the middle.";
    case "spade": return `Slink digs under the first chicken he meets, and only once. ${has("tom") ? "A Tom right behind her" : "Somebody right behind her"} is there when he comes up.`;
    case "sack": return "Slink was after corn, and came through when there was none to be had. Two or three throwers to a lane stop him.";
    case "mask": return `Slink changes lanes twice. ${has("pepper") ? "Keep a Pepper back until he has." : "Have something that throws in every lane."}`;
  }
  if (who === "stoat" && g.level.cold)
    return has("dot")
      ? "Nobody can throw at a stoat she cannot see. Dot's lantern shows it up all down her lane."
      : "Nobody can throw at a stoat she cannot see. A chicken well out in front spots it for the rest of the lane.";
  if (who === "sledge")
    return "The first chicken in the way stops a sledge dead. " + (has("tom")
      ? "Stand a Tom well out in front, where the rest can throw at it."
      : "Keep one well out in front, where the rest can throw at it.");
  if (who === "tusker") {
    if (has("tom")) return "Tusker backs off, paws the ground and charges. A Tom in his lane sends him reeling, and that is when to hit him.";
    return has("clover")
      ? "Tusker paws the ground before he charges. With honey on his feet he trips, and that is when to hit him."
      : "Tusker paws the ground before he charges. A fence or mud in his lane sends him reeling, and that is when to hit him.";
  }
  if (who === "otter" && (isWater(g.level, row) || isFlooded(g, row)))
    return "An otter in water has its head under, and most of what is thrown goes over it. " + (has("puddles")
      ? "Puddles's stones skim along and hit it all the same."
      : has("clover") ? "With honey on it, it cannot dive." : "It comes up near a chicken, so keep one well out in front.");
  if (who === "toad") {
    if (has("clover")) return "A toad hops over the first chicken it comes to. With honey on its feet it cannot hop at all.";
    return "A toad hops over the first chicken it comes to. " + (has("tom") ? "It cannot clear Tom, so stand him in front." : "Keep a second thrower well back.");
  }
  if (who === "stilts")
    return "Stilts draws her neck back before she stabs, and the square she means is marked. " + (has("tom")
      ? "Leave Tom there, or shoo whoever it is, and her beak sticks. That is when to hit her."
      : "Shoo whoever is on it, and her beak sticks. That is when to hit her.");
  if (who === "lizard") {
    if (g.heat && !has("ziggy")) return "A lizard is quick in the sun and slow in the shade. " + (has("tom")
      ? "Tom out in front holds it up while the rest throw."
      : "Throwers further back have longer to see to it.");
    return "The throw that should finish a lizard only gets its tail, once. " + (has("ziggy")
      ? "Ziggy's quills get the whole of it."
      : has("pepper") || has("shelly") ? "A blast gets the whole of it." : "Two throwers to a lane will finish it.");
  }
  if (who === "goat")
    return "A goat butts the first chicken it comes to back a square. " + (has("tom")
      ? "Tom does not budge, and the goat sees stars. That is when to hit it."
      : "With somebody right behind her she stays where she is.");
  if (who === "percival") {
    if (has("rusty")) return "Nobody in Percival's lane can throw while his tail is open. Rusty's crow shuts it, so stand him near.";
    if (has("pepper")) return "Nobody in Percival's lane can throw while his tail is open. Keep a Pepper for then: she does half as much again.";
    return has("duke")
      ? "Nobody in Percival's lane can throw while his tail is open. Duke's boots reach him from the next one."
      : "Nobody in Percival's lane can throw while his tail is open. Hit him hard while it is going up and it never opens.";
  }
  if (who === "raccoon")
    return "A raccoon carries off the first chicken it comes to, but not Tom, and puts down what it has when it is seen off. " + (has("tom")
      ? "Stand him in front."
      : "Two throwers to a lane will get it in time.");
  if (who === "newt") return `A great newt mends as soon as it is let alone. ${has("pepper") ? "A Pepper gets it in one, and" : "Any"} two throwers in a lane keep it from it.`;
  if (g.raiders.some((r) => r.kind === "hedgehog" && r.hp > 0))
    return "There was a hedgehog about, patching up the rest. " + (has("ziggy")
      ? "Ziggy's quills go through to it."
      : has("duke") ? "Duke's boots land on it." : "See off whoever is in front of it, and it is next.");
  if ((g.run?.n ?? 0) >= LONG_RUN) return `You had sent ${g.run!.n} waves early in a row. A run is only corn, so when a lane is thin let the next one come in its own time.`;
  const drawn = has("dolly") && !isBoss(who) ? strongBeside(g, row) : undefined;
  if (drawn !== undefined) return `There were more throwers in ${laneName(drawn, g.level)}. Dolly in front there has raiders over from both sides.`;
  if (throwing === 1) return `One thrower was not enough for ${named(who, "a")}. Two or three to a lane by the big raids.`;
  if ((who === "wolf" || who === "badger") && has("pepper")) return `Keep a Pepper back for ${named(who, "a")}. She does more to one than a whole lane of eggs.`;
  if (g.level.stand) return "The raids are the same every time. A lane with few raiders can spare a chicken for this one.";
  if (g.gate && g.gate.bars >= 3) return `You barred the gate ${g.gate.bars} times. Each bar costs more than the last, so let them come once and hold the paddock.`;
  if (tally.early >= 3) return `You sent ${tally.early} waves early. The corn is good, but only once every lane is holding.`;
  if (!g.belt && !tally.promoted) return "Nobody was promoted. Tap a thrower to make her worth nearly two, in one square.";
  const owl = owlOf(g);
  if (owl && !owl.had && tooNear(g, owl).length) return `${OWL} never settled. With the squares round her post left free, she takes a small raider now and then.`;
  if (g.level.swell && !g.siege && g.wave >= FULL_BY) return `On Hard the raids are at their toughest from wave ${FULL_BY} on. Have a promotion or two in every lane by then.`;
  return "It was close. A little more in every lane before the big raids.";
}
