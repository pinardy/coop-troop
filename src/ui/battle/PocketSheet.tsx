import { POCKETS, POCKET_ORDER, type PocketId } from "../../game";
import { drawPocketThing } from "../../render/yard/pocket";
import { Picture } from "../common/Picture";
import type { Shelf } from "../save/save";
import "../../styles/tools.css";
import "../../styles/pocket.css";

// Something for the pocket, as the panel of extras and the farm show it.

export function PocketPicture({ id, size = 48 }: { id: PocketId; size?: number }) {
  return <Picture size={size} of={[id]} draw={(ctx) => drawPocketThing(ctx, id)} />;
}

/** What there is on the shelf to pick from. Whatever is picked is offered again the next night, for as long as there are any. */
export function PocketChoice({ on, shelf, onPick }: { on: PocketId | null; shelf: Shelf; onPick(id: PocketId | null): void }) {
  return (
    <>
      <p className="fine">
        One thing a night, to use once unless it says otherwise. Unused, it goes back on the shelf. It costs no stars. The farm sells more.
      </p>
      <div className="tool-grid two pocket-grid">
        {POCKET_ORDER.map((id) => {
          const n = shelf[id] ?? 0;
          const is = on === id && n > 0;
          return (
            <button key={id} className={is ? "tool on" : "tool"} aria-pressed={is} disabled={!n} onClick={() => onPick(is ? null : id)}>
              <PocketPicture id={id} size={52} />
              <span className="pocket-words">
                <strong>{POCKETS[id].name}</strong>
                <span>{n ? `${n} on the shelf` : "None on the shelf"}</span>
                <small>{POCKETS[id].line}</small>
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
