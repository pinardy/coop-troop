import { BOTH_COST, FLOCK, UPGRADE_COST, branchesOf, upgradesOf, type FlockId, type Mods } from "../../game";
import { canBoth, canUpgrade, type Save } from "../save/save";
import "../../styles/upgrades.css";

// The parts of the menus that have to do with spending stars on the flock.

/** What her card says she costs, on the fives like the rest, and how long before she is ready again, with the upgrades she has. */
const times = (k: FlockId, save: Save, of: keyof Mods) => upgradesOf(save, k).reduce((n, u) => n * (u.mods[of] ?? 1), 1);
/** `part` is how much of her there is, for a chick. */
export const priceOf = (k: FlockId, save: Save, part = 1) => Math.round((FLOCK[k].cost * part * times(k, save, "cost")) / 5) * 5;
export const readyOf = (k: FlockId, save: Save) => Math.round(FLOCK[k].recharge * times(k, save, "recharge"));
export const healthOf = (k: FlockId, save: Save, part = 1) => Math.round(FLOCK[k].hp * part * times(k, save, "hp"));

/** The small star on a bird who has her upgrade, and two for one who has both. */
export const UpgradeMark = ({ both = false }: { both?: boolean }) => <span
  className={both ? "upgrade-mark both" : "upgrade-mark"} role="img" aria-label={both ? "Upgraded, both ways" : "Upgraded"}
>{both ? <>★<br />★</> : "★"}</span>;

/** What the flock page can do about upgrades. The second says it is the second of her two that is wanted, or that is to come back. */
export interface Buying {
  onBuy(k: FlockId, second?: boolean): void;
  onBoth(k: FlockId): void;
  onReturn(k: FlockId, second?: boolean): void;
}

export const SpendDot = ({ n }: { n: number }) => <span className="spend-dot" aria-label={`, ${n} stars to spend`}>{n} ★</span>;

export const Purse = ({ n }: { n: number }) => (
  <p className={n >= UPGRADE_COST ? "purse" : "purse short"} role="status" title="Each star is worth one, and so is each challenge met">
    <strong>{n} ★</strong> to spend
  </p>
);

/**
 * A bird's two upgrades, each with the button that buys it, swaps to it or takes it back. Once she has one, the other
 * has a second button, which adds it: that is the third step. The keys keep whichever is pressed the same button after
 * it, so the keyboard stays on it.
 */
export function UpgradeRow({ save, bird, onBuy, onBoth, onReturn }: { save: Save; bird: FlockId } & Buying) {
  const has = upgradesOf(save, bird);
  const both = has.length > 1;
  const can = canUpgrade(save, bird);
  const who = FLOCK[bird].name;
  return (
    <div className="upgrade" role="group" aria-label={both ? `${who}: both upgrades` : `${who}: one or the other, and then both`}>
      <h3 className="upgrade-head">{both ? "Both upgrades" : `An upgrade, one or the other, for ${UPGRADE_COST} ★. Then ${BOTH_COST} ★ more adds the other`}</h3>
      {branchesOf(bird).map((u, i) => {
        const on = has.includes(u);
        const adds = has.length > 0 && !on;
        return (
          <div key={u.name} className={on ? "branch on" : adds ? "branch off" : "branch"}>
            <p>
              <strong>{u.name}{on && <span className="chosen"> ★ hers</span>}</strong>
              {u.line}
            </p>
            <div className="branch-ways">
              <button
                key={on && u !== has[0] ? "add" : "have"}
                className={has.length ? "ghost" : ""}
                disabled={!has.length && !can}
                aria-label={on
                  ? `Take ${u.name} back from ${who}${both ? `, for ${BOTH_COST} stars` : ""}`
                  : adds ? `Give ${who} ${u.name} in place of ${has[0].name}` : `Give ${who} ${u.name} for ${UPGRADE_COST} stars`}
                onClick={() => (on ? onReturn(bird, i === 1) : onBuy(bird, i === 1))}
              >
                {on ? "Take back" : adds ? "Swap" : `${UPGRADE_COST} ★`}
              </button>
              {adds && (
                <button key="add" disabled={!canBoth(save, bird)} aria-label={`Give ${who} ${u.name} as well as ${has[0].name} for ${BOTH_COST} stars`} onClick={() => onBoth(bird)}>
                  Add, {BOTH_COST} ★
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
