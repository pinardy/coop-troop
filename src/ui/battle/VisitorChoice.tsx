import { VISITORS, type VisitorId } from "../../game";
import { drawVisitor } from "../../render/figures/visitors";
import { Picture } from "../common/Picture";
import { SkyPicture } from "./WeatherChoice";

// Whoever may drop by, as the sheet before a night shows it: a small picture, and the choice of having her or not.

/** What the sheet before a night needs to know of her. */
export interface Guest {
  id: VisitorId;
  /** She has not been turned away. */
  on: boolean;
  /** Turns her away, or has her back. A guest at the henhouse has no say in it. */
  onFlip?(): void;
}

export const VisitorPicture = ({ id, size }: { id: VisitorId; size: number }) => <Picture size={size} of={[id]} draw={(ctx) => drawVisitor(ctx, id)} />;

export function VisitorChoice({ id, on, pair, onFlip }: Guest & { pair?: boolean }) {
  const { name, who, long } = VISITORS[id];
  const pick = (want: boolean) => (
    <button className={on === want ? "tool on" : "tool"} aria-pressed={on === want} disabled={!onFlip} onClick={() => on !== want && onFlip?.()}>
      {want ? <VisitorPicture id={id} size={64} /> : <SkyPicture size={58} />}
      <strong>{want ? "Let her come" : "Not tonight"}</strong>
      <small>{want ? long : "The night as it was the first time."}</small>
    </button>
  );
  return (
    <>
      <p className="fine">{name} is {who}, and on nobody's side.{pair && " Whoever sent the invite may turn her away."}</p>
      <div className="tool-grid two">{pick(true)}{pick(false)}</div>
    </>
  );
}
