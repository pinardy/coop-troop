import { BARN, BARN_DEEP, CARROT, CREAM, CREAM_DEEP, INK, LEAF, STRAW, STRAW_DEEP } from "../../palette";
import { drawStar, fillRound, oval } from "./things";

// The things that come out of the attic for the nights that come round with the calendar, each by itself and with its
// foot at the place it is given. What goes where is in fetedress.ts, and whatever moves is in fete.ts.

type Ctx = CanvasRenderingContext2D;

const SNOW = "#fbfdff";
const SNOW_DEEP = "#cbdce9";
const COAL = "#33302e";
const FIR = "#2f6b4d";
const FIR_PALE = "#438a62";
/** The bulbs on a string, in turn. Each is a shape of glow on dark green as well as a colour, and nothing goes by them. */
export const BULBS = [STRAW, "#e5563f", "#6fc3e8", "#8fd06f"] as const;

/** Repeatable noise, as the rest of the ground has it. */
export const noise = (n: number) => {
  const s = Math.sin(n * 91.7 + 17) * 43758.5453;
  return s - Math.floor(s);
};

/** Fills one shape. */
export function patch(ctx: Ctx, fill: string, trace: () => void) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  trace();
  ctx.fill();
}

function stroke(ctx: Ctx, color: string, width: number, trace: () => void) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  trace();
  ctx.stroke();
}

/** Has something drawn at a place, at a size and turned. */
export function at(ctx: Ctx, x: number, y: number, size: number, draw: () => void, turn = 0) {
  ctx.save();
  ctx.translate(x, y);
  if (turn) ctx.rotate(turn);
  ctx.scale(size, size);
  draw();
  ctx.restore();
}

export function bow(ctx: Ctx, x: number, y: number, r: number, fill: string, deep = BARN_DEEP) {
  for (const s of [-1, 1]) {
    patch(ctx, fill, () => {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + s * r * 0.7, y - r * 0.9, x + s * r, y - r * 0.3);
      ctx.quadraticCurveTo(x + s * r, y + r * 0.45, x, y);
    });
    stroke(ctx, fill, r * 0.24, () => {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + s * r * 0.4, y + r * 0.4, x + s * r * 0.5, y + r);
    });
  }
  oval(ctx, x, y, r * 0.24, r * 0.24, deep);
}

// ---- Midwinter ----

/** No two of the snowmen dress alike: what is on the head, and the scarf. */
const DRESSED = [["top", BARN], ["wool", "#3f7fb0"], ["pail", STRAW_DEEP], ["wool", LEAF], ["top", "#8a5a9e"]] as const;

/** A snowman, looking towards the hedge. `worn` is 0 while he is whole, 1 when an arm has gone and 2 when he has had about enough. */
export function snowman(ctx: Ctx, which: number, worn = 0) {
  const [hat, scarf] = DRESSED[which % DRESSED.length];
  oval(ctx, 0, 1, 36, 9, "rgba(20,30,60,0.2)");
  ctx.save();
  ctx.rotate(worn * -0.055);
  if (worn < 2) stroke(ctx, "#6a4829", 3.4, () => {
    ctx.moveTo(-15, -48);
    ctx.lineTo(-39, -61);
    ctx.moveTo(-31, -57);
    ctx.lineTo(-37, -68);
  });
  oval(ctx, 0, -20, 32, 23, SNOW_DEEP);
  oval(ctx, 2.5, -22, 29, 21, SNOW);
  oval(ctx, 0, -51, 22, 18, SNOW_DEEP);
  oval(ctx, 2, -52.5, 20, 16.5, SNOW);
  if (worn < 1) stroke(ctx, "#6a4829", 3.4, () => {
    ctx.moveTo(17, -51);
    ctx.lineTo(41, -66);
    ctx.moveTo(33, -61);
    ctx.lineTo(44, -58);
  });
  for (const y of [-55, -45]) oval(ctx, 9, y, 2.6, 2.6, COAL);
  oval(ctx, 9, -30, 2.6, 2.6, COAL);
  oval(ctx, 0, -77, 17, 15.5, SNOW_DEEP);
  oval(ctx, 1.5, -78, 15.5, 14.5, SNOW);
  // Two eyes and a mouth in coal, not best pleased once he has been bitten.
  oval(ctx, 3, -81, 2.2, 2.6, COAL);
  oval(ctx, 12, -81, 2, 2.6, COAL);
  for (let i = 0; i < 4; i++) oval(ctx, 1 + i * 3.6, -70.5 + (worn ? -1 : 1) * Math.sin((i / 3) * Math.PI) * 2, 1.2, 1.2, COAL);
  patch(ctx, CARROT, () => {
    ctx.moveTo(7, -78.5);
    ctx.lineTo(27, -74.5);
    ctx.lineTo(7, -73.5);
  });
  // The scarf, with an end hanging.
  stroke(ctx, scarf, 7, () => {
    ctx.moveTo(-14, -65);
    ctx.quadraticCurveTo(2, -58, 16, -66);
  });
  stroke(ctx, scarf, 7, () => {
    ctx.moveTo(-9, -63);
    ctx.lineTo(-14, -43);
  });
  stroke(ctx, CREAM, 2, () => {
    ctx.moveTo(-15.5, -49);
    ctx.lineTo(-9, -48);
  });
  if (worn < 2) at(ctx, 0, -89, 1, () => headwear(ctx, hat), -0.06);
  ctx.restore();
  // What has come off him, round his feet.
  if (worn) for (let i = 0; i < worn * 4; i++) oval(ctx, -34 + noise(which * 9 + i) * 72, 1 + noise(i + 3) * 5, 4 + noise(i) * 3, 3, i % 2 ? SNOW : SNOW_DEEP);
}

function headwear(ctx: Ctx, hat: "top" | "wool" | "pail") {
  if (hat === "top") {
    fillRound(ctx, -20, -3, 40, 5.5, 2.5, COAL);
    fillRound(ctx, -12.5, -25, 25, 24, 3, COAL);
    ctx.fillStyle = BARN;
    ctx.fillRect(-12.5, -9, 25, 5);
  } else if (hat === "wool") {
    patch(ctx, BARN, () => {
      ctx.moveTo(-16, 3);
      ctx.bezierCurveTo(-17, -20, 17, -20, 16, 3);
    });
    stroke(ctx, CREAM, 6, () => {
      ctx.moveTo(-14.5, 1.5);
      ctx.quadraticCurveTo(0, -3, 14.5, 1.5);
    });
    oval(ctx, 0, -16, 6.5, 6.5, CREAM);
  } else {
    patch(ctx, "#9aa3ab", () => {
      ctx.moveTo(-17, 3);
      ctx.lineTo(-11.5, -19);
      ctx.lineTo(11.5, -19);
      ctx.lineTo(17, 3);
    });
    oval(ctx, 0, 2.5, 17, 4, "#6d767e");
    oval(ctx, 0, -19, 11.5, 3, "#c3cad0");
  }
}

/** Where the lights are on a fir of one unit's height, and which bulb each is. */
export const TREE_LIGHTS: readonly (readonly [x: number, y: number])[] = [
  [-0.08, -0.8], [0.1, -0.7], [-0.02, -0.63], [-0.18, -0.53], [0.05, -0.5], [0.21, -0.46], [-0.1, -0.38], [0.13, -0.33], [-0.27, -0.27], [0.3, -0.22], [0.01, -0.22], [-0.14, -0.14], [0.17, -0.12],
];

/** A fir, dressed, `h` high. */
export function firTree(ctx: Ctx, h: number) {
  oval(ctx, 0, 0, h * 0.34, h * 0.05, "rgba(20,30,60,0.2)");
  ctx.fillStyle = "#6a4829";
  ctx.fillRect(-h * 0.04, -h * 0.1, h * 0.08, h * 0.1);
  for (const [top, foot, half] of [[-0.48, -0.06, 0.37], [-0.7, -0.29, 0.28], [-0.93, -0.53, 0.2]]) {
    patch(ctx, FIR, () => {
      ctx.moveTo(0, top * h);
      ctx.quadraticCurveTo(half * h * 0.4, (top + foot) * 0.5 * h, half * h, foot * h);
      for (let i = 1; i <= 4; i++) ctx.quadraticCurveTo((half - (i - 0.5) * half * 0.5) * h, (foot + 0.045) * h, (half - i * half * 0.5) * h, foot * h);
      ctx.quadraticCurveTo(-half * h * 0.4, (top + foot) * 0.5 * h, 0, top * h);
    });
    patch(ctx, FIR_PALE, () => {
      ctx.moveTo(0, top * h);
      ctx.quadraticCurveTo(-half * h * 0.4, (top + foot) * 0.5 * h, -half * h * 0.9, foot * h * 1.01);
      ctx.quadraticCurveTo(-half * h * 0.2, (top + foot * 1.6) * 0.4 * h, 0, top * h);
    });
    stroke(ctx, STRAW, h * 0.012, () => {
      ctx.moveTo(-half * h * 0.62, (top + (foot - top) * 0.72) * h);
      ctx.quadraticCurveTo(0, (top + (foot - top) * 1.05) * h, half * h * 0.6, (top + (foot - top) * 0.68) * h);
    });
  }
  TREE_LIGHTS.forEach(([x, y], i) => oval(ctx, x * h, y * h, h * 0.021, h * 0.021, BULBS[i % BULBS.length]));
  drawStar(ctx, 0, -0.95 * h, h * 0.075, STRAW);
}

const PAPERS = [[BARN, CREAM], ["#3f7fb0", STRAW], [LEAF, CREAM], [STRAW, BARN]] as const;
/** A parcel done up in ribbon. */
export function parcel(ctx: Ctx, w: number, h: number, which: number) {
  const [paper, ribbon] = PAPERS[which % PAPERS.length];
  oval(ctx, 0, 0, w * 0.56, h * 0.14, "rgba(20,30,60,0.2)");
  fillRound(ctx, -w / 2, -h, w, h, 2.5, paper);
  ctx.fillStyle = "rgba(20,8,2,0.14)";
  ctx.fillRect(-w / 2, -h * 0.72, w, 2);
  ctx.fillStyle = ribbon;
  ctx.fillRect(-w * 0.09, -h, w * 0.18, h);
  bow(ctx, 0, -h, w * 0.27, ribbon, ribbon);
}

/** A stocking on its nail, with something in it. `x` and `y` are the nail. */
export function stocking(ctx: Ctx, fill: string, full: string) {
  oval(ctx, 1, 2, 5, 5, full);
  patch(ctx, fill, () => {
    ctx.moveTo(-6.5, 5);
    ctx.lineTo(7, 5);
    ctx.lineTo(7.5, 21);
    ctx.quadraticCurveTo(19, 22, 17, 30);
    ctx.quadraticCurveTo(11, 34, -2, 31);
    ctx.quadraticCurveTo(-7, 27, -6.5, 5);
  });
  fillRound(ctx, -8.5, 3, 17.5, 7.5, 3, CREAM);
  oval(ctx, 13, 28, 4.5, 4, CREAM_DEEP);
}

export function wreath(ctx: Ctx, r: number) {
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    oval(ctx, Math.cos(a) * r, Math.sin(a) * r, r * 0.36, r * 0.24, i % 2 ? FIR : FIR_PALE, a + 0.7);
  }
  for (let i = 0; i < 6; i++) oval(ctx, Math.cos(i * 1.05 + 0.4) * r, Math.sin(i * 1.05 + 0.4) * r, r * 0.12, r * 0.12, "#e5563f");
  bow(ctx, 0, r, r * 0.55, BARN);
}

// ---- Pancake day ----

/** A pancake lying on the grass, with butter on. `eaten` is how much of it has gone, from the side the hedge is on. */
export function pancake(ctx: Ctx, r: number, eaten = 0) {
  ctx.save();
  if (eaten > 0) {
    ctx.beginPath();
    ctx.moveTo(-r * 1.4, -r);
    const x = r * (1.05 - eaten * 1.7);
    ctx.lineTo(x + r * 0.2, -r);
    for (let i = 0; i < 3; i++) ctx.quadraticCurveTo(x - r * 0.4, -r * 0.55 + i * r * 0.6, x + r * 0.05, -r * 0.3 + i * r * 0.6);
    ctx.lineTo(-r * 1.4, r);
    ctx.clip();
  }
  oval(ctx, 0, r * 0.12, r, r * 0.52, "#b9752f");
  oval(ctx, 0, 0, r, r * 0.5, "#f0c878");
  oval(ctx, 0, r * 0.02, r * 0.82, r * 0.38, "#e2a44c");
  for (const [x, y, s] of [[-0.45, -0.08, 0.14], [0.35, 0.14, 0.16], [0.05, -0.2, 0.1], [0.5, -0.1, 0.09], [-0.2, 0.2, 0.11]]) oval(ctx, x * r, y * r, s * r, s * r * 0.55, "#c67f34");
  patch(ctx, "#fff3a8", () => {
    ctx.moveTo(-r * 0.2, -r * 0.12);
    ctx.lineTo(r * 0.06, -r * 0.24);
    ctx.lineTo(r * 0.24, -r * 0.08);
    ctx.lineTo(-r * 0.02, r * 0.06);
  });
  ctx.restore();
}

/** A pan hung up by its handle. */
export function pan(ctx: Ctx, r: number) {
  stroke(ctx, INK, r * 0.3, () => {
    ctx.moveTo(0, r * 0.15);
    ctx.lineTo(0, r * 1.2);
  });
  oval(ctx, 0, r * 1.95, r, r, COAL);
  oval(ctx, 0, r * 1.95, r * 0.8, r * 0.8, "#5a5550");
  oval(ctx, -r * 0.3, r * 1.65, r * 0.24, r * 0.12, "rgba(255,255,255,0.3)", -0.6);
}

export function lemon(ctx: Ctx, r: number) {
  oval(ctx, 0, 0, r * 1.25, r * 0.9, "#f3d24a", 0.5);
  oval(ctx, r * 1.05, r * 0.6, r * 0.28, r * 0.22, "#e0b92e", 0.5);
  oval(ctx, -r * 0.35, -r * 0.35, r * 0.4, r * 0.2, "#fdf0a0", 0.5);
  oval(ctx, -r * 1.05, -r * 0.7, r * 0.5, r * 0.22, "#5f9f4c", -0.4);
}

// ---- Eggs ----

const PAINTS = [["#f28fa8", CREAM, "#d8607f"], ["#7fc4e2", STRAW, "#3f7fb0"], ["#f3d469", "#e5703f", CREAM], ["#9fd08a", CREAM, "#3f8a50"], ["#b79ad6", "#f9d6e4", "#7a5aa6"]] as const;

function eggShape(ctx: Ctx, w: number, h: number) {
  ctx.moveTo(0, -h);
  ctx.bezierCurveTo(w * 0.8, -h, w * 1.15, h * 0.1, w * 0.86, h * 0.55);
  ctx.bezierCurveTo(w * 0.5, h * 1.05, -w * 0.5, h * 1.05, -w * 0.86, h * 0.55);
  ctx.bezierCurveTo(-w * 1.15, h * 0.1, -w * 0.8, -h, 0, -h);
}

/** A painted egg about its middle: stripes, spots or a zigzag, in one of five sets of paint. */
export function paintedEgg(ctx: Ctx, h: number, which: number, gold = false) {
  const w = h * 0.76;
  const [base, first, second] = gold ? [STRAW, "#fff0b0", STRAW_DEEP] : PAINTS[which % PAINTS.length];
  ctx.save();
  ctx.beginPath();
  eggShape(ctx, w, h);
  ctx.fillStyle = base;
  ctx.fill();
  ctx.clip();
  if (gold || which % 3 === 0) {
    for (const [y, fill] of [[-0.3, first], [0.25, second]] as const) {
      ctx.fillStyle = fill;
      ctx.fillRect(-w * 1.2, y * h, w * 2.4, h * 0.2);
    }
  } else if (which % 3 === 1) {
    for (let i = 0; i < 9; i++) oval(ctx, ((i % 3) - 1) * w * 0.62 + (i > 2 && i < 6 ? w * 0.3 : 0), (Math.floor(i / 3) - 1) * h * 0.55, h * 0.13, h * 0.13, i % 2 ? first : second);
  } else {
    for (const [y, color] of [[-0.12, first], [0.3, second]] as const) stroke(ctx, color, h * 0.14, () => {
      for (let i = 0; i <= 6; i++) ctx.lineTo(-w * 1.1 + i * w * 0.367, (y + (i % 2 ? 0.2 : 0)) * h);
    });
  }
  oval(ctx, -w * 0.38, -h * 0.42, w * 0.18, h * 0.22, "rgba(255,255,255,0.7)", 0.4);
  ctx.restore();
}

/** An egg in a tuft of grass, which is where they are hidden. */
export function hiddenEgg(ctx: Ctx, which: number, gold: boolean) {
  oval(ctx, 0, 14, 22, 6, "rgba(20,8,2,0.24)");
  at(ctx, 0, -1, 1, () => paintedEgg(ctx, 18, which, gold), (noise(which) - 0.5) * 0.4);
  for (const [x, h, lean] of [[-17, 17, -5], [-11, 12, -2], [-4, 9, 1], [4, 10, -1], [11, 13, 3], [17, 18, 6]]) patch(ctx, x % 2 ? "#3f8f45" : "#57a94f", () => {
    ctx.moveTo(x - 3, 16);
    ctx.quadraticCurveTo(x - 1, 16 - h * 0.6, x + lean, 16 - h);
    ctx.quadraticCurveTo(x + 2.5, 16 - h * 0.5, x + 3.5, 16);
  });
}

export function basket(ctx: Ctx, which: number) {
  stroke(ctx, "#a3713a", 3, () => {
    ctx.moveTo(-15, -13);
    ctx.quadraticCurveTo(0, -40, 15, -13);
  });
  for (const [x, i] of [[-8, 0], [0, 1], [8, 2]]) at(ctx, x, -15 - (i === 1 ? 3 : 0), 1, () => paintedEgg(ctx, 8, which + i));
  patch(ctx, "#c08c4c", () => {
    ctx.moveTo(-17, -13);
    ctx.lineTo(17, -13);
    ctx.lineTo(12.5, 3);
    ctx.lineTo(-12.5, 3);
  });
  stroke(ctx, "#8f6231", 1.6, () => {
    for (const y of [-8, -3]) {
      ctx.moveTo(-15, y);
      ctx.lineTo(15, y);
    }
  });
}

// ---- May Day ----

export const RIBBONS = [BARN, STRAW, "#4d9fd0", "#e98ab0", LEAF, "#8a6ac0"] as const;

/** A maypole, `h` high, with its ribbons out. */
export function maypole(ctx: Ctx, h: number) {
  const half = h * 0.36;
  oval(ctx, 0, 0, half * 0.6, h * 0.04, "rgba(20,8,2,0.18)");
  RIBBONS.forEach((color, i) => {
    const x = (i / 5 - 0.5) * 2 * half;
    stroke(ctx, color, h * 0.026, () => {
      ctx.moveTo(0, -h * 0.94);
      ctx.quadraticCurveTo(x * 0.85, -h * 0.62, x, -h * (0.08 + 0.06 * (i % 2)));
    });
  });
  stroke(ctx, CREAM, h * 0.045, () => {
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -h * 0.94);
  });
  for (let i = 0; i < 7; i++) stroke(ctx, BARN, h * 0.02, () => {
    ctx.moveTo(-h * 0.018, -h * (0.07 + i * 0.125));
    ctx.lineTo(h * 0.018, -h * (0.11 + i * 0.125));
  });
  for (let i = 0; i < 9; i++) flower(ctx, (i / 8 - 0.5) * h * 0.2, -h * 0.93 + Math.sin((i / 8) * Math.PI) * h * 0.035, h * 0.036, i);
}

const PETALS = ["#f59ab5", CREAM, "#f3d469", "#b99ae0", "#ee7f5a"] as const;
export function flower(ctx: Ctx, x: number, y: number, r: number, which: number) {
  for (let i = 0; i < 5; i++) oval(ctx, x + Math.cos(i * 1.257) * r * 0.62, y + Math.sin(i * 1.257) * r * 0.62, r * 0.52, r * 0.46, PETALS[which % PETALS.length]);
  oval(ctx, x, y, r * 0.36, r * 0.36, which % PETALS.length === 2 ? "#b9752f" : STRAW_DEEP);
}

export function drum(ctx: Ctx, r: number) {
  fillRound(ctx, -r, -r * 1.3, r * 2, r * 1.3, r * 0.2, "#3f7fb0");
  stroke(ctx, CREAM, r * 0.12, () => {
    for (let i = 0; i <= 4; i++) ctx.lineTo(-r + (i * r) / 2, i % 2 ? -r * 0.2 : -r * 1.1);
  });
  oval(ctx, 0, -r * 1.3, r, r * 0.36, CREAM);
  oval(ctx, 0, -r * 1.3, r * 0.8, r * 0.25, CREAM_DEEP);
  stroke(ctx, "#8a6238", r * 0.13, () => {
    ctx.moveTo(-r * 0.3, -r * 1.3);
    ctx.lineTo(-r * 1.1, -r * 2);
    ctx.moveTo(r * 0.3, -r * 1.3);
    ctx.lineTo(r, -r * 2.1);
  });
}

export function horn(ctx: Ctx, r: number) {
  stroke(ctx, STRAW_DEEP, r * 0.26, () => {
    ctx.arc(-r * 0.1, 0, r * 0.45, 0, Math.PI * 2);
    ctx.moveTo(-r * 1.2, r * 0.45);
    ctx.lineTo(r * 0.5, r * 0.45);
  });
  patch(ctx, STRAW, () => {
    ctx.moveTo(r * 0.3, r * 0.32);
    ctx.quadraticCurveTo(r * 0.9, r * 0.3, r * 1.2, -r * 0.3);
    ctx.lineTo(r * 1.2, r * 1.2);
    ctx.quadraticCurveTo(r * 0.9, r * 0.6, r * 0.3, r * 0.58);
  });
  oval(ctx, r * 1.2, r * 0.45, r * 0.2, r * 0.75, STRAW_DEEP);
}

// ---- Midsummer ----

/** One of the old stones, `h` high, with moss on it and a mark somebody cut a long time ago. */
export function stone(ctx: Ctx, h: number, which: number) {
  const w = h * (0.32 + noise(which) * 0.08);
  oval(ctx, h * 0.08, 0, w * 1.35, h * 0.09, "rgba(30,14,30,0.3)");
  const lean = (noise(which + 5) - 0.5) * h * 0.09;
  const body = (fill: string, k: number, dx: number) => patch(ctx, fill, () => {
    ctx.moveTo(-w * k + dx, 0);
    ctx.quadraticCurveTo(-w * k * 1.08 + dx + lean, -h * 0.55, -w * k * 0.72 + dx + lean, -h * 0.9 * k);
    ctx.quadraticCurveTo(dx + lean, -h * 1.06 * k, w * k * 0.7 + dx + lean, -h * 0.94 * k);
    ctx.quadraticCurveTo(w * k * 1.12 + dx + lean, -h * 0.5, w * k + dx, 0);
  });
  body("#6b6577", 1, 0);
  body("#a29aa6", 0.86, -w * 0.12);
  oval(ctx, -w * 0.3 + lean, -h * 0.66, w * 0.24, h * 0.13, "#c6bfc4", 0.2);
  oval(ctx, w * 0.35, -h * 0.05, w * 0.6, h * 0.05, "#6f9a4a");
  oval(ctx, -w * 0.5, -h * 0.12, w * 0.3, h * 0.07, "#7fae54");
  stroke(ctx, "#6b6577", h * 0.024, () => {
    if (which % 2) for (let i = 0; i <= 26; i++) ctx.lineTo(lean * 0.6 + Math.cos(i * 0.5) * i * h * 0.0052, -h * 0.42 + Math.sin(i * 0.5) * i * h * 0.0052);
    else {
      ctx.arc(lean * 0.6, -h * 0.42, h * 0.075, 0, Math.PI * 2);
      for (let i = 0; i < 6; i++) {
        ctx.moveTo(lean * 0.6 + Math.cos(i * 1.047) * h * 0.11, -h * 0.42 + Math.sin(i * 1.047) * h * 0.11);
        ctx.lineTo(lean * 0.6 + Math.cos(i * 1.047) * h * 0.15, -h * 0.42 + Math.sin(i * 1.047) * h * 0.15);
      }
    }
  });
}

/** A round face of the sun, cut out of card and painted. */
export function sunFace(ctx: Ctx, r: number) {
  for (let i = 0; i < 12; i++) at(ctx, 0, 0, 1, () => patch(ctx, i % 2 ? CARROT : STRAW, () => {
    ctx.moveTo(-r * 0.24, -r * 0.8);
    ctx.lineTo(0, -r * (i % 2 ? 1.25 : 1.5));
    ctx.lineTo(r * 0.24, -r * 0.8);
  }), (i / 12) * Math.PI * 2);
  oval(ctx, 0, 0, r, r, STRAW_DEEP);
  oval(ctx, 0, 0, r * 0.88, r * 0.88, "#ffd96a");
  for (const x of [-0.34, 0.34]) oval(ctx, x * r, -r * 0.12, r * 0.09, r * 0.13, "#8a5a1a");
  stroke(ctx, "#8a5a1a", r * 0.09, () => ctx.arc(0, r * 0.08, r * 0.42, 0.35, Math.PI - 0.35));
}

// ---- Falling stars ----

/** A star cut out of paper, on a thread. */
export function paperStar(ctx: Ctx, r: number, which: number) {
  drawStar(ctx, 0, 0, r, which % 2 ? CREAM_DEEP : STRAW_DEEP);
  drawStar(ctx, 0, -r * 0.06, r * 0.82, which % 2 ? CREAM : STRAW);
}

export function telescope(ctx: Ctx, r: number) {
  stroke(ctx, "#6a4829", r * 0.12, () => {
    for (const x of [-0.6, 0.05, 0.6]) {
      ctx.moveTo(0, -r);
      ctx.lineTo(x * r, 0);
    }
  });
  at(ctx, 0, -r, 1, () => {
    fillRound(ctx, -r * 0.9, -r * 0.16, r * 0.8, r * 0.32, r * 0.05, "#7a5a34");
    fillRound(ctx, -r * 0.2, -r * 0.21, r * 0.7, r * 0.42, r * 0.05, STRAW_DEEP);
    fillRound(ctx, r * 0.42, -r * 0.27, r * 0.62, r * 0.54, r * 0.06, "#3f5a80");
    oval(ctx, r * 1.04, 0, r * 0.08, r * 0.27, "#cfe6f4");
  }, -0.55);
}

// ---- Harvest moon ----

/** The biggest moon of the year. */
export function harvestMoon(ctx: Ctx, r: number) {
  oval(ctx, 0, 0, r * 1.5, r * 1.5, "rgba(255,214,130,0.14)");
  oval(ctx, 0, 0, r * 1.22, r * 1.22, "rgba(255,214,130,0.2)");
  oval(ctx, 0, 0, r, r, "#ffd98a");
  for (const [x, y, s] of [[-0.35, -0.3, 0.24], [0.3, 0.12, 0.3], [-0.12, 0.48, 0.18], [0.42, -0.45, 0.14], [-0.6, 0.2, 0.12]]) oval(ctx, x * r, y * r, s * r, s * r * 0.86, "#f2c06a");
}

/** A round paper lantern, hung by its top. */
export function lantern(ctx: Ctx, r: number, which: number) {
  const [paper, rib] = which % 2 ? ["#f0a83a", "#c9762a"] : ["#d8472f", "#9c2c22"];
  ctx.fillStyle = "#6a4829";
  ctx.fillRect(-r * 0.4, 0, r * 0.8, r * 0.22);
  oval(ctx, 0, r * 1.1, r, r * 0.92, paper);
  oval(ctx, 0, r * 1.15, r * 0.55, r * 0.6, "rgba(255,240,180,0.6)");
  stroke(ctx, rib, r * 0.08, () => {
    for (const x of [-0.5, 0, 0.5]) {
      ctx.moveTo(0, r * 0.22);
      ctx.quadraticCurveTo(x * 2 * r, r * 1.1, 0, r * 2);
    }
  });
  ctx.fillStyle = "#6a4829";
  ctx.fillRect(-r * 0.36, r * 1.94, r * 0.72, r * 0.18);
  stroke(ctx, STRAW, r * 0.14, () => {
    ctx.moveTo(0, r * 2.1);
    ctx.lineTo(0, r * 2.7);
  });
}

/** A sheaf stood on end. */
export function sheaf(ctx: Ctx, h: number) {
  oval(ctx, 0, 0, h * 0.3, h * 0.07, "rgba(20,8,2,0.2)");
  for (let i = 0; i < 9; i++) {
    const s = i / 4 - 1;
    stroke(ctx, i % 2 ? STRAW : STRAW_DEEP, h * 0.055, () => {
      ctx.moveTo(s * h * 0.24, 0);
      ctx.quadraticCurveTo(s * h * 0.03, -h * 0.45, s * h * 0.34, -h * 0.84);
    });
    oval(ctx, s * h * 0.35, -h * 0.87, h * 0.045, h * 0.1, i % 2 ? "#e2ab3a" : STRAW, s * 0.5);
  }
  stroke(ctx, BARN, h * 0.07, () => {
    ctx.moveTo(-h * 0.12, -h * 0.42);
    ctx.lineTo(h * 0.12, -h * 0.42);
  });
}

// ---- Halloween ----

/** The ribs of one, the outer ones first and darker. */
const RIBS = [[-0.6, 0.48, "#c9591f"], [0.6, 0.48, "#c9591f"], [-0.3, 0.5, "#e0742b"], [0.3, 0.5, "#e0742b"], [0, 0.46, "#f08a38"]] as const;

/** A pumpkin with a face cut in it, lit from inside. No two next to each other have the same one. */
export function pumpkin(ctx: Ctx, r: number, which: number, lit = true) {
  oval(ctx, 0, r * 0.02, r * 1.1, r * 0.2, "rgba(20,8,2,0.28)");
  for (const [x, w, fill] of RIBS) oval(ctx, x * r, -r * 0.72, w * r, r * 0.74, fill);
  stroke(ctx, "#5f7a3a", r * 0.2, () => {
    ctx.moveTo(0, -r * 1.4);
    ctx.quadraticCurveTo(r * 0.02, -r * 1.65, r * 0.2, -r * 1.7);
  });
  const glow = lit ? "#ffe07a" : INK;
  const face = which % 3;
  for (const s of [-1, 1]) patch(ctx, glow, () => {
    if (face === 1) return ctx.arc(s * r * 0.36, -r * 0.88, r * 0.17, 0, Math.PI * 2);
    ctx.moveTo(s * r * 0.18, -r * 0.76);
    ctx.lineTo(s * r * (face ? 0.58 : 0.36), -r * 1.06);
    ctx.lineTo(s * r * 0.56, -r * 0.76);
  });
  patch(ctx, glow, () => {
    const up = face === 2 ? 0.14 : 0;
    ctx.moveTo(-r * 0.6, -r * 0.54);
    ctx.quadraticCurveTo(0, -r * (0.42 + up), r * 0.6, -r * 0.54);
    ctx.quadraticCurveTo(r * 0.4, -r * 0.14, 0, -r * 0.14);
    ctx.quadraticCurveTo(-r * 0.4, -r * 0.14, -r * 0.6, -r * 0.54);
  });
  // A tooth or two.
  ctx.fillStyle = "#e0742b";
  for (const x of face === 1 ? [0.02] : [-0.26, 0.2]) ctx.fillRect(x * r - r * 0.09, -r * 0.5, r * 0.18, r * 0.16);
}

export function bat(ctx: Ctx, r: number, fill = "#241c33") {
  patch(ctx, fill, () => {
    ctx.moveTo(0, r * 0.4);
    for (const s of [1, -1]) {
      if (s < 0) ctx.moveTo(0, r * 0.4);
      ctx.quadraticCurveTo(s * r * 0.3, r * 0.05, s * r * 0.55, r * 0.4);
      ctx.quadraticCurveTo(s * r * 0.8, r * 0.05, s * r * 1.15, r * 0.3);
      ctx.quadraticCurveTo(s * r * 0.95, -r * 0.4, s * r * 0.24, -r * 0.24);
      ctx.lineTo(s * r * 0.18, -r * 0.55);
      ctx.lineTo(0, -r * 0.34);
    }
  });
}

/** A web in a corner, spun out from it `r` each way. `way` is -1 for a corner on the right. */
export function web(ctx: Ctx, r: number, way: 1 | -1) {
  const turns = [0, 0.4, 0.8, 1.2, Math.PI / 2];
  stroke(ctx, "rgba(235,235,250,0.62)", 1.5, () => {
    for (const a of turns) {
      ctx.moveTo(0, 0);
      ctx.lineTo(way * Math.cos(a) * r, Math.sin(a) * r);
    }
    for (const k of [0.35, 0.6, 0.85]) turns.forEach((a, i) => {
      const [x, y] = [way * Math.cos(a) * r * k, Math.sin(a) * r * k];
      if (!i) return ctx.moveTo(x, y);
      const mid = (a + turns[i - 1]) / 2;
      ctx.quadraticCurveTo(way * Math.cos(mid) * r * k * 0.86, Math.sin(mid) * r * k * 0.86, x, y);
    });
  });
}

/** A bedsheet with whoever is in it: `w` long and `h` high, from its nose. `t` sets the hem swinging. */
export function bedsheet(ctx: Ctx, w: number, h: number, t: number) {
  const sway = (i: number) => Math.sin(t * 0.14 + i * 1.7) * 3;
  patch(ctx, "#f3f1fa", () => {
    ctx.moveTo(-6 + sway(0), -h * 0.14);
    ctx.quadraticCurveTo(-7, -h * 0.98, w * 0.2, -h * 1.08);
    ctx.quadraticCurveTo(w * 0.42, -h * 1.1, w * 0.56, -h * 0.9);
    ctx.quadraticCurveTo(w * 0.92, -h * 0.82, w * 1.02 + sway(4), -h * 0.2);
    for (let i = 4; i > 0; i--) ctx.quadraticCurveTo(((i - 0.5) / 4) * w * 1.04 - 4, -h * 0.32 + sway(i), ((i - 1) / 4) * w * 1.04 - 6 + sway(i - 1) * (i === 1 ? 1 : 0.6), -h * 0.14);
  });
  // Folds, and a patch where somebody has mended it.
  stroke(ctx, "#c9c4dc", 2.6, () => {
    for (const [x, top] of [[0.34, -0.72], [0.56, -0.66], [0.78, -0.6]]) {
      ctx.moveTo(w * x, h * top);
      ctx.quadraticCurveTo(w * (x + 0.05), h * (top + 0.25), w * (x + 0.02), -h * 0.26);
    }
  });
  ctx.fillStyle = "#e3a9b8";
  ctx.fillRect(w * 0.62, -h * 0.62, 10, 9);
  for (const x of [0.06, 0.23]) oval(ctx, w * x, -h * 0.78, 4, 6.5, INK);
  oval(ctx, w * 0.12, -h * 0.52, 4.4, 4, INK);
}

// ---- Bonfire night ----

const TUBES = [[BARN, CREAM], ["#3f6fb0", STRAW], [LEAF, CREAM]] as const;

/** A rocket on its stick, stood in the grass and leaning the way it will go. */
export function rocket(ctx: Ctx, which: number) {
  const [tube, stripe] = TUBES[which % TUBES.length];
  stroke(ctx, "#a3713a", 3.4, () => {
    ctx.moveTo(0, 16);
    ctx.lineTo(0, -10);
  });
  fillRound(ctx, -9, -32, 18, 30, 2, tube);
  ctx.fillStyle = stripe;
  ctx.fillRect(-9, -25, 18, 5);
  ctx.fillRect(-9, -13, 18, 5);
  patch(ctx, STRAW, () => {
    ctx.moveTo(-12, -31);
    ctx.lineTo(0, -51);
    ctx.lineTo(12, -31);
  });
  drawStar(ctx, 0, -16.5, 5.5, CREAM);
  stroke(ctx, INK, 1.8, () => {
    ctx.moveTo(4, -2);
    ctx.quadraticCurveTo(12, 1, 10, 8);
  });
}

const LOGS = [
  [-0.62, 0.12, -0.8, "#5a3a22"], [0.62, -0.12, -0.84, "#6a4829"], [-0.38, 0.1, -0.98, "#7a5530"], [0.36, -0.06, -0.95, "#5a3a22"], [-0.1, 0.02, -1.02, "#8a6238"],
] as const;

/** A bonfire not yet at its best, `h` high to the top of the wood. The flames are put on it as they move. */
export function woodpile(ctx: Ctx, h: number) {
  oval(ctx, 0, 0, h * 0.75, h * 0.13, "rgba(20,8,2,0.35)");
  for (const [x0, x1, top, fill] of LOGS) {
    stroke(ctx, fill, h * 0.1, () => {
      ctx.moveTo(x0 * h, 0);
      ctx.lineTo(x1 * h, top * h);
    });
  }
}

/** Fire, `h` high from its foot. `t` has it flicker. */
export function flames(ctx: Ctx, h: number, t: number) {
  for (const [k, fill] of [[1, "rgba(232,96,40,0.9)"], [0.72, "#f6a13a"], [0.42, "#ffe28a"]] as const) for (const [x, tall, i] of [[-0.24, 0.72, 0], [0.24, 0.66, 1], [0, 1, 2]]) {
    const lick = Math.sin(t * 0.17 + i * 2.1 + k * 4) * 0.07;
    patch(ctx, fill, () => {
      ctx.moveTo((x - 0.2 * k) * h, 0);
      ctx.quadraticCurveTo((x - 0.3 * k) * h, -tall * k * h * 0.5, (x + lick) * h, -(tall + lick) * k * h);
      ctx.quadraticCurveTo((x + 0.3 * k) * h, -tall * k * h * 0.45, (x + 0.2 * k) * h, 0);
    });
  }
}

/** A wheel of fireworks on its nail. `t` turns it. */
export function wheel(ctx: Ctx, r: number, t: number) {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + t;
    stroke(ctx, i % 2 ? STRAW : CARROT, r * 0.12, () => {
      ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
      ctx.quadraticCurveTo(Math.cos(a - 0.35) * r * 0.9, Math.sin(a - 0.35) * r * 0.9, Math.cos(a - 0.8) * r * 1.2, Math.sin(a - 0.8) * r * 1.2);
    });
  }
  oval(ctx, 0, 0, r * 0.6, r * 0.6, BARN);
  stroke(ctx, CREAM, r * 0.1, () => {
    for (let i = 0; i <= 30; i++) ctx.lineTo(Math.cos(i * 0.45 + t) * i * r * 0.017, Math.sin(i * 0.45 + t) * i * r * 0.017);
  });
}

/** A box of them, with the lid off. */
export function rocketBox(ctx: Ctx, w: number) {
  [-0.28, 0, 0.27].forEach((x, i) => at(ctx, x * w, -w * 0.34, w / 62, () => rocket(ctx, i), (i - 1) * 0.16));
  fillRound(ctx, -w / 2, -w * 0.42, w, w * 0.42, 2, "#a3713a");
  ctx.fillStyle = "#8a5c2c";
  ctx.fillRect(-w / 2, -w * 0.23, w, 2);
  drawStar(ctx, 0, -w * 0.21, w * 0.13, STRAW);
}
