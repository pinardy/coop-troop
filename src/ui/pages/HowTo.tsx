import { useRef, useState, type ReactNode } from "react";
import { FLOCK, PAIRINGS, POP_PAYS, RUN_MOST, RUN_STEP, type FlockId, type Pairing, type RaiderId } from "../../game";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, STRAW, STRAW_DEEP } from "../../palette";
import { drawChicken, drawRosette, REST, type Pose } from "../../render/figures/chicken";
import { drawnAt } from "../../render/figures/chicks";
import { STILL, drawRaider } from "../../render/figures/critters";
import { drawAct } from "../../render/figures/gang";
import { drawHatAlone } from "../../render/figures/hats";
import { pedlarFace } from "../../render/figures/pedlar";
import { drawVisitor } from "../../render/figures/visitors";
import { drawMark } from "../../render/figures/marks";
import { drawBolt } from "../../render/hud/power";
import { drawJoint } from "../../render/hud/team";
import { text } from "../../render/text";
import { drawBale, drawCorn, drawEgg, drawGoldCob, drawHeart, drawShot, drawStar, oval, roundRect } from "../../render/yard/things";
import { drawPopcorn } from "../../render/yard/popcorn";
import { drawLapping, drawSodden, drawTub } from "../../render/yard/flood";
import { drawBlaze, drawStand } from "../../render/yard/harvest";
import { drawHot } from "../../render/yard/heat";
import { drawCold, paintIce } from "../../render/yard/snow";
import { hedgeOf } from "../../render/yard/field";
import { drawDen } from "../../render/yard/dens";
import { drawEyes } from "../../render/yard/hedge";
import { chick, drawLamp } from "../../render/yard/aims";
import { drawShutGate } from "../../render/yard/gate";
import { drawPlaster, drawSmitten } from "../../render/yard/fuss";
import { drawTool } from "../../render/yard/tools";
import { drawFriend } from "../../render/yard/friend";
import { along } from "../../render/yard/duo";
import { drawDog } from "../../render/yard/dog";
import { drawPocketThing } from "../../render/yard/pocket";
import { drawGust, drawMoon } from "../../render/yard/weather";
import { Icon } from "../common/Icon";
import { sharpness, usePainted } from "../common/Picture";
import { Page } from "../common/Page";
import "../../styles/howto.css";

// How to play, to be taken in at a glance: the whole basic game on one screen, in pictures, and two
// more tabs for what the yard does not explain where it happens.

type Ctx = CanvasRenderingContext2D;
/** Draws a picture 100 units high and `w` wide, whatever shape its box is. */
type Draw = (ctx: Ctx, w: number) => void;

/** A picture that fills its box, drawn again only when the box changes. */
function Pic({ draw }: { draw: Draw }) {
  const ref = useRef<HTMLCanvasElement>(null);
  usePainted(ref, [draw], (canvas, w, h) => {
    if (!h) return;
    const sharp = sharpness();
    canvas.width = Math.round(w * sharp);
    canvas.height = Math.round(h * sharp);
    const ctx = canvas.getContext("2d")!;
    ctx.scale((h * sharp) / 100, (h * sharp) / 100);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    draw(ctx, (w * 100) / h);
  });
  return <span className="how-pic" aria-hidden="true"><canvas ref={ref} /></span>;
}

/** The yard's own two greens, in squares counted from the middle of the picture. */
function grass(ctx: Ctx, w: number, rows: number) {
  const s = 100 / rows;
  const n = Math.ceil(w / 2 / s);
  for (let row = 0; row < rows; row++) for (let col = -n; col < n; col++) {
    ctx.fillStyle = (row + col) & 1 ? "#7cc46c" : "#70b962";
    // A hair over, or the seams show.
    ctx.fillRect(w / 2 + col * s, row * s, s + 0.4, s + 0.4);
  }
}

function hen(ctx: Ctx, kind: FlockId, x: number, y: number, z: number, pose: Partial<Pose> = {}) {
  ctx.save();
  oval(ctx, x, y, 26 * z, 6 * z, "rgba(20,8,2,0.2)");
  ctx.translate(x, y);
  ctx.scale(z, z);
  drawChicken(ctx, drawnAt(kind), { ...REST, rot: 0.05, hx: 2, ...pose });
  ctx.restore();
}

/** `x` is where its nose is. It faces left. */
function raider(ctx: Ctx, kind: RaiderId, x: number, y: number, z: number, tip = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tip);
  ctx.scale(z, z);
  drawRaider(ctx, kind, STILL);
  ctx.restore();
}

function egg(ctx: Ctx, x: number, y: number, z: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  drawShot(ctx, "egg", z, t);
  ctx.restore();
}

/** Strokes behind something that is moving. */
function speed(ctx: Ctx, x: number, y: number, lens: readonly number[], gap: number) {
  ctx.strokeStyle = "rgba(255,246,227,0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  lens.forEach((len, i) => {
    ctx.moveTo(x, y + i * gap);
    ctx.lineTo(x - len, y + i * gap);
  });
  ctx.stroke();
}

/** A pop-hole in the henhouse wall, with the nest in it. `y` is its sill. */
function nest(ctx: Ctx, x: number, y: number) {
  for (const [r, fill] of [[29, CREAM_DEEP], [23, "#3f2316"]] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.arc(x, y - 36, r, Math.PI, 0);
    ctx.lineTo(x + r, y);
    ctx.fill();
  }
  oval(ctx, x, y - 5, 23, 8, STRAW_DEEP);
  for (const [dx, dy] of [[-10, -14], [10, -13], [0, -17]]) {
    oval(ctx, x + dx, y + dy, 7, 9, CREAM);
    oval(ctx, x + dx + 1, y + dy + 3.4, 4.4, 3.4, CREAM_DEEP);
  }
  ctx.fillStyle = STRAW;
  ctx.beginPath();
  ctx.ellipse(x, y - 5, 24, 9, 0, 0, Math.PI);
  ctx.fill();
}

const henhouse: Draw = (ctx, w) => {
  grass(ctx, w, 1);
  const wall = w / 2 - 38;
  ctx.fillStyle = BARN;
  ctx.fillRect(0, 0, wall, 100);
  ctx.fillStyle = BARN_DEEP;
  for (let y = 18; y < 100; y += 20) ctx.fillRect(0, y, wall, 1.6);
  ctx.fillStyle = CREAM_DEEP;
  ctx.fillRect(wall - 6, 0, 6, 100);
  nest(ctx, wall - 42, 86);
  raider(ctx, "fox", w / 2 + 4, 82, 0.95);
};

const corn: Draw = (ctx, w) => {
  grass(ctx, w, 1);
  const x = w / 2;
  hen(ctx, "goldie", x - 58, 86, 0.8, { wing: 0.9, beak: 0.6, eye: "happy" });
  drawCorn(ctx, x + 2, 70, 19, -0.5);
  drawCorn(ctx, x + 78, 72, 19, -0.35);
  ctx.save();
  ctx.translate(x + 42, 0);
  ctx.rotate(Math.PI / 2);
  speed(ctx, 16, -8, [10, 14, 10], 8);
  ctx.restore();
  drawCorn(ctx, x + 42, 39, 19, -0.6);
};

const placing: Draw = (ctx, w) => {
  grass(ctx, w, 1);
  const x = w / 2;
  // Her card, as it is on the tray.
  const cx = x - 92, cy = 8;
  ctx.fillStyle = "rgba(20,8,2,0.35)";
  roundRect(ctx, cx, cy + 3, 66, 84, 10);
  ctx.fill();
  ctx.fillStyle = STRAW;
  roundRect(ctx, cx, cy, 66, 84, 10);
  ctx.fill();
  ctx.fillStyle = CREAM;
  roundRect(ctx, cx + 4, cy + 4, 58, 54, 7);
  ctx.fill();
  hen(ctx, "henrietta", cx + 31, cy + 56, 0.5);
  drawCorn(ctx, cx + 17, cy + 71, 9);
  text(ctx, String(FLOCK.henrietta.cost), cx + 41, cy + 77, 18, "#2b1a12", "center", 700, 0);
  // The square she is to go in, and the way there.
  ctx.fillStyle = "rgba(255,246,227,0.4)";
  roundRect(ctx, x + 10, 9, 82, 82, 8);
  ctx.fill();
  ctx.globalAlpha = 0.6;
  hen(ctx, "henrietta", x + 48, 84, 0.72);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = ctx.fillStyle = CREAM;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 19, 50);
  ctx.lineTo(x - 5, 50);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 6, 50);
  ctx.lineTo(x - 6, 41);
  ctx.lineTo(x - 6, 59);
  ctx.fill();
};

const lanes: Draw = (ctx, w) => {
  grass(ctx, w, 3);
  const x = w / 2;
  ([["henrietta", 20, 58], ["pip", 34, 70], ["henrietta", 6, 44]] as const).forEach(([kind, at, nose], i) => {
    const y = i * (100 / 3) + 29;
    hen(ctx, kind, x - 80, y, kind === "pip" ? 0.4 : 0.29, { beak: 0.5 });
    egg(ctx, x + at - 62, y - 13, 4.6, i * 2);
    egg(ctx, x + at - 18, y - 13, 4.6, i * 2 + 3);
    raider(ctx, "fox", x + nose - 8, y, 0.46);
  });
};

const bale: Draw = (ctx, w) => {
  grass(ctx, w, 1);
  const x = w / 2;
  speed(ctx, x - 62, 42, [24, 36, 24], 15);
  oval(ctx, x - 22, 87, 32, 6, "rgba(20,8,2,0.2)");
  drawBale(ctx, x - 22, 88, 33, 0.6);
  raider(ctx, "fox", x + 16, 66, 0.85, 0.5);
  for (const [dx, y, r] of [[18, 26, 7], [92, 22, 5], [36, 88, 5]]) drawStar(ctx, x + dx, y, r, STRAW);
};

const starry: Draw = (ctx, w) => {
  grass(ctx, w, 1);
  const x = w / 2;
  for (let i = -2; i <= 2; i++) {
    oval(ctx, x + i * 40, 91, 17, 4, "rgba(20,8,2,0.2)");
    drawBale(ctx, x + i * 40, 92, 17, 0);
  }
  for (const [dx, y, r] of [[-44, 32, 19], [0, 27, 23], [44, 32, 19]]) {
    drawStar(ctx, x + dx, y + 3, r, "#2b1a12");
    drawStar(ctx, x + dx, y, r, STRAW);
  }
};

const BASICS: [string, string, Draw][] = [
  ["Guard the henhouse", "One raider inside ends the night.", henhouse],
  ["Pick up corn", "Goldies at the back scratch up more.", corn],
  ["Place chickens", "Tap a card, then a square.", placing],
  ["A thrower in every lane", "She only throws down her own.", lanes],
  ["Bales save a lane once", "After that, it is open.", bale],
  ["Hold every wave", "Every bale left is three stars.", starry],
];

/** A curved arrow back round to where it started. */
const back: Draw = (ctx) => {
  hen(ctx, "pip", 46, 94, 0.9);
  ctx.strokeStyle = ctx.fillStyle = CREAM;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(50, 48, 41, -Math.PI * 0.72, Math.PI * 0.12);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6, 30);
  ctx.lineTo(30, 3);
  ctx.lineTo(37, 33);
  ctx.fill();
};

/** What there is to do with the flock, and what a night may bring. */
const YOURS: [string, string, Draw][] = [
  ["Wrong square?", "For three seconds, Shoo is Undo. After that, half her corn back.", back],
  ["Promotions", "Tap a chicken. Pay twice her price, and pick one of two.", (ctx) => {
    drawRosette(ctx, 31, 34, 25, 1);
    drawRosette(ctx, 70, 42, 25, 2);
  }],
  ["Powers", "Once promoted, she has one. When her bolt lights up, tap her.", (ctx) => {
    oval(ctx, 50, 50, 42, 42, "#2b1a12");
    oval(ctx, 50, 50, 35, 35, STRAW);
    drawBolt(ctx, 50, 50, 35, "#2b1a12");
  }],
  ["Two odd cobs", "Golden: a raider drops it. Give it to a chicken. Red: popcorn, so tap it fast for " + POP_PAYS + " corn.", (ctx) => {
    drawGoldCob(ctx, 28, 34, 22, 0);
    drawPopcorn(ctx, 68, 64, 19, 0.72, 0);
  }],
  ["New bales", "Tap where one stood to buy another. It earns no stars.", (ctx) => drawBale(ctx, 50, 90, 40, 0)],
  ["Tools", "Hold night 3, then take up to two kinds along. Tap a fence to turn it round.", (ctx) => {
    ctx.translate(50, 97);
    ctx.scale(1.08, 1.08);
    drawTool(ctx, "fence");
  }],
  ["Fern", "Tap her, then a lane. She barks raiders back a step. Nights 4, 6 and 8 each teach her a trick.", (ctx) => {
    ctx.translate(50, 96);
    ctx.scale(1.3, 1.3);
    drawDog(ctx, { how: "alert", t: 0 });
  }],
  ["Mildred and Tibbs", "From nights 9 and 14, in Fern's place. Pick under Extras. She honks at sneaks, he hunts the small ones.", (ctx) => {
    ctx.translate(-4, 8);
    ctx.scale(0.64, 0.64);
    drawFriend(ctx, "goose");
    ctx.translate(66, 46);
    drawFriend(ctx, "cat");
  }],
  ["Olive and Fidget", "Olive throws behind her, at what has got past. Tap Fidget, then a square, and she trots there.", (ctx) => {
    hen(ctx, "olive", 34, 92, 0.6);
    hen(ctx, "fidget", 76, 97, 0.6);
  }],
  ["Flo and Dolly", "A plaster: she takes a third less from bites. A heart: it is staring at Dolly, so throws hit it half as hard again.", (ctx) => {
    hen(ctx, "flo", 24, 94, 0.5);
    hen(ctx, "dolly", 76, 94, 0.5);
    drawPlaster(ctx, 27, 24);
    drawSmitten(ctx, 74, 25, 13);
  }],
  ["Upgrades", "Stars buy each chicken one of two, on The flock page. More stars add the other.", (ctx) => drawStar(ctx, 50, 53, 46, STRAW)],
  ["Traits", "Hold five nights with a chicken. Then pick her one in The flock.", (ctx) => {
    hen(ctx, "goldie", 40, 95, 0.72, { eye: "happy" });
    drawHeart(ctx, 78, 24, 17, BARN);
  }],
  ["Chicks", "Two with traits and ten nights each can have one, in The flock. She has a trait from each.", (ctx) => {
    hen(ctx, "goldie", 68, 95, 0.74, { eye: "happy" });
    ctx.translate(27, 95);
    ctx.scale(0.86, 0.86);
    drawChicken(ctx, drawnAt("goldie", 0), { ...REST, eye: "happy" });
  }],
  ["The farm", "Corn left over at sunrise goes into the barn. It builds things that last, or buys something for your pocket.", (ctx) => {
    ctx.fillStyle = "#4a2a1a";
    ctx.beginPath();
    [[4, 46], [20, 20], [50, 4], [80, 20], [96, 46]].forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.fill();
    ctx.fillStyle = BARN;
    ctx.beginPath();
    [[12, 96], [12, 44], [26, 24], [50, 12], [74, 24], [88, 44], [88, 96]].forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.fill();
    ctx.fillStyle = "#3f2316";
    ctx.fillRect(30, 54, 40, 42);
    drawCorn(ctx, 50, 76, 19);
  }],
  ["Your pocket", "One thing to use in a night, bought at the farm. A treat brings a raider over to your side. The weathervane turns the weather.", (ctx) => {
    drawPocketThing(ctx, "treats");
  }],
];
const NIGHTS: [string, string, Draw][] = [
  ["Eyes in the hedge", "Somebody is about to step out into that lane.", (ctx, w) => {
    ctx.fillStyle = hedgeOf("day", false, false)[0];
    ctx.fillRect(w / 2, 0, w / 2, 100);
    drawEyes(ctx, w / 2 + 8, 50);
  }],
  ["Marked raiders", "A badge means a twist, and corn on it. Tap the raider to ask.", (ctx) => {
    raider(ctx, "fox", 6, 92, 0.84);
    drawMark(ctx, "sneaky", 30, 20, 13);
    drawMark(ctx, "quick", 74, 20, 13);
  }],
  ["Ice and cold", "Raiders slide a square on ice. A cold snap slows any chicken not beside Ember.", (ctx) => {
    ctx.save();
    ctx.translate(4, 46);
    ctx.scale(0.92, 0.5);
    paintIce(ctx, { fx: 0, fy: 0 }, [[0, 0]]);
    ctx.restore();
    hen(ctx, "ember", 42, 88, 0.72);
    drawCold(ctx, 84, 18, true);
  }],
  ["Tall corn and fire", "Raiders hide in tall corn. Set a chicken on it to tread it flat. Smoke means fire.", (ctx) => {
    ctx.translate(0, 4);
    ctx.scale(0.72, 0.9);
    drawStand(ctx, 40, 68, 96);
    drawBlaze(ctx, 104, 96);
  }],
  ["Something else to do", "Some nights have more to guard than bales: chicks, a lantern, a basket. The stars are for that.", (ctx) => {
    drawLamp(ctx, 34, 90, 0.8, 0);
    chick(ctx, 78, 90, REST, 0.72);
  }],
  ["The river", "In spring it comes up in a lane or two. Whoever is there is slow, unless Brolly is beside her.", (ctx) => {
    ctx.save();
    ctx.scale(0.92, 0.92);
    const b = { kind: "henrietta" } as const;
    drawTub(ctx, 40, 86, b, false);
    hen(ctx, "henrietta", 40, 88, 0.72);
    drawTub(ctx, 40, 86, b, true);
    drawLapping(ctx, 40, 95, 86, 0);
    ctx.restore();
    drawSodden(ctx, 84, 22, true);
  }],
  ["Sun and shade", "Too long in the summer sun and a chicken wilts. Shade, water or Minty puts her right.", (ctx) => {
    ctx.fillStyle = "#b4bd6c";
    ctx.fillRect(4, 62, 96, 34);
    ctx.fillStyle = "rgba(22,38,74,0.34)";
    ctx.fillRect(4, 62, 44, 34);
    hen(ctx, "minty", 28, 88, 0.62);
    hen(ctx, "pip", 76, 88, 0.62);
    drawHot(ctx, 88, 24, 1);
  }],
  ["Easy, Normal, Hard", "Each has a medal. Easy earns one star. Hard has no bales, and tougher raids later on.", (ctx) => {
    // A round, a shield and a diamond, as the medals are.
    ["#b9713a", "#cdd3da", STRAW].forEach((fill, i) => {
      ctx.save();
      ctx.translate(22 + i * 28, 40 + (i % 2) * 26);
      if (i === 2) ctx.rotate(Math.PI / 4);
      for (const [r, color] of [[18, "#2b1a12"], [14, fill]] as const) {
        ctx.fillStyle = color;
        if (i === 1) {
          ctx.beginPath();
          ctx.moveTo(-r, -r);
          ctx.lineTo(r, -r);
          ctx.arc(0, 0, r, 0, Math.PI);
        } else roundRect(ctx, -r, -r, r * 2, r * 2, i ? r * 0.4 : r);
        ctx.fill();
      }
      ctx.restore();
    });
  }],
  ["Early in a row", `Each wave you send early after another pays ${RUN_STEP} corn more, up to ${RUN_MOST}. A spent bale ends the run.`, (ctx) => {
    drawCorn(ctx, 44, 62, 34);
    ctx.fillStyle = BARN;
    roundRect(ctx, 46, 8, 50, 34, 17);
    ctx.fill();
    text(ctx, "×3", 71, 34, 26, CREAM, "center", 700, 0);
  }],
  ["Weather", "Wind, or a clear moon, on some nights you have held before.", (ctx) => {
    ctx.fillStyle = "#26304f";
    roundRect(ctx, 4, 6, 92, 92, 14);
    ctx.fill();
    drawMoon(ctx, 66, 34, 17);
    drawGust(ctx, 40, 72, 24, 1, CREAM);
  }],
  ["The gate", "On two special nights a sixth lane opens for a wave or two. Fill it, or tap the gate to bar it for corn.", (ctx) => {
    drawShutGate(ctx, 50, 94, 1.7);
  }],
  ["The pedlar", "Mr Pye may call on nights you have held before. Every bargain has a catch.", pedlarFace],
  ["Visitors", "A cow or an owl, on some nights you have held before. Work round her, or make use of her.", (ctx) => drawVisitor(ctx, "cow")],
  ["Slink", "The fox in the red scarf, from night 5. He watches how you play. The sheet says what he is up to.", (ctx) => {
    ctx.translate(4, 94);
    ctx.scale(0.86, 0.86);
    drawRaider(ctx, "slink", { ...STILL, gear: "mask" });
  }],
  ["The second year", "Hold a night, and it comes round again with one thing changed. Look under Second year on the Nights page.", (ctx) => {
    ctx.translate(50, 88);
    drawHatAlone(ctx, "sapling", 42);
  }],
  ["Further afield", "A henhouse on wheels, raiders in pairs, and a night for each of the flock. Look under Special on the Nights page.", (ctx) => {
    ctx.translate(2, 86);
    ctx.scale(0.82, 0.82);
    drawAct(ctx, "rider");
  }],
  ["Puzzles", "Crack eggs, play the foxes, make a last stand, build a yard, or try the Sandbox.", (ctx) => {
    ctx.translate(50, 86);
    ctx.scale(1.25, 1.25);
    drawEgg(ctx, 0, 0, true, 0);
  }],
  ["Dens", "On some special nights. Tap a chicken in a lane with one and send her at it. Knock down all three to win.", (ctx) => {
    ctx.translate(54, 96);
    ctx.scale(0.92, 0.92);
    drawDen(ctx, 3);
  }],
  ["Two players", "Side by side, scan each other's codes. Further apart, send links.", (ctx) => {
    hen(ctx, "rusty", 32, 92, 0.6);
    hen(ctx, "henrietta", 68, 95, 0.6);
  }],
  ["Joint moves", "With two: answer a power with a power inside six seconds. Tap their corn to give 25.", (ctx) => {
    hen(ctx, "tom", 24, 94, 0.42);
    hen(ctx, "henrietta", 77, 94, 0.52);
    drawJoint(ctx, 50, 30, 27);
  }],
  ["Made for two", "Three nights with a fence, and a side each. Drag a chicken over it, and she is theirs to use.", (ctx) => {
    hen(ctx, "tom", 24, 94, 0.42);
    hen(ctx, "henrietta", 72, 60, 0.42);
    along(ctx, 0, 100, 88, 34);
  }],
  ["Leaving", "The night waits on the title, until you start another.", (ctx) => {
    ctx.fillStyle = BARN;
    roundRect(ctx, 6, 8, 88, 88, 14);
    ctx.fill();
    nest(ctx, 50, 90);
  }],
];

/** The squares of a pairing: straw for the one who gives it, cream for where it reaches. */
function squares(ctx: Ctx, cells: readonly [x: number, y: number, fill: string][]) {
  for (const [x, y, fill] of cells) {
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, 30, 30, 6);
    ctx.fill();
  }
}

/** The two it is between, standing as they have to stand: one over the other, or one behind the other. */
const pairPic = (p: Pairing): Draw => (ctx) => {
  const to = p.to === "throwers" ? "henrietta" : p.to === "others" ? "pip" : p.to[0];
  if (p.where === "beside") {
    hen(ctx, p.from, 50, 47, 0.42);
    hen(ctx, to, 50, 97, 0.42);
  } else {
    hen(ctx, to, 26, 80, 0.55);
    hen(ctx, p.from, 72, 80, 0.55);
  }
};

/** What is under Neighbours: what next to means, and then each pairing once. */
const PAIRS: [string, string, Draw][] = [
  ["Next to", "Above and below: the same column, one lane over. Behind: one square nearer the henhouse.", (ctx) => {
    squares(ctx, [[35, 35, STRAW], [35, 2, CREAM], [35, 68, CREAM], [2, 35, CREAM_DEEP]]);
  }],
  ...PAIRINGS.filter((p, i) => PAIRINGS.findIndex((o) => o.name === p.name) === i).map((p): [string, string, Draw] => [p.name, p.line, pairPic(p)]),
];

const Key = ({ children }: { children: ReactNode }) => <kbd>{children}</kbd>;

/** What to do, how with a finger or a mouse alike, what only a mouse can do, and the key. */
const CONTROLS: [string, string, string, ReactNode][] = [
  ["Pick up corn", "Tap it, or swipe", "", null],
  ["Place a chicken or a tool", "Card, then square. Or drag", "", <><Key>1</Key> to <Key>9</Key></>],
  ["Put a card down", "Tap it again", "Right-click", <Key>Esc</Key>],
  ["Ask about a card", "Hold it", "Rest on it", null],
  ["Ask about a raider", "Tap it", "", null],
  ["Promote", "Tap her", "", <><Key>U</Key> or <Key>I</Key></>],
  ["Use her power", "Tap her, once promoted", "Rest on her to read it", <Key>Q</Key>],
  ["Shoo", "Shoo, then her", "", <Key>S</Key>],
  ["Undo", "The same button", "", <Key>Z</Key>],
  ["Give a golden cob", "The cob, then her", "", <Key>G</Key>],
  ["Send Fern, or whoever helps", "Them, then a lane. Or drag", "", <Key>D</Key>],
  ["Move Fidget", "Her, then a square. Or drag", "", <><Key>M</Key>, then <Key>Enter</Key></>],
  ["Turn the signpost", "Tap the hedge end of a lane", "", <><Key>↑</Key> <Key>↓</Key></>],
  ["Fill the lantern, fetch the basket", "Tap it", "", <Key>O</Key>],
  ["Dens: send her out, or call her home", "Her, then the button", "", <Key>R</Key>],
  ["Send the next wave", "Send them", "", <Key>Space</Key>],
  ["Bar the gate", "Tap it", "", <Key>B</Key>],
  ["Take what the day brings", "Tap it", "", <Key>T</Key>],
  ["Double speed", "The arrows", "", <Key>F</Key>],
  ["Pause", "The bars", "", <Key>P</Key>],
  ["Sandbox: wave, raiders, tools", "Under the yard", "", <><Key>←</Key> <Key>→</Key> <Key>R</Key> <Key>T</Key></>],
  ["Two players: flag a lane", "Look, then the lane", "", <Key>L</Key>],
  ["Two players: give corn", "Tap theirs, or hold it", "", <Key>C</Key>],
  ["Made for two: pass a chicken", "Drag her over", "", <><Key>H</Key>, then <Key>Enter</Key></>],
  ["Made for two: pull your rope", "Tap the bell", "", <Key>B</Key>],
];

const TABS = ["Basics", "Your flock", "Nights", "Neighbours", "Controls"] as const;

const Cards = ({ of, small }: { of: typeof BASICS; small?: boolean }) => (
  <ul className={small ? "how-cards small" : "how-cards"}>
    {of.map(([head, line, draw]) => (
      <li key={head}>
        <Pic draw={draw} />
        <div>
          <h3>{head}</h3>
          <p>{line}</p>
        </div>
      </li>
    ))}
  </ul>
);

export function HowTo({ onBack, onTutorial }: { onBack(): void; onTutorial(): void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Basics");
  return (
    <Page
      title="How to play" icon="how"
      onBack={onBack}
      aside={
        <div className="row how-tabs">
          <button className="how-tutorial" onClick={onTutorial}><Icon name="tutorial" />Play the tutorial</button>
          {TABS.map((t) => <button key={t} className={tab === t ? "chip on" : "chip"} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}
        </div>
      }
    >
      <div className="howto">
        {tab === "Basics" && <Cards of={BASICS} />}
        {tab === "Your flock" && <Cards of={YOURS} small />}
        {tab === "Nights" && <Cards of={NIGHTS} small />}
        {tab === "Neighbours" && <Cards of={PAIRS} small />}
        {tab === "Controls" && (
          <table>
            <thead>
              <tr><td /><th scope="col">Tap or click</th><th scope="col">Mouse only</th><th scope="col">Key</th></tr>
            </thead>
            <tbody>
              {CONTROLS.map(([what, tap, mouse, key]) => (
                <tr key={what}>
                  <th scope="row">{what}</th>
                  <td>{tap}</td>
                  <td>{mouse}</td>
                  <td>{key}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Page>
  );
}
