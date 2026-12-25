import { FRIENDS, FRIEND_ORDER, type FriendId } from "../../game";
import { drawFriend } from "../../render/yard/friend";
import { Picture } from "../common/Picture";
import "../../styles/friend.css";

// Who comes along to help, as the sheet before a night shows it: a picture of each, and what they are picked on.

/** The grass of the pictures in How to play. */
const GRASS = "#7dbb68";

export function FriendPicture({ id, size = 48 }: { id: FriendId; size?: number }) {
  // She is as white as the paper, so all of them stand on grass.
  const draw = (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = GRASS;
    ctx.fillRect(0, 0, 100, 100);
    drawFriend(ctx, id);
  };
  return <Picture size={size} of={[id]} draw={draw} />;
}

/** One of the three. `open` is who there is so far. Of two players only the one who sent the invite picks, and for the other it is shut. */
export function FriendChoice({ on, open, pair, shut: closed, onPick }: { on: FriendId; open: readonly FriendId[]; pair?: boolean; shut?: boolean; onPick(id: FriendId): void }) {
  return (
    <>
      <p className="fine">
        One of them comes along each night.
        {pair ? " Whoever sent the invite picks." : open.length > 1 && " Whoever stays at home does not mind."}
      </p>
      <div className="tool-grid friends">
        {FRIEND_ORDER.map((k) => {
          const is = on === k, shut = !open.includes(k) && !is;
          const { name, what, line, use, after } = FRIENDS[k];
          return (
            <button key={k} className={is ? "tool on" : "tool"} aria-pressed={is} disabled={shut || closed} onClick={() => onPick(k)}>
              <FriendPicture id={k} size={58} />
              <strong>{name}<em>, {what}</em></strong>
              {shut ? <span>Hold night {after}</span> : <><small>{line}</small><small>{use}</small></>}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** On the sheet for the night that brings one. */
export function FriendNews({ id }: { id: FriendId }) {
  const { name, what } = FRIENDS[id];
  return (
    <div className="meet tool-news">
      <FriendPicture id={id} size={40} />
      <p><b>{name} {what} has moved in.</b> {id === "goose" ? "She" : "He"} can come along in Fern's place. Pick {id === "goose" ? "her" : "him"} before a night, under Extras.</p>
    </div>
  );
}
