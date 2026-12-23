import { useEffect, useRef, useState } from "react";
import { Icon } from "../common/Icon";
import "../../styles/boons.css";

/** Puts a few lines of text on the clipboard. Where the page is not allowed to, it shows them to be copied by hand. */
export function CopyResult({ text }: { text: string }) {
  const [state, setState] = useState<"" | "copied" | "refused">("");
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (state === "refused") {
      box.current?.focus();
      box.current?.select();
      box.current?.closest(".copy")?.scrollIntoView({ block: "nearest" });
    }
    if (state !== "copied") return;
    const t = window.setTimeout(() => setState(""), 2200);
    return () => window.clearTimeout(t);
  }, [state]);
  const copy = async () => {
    try {
      // Missing altogether on a page that is not secure, which counts as a refusal too.
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("refused");
    }
  };
  return (
    <div className="copy">
      {state === "refused" ? (
        <>
          <p className="fine" role="status">The browser would not let the game copy that. Select it and copy it by hand.</p>
          <textarea ref={box} readOnly rows={3} value={text} aria-label="Today's result" onFocus={(e) => e.currentTarget.select()} />
        </>
      ) : (
        <button className="ghost" onClick={copy} aria-live="polite"><Icon name={state === "copied" ? "done" : "copy"} />{state === "copied" ? "Copied" : "Copy result"}</button>
      )}
    </div>
  );
}
