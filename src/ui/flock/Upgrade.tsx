import { FLOCK, UPGRADES, UPGRADE_COST, upgradeMods, type FlockId } from "../../game";
import { canUpgrade, type Save } from "../save/save";
import "../../styles/upgrades.css";

// The parts of the menus that have to do with spending stars on the flock.

/** What her card says she costs, on the fives like the rest. */
export const priceOf = (k: FlockId, upgraded: boolean) => Math.round((FLOCK[k].cost * ((upgraded && upgradeMods(k).cost) || 1)) / 5) * 5;

/** The small star on a bird who has her upgrade. */
export const UpgradeMark = () => <span className="upgrade-mark" role="img" aria-label="Upgraded">★</span>;

export const SpendDot = ({ n }: { n: number }) => <span className="spend-dot" aria-label={`, ${n} stars to spend`}>{n} ★</span>;

export const Purse = ({ n }: { n: number }) => (
  <p className={n >= UPGRADE_COST ? "purse" : "purse short"} role="status" title="Each star is worth one, and so is each challenge met">
    <strong>{n} ★</strong> to spend
  </p>
);

/** A bird's upgrade, with the button that buys it or takes it back. It is one button throughout, so the keyboard stays on it. */
export function UpgradeRow({ save, bird, onBuy, onReturn }: { save: Save; bird: FlockId; onBuy(k: FlockId): void; onReturn(k: FlockId): void }) {
  const has = save.upgrades.includes(bird);
  const can = canUpgrade(save, bird);
  const { name, line } = UPGRADES[bird];
  return (
    <div className="upgrade">
      <p>
        <strong>{name}</strong>
        {line}
      </p>
      <button
        className={has ? "ghost" : ""}
        disabled={!has && !can}
        aria-label={has ? `Take ${name} back from ${FLOCK[bird].name}` : `Give ${FLOCK[bird].name} ${name} for ${UPGRADE_COST} stars`}
        onClick={() => (has ? onReturn(bird) : onBuy(bird))}
      >
        {has ? "Take back" : `${UPGRADE_COST} ★`}
      </button>
    </div>
  );
}
