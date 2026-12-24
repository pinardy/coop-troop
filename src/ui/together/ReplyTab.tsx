import { useEffect, useState } from "react";
import { Icon } from "../common/Icon";
import { fromAddress, passOn } from "./handoff";
import "../../styles/link.css";

/** The page a camera opens from a reply's QR code. All it does is pass the reply to the tab where the invite was made. */
export function ReplyTab({ code, onHome }: { code: string; onHome(): void }) {
  const [state, setState] = useState<"passing" | "taken" | "nobody">("passing");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    fromAddress("reply");
    const stop = passOn(code, () => setState("taken"));
    const t = window.setTimeout(() => setState((s) => (s === "passing" ? "nobody" : s)), 2500);
    return () => {
      stop();
      window.clearTimeout(t);
    };
  }, [code]);
  return (
    <div className="page reply-tab">
      <div className="sheet" role="status">
        {state === "taken" ? (
          <>
            <h2>Passed on</h2>
            <p>Go back to the tab with your invite: the game is linking up there. You can close this one.</p>
          </>
        ) : state === "passing" ? <h2>Passing the reply on</h2> : (
          <>
            <h2>Go back to your invite</h2>
            <p>
              The tab it is in may be asleep, and will find the reply when you go back to it. If nothing happens there, or your game is in another
              browser or an app of its own, copy the reply and paste it in.
            </p>
            <button onClick={() => void navigator.clipboard?.writeText(code).then(() => setCopied(true), () => {})}>
              <Icon name={copied ? "done" : "copy"} />{copied ? "Copied" : "Copy the reply"}
            </button>
            <textarea className="code" readOnly rows={2} value={code} aria-label="The reply" onFocus={(e) => e.currentTarget.select()} />
            <button className="ghost" onClick={onHome}>I have no invite waiting</button>
          </>
        )}
      </div>
    </div>
  );
}
