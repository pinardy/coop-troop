import { useLayoutEffect, useRef } from "react";
import { BARN_LEAST, BARN_MOST, PERKS, PERK_ORDER, nextStep, KEEPSAKES, keepsakes, type Farm, type PerkId } from "../../game";
import { drawFarm, FARM_H, FARM_W } from "../../render/farmyard";
import { Icon } from "../common/Icon";
import { canBuild, inBarn, type Save } from "../save/save";
import { Page } from "./Menus";
import { Switch } from "./Settings";
import "../../styles/farm.css";

// The farm between nights: a picture of the yard with everything in it that has been built, and beside it what there is to build.

/** The picture, as big as its box lets it be, and painted again when that changes or something is built. */
function Yard({ farm, beaten, fox }: { farm: Farm; beaten: number; fox: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const paint = () => {
      const w = canvas.clientWidth;
      if (!w) return;
      const k = (w * Math.min(3, window.devicePixelRatio || 1)) / FARM_W;
      canvas.width = Math.round(FARM_W * k);
      canvas.height = Math.round(FARM_H * k);
      const ctx = canvas.getContext("2d")!;
      ctx.scale(k, k);
      drawFarm(ctx, farm, keepsakes(beaten).map((k) => k.id), fox);
    };
    paint();
    const ro = new ResizeObserver(paint);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [farm, beaten, fox]);
  const built = [...PERK_ORDER.filter((id) => farm[id]).map((id) => PERKS[id].name.toLowerCase()), ...keepsakes(beaten).map((k) => k.name.toLowerCase()), ...(fox ? ["Slink, with a broom"] : [])];
  return <canvas ref={ref} role="img" aria-label={`The farmyard${built.length ? `, with ${built.join(", ")}` : ", with nothing built yet"}`} />;
}

/** One thing to build: what it does now, what the next step brings, and the two buttons. */
function Perk({ id, save, onBuild, onUnbuild }: { id: PerkId; save: Save; onBuild(id: PerkId): void; onUnbuild(id: PerkId): void }) {
  const { name, steps } = PERKS[id];
  const n = save.barn.farm[id] ?? 0;
  const next = nextStep(save.barn.farm, id);
  return (
    <li className={n ? "perk on" : "perk"}>
      <div>
        <h3>
          {name}
          <span className="pips" role="img" aria-label={`${n} of ${steps.length} built`}>{steps.map((_, i) => <i key={i} className={i < n ? "on" : ""} />)}</span>
        </h3>
        <p>{steps[Math.max(0, n - 1)].line}</p>
        {n > 0 && next && <p className="fine">Next: {next.line}</p>}
      </div>
      <div className="perk-ways">
        {next && (
          <button disabled={!canBuild(save, id)} aria-label={`Build ${name}${n ? `, step ${n + 1}` : ""}, for ${next.cost} corn`} onClick={() => onBuild(id)}>
            <Icon name="corn" />{next.cost}
          </button>
        )}
        {n > 0 && <button className="ghost" aria-label={`Take back ${name}${n > 1 ? `, step ${n}` : ""}, for ${steps[n - 1].cost} corn`} onClick={() => onUnbuild(id)}>Take back</button>}
      </div>
    </li>
  );
}

/** How often Slink has been beaten, for whoever has beaten him, and when there will be more to show for it. */
function slinkWords(beaten: number, fox: boolean): string {
  if (fox) return " Slink works here now.";
  const next = KEEPSAKES.find((k) => k.at > beaten);
  return ` Slink has been beaten ${beaten === 1 ? "once" : beaten === 2 ? "twice" : `${beaten} times`}.${next ? ` At ${next.at} he leaves something here.` : ""}`;
}

export function FarmPage({ save, onBuild, onUnbuild, onUse, onBack }: { save: Save; onBuild(id: PerkId): void; onUnbuild(id: PerkId): void; onUse(on: boolean): void; onBack(): void }) {
  const { gift, farm } = save.barn;
  const none = !Object.keys(farm).length;
  const beaten = save.rival?.beaten ?? 0;
  return (
    <Page title="The farm" icon="farm" back="Back" onBack={onBack} aside={<p className="tally" role="status"><Icon name="corn" />{inBarn(save)} in the barn</p>}>
      <div className="farm">
        <div className="farm-side">
          <Yard farm={farm} beaten={beaten} fox={save.showdown > 0} />
          <p className="fine">
            Hold a night, and half the corn left over goes into the barn: {BARN_LEAST} at least, {BARN_MOST} at most. The endless night pays by the wave.{none && gift > 0 && ` The first ${gift} are for the nights you had held already.`} Anything built can be taken back for all it cost.{beaten > 0 && slinkWords(beaten, save.showdown > 0)}
          </p>
          <Switch name="Play with the farm" icon="farm" line="It counts on the nights with stars, Slink's own and the endless night, on Easy and Normal. Not on Hard, with handicaps, or anywhere else." on={save.farming} onFlip={() => onUse(!save.farming)} />
        </div>
        <ul className="perks">
          {PERK_ORDER.map((id) => <Perk key={id} id={id} save={save} onBuild={onBuild} onUnbuild={onUnbuild} />)}
        </ul>
      </div>
    </Page>
  );
}
