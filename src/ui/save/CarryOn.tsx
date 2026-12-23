import { useSure } from "../common/hooks";
import { Icon } from "../common/Icon";
import { nightWords, type Night } from "./resume";
import "../../styles/resume.css";

/** The title's big button while there is a night to go back to, and a small one under it to give the night up. That one asks once. */
export function CarryOn({ night, onGo, onGiveUp }: { night: Night; onGo(): void; onGiveUp(): void }) {
  const [sure, setSure] = useSure(5000);
  return (
    <div className="carry-on">
      <button className="big" onClick={onGo}>
        <span><Icon name="play" />Carry on</span>
        <small>{nightWords(night)}</small>
      </button>
      <button className="aside" onClick={() => (sure ? onGiveUp() : setSure(true))} aria-live="polite">{sure ? "Sure? It will be gone" : "Give it up"}</button>
    </div>
  );
}
