import { useEffect, useState } from "react";
import { Icon } from "../common/Icon";
import { InvitePanel, PasteBox, ReplyPanel } from "./Swap";

// What a night for two says when the link between the devices falters, and how it is made again if it goes.

/** Over the yard while the link is quiet. The night stands still by itself, and goes on by itself if the link comes back. */
export function LinkLine({ pal, shaky, onStop }: { pal: string; shaky: boolean; onStop(): void }) {
  const [long, setLong] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setLong(true), 4000);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className="link-line" role="status">
      <span>{shaky || long ? `Lost touch with ${pal}. The night is held until the link is back.` : `Waiting for ${pal}`}</span>
      {long && <button className="ghost" onClick={onStop}>Stop waiting</button>}
    </div>
  );
}

/** For the guest at the end of a night, who has nothing to choose. */
export function GuestWaits({ pal, gone, to, onLeave }: { pal: string; gone: boolean; to: string; onLeave(): void }) {
  if (!gone) return <p className="fine">Waiting for {pal} to {to}.</p>;
  return (
    <>
      <p className="fine">{pal} has gone.</p>
      <button onClick={onLeave}><Icon name="leave" />Leave the yard</button>
    </>
  );
}

interface RejoinProps {
  pal: string;
  me: 0 | 1;
  /** How far along the new link is. */
  at: "" | "hosting" | "joining";
  code: string;
  busy: boolean;
  waiting: boolean;
  error: string;
  /** The night had begun, so there is a yard to go back to. */
  begun: boolean;
  /** It is a night of a busy week with some of it behind them, or the page between two of those. That will wait. */
  week?: boolean;
  onInvite(): void;
  onJoin(invite: string): void;
  onReply(reply: string): void;
  onCancel(): void;
  onLeave(): void;
}

/** The link has gone for good. The night is kept, and either player can make the invite that starts it again. */
export function Rejoin({ pal, me, at, code, busy, waiting, error, begun, week, onInvite, onJoin, onReply, onCancel, onLeave }: RejoinProps) {
  return (
    <div className="sheet-wrap">
      <div className="sheet rejoin" role="dialog" aria-label="The link has gone">
        <h2>{at === "hosting" ? `Bring ${pal} back` : at === "joining" ? `Back to ${pal}` : `${pal} has gone`}</h2>
        {error && <p className="warn" role="alert">{error}</p>}
        {at === "hosting" ? <InvitePanel code={code} waiting={waiting} onReply={onReply} onCancel={onCancel} back="Back" />
          : at === "joining" ? <ReplyPanel code={code} waiting={waiting} onCancel={onCancel} back="Back" />
          : (
            <>
              <p>
                {begun ? "The night is kept just as it was. " : week ? "The week is kept just as it stands. " : ""}
                {me === 0
                  ? `Make a new invite, and once ${pal} has opened it you both carry on from here.${week ? "" : ` It does not matter if ${pal} closed the page.`}`
                  : `When ${pal} makes a new invite, scan it or paste it here, and you both carry on. If ${pal} closed the page, invite them yourself.`}
              </p>
              {me === 0 && <button onClick={onInvite} disabled={busy} autoFocus>{!busy && <Icon name="invite" />}{busy ? "One moment" : "Make a new invite"}</button>}
              <PasteBox label={me === 0 ? `Or paste an invite from ${pal}` : "Paste the invite here"} go="Join" busy={busy} onGo={onJoin} />
              <div className="row">
                <button className="ghost" onClick={onLeave}><Icon name="leave" />{week && !begun ? "Leave it for now" : "Leave the yard"}</button>
                {me === 1 && <button className="ghost" onClick={onInvite} disabled={busy}>{!busy && <Icon name="invite" />}{busy ? "One moment" : `Invite ${pal}`}</button>}
              </div>
              {begun && <p className="fine">{week ? "Leave, and the week waits. This night is begun again." : "Leaving ends the night."}</p>}
            </>
          )}
      </div>
    </div>
  );
}
