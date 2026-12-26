import { useEffect, useState } from "react";
import type { LiveYard } from "./hand";
import { airSay, pocketSay } from "./pocket";
import { leadSay } from "./leadWords";
import { boardWords } from "./boardWords";
import { sendWords } from "./runWords";

/** What the canvas is described by, besides its name. */
export const SEND_LINE = "send-line";
/** How often it is looked at again, in milliseconds. What sending pays goes down by the second. */
const LOOK = 1000;

/** The button that sends the next wave is only painted, as the one for the pocket is, so what is on them is kept here for a screen reader. News of a run is read out as it comes. */
export function SendLine({ yard }: { yard: LiveYard }) {
  const [now, setNow] = useState({ send: "", news: "" });
  useEffect(() => {
    const look = () => {
      const send = [yard.g.lead ? leadSay(yard.g) : sendWords(yard.g), pocketSay(yard.g), boardWords(yard.g)].filter(Boolean).join(" ");
      const news = yard.runSaid && performance.now() < yard.runSaid.until ? yard.runSaid.text : airSay(yard);
      setNow((was) => (was.send === send && was.news === news ? was : { send, news }));
    };
    look();
    const t = window.setInterval(look, LOOK);
    return () => window.clearInterval(t);
  }, [yard]);
  return (
    <>
      <p className="sr" id={SEND_LINE}>{now.send}</p>
      <p className="sr" role="status">{now.news}</p>
    </>
  );
}
