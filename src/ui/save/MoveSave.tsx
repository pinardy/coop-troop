import { useEffect, useRef, useState } from "react";
import { Icon } from "../common/Icon";
import { forgetNight, nightWords, waitingNight } from "./resume";
import type { Save } from "./save";
import { beats, codeOf, compare, readCode, type Unread } from "./savecode";
import "../../styles/movesave.css";

// Moving a save to another device, or to another copy of the game: a code to take away, and a place to paste one in.

const WHY: Record<Unread, string> = {
  none: "There is no save in that. A code starts with CT1.",
  torn: "Part of that code is missing. Copy all of it and try again.",
  old: "This browser cannot open the code. A newer one can.",
};

type Step = { at: "start"; said?: string } | { at: "copy" } | { at: "paste"; said?: string } | { at: "ask"; there: Save } | { at: "done" };

export function MoveSave({ save, onImport }: { save: Save; onImport(s: Save): void }) {
  const [step, setStep] = useState<Step>({ at: "start" });
  const [code, setCode] = useState("");
  const [paste, setPaste] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);

  // Made ahead of time: some browsers only let a page copy in the same breath as the tap.
  useEffect(() => {
    let live = true;
    void codeOf(save).then((c) => live && setCode(c));
    return () => {
      live = false;
    };
  }, [save]);
  useEffect(() => {
    if (step.at === "copy") box.current?.select();
    if (step.at === "copy" || step.at === "paste") box.current?.focus();
  }, [step.at]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setStep({ at: "start", said: `Copied, all ${code.length} characters of it. Paste it into the game on the other device.` });
    } catch {
      setStep({ at: "copy" });
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text: code });
    } catch (e) {
      // Closing the share sheet is not a failure.
      if ((e as Error)?.name !== "AbortError") void copy();
    }
  };
  const read = async (text: string, quiet = false) => {
    const got = await readCode(text, save);
    if (typeof got !== "string") setStep({ at: "ask", there: got });
    else setStep({ at: "paste", said: quiet ? undefined : WHY[got] });
  };
  /** Straight from the clipboard where the browser allows it, and from a box to paste into where it does not. */
  const bring = async () => {
    setPaste("");
    let text = "";
    try {
      text = await navigator.clipboard.readText();
    } catch {
      /* the box, then */
    }
    await read(text, true);
  };

  if (step.at === "ask") {
    const { there } = step;
    const night = waitingNight();
    const lines = compare(save, there);
    return (
      <div className="move-save">
        <h3>Put this one in place of yours?</h3>
        <table>
          <thead>
            <tr><th scope="col"></th><th scope="col">Here now</th><th scope="col">In the code</th></tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.what}>
                <th scope="row">{l.what}{l.of ? <small> of {l.of}</small> : null}</th>
                <td className={beats(l, l.here, l.there) ? "more" : ""}>{l.words?.(l.here) ?? l.here}</td>
                <td className={beats(l, l.there, l.here) ? "more" : ""}>{l.words?.(l.there) ?? l.there}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="fine">
          What is here now goes for good{night ? `, and so does the night you left (${nightWords(night)})` : ""}.
          {lines.some((l) => beats(l, l.here, l.there)) && <strong> Some of it is better than what is in the code.</strong>}
        </p>
        <div className="row">
          <button className="ghost" onClick={() => setStep({ at: "start" })} autoFocus>Keep mine</button>
          <button
            onClick={() => {
              // It was played with the flock that is going.
              forgetNight();
              onImport(there);
              setStep({ at: "done" });
            }}
          >
            Replace it
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="move-save">
      <h3>Move your save</h3>
      {step.at === "copy" ? (
        <>
          <p className="fine" role="status">The browser would not let the game copy that. Select it and copy it by hand.</p>
          <textarea ref={box} className="code" readOnly rows={3} value={code} aria-label="Your save, as a code" onFocus={(e) => e.currentTarget.select()} />
          <div className="row"><button className="ghost" onClick={() => setStep({ at: "start" })}><Icon name="back" />Back</button></div>
        </>
      ) : step.at === "paste" ? (
        <>
          <textarea
            ref={box}
            className="code"
            rows={3}
            value={paste}
            placeholder="Paste the code here"
            aria-label="Paste the code here"
            autoCapitalize="off"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setPaste(e.target.value)}
          />
          {step.said && <p className="fine warn" role="alert">{step.said}</p>}
          <div className="row">
            <button className="ghost" onClick={() => setStep({ at: "start" })}><Icon name="back" />Back</button>
            <button disabled={!paste.trim()} onClick={() => void read(paste)}><Icon name="look" />Look at it</button>
          </div>
        </>
      ) : (
        <>
          <p className="fine" role="status">
            {step.at === "done" ? "Done. That save is on this device now." : step.said ?? "Take your nights, stars and best runs to another device as a code. Sound and the like are set on each."}
          </p>
          <div className="row">
            <button className="ghost" disabled={!code} onClick={() => void copy()}><Icon name="copy" />Copy the code</button>
            {typeof navigator.share === "function" && <button className="ghost" disabled={!code} onClick={() => void share()}><Icon name="send" />Share it</button>}
            <button className="ghost" onClick={() => void bring()}><Icon name="paste" />Paste one in</button>
          </div>
        </>
      )}
    </div>
  );
}
