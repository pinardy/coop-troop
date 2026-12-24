import { useState } from "react";
import { Icon } from "../common/Icon";
import { Qr } from "./Qr";
import "../../styles/together.css";
import "../../styles/link.css";

// The two codes that link a pair of devices, shown to be scanned, sent or copied: the invite from the one who
// makes it, and the reply to it.

/** Whether this page has an address of its own that a friend could open. A preview inside another page has not. */
export const own = () => {
  try {
    return location.protocol.startsWith("http") && window.top === window && !("claude" in window);
  } catch {
    return false;
  }
};
export const linkTo = (what: "join" | "reply" | "yard", code: string) => `${location.origin}${location.pathname.replace(/index\.html$/, "")}#${what}=${code}`;

/** Ways to get a code to the other player from a distance. */
function Send({ what, code }: { what: "join" | "reply"; code: string }) {
  const [copied, setCopied] = useState("");
  const link = own() ? linkTo(what, code) : "";
  const name = what === "join" ? "invite" : "reply";
  const shares = typeof navigator.share === "function";
  const copy = (text: string, which: string) => void navigator.clipboard?.writeText(text).then(() => setCopied(which), () => setCopied(""));
  const words = what === "join" ? "Come and hold the henhouse with me:" : "Here is my reply:";
  return (
    <>
      <div className="row">
        {shares && <button className={link ? "ghost" : ""} onClick={() => void navigator.share({ text: link ? `${words} ${link}` : code }).catch(() => {})}><Icon name="send" />Send it</button>}
        <button className="ghost" onClick={() => copy(link || code, "all")}>
          <Icon name={copied === "all" ? "done" : "copy"} />{copied === "all" ? "Copied" : link ? "Copy the link" : `Copy the ${name}`}
        </button>
        {link && <button className="ghost" onClick={() => copy(code, "code")}>{copied === "code" ? "Copied" : "Copy just the code"}</button>}
      </div>
      <textarea className="code" readOnly rows={link ? 1 : 3} value={link || code} aria-label={`The ${name}`} onFocus={(e) => e.currentTarget.select()} />
    </>
  );
}

/** A box to paste a code into, and the button that uses it. */
export function PasteBox({ label, go, busy, onGo }: { label: string; go: string; busy: boolean; onGo(text: string): void }) {
  const [text, setText] = useState("");
  return (
    <form
      className="paste"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim().length >= 20 && !busy) onGo(text);
      }}
    >
      <textarea className="code" rows={1} value={text} placeholder={label} aria-label={label} onChange={(e) => setText(e.target.value)} />
      <button disabled={busy || text.trim().length < 20}>{!busy && <Icon name="join" />}{go}</button>
    </form>
  );
}

export function InvitePanel({ code, waiting, onReply, onCancel, back = "Start again" }: { code: string; waiting: boolean; onReply(text: string): void; onCancel(): void; back?: string }) {
  const link = own();
  return (
    <div className={link ? "swap" : "swap plain"}>
      {link && <Qr text={linkTo("join", code)} label="The invite, as a QR code" />}
      <div>
        <h3>1. {link ? "They scan this" : "Send them the invite"}</h3>
        {link && <p className="fine">With their phone's camera. Or send it to them:</p>}
        <Send what="join" code={code} />
        <h3>2. {link ? "You scan the code they get back" : "Paste the reply they send back"}</h3>
        {link && <p className="fine">Your camera opens a page that passes it on. Then come back here. Or paste it:</p>}
        <PasteBox label="Paste the reply here" go={waiting ? "Connecting" : "Connect"} busy={waiting} onGo={onReply} />
        <div className="row"><button className="ghost" onClick={onCancel}><Icon name={back === "Back" ? "back" : "again"} />{back}</button></div>
      </div>
    </div>
  );
}

export function ReplyPanel({ code, waiting, onCancel, back = "Start again" }: { code: string; waiting: boolean; onCancel(): void; back?: string }) {
  const link = own();
  return (
    <div className={link ? "swap" : "swap plain"}>
      {link && <Qr text={linkTo("reply", code)} label="Your reply, as a QR code" />}
      <div>
        <h3>{link ? "Now they scan this" : "Send this reply back to whoever invited you"}</h3>
        {link && <p>Whoever invited you points their phone's camera at it, and goes back to the game. Not in the same room? Send it back to them:</p>}
        <Send what="reply" code={code} />
        <p role="status">{waiting ? "Once they have it, you are both in. Keep this page open." : ""}</p>
        <div className="row"><button className="ghost" onClick={onCancel}><Icon name={back === "Back" ? "back" : "again"} />{back}</button></div>
      </div>
    </div>
  );
}
