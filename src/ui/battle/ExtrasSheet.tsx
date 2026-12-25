import { useState } from "react";
import { handicapPoints, type FlockId, type FriendId, type Game, type HandicapId, type PocketId, type ToolId, type TrickId } from "../../game";
import { useEscape } from "../common/hooks";
import { Icon } from "../common/Icon";
import { Portrait } from "../common/Portrait";
import { ChickChoice } from "../flock/Chicks";
import { extrasLabel, partsOf, type Extras, type PartId } from "./extras";
import { FriendChoice, FriendPicture } from "./FriendSheet";
import { HANDICAP_SIGN, HandicapChoice } from "./HandicapSheet";
import { PocketChoice, PocketPicture } from "./PocketSheet";
import { ToolChoice, ToolPicture } from "./ToolSheet";
import { DogPicture, TrickChoice } from "./TrickSheet";
import { PedlarChoice, PedlarPicture } from "./PedlarSheet";
import { VisitorChoice, VisitorPicture } from "./VisitorChoice";
import { SkyPicture, WeatherChoice } from "./WeatherChoice";
import "../../styles/extras.css";

// The one button on the sheet before a night for everything that is neither a card nor the difficulty, and the panel it opens.

/** The button, with a picture of whatever is on. */
export function ExtrasChip({ extras, shut, onOpen }: { extras: Extras; shut?: boolean; onOpen(): void }) {
  const { tools = [], friend, trick, chicks = [], handicaps, sky, caller, pocket, guest: visitor } = extras;
  const points = handicapPoints(handicaps?.on);
  return (
    <button className="chip extras-chip" disabled={shut} aria-haspopup="dialog" aria-label={extrasLabel(partsOf(extras))} onClick={onOpen}>
      Extras
      {tools.map((k) => <ToolPicture key={k} kind={k} size={26} />)}
      {friend && friend.on !== "fern" && <FriendPicture id={friend.on} size={26} />}
      {trick?.on && <DogPicture trick={trick.on} size={26} />}
      {chicks.filter((c) => c.along).slice(0, 2).map((c) => <Portrait key={c.kind} bird={c.kind} size={26} grown={c.age} />)}
      {pocket?.on && <PocketPicture id={pocket.on} size={26} />}
      {sky?.on && <SkyPicture id={sky.id} size={26} />}
      {caller?.on && <PedlarPicture size={26} face />}
      {visitor?.on && <VisitorPicture id={visitor.id} size={26} />}
      {points > 0 && <b>{HANDICAP_SIGN} {points}</b>}
    </button>
  );
}

/** The panel: the parts there are down one side, each with what is on, and the one that is being changed beside them. */
export function ExtrasSheet({ game, pal, guest, extras, onTool, onFriend, onTrick, onHandicap, onWeather, onCaller, onPocket, onVisitor, onAlong, loadout, onDone }: {
  game: Game;
  /** The other player, if there is one, and whether it was they who sent the invite. That one has the say over who helps, the weather, the pedlar and whoever drops by. */
  pal?: string;
  guest?: boolean;
  extras: Extras;
  onTool(id: ToolId): void;
  onFriend(id: FriendId): void;
  onTrick(id: TrickId | null): void;
  onHandicap(id: HandicapId): void;
  onWeather?(): void;
  onCaller?(): void;
  onPocket?(id: PocketId | null): void;
  onVisitor?(): void;
  onAlong?(kind: FlockId, along: boolean): void;
  /** The cards taken, since a chick only goes where the card of her kind does. */
  loadout: readonly FlockId[];
  onDone(): void;
}) {
  const parts = partsOf(extras);
  const [asked, setAsked] = useState<PartId>();
  // A handicap may do away with the weather, so the one that was asked for may be gone.
  const part = parts.find((p) => p.id === asked) ?? parts[0];
  const open = part?.id;
  const { tools, friend, trick, chicks, handicaps, sky, caller, pocket, guest: visitor } = extras;
  useEscape(onDone);
  return (
    <div className="sheet-wrap">
      <div className={parts.length > 1 ? "sheet extras" : "sheet extras alone"} role="dialog" aria-label="Extras for tonight">
        {parts.length > 1 && (
          <div className="extras-parts" role="group" aria-label="Extras">
            {parts.map((p) => (
              <button key={p.id} className={p.id === open ? "extras-part on" : "extras-part"} aria-pressed={p.id === open} aria-label={`${p.name}: ${p.say ?? p.word}`} onClick={() => setAsked(p.id)}>
                <strong>{p.name}</strong>
                <small className={p.on ? "is" : undefined}>{p.word}</small>
              </button>
            ))}
          </div>
        )}
        <div className="extras-open">
          <h2>{part?.name}</h2>
          {open === "tools" && tools && <ToolChoice game={game} on={tools} pal={pal} onToggle={onTool} />}
          {open === "friend" && friend && <FriendChoice {...friend} pair={!!pal} shut={guest} onPick={onFriend} />}
          {open === "trick" && trick && <TrickChoice {...trick} pair={!!pal} shut={guest} onPick={onTrick} />}
          {open === "chicks" && chicks && onAlong && <ChickChoice game={game} loadout={loadout} all={chicks} onAlong={onAlong} />}
          {open === "pocket" && pocket && onPocket && <PocketChoice {...pocket} onPick={onPocket} />}
          {open === "handicaps" && handicaps && <HandicapChoice {...handicaps} onToggle={onHandicap} />}
          {open === "weather" && sky && <WeatherChoice {...sky} pair={!!pal} onFlip={onWeather} />}
          {open === "pedlar" && caller && <PedlarChoice {...caller} pair={!!pal} onFlip={onCaller} />}
          {open === "visitor" && visitor && <VisitorChoice {...visitor} pair={!!pal} onFlip={onVisitor} />}
        </div>
        <button className="extras-done" onClick={onDone} autoFocus><Icon name="done" />Done</button>
      </div>
    </div>
  );
}
