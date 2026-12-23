import { FLOCK, UPGRADE_COST, branchesOf, upgradeOf, type FlockId } from "../../game";
import { canUpgrade, type Save } from "../save/save";
import "../../styles/upgrades.css";

// The parts of the menus that have to do with spending stars on the flock.

/** What her card says she costs, on the fives like the rest, and how long before she is ready again, with the upgrade she has. */
export const priceOf = (k: FlockId, save: Save) => Math.round((FLOCK[k].cost * (upgradeOf(save, k)?.mods.cost ?? 1)) / 5) * 5;
export const readyOf = (k: FlockId, save: Save) => Math.round(FLOCK[k].recharge * (upgradeOf(save, k)?.mods.recharge ?? 1));
export const healthOf = (k: FlockId, save: Save) => Math.round(FLOCK[k].hp * (upgradeOf(save, k)?.mods.hp ?? 1));

/** The small star on a bird who has her upgrade. */
export const UpgradeMark = () => <span className="upgrade-mark" role="img" aria-label="Upgraded">★</span>;

export const SpendDot = ({ n }: { n: number }) => <span className="spend-dot" aria-label={`, ${n} stars to spend`}>{n} ★</span>;

export const Purse = ({ n }: { n: number }) => (
  <p className={n >= UPGRADE_COST ? "purse" : "purse short"} role="status" title="Each star is worth one, and so is each challenge met">
    <strong>{n} ★</strong> to spend
  </p>
);

/** A bird's two upgrades, each with the button that buys it, swaps to it or takes it back. Each is one button throughout, so the keyboard stays on it. */
export function UpgradeRow({ save, bird, onBuy, onReturn }: { save: Save; bird: FlockId; onBuy(k: FlockId, second?: boolean): void; onReturn(k: FlockId): void }) {
  const has = upgradeOf(save, bird);
  const can = canUpgrade(save, bird);
  const who = FLOCK[bird].name;
  return (
    <div className="upgrade" role="group" aria-label={`${who}: one or the other`}>
      <h3 className="upgrade-head">An upgrade, one or the other, for {UPGRADE_COST} ★</h3>
      {branchesOf(bird).map((u, i) => {
        const on = has === u;
        return (
          <div key={u.name} className={on ? "branch on" : has ? "branch off" : "branch"}>
            <p>
              <strong>{u.name}{on && <span className="chosen"> ★ hers</span>}</strong>
              {u.line}
            </p>
            <button
              className={on || has ? "ghost" : ""}
              disabled={!has && !can}
              aria-label={on ? `Take ${u.name} back from ${who}` : has ? `Give ${who} ${u.name} in place of ${has.name}` : `Give ${who} ${u.name} for ${UPGRADE_COST} stars`}
              onClick={() => (on ? onReturn(bird) : onBuy(bird, i === 1))}
            >
              {on ? "Take back" : has ? "Swap" : `${UPGRADE_COST} ★`}
            </button>
          </div>
        );
      })}
    </div>
  );
}
