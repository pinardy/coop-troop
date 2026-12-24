import type { Bird } from "../../game/core/types";
import { FLOCK } from "../../game/birds/flock";
import { PEPPER_FUSE, SHELLY_DIG } from "../../game/core/engine";
import { HZ } from "../../game/nights/levels";
import { REST, RIGS, type Pose } from "./chicken";

// There are no sprite sheets. Every frame, what a bird is doing is turned into a pose for
// Pecking Order's rig: a handful of offsets for the body, head, wing and feet.

/** A bird standing about: breathing, and blinking now and then. `n` sets it out of step with its neighbours. */
export function idlePose(tick: number, n: number): Pose {
  const breath = Math.sin(tick * 0.11 + n * 2);
  const base: Pose = { ...REST, by: breath * 1.2, hy: -breath * 0.7, rot: 0.05, hx: 2, wing: -0.4 + breath * 0.06, tail: breath * 0.05 };
  if ((tick + n * 53) % 210 < 7) base.eye = "closed";
  return base;
}

/** The winners hop about. */
function cheerPose(tick: number, n: number): Pose {
  const hop = Math.abs(Math.sin(tick * 0.17 + n));
  return { ...idlePose(tick, n), by: hop * 12, f1y: hop * 10, f2y: hop * 10, wing: 1.3 + hop * 0.6, wingExt: 1.2, beak: hop > 0.6 ? 0.8 : 0, eye: "happy", hrot: -0.2 };
}

/** A pose for a bird in the yard. */
export function poseOf(b: Bird, tick: number, mood: "play" | "won" | "lost"): Pose {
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
      return { ...base, eye: base.eye === "closed" ? "closed" : "angry" };
    case "shelly": {
      if (b.armed) return { ...base, by: 0, hy: -1, eye: "angry" };
      // Digging: bobbing down into the earth, one wing going.
      const ph = tick * 0.4;
      return { ...base, rot: 0.2, hy: -4 + Math.sin(ph) * 2, wing: 0.4 + Math.sin(ph) * 0.7, eye: b.age < SHELLY_DIG * HZ - 60 ? "open" : "angry" };
    }
    case "tom":
      return { ...base, rot: 0, wing: -0.5, eye: base.eye === "closed" ? "closed" : "angry" };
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
    case "ember":
      if (b.act < 24) {
        // Fanning the coals: the wing goes, and she leans over them.
        const k = Math.sin((b.act / 24) * Math.PI);
        return { ...base, rot: 0.12 * k, hx: 2 + 4 * k, hy: base.hy - 2 * k, wing: -0.2 + Math.abs(Math.sin(b.act * 0.55)) * 1.3, wingExt: 1.1, eye: "angry" };
      }
      return base;
    default:
      if (b.act < 16) {
        // The throw: the head whips forward.
        const k = 1 - b.act / 16;
        return { ...base, rot: 0.25 * k, hx: 2 + 10 * k, hy: k, beak: k, wing: -0.9, wingExt: 1.15, eye: "angry" };
      }
      return base;
  }
}
