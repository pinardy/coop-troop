// Tiny synthesized sound effects, as Pecking Order and Cluck & Cover make them. Everything is
// generated with the Web Audio API, so the game stays self-contained with nothing to download.

let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(m: boolean) {
  muted = m;
}

/** The shared audio context, once a tap has unlocked it. */
export function audio(): AudioContext | null {
  return ctx && ctx.state === "running" ? ctx : null;
}

/** Call from a user gesture (a tap or key press) so the browser lets audio start. */
export function unlockAudio() {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null;
  }
}

let out: GainNode | null = null;
let volume = 1;

/** Every effect plays through one gain node, so there is a single volume to turn. */
function sfxOut(c: AudioContext): AudioNode {
  if (!out || out.context !== c) {
    out = c.createGain();
    out.gain.value = volume;
    out.connect(c.destination);
  }
  return out;
}

/** Sets how loud the effects are, from 0 to 1. */
export function setSfxVolume(v: number) {
  volume = v;
  if (out) out.gain.value = v;
}

interface Tone { wave?: OscillatorType; from: number; to?: number; at?: number; dur?: number; gain?: number }

function tone(c: AudioContext, { wave = "sine", from, to = from, at = 0, dur = 0.1, gain = 0.2 }: Tone) {
  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(sfxOut(c));
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

let noiseBuffer: AudioBuffer | null = null;

/** One second of white noise, built once; each effect plays a random slice of it, and so does the music. */
export function sharedNoise(c: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === c.sampleRate) return noiseBuffer;
  const buf = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return (noiseBuffer = buf);
}

interface Noise { at?: number; dur?: number; gain?: number; filter?: number; type?: BiquadFilterType; sweepTo?: number }

function noise(c: AudioContext, { at = 0, dur = 0.2, gain = 0.25, filter = 1200, type = "lowpass", sweepTo }: Noise) {
  const t0 = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = sharedNoise(c);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(filter, t0);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(sfxOut(c));
  src.start(t0, Math.random() * (1 - dur), dur);
}

/** A chicken-ish "bok": a square blip that bends down fast. */
function bok(c: AudioContext, at: number, pitch: number, gain = 0.1) {
  tone(c, { wave: "square", from: pitch, to: pitch * 0.55, at, dur: 0.07, gain });
  tone(c, { from: pitch * 0.5, to: pitch * 0.3, at, dur: 0.09, gain: gain * 0.8 });
}

/** Cock-a-doodle-doo, more or less: five rising and falling saw notes. */
function crow(c: AudioContext, at: number, base: number, gain: number) {
  const notes: [number, number, number][] = [[1, 0, 0.1], [1.5, 0.11, 0.1], [1.33, 0.22, 0.09], [1.5, 0.32, 0.09], [2, 0.42, 0.34]];
  for (const [mult, t, dur] of notes) tone(c, { wave: "sawtooth", from: base * mult, to: base * mult * (dur > 0.2 ? 0.7 : 1.04), at: at + t, dur, gain });
}

const SFX = {
  boom: (c) => {
    noise(c, { dur: 0.34, gain: 0.5, filter: 1800, sweepTo: 120 });
    tone(c, { from: 140, to: 38, dur: 0.36, gain: 0.5 });
  },
  bigBoom: (c) => {
    noise(c, { dur: 0.6, gain: 0.6, filter: 2400, sweepTo: 70 });
    tone(c, { from: 120, to: 28, dur: 0.6, gain: 0.6 });
    noise(c, { at: 0.08, dur: 0.5, gain: 0.2, filter: 500, sweepTo: 90 });
  },
  pop: (c) => {
    noise(c, { dur: 0.1, gain: 0.3, filter: 2600, sweepTo: 500 });
    tone(c, { from: 320, to: 110, dur: 0.1, gain: 0.25 });
  },
  dirt: (c) => {
    noise(c, { dur: 0.3, gain: 0.4, filter: 500, sweepTo: 140 });
    tone(c, { from: 90, to: 50, dur: 0.2, gain: 0.3 });
  },
  dig: (c) => noise(c, { dur: 0.07, gain: 0.12, filter: 900, type: "bandpass" }),
  cheep: (c) => tone(c, { wave: "square", from: 1900, to: 2500, dur: 0.06, gain: 0.05 }),
  flap: (c) => {
    noise(c, { dur: 0.09, gain: 0.1, filter: 700, type: "bandpass" });
    noise(c, { at: 0.1, dur: 0.09, gain: 0.08, filter: 800, type: "bandpass" });
  },
  tick: (c) => tone(c, { wave: "square", from: 880, dur: 0.05, gain: 0.05 }),
  crate: (c) => {
    tone(c, { wave: "triangle", from: 660, to: 880, dur: 0.12, gain: 0.08 });
    tone(c, { wave: "triangle", from: 880, to: 1320, at: 0.12, dur: 0.16, gain: 0.08 });
  },
  bell: (c) => bell(c, 0),
  // A firework going up, a hand bell rung hard, and a yard full of raiders with flour up their noses.
  fizz: (c) => {
    noise(c, { dur: 0.6, gain: 0.3, filter: 900, type: "bandpass", sweepTo: 4200 });
    tone(c, { from: 500, to: 2100, dur: 0.6, gain: 0.07 });
  },
  supper: (c) => [0, 0.11, 0.22, 0.33, 0.44, 0.55].forEach((at, i) => tone(c, { wave: "triangle", from: i % 2 ? 1480 : 1240, at, dur: 0.3, gain: 0.1 })),
  sneeze: (c) => [0, 0.16, 0.27].forEach((at, i) => {
    tone(c, { wave: "sawtooth", from: 240 + i * 70, to: 330 + i * 70, at, dur: 0.1, gain: 0.05 });
    noise(c, { at: at + 0.1, dur: 0.16, gain: 0.2, filter: 3200, type: "highpass" });
  }),
  bell3: (c) => [0, 0.22, 0.44].forEach((at) => bell(c, at, 0.17)),
  peck: (c) => {
    noise(c, { dur: 0.06, gain: 0.3, filter: 2600, type: "bandpass" });
    tone(c, { from: 240, to: 120, dur: 0.07, gain: 0.25 });
  },
  thump: (c) => {
    noise(c, { dur: 0.12, gain: 0.4, filter: 1400, sweepTo: 300 });
    tone(c, { from: 170, to: 60, dur: 0.14, gain: 0.4 });
  },
  wallop,
  // The same to the ear. It has a name of its own so that it can be told apart (see cuePlayer).
  bale: wallop,
  guard: (c) => {
    noise(c, { dur: 0.05, gain: 0.2, filter: 3500, type: "highpass" });
    tone(c, { wave: "triangle", from: 520, to: 420, dur: 0.06, gain: 0.12 });
  },
  swingHeavy: (c) => noise(c, { dur: 0.14, gain: 0.11, filter: 500, sweepTo: 2000, type: "bandpass" }),
  land: (c) => noise(c, { dur: 0.07, gain: 0.12, filter: 500 }),
  down: (c) => {
    noise(c, { dur: 0.16, gain: 0.3, filter: 700, sweepTo: 150 });
    tone(c, { from: 110, to: 50, dur: 0.16, gain: 0.3 });
  },
  throw: (c) => {
    noise(c, { dur: 0.2, gain: 0.12, filter: 400, sweepTo: 2400, type: "bandpass" });
    bok(c, 0.02, 900);
  },
  crow: (c) => crow(c, 0, 520, 0.05),
  egg: (c) => {
    tone(c, { wave: "triangle", from: 700, to: 380, dur: 0.1, gain: 0.1 });
    noise(c, { dur: 0.06, gain: 0.06, filter: 2000, type: "bandpass" });
  },
  splat: (c) => {
    noise(c, { dur: 0.12, gain: 0.2, filter: 1800, sweepTo: 400 });
    tone(c, { from: 260, to: 90, dur: 0.1, gain: 0.12 });
  },
  super: (c) => {
    crow(c, 0, 392, 0.09);
    noise(c, { dur: 0.6, gain: 0.1, filter: 300, sweepTo: 5000, type: "bandpass" });
  },
  // A chicken's power: a quick run up, and a flourish.
  power: (c) => {
    [523, 659, 988].forEach((f, i) => tone(c, { wave: "square", from: f, at: i * 0.06, dur: i === 2 ? 0.22 : 0.08, gain: 0.055 }));
    bok(c, 0.05, 1100, 0.09);
    noise(c, { dur: 0.25, gain: 0.08, filter: 500, sweepTo: 3600, type: "bandpass" });
  },
  // And one that has come back. Quiet, because in a full yard there are a good many.
  ready: (c) => {
    tone(c, { from: 1318, dur: 0.12, gain: 0.03 });
    tone(c, { from: 1760, at: 0.08, dur: 0.2, gain: 0.03 });
  },
  round: (c) => {
    tone(c, { wave: "square", from: 392, dur: 0.12, gain: 0.06 });
    tone(c, { wave: "square", from: 523, at: 0.13, dur: 0.2, gain: 0.06 });
  },
  fight: (c) => {
    bok(c, 0, 900, 0.14);
    bok(c, 0.09, 1200, 0.14);
    tone(c, { wave: "square", from: 784, at: 0.02, dur: 0.22, gain: 0.06 });
  },
  win: (c) => {
    [523, 659, 784, 1047].forEach((f, i) => tone(c, { wave: "square", from: f, at: i * 0.12, dur: 0.16, gain: 0.07 }));
    crow(c, 0.5, 587, 0.06);
  },
  // A star coming down onto the win sheet, each higher than the last. They are above the crow, and in the tune's own key.
  star1: (c) => star(c, 1319),
  star2: (c) => star(c, 1568),
  star3: (c) => {
    star(c, 2093);
    tone(c, { from: 1047, dur: 0.6, gain: 0.03 });
  },
  lose: (c) => {
    [392, 349, 311, 262].forEach((f, i) => tone(c, { wave: "triangle", from: f, at: i * 0.16, dur: 0.2, gain: 0.1 }));
    bok(c, 0.7, 420);
  },
  dizzy: (c) => {
    for (let i = 0; i < 4; i++) tone(c, { wave: "triangle", from: 900 - i * 90, to: 700 - i * 90, at: i * 0.09, dur: 0.09, gain: 0.08 });
  },
  crack: (c) => {
    noise(c, { dur: 0.18, gain: 0.4, filter: 3000, type: "highpass" });
    tone(c, { wave: "square", from: 300, to: 80, dur: 0.2, gain: 0.2 });
  },
  // Three short barks, each lower than the last.
  yip: (c) => {
    for (let i = 0; i < 3; i++) {
      tone(c, { wave: "sawtooth", from: 980 - i * 130, to: 520 - i * 80, at: i * 0.15, dur: 0.09, gain: 0.08 });
      noise(c, { at: i * 0.15, dur: 0.07, gain: 0.1, filter: 1800, type: "bandpass" });
    }
  },
  // A pair of rats, neither of them pleased.
  squeak: (c) => {
    for (const [at, from] of [[0, 1900], [0.08, 2300]]) tone(c, { wave: "triangle", from, to: from * 1.35, at, dur: 0.07, gain: 0.06 });
  },
  // Leaves off a stalk, and something made better.
  leaves: (c) => {
    noise(c, { dur: 0.1, gain: 0.05, filter: 3200, type: "bandpass" });
    tone(c, { wave: "triangle", from: 523, to: 659, at: 0.06, dur: 0.14, gain: 0.05 });
  },
  // A long howl, up and over and down, with a second one behind it that is not quite in tune.
  howl: (c) => {
    for (const [f, at, gain] of [[294, 0, 0.13], [441, 0.16, 0.05]]) {
      tone(c, { wave: "triangle", from: f, to: f * 1.7, at, dur: 0.4, gain });
      tone(c, { wave: "triangle", from: f * 1.7, to: f * 1.62, at: at + 0.32, dur: 0.75, gain });
      tone(c, { wave: "triangle", from: f * 1.62, to: f * 0.9, at: at + 0.95, dur: 0.55, gain: gain * 0.8 });
    }
    noise(c, { dur: 1.4, gain: 0.05, filter: 500, sweepTo: 1500, type: "bandpass" });
  },
  // A breath drawn, low down.
  growl: (c) => {
    for (let i = 0; i < 5; i++) tone(c, { wave: "sawtooth", from: 96 + i * 9, to: 80 + i * 9, at: i * 0.07, dur: 0.08, gain: 0.09 });
    noise(c, { dur: 0.5, gain: 0.09, filter: 300, sweepTo: 1100, type: "bandpass" });
  },
  // Two breaths out through a big nose, and a hoof on hard ground.
  snort: (c) => {
    for (const at of [0, 0.34]) {
      noise(c, { at, dur: 0.24, gain: 0.2, filter: 700, sweepTo: 240, type: "bandpass" });
      tone(c, { wave: "sawtooth", from: 92, to: 58, at, dur: 0.2, gain: 0.08 });
    }
    for (const at of [0.2, 0.6, 0.95]) noise(c, { at, dur: 0.12, gain: 0.16, filter: 420, sweepTo: 180 });
  },
  // Four feet, all of them heavy, and getting nearer.
  gallop: (c) => {
    for (let i = 0; i < 8; i++) tone(c, { from: 96, to: 44, at: i * 0.075 + (i % 2) * 0.02, dur: 0.07, gain: 0.16 + i * 0.022 });
    noise(c, { dur: 0.6, gain: 0.14, filter: 260, sweepTo: 900, type: "bandpass" });
  },
  // Runners getting up speed, and the bells on them.
  runners: (c) => {
    noise(c, { dur: 0.45, gain: 0.09, filter: 900, sweepTo: 3200, type: "bandpass" });
    [0, 0.12, 0.24].forEach((at) => tone(c, { from: 2093, to: 2050, at, dur: 0.09, gain: 0.045 }));
  },
  // There it is.
  spotted: (c) => {
    tone(c, { wave: "square", from: 1175, dur: 0.05, gain: 0.05 });
    tone(c, { wave: "square", from: 1568, at: 0.06, dur: 0.1, gain: 0.05 });
  },
  // A nurse: two soft notes up, and a pat.
  mend: (c) => {
    tone(c, { from: 587, to: 622, dur: 0.12, gain: 0.05 });
    tone(c, { from: 880, to: 932, at: 0.1, dur: 0.2, gain: 0.05 });
    noise(c, { at: 0.02, dur: 0.05, gain: 0.06, filter: 600 });
  },
  // A bucket dragged off by a magnet, and coming down on the grass.
  clank: (c) => {
    tone(c, { wave: "sawtooth", from: 90, to: 260, dur: 0.16, gain: 0.05 });
    for (const [at, from] of [[0.17, 740], [0.27, 610]]) {
      tone(c, { wave: "square", from, to: from * 0.96, at, dur: 0.13, gain: 0.05 });
      tone(c, { wave: "triangle", from: from * 2.7, at, dur: 0.18, gain: 0.05 });
      noise(c, { at, dur: 0.04, gain: 0.16, filter: 3200, type: "highpass" });
    }
  },
  // A nail off a hammer: small, hard and high.
  nail: (c) => {
    tone(c, { wave: "triangle", from: 1500, to: 900, dur: 0.06, gain: 0.08 });
    noise(c, { dur: 0.04, gain: 0.05, filter: 4200, type: "bandpass" });
  },
  // An olive, over the shoulder: an egg the other way up, and a hollow pop at the end of it.
  olive: (c) => {
    tone(c, { wave: "triangle", from: 360, to: 640, dur: 0.09, gain: 0.09 });
    tone(c, { from: 880, to: 520, at: 0.07, dur: 0.05, gain: 0.07 });
  },
  // Running shoes on grass, going away.
  trot: (c) => {
    for (let i = 0; i < 6; i++) noise(c, { at: i * 0.085, dur: 0.045, gain: 0.14 - i * 0.017, filter: i % 2 ? 900 : 620, type: "bandpass" });
    bok(c, 0, 1050, 0.05);
  },
  // Somebody calling to be looked at.
  cooee: (c) => {
    tone(c, { wave: "triangle", from: 620, to: 600, dur: 0.12, gain: 0.09 });
    tone(c, { wave: "triangle", from: 640, to: 1080, at: 0.12, dur: 0.16, gain: 0.09 });
  },
  // A wheel over sleepers, wanting oil.
  roll: (c) => {
    for (let i = 0; i < 4; i++) noise(c, { at: i * 0.08, dur: 0.06, gain: 0.13, filter: 420, type: "bandpass" });
    tone(c, { wave: "triangle", from: 610, to: 760, at: 0.04, dur: 0.11, gain: 0.035 });
    tone(c, { wave: "triangle", from: 700, to: 590, at: 0.18, dur: 0.13, gain: 0.035 });
  },
  // Two notes up, like a whistle for somebody's attention.
  look: (c) => {
    tone(c, { wave: "triangle", from: 880, to: 990, dur: 0.1, gain: 0.13 });
    tone(c, { wave: "triangle", from: 1320, to: 1480, at: 0.11, dur: 0.17, gain: 0.13 });
  },
  // Corn put into somebody's hand: two soft knocks, and thank you.
  gift: (c) => {
    [0, 0.07].forEach((at) => noise(c, { at, dur: 0.05, gain: 0.14, filter: 900, type: "bandpass" }));
    tone(c, { wave: "triangle", from: 784, to: 880, at: 0.1, dur: 0.1, gain: 0.09 });
    tone(c, { wave: "triangle", from: 1047, to: 1175, at: 0.2, dur: 0.18, gain: 0.09 });
  },
  // A friend asking for the other half: a question, going up, and then once more.
  call: (c) => {
    [0, 0.24].forEach((at) => {
      tone(c, { wave: "square", from: 659, to: 698, at, dur: 0.08, gain: 0.055 });
      tone(c, { wave: "square", from: 880, to: 1047, at: at + 0.09, dur: 0.12, gain: 0.055 });
    });
  },
  // And the two of them at once: the run up a power has, twice over in thirds, and both of them shouting.
  joint: (c) => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => {
      for (const third of [1, 1.26]) tone(c, { wave: "square", from: f * third, at: i * 0.055, dur: i === 4 ? 0.4 : 0.08, gain: 0.04 });
    });
    bok(c, 0.04, 980, 0.1);
    bok(c, 0.12, 1240, 0.1);
    noise(c, { dur: 0.5, gain: 0.12, filter: 400, sweepTo: 4600, type: "bandpass" });
    tone(c, { from: 130, to: 65, at: 0.26, dur: 0.34, gain: 0.25 });
  },
  // A rattle in a hot pan: popcorn, come down in the yard.
  kernels: (c) => {
    [0, 0.07, 0.12, 0.2].forEach((at, i) => {
      noise(c, { at, dur: 0.035, gain: 0.16, filter: 2400 + i * 350, type: "bandpass" });
      tone(c, { from: 620 + i * 120, to: 980 + i * 120, at, dur: 0.05, gain: 0.12 });
    });
  },
  // And in the hand: a run of pops going up, and the corn after it.
  popcorn: (c) => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => {
      noise(c, { at: i * 0.045, dur: 0.03, gain: 0.14, filter: 3000, type: "bandpass" });
      tone(c, { wave: "triangle", from: f, to: f * 1.12, at: i * 0.045, dur: 0.09, gain: 0.1 });
    });
  },
  // Wind getting up, for a cold snap.
  wind: (c) => {
    noise(c, { dur: 0.95, gain: 0.16, filter: 380, sweepTo: 1500, type: "bandpass" });
    tone(c, { from: 620, to: 830, dur: 0.5, gain: 0.025 });
    tone(c, { from: 830, to: 560, at: 0.45, dur: 0.5, gain: 0.025 });
  },
  // And here it is: two long breaths of it, the second harder.
  gust: (c) => {
    noise(c, { dur: 0.9, gain: 0.2, filter: 420, sweepTo: 2100, type: "bandpass" });
    noise(c, { at: 0.6, dur: 0.95, gain: 0.24, filter: 2400, sweepTo: 360, type: "bandpass" });
    tone(c, { from: 540, to: 910, at: 0.1, dur: 0.6, gain: 0.03 });
    tone(c, { from: 910, to: 480, at: 0.68, dur: 0.7, gain: 0.03 });
  },
  // Clouds drawing back from the moon: three soft notes, hanging in the air.
  moon: (c) => {
    [440, 659, 988].forEach((f, i) => {
      tone(c, { from: f, at: i * 0.17, dur: 0.95 - i * 0.12, gain: 0.05 });
      tone(c, { from: f * 2.01, at: i * 0.17, dur: 0.5, gain: 0.014 });
    });
  },
  // Feet going out from under somebody on ice.
  slide: (c) => {
    noise(c, { dur: 0.26, gain: 0.09, filter: 2600, sweepTo: 5200, type: "bandpass" });
    tone(c, { wave: "triangle", from: 1250, to: 760, dur: 0.24, gain: 0.035 });
  },
  // The ditch: four or five bubbles, each a little higher than the last, and the odd one out of turn.
  glug: (c) => [150, 185, 165, 230, 205, 290].forEach((f, i) => tone(c, { from: f, to: f * 1.9, at: i * 0.13 + (i % 2) * 0.03, dur: 0.09, gain: 0.13 })),
  // The river, all at once.
  flood: (c) => {
    noise(c, { dur: 0.95, gain: 0.2, filter: 500, sweepTo: 2400, type: "bandpass" });
    noise(c, { at: 0.3, dur: 0.9, gain: 0.16, filter: 1800, sweepTo: 420, type: "bandpass" });
    [240, 190, 260].forEach((f, i) => tone(c, { from: f, to: f * 1.7, at: 0.5 + i * 0.14, dur: 0.08, gain: 0.07 }));
  },
  // And away down the plughole.
  drain: (c) => {
    noise(c, { dur: 0.6, gain: 0.08, filter: 1400, sweepTo: 300, type: "bandpass" });
    [330, 280, 240, 200, 160].forEach((f, i) => tone(c, { from: f, to: f * 1.4, at: 0.1 + i * 0.09, dur: 0.07, gain: 0.09 }));
  },
  // An umbrella going up in somebody's face.
  brolly: (c) => {
    noise(c, { dur: 0.09, gain: 0.3, filter: 700, sweepTo: 2200, type: "bandpass" });
    tone(c, { from: 190, to: 95, dur: 0.12, gain: 0.2 });
    tone(c, { wave: "triangle", from: 1500, at: 0.02, dur: 0.03, gain: 0.05 });
  },
  // A glass filling, which goes up as it does, and a lump of ice.
  pour: (c) => {
    [420, 520, 640, 780, 940].forEach((f, i) => tone(c, { from: f, to: f * 1.25, at: i * 0.045, dur: 0.05, gain: 0.05 }));
    noise(c, { dur: 0.22, gain: 0.04, filter: 2400, sweepTo: 4200, type: "bandpass" });
    tone(c, { wave: "triangle", from: 2600, to: 2300, at: 0.27, dur: 0.07, gain: 0.05 });
  },
  // Somebody who has had enough of the sun: all the breath going out of her.
  phew: (c) => {
    noise(c, { dur: 0.34, gain: 0.07, filter: 1500, sweepTo: 500, type: "bandpass" });
    tone(c, { from: 520, to: 250, at: 0.04, dur: 0.26, gain: 0.05 });
  },
  rain: (c) => {
    noise(c, { dur: 0.98, gain: 0.16, filter: 3200, type: "highpass" });
    noise(c, { at: 0.1, dur: 0.6, gain: 0.3, filter: 260, sweepTo: 90 });
  },
  // Fur a little too near the coals.
  singe: (c) => {
    noise(c, { dur: 0.16, gain: 0.07, filter: 4200, type: "highpass" });
    noise(c, { at: 0.03, dur: 0.05, gain: 0.1, filter: 1600, type: "bandpass" });
  },
  // Gladys: up a little, and then a long way down. And her bell, a tin one, and a cob going the way of all cobs.
  moo: (c) => {
    tone(c, { wave: "sawtooth", from: 128, to: 176, dur: 0.24, gain: 0.05 });
    tone(c, { wave: "sawtooth", from: 176, to: 104, at: 0.22, dur: 0.75, gain: 0.06 });
    tone(c, { from: 130, to: 178, dur: 0.24, gain: 0.16 });
    tone(c, { from: 178, to: 102, at: 0.22, dur: 0.78, gain: 0.18 });
  },
  cowbell: (c) => {
    for (const [at, f] of [[0, 610], [0.21, 560], [0.5, 610]]) {
      tone(c, { wave: "triangle", from: f, to: f * 0.99, at, dur: 0.2, gain: 0.07 });
      tone(c, { from: f * 1.52, to: f * 1.5, at, dur: 0.12, gain: 0.045 });
    }
  },
  munch: (c) => [0, 0.16, 0.32].forEach((at, i) => noise(c, { at, dur: 0.09, gain: 0.2, filter: 900 + i * 160, sweepTo: 500, type: "bandpass" })),
  // Something thrown, coming to a stop against a cow.
  pat: (c) => {
    tone(c, { from: 170, to: 84, dur: 0.1, gain: 0.16 });
    noise(c, { dur: 0.05, gain: 0.1, filter: 700, type: "bandpass" });
  },
  // Mrs Tidmarsh, settling in: not a word of it is meant for anyone. A barn owl put out says so a good deal louder.
  hoot: (c) => {
    tone(c, { from: 392, to: 370, dur: 0.3, gain: 0.1 });
    tone(c, { from: 380, to: 392, at: 0.52, dur: 0.12, gain: 0.07 });
    tone(c, { from: 396, to: 352, at: 0.7, dur: 0.55, gain: 0.1 });
  },
  screech: (c) => {
    noise(c, { dur: 0.42, gain: 0.13, filter: 2300, sweepTo: 3300, type: "bandpass" });
    tone(c, { wave: "sawtooth", from: 1500, to: 1150, dur: 0.36, gain: 0.022 });
  },
  wings: (c) => [0, 0.17, 0.34].forEach((at) => noise(c, { at, dur: 0.14, gain: 0.1, filter: 520, sweepTo: 240, type: "bandpass" })),
  // Fern: two barks, deeper than a fox's, and the whistle that sends her.
  bark: (c) => {
    for (const [at, f] of [[0, 430], [0.2, 480]]) {
      tone(c, { wave: "sawtooth", from: f, to: f * 0.45, at, dur: 0.11, gain: 0.11 });
      tone(c, { from: f * 0.5, to: f * 0.28, at, dur: 0.12, gain: 0.16 });
      noise(c, { at, dur: 0.09, gain: 0.2, filter: 1100, type: "bandpass" });
    }
  },
  whistle: (c) => {
    tone(c, { from: 1500, to: 2300, dur: 0.13, gain: 0.07 });
    tone(c, { from: 2300, to: 1700, at: 0.14, dur: 0.16, gain: 0.07 });
  },
  // Mildred: once is enough. And what she thinks of everybody else.
  honk: (c) => {
    for (const [at, f] of [[0, 330], [0.19, 300]]) {
      tone(c, { wave: "sawtooth", from: f, to: f * 1.25, at, dur: 0.06, gain: 0.09 });
      tone(c, { wave: "sawtooth", from: f * 1.25, to: f * 0.72, at: at + 0.05, dur: 0.1, gain: 0.11 });
      noise(c, { at, dur: 0.14, gain: 0.12, filter: 1500, type: "bandpass" });
    }
  },
  gooseHiss: (c) => noise(c, { dur: 0.42, gain: 0.09, filter: 3800, sweepTo: 5200, type: "bandpass" }),
  // Tibbs, asking; saying that he will; and in the middle of it.
  meow: (c) => {
    tone(c, { wave: "triangle", from: 560, to: 880, dur: 0.13, gain: 0.13 });
    tone(c, { wave: "triangle", from: 880, to: 470, at: 0.12, dur: 0.24, gain: 0.13 });
  },
  mrrp: (c) => {
    for (let i = 0; i < 5; i++) tone(c, { wave: "triangle", from: 340 + i * 42, to: 380 + i * 48, at: i * 0.03, dur: 0.028, gain: 0.12 });
  },
  yowl: (c) => {
    tone(c, { wave: "sawtooth", from: 720, to: 1150, dur: 0.09, gain: 0.05 });
    tone(c, { wave: "sawtooth", from: 1150, to: 520, at: 0.08, dur: 0.16, gain: 0.06 });
    noise(c, { at: 0.02, dur: 0.16, gain: 0.14, filter: 2600, sweepTo: 1200, type: "bandpass" });
  },
  // Somebody pushing through tall corn: dry leaves, twice.
  rustle: (c) => {
    noise(c, { dur: 0.13, gain: 0.05, filter: 3400, sweepTo: 5600, type: "bandpass" });
    noise(c, { at: 0.12, dur: 0.16, gain: 0.04, filter: 4600, sweepTo: 2800, type: "bandpass" });
  },
  // And a square of it going down.
  swish: (c) => noise(c, { dur: 0.22, gain: 0.09, filter: 5200, sweepTo: 1200, type: "bandpass" }),
  // Something has begun to smoke: a low breath, and three ticks to turn an ear that way.
  smoke: (c) => {
    noise(c, { dur: 0.5, gain: 0.07, filter: 500, sweepTo: 1100, type: "bandpass" });
    for (const at of [0.08, 0.24, 0.4]) noise(c, { at, dur: 0.04, gain: 0.12, filter: 2400, type: "bandpass" });
  },
  // It has caught.
  catch: (c) => {
    noise(c, { dur: 0.42, gain: 0.15, filter: 420, sweepTo: 1900, type: "bandpass" });
    for (const at of [0.16, 0.25, 0.37]) noise(c, { at, dur: 0.04, gain: 0.12, filter: 3000, type: "bandpass" });
  },
  hiss: (c) => noise(c, { dur: 0.55, gain: 0.1, filter: 6200, sweepTo: 2600, type: "highpass" }),
  scorch: (c) => {
    for (const at of [0, 0.07]) noise(c, { at, dur: 0.05, gain: 0.06, filter: 2800, type: "bandpass" });
  },
  // Something going into water, and what it throws up coming down again.
  splash: (c) => {
    noise(c, { dur: 0.26, gain: 0.17, filter: 900, sweepTo: 2600, type: "bandpass" });
    noise(c, { at: 0.12, dur: 0.24, gain: 0.07, filter: 3200, sweepTo: 1300, type: "bandpass" });
    tone(c, { from: 240, to: 520, at: 0.03, dur: 0.1, gain: 0.06 });
  },
  // A toad, about to go.
  croak: (c) => {
    for (let i = 0; i < 6; i++) tone(c, { wave: "sawtooth", from: 150 + i * 7, to: 122 + i * 7, at: i * 0.038, dur: 0.035, gain: 0.07 });
  },
  // Stilts clearing her throat. It is not a pretty voice.
  kraak: (c) => {
    for (let i = 0; i < 8; i++) tone(c, { wave: "sawtooth", from: 330 - i * 14, to: 225 - i * 9, at: i * 0.032, dur: 0.04, gain: 0.085 });
    noise(c, { dur: 0.3, gain: 0.14, filter: 1300, sweepTo: 700, type: "bandpass" });
  },
  // A lizard, off without its tail: small feet on dry ground.
  scuttle: (c) => {
    for (let i = 0; i < 7; i++) noise(c, { at: 0.05 + i * 0.045, dur: 0.02, gain: 0.13 - i * 0.012, filter: 3200 + (i % 2) * 900, type: "bandpass" });
  },
  // A goat, about to put its head down.
  bleat: (c) => {
    for (let i = 0; i < 7; i++) tone(c, { wave: "sawtooth", from: i % 2 ? 330 : 390, to: i % 2 ? 300 : 360, at: i * 0.045, dur: 0.05, gain: 0.06 });
    noise(c, { at: 0.02, dur: 0.3, gain: 0.05, filter: 1500, type: "bandpass" });
  },
  // Percival shaking his tail out: a hundred quills against each other, faster and faster.
  rattle: (c) => {
    for (let i = 0; i < 22; i++) noise(c, { at: 1.5 * (1 - Math.pow(1 - i / 22, 1.6)), dur: 0.03, gain: 0.05 + i * 0.004, filter: 2600 + (i % 3) * 700, type: "bandpass" });
    tone(c, { wave: "sawtooth", from: 620, to: 930, at: 0.1, dur: 0.2, gain: 0.05 });
    tone(c, { wave: "sawtooth", from: 930, to: 560, at: 0.3, dur: 0.34, gain: 0.05 });
  },
  // And there it is.
  tada: (c) => {
    for (const [at, f, dur] of [[0, 523, 0.12], [0.13, 784, 0.4], [0.13, 1047, 0.4]]) tone(c, { wave: "triangle", from: f, to: f, at, dur, gain: 0.1 });
    noise(c, { dur: 0.36, gain: 0.12, filter: 700, sweepTo: 3000, type: "bandpass" });
  },
  tap: (c) => tone(c, { from: 520, to: 300, dur: 0.07, gain: 0.14 }),
  pick: (c) => {
    bok(c, 0, 820);
    bok(c, 0.1, 1040);
  },
} satisfies Record<string, (c: AudioContext) => void>;

type SfxName = keyof typeof SFX;

/** Something heavy meeting something that is not. */
function wallop(c: AudioContext) {
  noise(c, { dur: 0.22, gain: 0.5, filter: 2000, sweepTo: 200 });
  tone(c, { from: 150, to: 40, dur: 0.26, gain: 0.5 });
  bok(c, 0.03, 700, 0.07);
}

/** A ring bell: a struck, slightly sour set of partials that rings on. */
function bell(c: AudioContext, at: number, gain = 0.2) {
  const partials: [number, number, number][] = [[1, 1, 1.3], [2.76, 0.45, 0.9], [5.4, 0.25, 0.5], [8.93, 0.12, 0.3]];
  for (const [ratio, level, dur] of partials) tone(c, { from: 830 * ratio, at, dur, gain: gain * level });
  noise(c, { at, dur: 0.03, gain: gain * 0.6, filter: 4000, type: "highpass" });
}

/** Something small and bright set down: a knock, and a note that rings on a little with its octave in it. */
function star(c: AudioContext, pitch: number) {
  noise(c, { dur: 0.03, gain: 0.09, filter: 2400, type: "bandpass" });
  tone(c, { wave: "triangle", from: pitch, dur: 0.34, gain: 0.05 });
  tone(c, { from: pitch * 2, dur: 0.2, gain: 0.018 });
}

export function play(name: SfxName) {
  const c = audio();
  if (muted || !c) return;
  try {
    SFX[name](c);
  } catch {
    /* an audio hiccup must never interrupt the game */
  }
}
