import type { FlockId, RaiderId } from "../../game";
import { Portrait } from "../common/Portrait";

/** Someone's portrait, with a line in bold and what there is to say about them. */
export function Meet({ size = 60, title, children, ...who }: { bird?: FlockId; raider?: RaiderId; size?: number; title: string; children: React.ReactNode }) {
  return (
    <div className="meet">
      <Portrait {...who} size={size} />
      <p>
        <strong>{title}</strong>
        {children}
      </p>
    </div>
  );
}
