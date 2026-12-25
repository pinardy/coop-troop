import { useMemo, useState } from "react";
import {
  actsFor, pedlarFor, rivalFor, takesHandicaps, tonight, visitorFor, weatherFor,
  type Difficulty, type Farm, type HandicapId, type Level, type RivalRecord,
} from "../../game";
import type { Night } from "../save/resume";

/** Anything that is not the same every time. */
const lot = () => Date.now() & 0x7fffffff;

interface Asked {
  /** The night as it is written down. */
  plain: Level;
  /** The difficulty offered to begin with. */
  first: Difficulty;
  /** A night carried on with, which is as it was. */
  from?: Night;
  /** What has been built on the farm. */
  farm?: Farm;
  /** It has been held before, so it may have weather this time. */
  held: boolean;
  /** What Slink knows by now. Without it he does not come. */
  rival?: RivalRecord | null;
  /** The player is alone, on one of the game's own nights. */
  alone: boolean;
}

/** The night as it is about to be played, from everything there is to choose and everything that is drawn by lot. */
export function useNight({ plain, first, from, farm, held, rival, alone }: Asked) {
  const [diff, setDiff] = useState<Difficulty>(!from ? first : from.hard ? "hard" : from.g.level.easy ? "easy" : "normal");
  const [handicaps, setHandicaps] = useState<readonly HandicapId[]>(from?.handicaps ?? []);
  const [built, setBuilt] = useState(from ? from.g.level.farm : farm);
  // Two playing, and the sandbox, have any weather on the level already.
  const [sky, setSky] = useState(() => (from ? from.g.level.weather : held ? weatherFor(plain, lot()) : undefined));
  /** Whether the pedlar is about tonight, and whether he has been turned away. */
  const [calls, setCalls] = useState(() => (from ? !!from.g.level.pedlar : held && pedlarFor(plain, lot())));
  const [turned, setTurned] = useState(false);
  /** The player would rather there was none. */
  const [calm, setCalm] = useState(false);
  /** Whether Slink comes, and how. Not on a night that has weather already. */
  const comes = (sky: unknown) => (rival === undefined || sky ? undefined : rivalFor(plain, rival, lot()));
  const [slink, setSlink] = useState(() => (from ? from.g.level.rival : comes(sky)));
  /** Who drops by, and whether she has been turned away. Nobody does on a night that Slink comes to, nor one that has weather and the pedlar already. */
  const drops = (sky: unknown, calls: boolean, slink: unknown) => ((sky && calls) || slink ? undefined : visitorFor(plain, lot()));
  const [guest, setGuest] = useState(() => (from ? from.g.level.visitor : held ? drops(sky, calls, slink) : undefined));
  const [shooed, setShooed] = useState(false);
  /** On his own night, the order he does his tricks in. It is the same until he has been beaten. */
  const order = () => (plain.showdown && alone ? actsFor(plain, rival ?? null, lot()) : undefined);
  const [acts, setActs] = useState(() => (from ? from.g.level.showdown : order()));
  const level = useMemo(
    () => tonight(plain, { diff, handicaps, farm: built, weather: calm ? undefined : sky, pedlar: calls && !turned, visitor: shooed ? undefined : guest, rival: slink, acts }),
    [plain, diff, handicaps, built, calm, sky, calls, turned, guest, shooed, slink, acts],
  );
  return {
    level, diff, handicaps, sky, calm, calls, turned, guest, shooed,
    takesHandicaps: alone && takesHandicaps(plain),
    flipCalm: () => setCalm(!calm),
    flipCaller: () => setTurned(!turned),
    flipGuest: () => setShooed(!shooed),
    /** Sets the difficulty and the handicaps. Returns the night there would be with them, but for its weather, the pedlar, Slink and whoever drops by. */
    change(diff: Difficulty, ids: readonly HandicapId[]): Level {
      const next = tonight(plain, { diff, handicaps: ids, farm: built });
      setDiff(diff);
      // Easy takes none, and they are off for good.
      setHandicaps(next.handicaps ?? []);
      return next;
    },
    /** Another go at it. One carried on with may have been begun with another farm than there is now. `anew` is for a new sky, and with it whether Slink comes. */
    again(anew: boolean): Level {
      setBuilt(farm);
      if (anew) {
        // Held or not when it began, it has been now.
        const next = weatherFor(plain, lot());
        setSky(next);
        setCalm(false);
        const calls = pedlarFor(plain, lot()), slink = comes(next);
        setCalls(calls);
        setTurned(false);
        setSlink(slink);
        setGuest(drops(next, calls, slink));
        setShooed(false);
        setActs(order());
      }
      return tonight(plain, { diff, handicaps, farm });
    },
  };
}
