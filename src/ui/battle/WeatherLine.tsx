import { WEATHER, type WeatherId } from "../../game";

/** What the sheet before a night needs to know of its weather. */
export interface Sky {
  id: WeatherId;
  /** It is to be had tonight, and has not been turned down. */
  on: boolean;
  /** Turns it down, or has it back. A guest has no say in it. */
  onFlip?(): void;
}

/** What weather is coming, and the way to have the night without. */
export function WeatherLine({ id, on, onFlip }: Sky) {
  return (
    <div className="weather-line">
      <p>{on ? <><strong>Weather:</strong> {WEATHER[id].name} later on</> : <><strong>Weather:</strong> none</>}</p>
      {onFlip && <button className="chip" onClick={onFlip}>{on ? "Without it" : `With ${WEATHER[id].name}`}</button>}
    </div>
  );
}
