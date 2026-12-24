import { BASKET_NAME, DEN_NAME, BASKET_ID, DEN_ID, DEN_YARDS, EGG_YARDS, STAND_YARDS, type Level } from "../../game";
import { Icon } from "../common/Icon";
import { Page } from "../common/Page";
import type { Save } from "../save/save";
import "../../styles/puzzles.css";

// The yards that are puzzles and not nights: eggs to crack, the foxes' side of it, and the last stands.

export function Puzzles({ save, onPick, onYards, onSand, onBack }: { save: Save; onPick(id: number): void; onYards(): void; onSand(): void; onBack(): void }) {
  const list = (yards: readonly Level[]) =>
    yards.map((l, i) => {
      const done = save.puzzles.includes(l.id);
      return (
        <li key={l.id}>
          <button className={`night puzzle at-${l.time}`} onClick={() => onPick(l.id)}>
            <span className="night-no">{i + 1}</span>
            <span className="night-name">{l.name}</span>
            <span className="puzzle-done" aria-label={done ? "Done" : "Not done yet"}>{done ? "✓" : ""}</span>
          </button>
        </li>
      );
    });
  const run = (id: number, name: string, best: number) => (
    <li>
      <button className="night puzzle endless" onClick={() => onPick(id)}>
        <span className="night-no"><Icon name="endless" /></span>
        <span className="night-name">{name}</span>
        <span className="puzzle-done">{best > 0 ? `Best ${best}` : ""}</span>
      </button>
    </li>
  );
  return (
    <Page title="Puzzles" icon="puzzles" onBack={onBack} aside={
        <div className="row chips">
          <button className="chip" onClick={onSand}><Icon name="sand" />Sandbox</button>
          <button className="chip" onClick={onYards}><Icon name="yards" />Your yards</button>
        </div>
      }>
      <div className="puzzles">
        <section>
          <h3><Icon name="puzzles" />Crack the eggs</h3>
          <p className="fine">A yard full of eggs, with a chicken or a raider in each. Crack them all.</p>
          <ol>
            {list(EGG_YARDS)}
            {run(BASKET_ID, BASKET_NAME, save.basket)}
          </ol>
        </section>
        <section>
          <h3><Icon name="raiders" />The foxes' turn</h3>
          <p className="fine">Send the raiders, and rob all five nests before the corn runs out.</p>
          <ol>
            {list(DEN_YARDS)}
            {run(DEN_ID, DEN_NAME, save.den)}
          </ol>
        </section>
        <section>
          <h3><Icon name="corn" />Last stand</h3>
          <p className="fine">One pile of corn and no more. Set the yard out, then say go.</p>
          <ol>{list(STAND_YARDS)}</ol>
        </section>
      </div>
    </Page>
  );
}
