import { it } from "vitest";
import { ENDLESS, FLOCK_ORDER, HZ, LEVELS, WINTER, botStep, newGame, pickLoadout, stars, type Game } from "../index";
import { playOut } from "../testkit";

// Not a test: prints how the stand-in player fares on every night with raids scaled up, plain, with every upgrade, and
// promoting. Run with TUNE=1,1.5 and --reporter=verbose.
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const scales = (process.env.TUNE ?? "").split(",").filter(Boolean).map(Number);
it.skipIf(!scales.length)("tuning table", { timeout: 600000 }, () => {
  for (const scale of scales) for (const base of [...LEVELS, ...WINTER, ENDLESS]) for (const way of ["plain", "upgraded", "promoting"]) {
    const level = { ...base, to: base.to * scale };
    const have = FLOCK_ORDER.slice(0, base.endless ? undefined : base.id + 1);
    const cards = pickLoadout(have, level);
    const out = SEEDS.map((s) => playOut(newGame(level, s * 7919, { upgrades: way === "upgraded" ? have : [] }), (g) => botStep(g, cards, { promote: way === "promoting" })));
    const mean = (f: (g: Game) => number) => (out.reduce((n, g) => n + f(g), 0) / SEEDS.length).toFixed(1);
    const held = out.map((g) => (g.status === "won" ? stars(g) : "x")).join("");
    console.log([
      `x${scale} night ${base.id} ${way}: stars ${held}`, `lost ${mean((g) => g.tally.lost)}`, `placed ${mean((g) => g.tally.placed)}`,
      `promoted ${mean((g) => g.tally.promoted)}`, `corn left ${mean((g) => g.corn)}`, `wave ${mean((g) => g.wave)}`,
      `secs ${mean((g) => g.tick / HZ)}`,
    ].join(", "));
  }
});
