import type { Bird } from "../../game/core/types";
import { FLOCK } from "../../game/birds/flock";
import { PEPPER_FUSE } from "../../game/core/engine";
import { SHELLY_DIG } from "../../game/core/numbers";
import { HZ } from "../../game/core/grid";
import { REST, RIGS, type Pose } from "./chicken";
import { lively } from "../yard/snow";

// There are no sprite sheets. Every frame, what a bird is doing is turned into a pose for
// Pecking Order's rig: a handful of offsets for the body, head, wing and feet.

/** A breath goes up and down by this many steps, each too small to see. So a bird at rest is only ever in one of a few poses, and a picture of her in each can be kept: see pictures.ts. */
export const BREATHS = 9;
const steps = (more?: Partial<Pose>) => Array.from({ length: BREATHS }, (_, i): Readonly<Pose> => {
  const breath = (i * 2) / (BREATHS - 1) - 1;
  return Object.freeze({ ...REST, by: breath * 1.2, hy: -breath * 0.7, rot: 0.05, hx: 2, wing: -0.4 + breath * 0.06, tail: breath * 0.05, ...more });
});
const RESTS = steps();
const BLINKS = steps({ eye: "closed" });
/** Rusty at rest is cross, and Tom stands up straight. */
const CROSS = steps({ eye: "angry" });
const UPRIGHT = steps({ rot: 0, wing: -0.5, eye: "angry" });

/** Which step of a breath a pose is, if it is one of a bird at rest with her eyes open, and otherwise -1. Each kind only ever rests in one way. */
const STEP = new Map<Readonly<Pose>, number>([RESTS, CROSS, UPRIGHT].flatMap((set) => set.map((pose, i) => [pose, i] as const)));
export const restOf = (pose: Readonly<Pose>) => STEP.get(pose) ?? -1;

const breathAt = (tick: number, n: number) => Math.round(((Math.sin(tick * 0.11 + n * 2) + 1) / 2) * (BREATHS - 1));
const blinks = (tick: number, n: number) => (tick + n * 53) % 210 < 7;

/** A bird standing about: breathing, and blinking now and then. `n` sets it out of step with its neighbours. The pose is shared, so it is not to be changed. */
export const idlePose = (tick: number, n: number): Readonly<Pose> => (blinks(tick, n) ? BLINKS : RESTS)[breathAt(tick, n)];

/** The winners hop about. */
function cheerPose(tick: number, n: number): Pose {
  const hop = Math.abs(Math.sin(tick * 0.17 + n));
  return { ...idlePose(tick, n), by: hop * 12, f1y: hop * 10, f2y: hop * 10, wing: 1.3 + hop * 0.6, wingExt: 1.2, beak: hop > 0.6 ? 0.8 : 0, eye: "happy", hrot: -0.2 };
}

/** A pose for a bird in the yard. */
export function poseOf(b: Bird, tick: number, mood: "play" | "won" | "lost"): Readonly<Pose> {
  const def = FLOCK[b.kind];
  const r = RIGS[def.breed];
  const base = idlePose(tick, b.id);
  if (mood === "won") return cheerPose(tick, b.id);
  if (mood === "lost") return { ...base, rot: -0.12, hy: -3, hrot: 0.35, wing: 0.1, eye: "hurt", beak: 0.5 };

  if (b.kind === "pepper") {
    // Swelling up, about to go.
    const k = Math.min(1, b.age / (PEPPER_FUSE * HZ));
    const shake = Math.sin(tick * 1.7) * 1.6 * k;
    return { ...base, sx: 1 + k * 0.42, sy: 1 + k * 0.42, bx: shake, hx: 2 + shake, wing: 0.3 + k, wingExt: 1.1, beak: k, eye: "angry" };
  }
  if (b.hurt > 0) {
    const k = b.hurt / 8;
    return { ...base, rot: -0.3 * k, bx: -3 * k, hx: -4 * k, hrot: -0.3 * k, wing: 0.9 * k, beak: 0.7, eye: "hurt" };
  }
  switch (b.kind) {
    case "olive":
      if (b.act < 20) {
        // Back over her shoulder, without looking: the wing goes up past her head and lets go behind her.
        const k = 1 - b.act / 20;
        return { ...base, rot: -0.16 * k, hx: 2 + 2 * k, hrot: -0.12 * k, wing: -0.2 + 2.7 * k, wingExt: 1.25, eye: "happy" };
      }
      return base;
    case "fidget":
      if (b.act >= 16 && lively() && (tick + b.id * 37) % 170 < 44) {
        // Cannot keep still: up on one foot, and then the other.
        const ph = tick * 0.45;
        return { ...base, by: base.by + Math.abs(Math.sin(ph)) * 2, f1y: Math.max(0, Math.sin(ph)) * 8, f2y: Math.max(0, -Math.sin(ph)) * 8 };
      }
      return b.act < 16 ? thrown(b, base) : base;
    case "goldie":
      if (b.act < 34) {
        // Scratching: a hop, wings out, pleased with herself.
        const hop = Math.sin((b.act / 34) * Math.PI);
        return { ...base, by: hop * 9, f1y: hop * 7, f2y: hop * 7, wing: 0.9 + hop * 0.7, wingExt: 1.15, eye: "happy", beak: hop > 0.5 ? 0.6 : 0 };
      }
      if (b.cd < 50) {
        // About to: one foot rakes the ground.
        const ph = tick * 0.5;
        return { ...base, rot: 0.14, hx: 4, hy: -4, f1x: Math.sin(ph) * r.leg * 0.3, f1y: Math.max(0, Math.cos(ph)) * 4 };
      }
      return base;
    case "rusty":
      if (b.act < 46) {
        // Crowing: chest out, head back, beak wide.
        const k = Math.sin((b.act / 46) * Math.PI);
        return { ...base, rot: -0.22 * k, by: 3 * k, hx: 2 - 4 * k, hy: 6 * k, hrot: -0.75 * k, beak: Math.min(1, k * 1.6), wing: -0.4 + k * 1.5, wingExt: 1 + k * 0.2, tail: 0.3 * k, eye: "angry" };
      }
      return base.eye === "closed" ? base : CROSS[breathAt(tick, b.id)];
    case "shelly": {
      if (b.armed) return { ...base, by: 0, hy: -1, eye: "angry" };
      // Digging: bobbing down into the earth, one wing going.
      const ph = tick * 0.4;
      return { ...base, rot: 0.2, hy: -4 + Math.sin(ph) * 2, wing: 0.4 + Math.sin(ph) * 0.7, eye: b.age < SHELLY_DIG * HZ - 60 ? "open" : "angry" };
    }
    case "tom":
      return base.eye === "closed" ? { ...base, rot: 0, wing: -0.5 } : UPRIGHT[breathAt(tick, b.id)];
    case "flo":
      if (b.act < 40) {
        // Leaning over somebody, one wing dabbing.
        const k = Math.sin((b.act / 40) * Math.PI);
        return { ...base, rot: 0.05 + 0.16 * k, hx: 2 + 5 * k, hy: -3 * k, hrot: 0.12 * k, wing: -0.4 + k * (2.9 + Math.sin(b.act * 0.7) * 0.3), wingExt: 1.05, eye: "happy" };
      }
      return base;
    case "dolly": {
      if (b.act < 50) {
        // Look at me: up on her toes, one wing waving.
        const k = Math.sin((b.act / 50) * Math.PI);
        return { ...base, by: 5 * k, hy: 4 * k, rot: -0.1 * k, wing: 1.2 + Math.sin(b.act * 0.6) * 0.6, wingExt: 1.15, beak: k, eye: "happy", tail: 0.25 * Math.sin(b.act * 0.5) * k };
      }
      // Never quite still: a swish of the tail now and then.
      const sway = Math.sin(tick * 0.05 + b.id);
      return { ...base, tail: sway * 0.16, hrot: sway * 0.08 };
    }
    case "duke":
      if (b.act < 26) {
        // The lob: a big overarm swing of the wing.
        const k = 1 - b.act / 26;
        return { ...base, rot: -0.12 + 0.3 * (1 - k), hx: 2 + 5 * (1 - k), wing: 2.6 - 2.2 * (1 - k), wingExt: 1.3, beak: k * 0.6, eye: "angry" };
      }
      return base;
    case "brolly":
      if (b.act < 30) {
        // Out it comes, all at once, and back over her shoulder a good deal more slowly.
        const k = b.act < 5 ? (b.act + 1) / 5 : 1 - Math.max(0, b.act - 14) / 16;
        return { ...base, brolly: k, rot: 0.05 + 0.12 * k, hx: 2 + 3 * k, wing: -0.4 + 3 * k, wingExt: 1.05, beak: k * 0.5, eye: "angry" };
      }
      return base;
    case "minty":
      if (b.act < 40) {
        // Pouring: she leans over it, tips it right up, and brings it back.
        const k = Math.sin((b.act / 40) * Math.PI);
        return { ...base, pour: k, rot: 0.05 + 0.1 * k, hx: 2 + 3 * k, hrot: 0.14 * k, wing: -0.4 + 1 * k, eye: "happy" };
      }
      return base;
    case "ember":
      if (b.act < 24) {
        // Fanning the coals: the wing goes, and she leans over them.
        const k = Math.sin((b.act / 24) * Math.PI);
        return { ...base, rot: 0.12 * k, hx: 2 + 4 * k, hy: base.hy - 2 * k, wing: -0.2 + Math.abs(Math.sin(b.act * 0.55)) * 1.3, wingExt: 1.1, eye: "angry" };
      }
      return base;
    default:
      return b.act < 16 ? thrown(b, base) : base;
  }
}

/** The throw: the head whips forward. */
function thrown(b: Bird, base: Readonly<Pose>): Pose {
  const k = 1 - b.act / 16;
  return { ...base, rot: 0.25 * k, hx: 2 + 10 * k, hy: k, beak: k, wing: -0.9, wingExt: 1.15, eye: "angry" };
}

/** Fidget at a trot: leaning into it, one foot after the other. `bobs` is whether she goes up and down with it. */
export function trotPose(tick: number, bobs: boolean): Pose {
  const ph = tick * 0.42;
  return {
    ...REST, rot: 0.2, hx: 6, hy: -1, by: bobs ? Math.abs(Math.sin(ph)) * 5 : 1, wing: 0.1, wingExt: 1.1, tail: -0.2, eye: "happy",
    f1x: Math.cos(ph) * 17, f1y: Math.max(0, Math.sin(ph)) * 13, f2x: -Math.cos(ph) * 17, f2y: Math.max(0, -Math.sin(ph)) * 13,
  };
}
