import { play } from "../../audio/sounds";
import { flipFull, useFull } from "./fullscreen";
import { Icon } from "./Icon";
import { coarse } from "./stage";

/** Gives the game the whole screen, or gives it back. Where neither can be done there is no button. */
export function FullButton({ className }: { className?: string }) {
  const way = useFull();
  if (!way) return null;
  const flip = () => {
    play("tap");
    void flipFull(coarse());
  };
  return <button className={className} onClick={flip}><Icon name={way === "in" ? "full" : "unfull"} />{way === "in" ? "Full screen" : "Leave full screen"}</button>;
}
