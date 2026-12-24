import { useEffect, useRef, useState } from "react";
import {
  CHICKS_MOST, CHICK_GROWN, CHICK_PART, FLOCK, HATCH_AFTER, NEST_AFTER, TRAITS, bred, canNest, chickIs, chickName, chickPrice, giveAway, his, lay, whyNotLay, type Chick, type FlockId, type Nest, type NestEgg, type Pair,
} from "../../game";
import { play } from "../../audio/sounds";
import { drawEgg, oval } from "../../render/yard/things";
import { useEscape, useSure } from "../common/hooks";
import { Portrait } from "../common/Portrait";
import { Page } from "../pages/Menus";
import { flockOf, type Save } from "../save/save";
import { healthOf, priceOf } from "./Upgrade";
import "../../styles/nest.css";

// The nest: the egg in it and how warm it is, the two it is to be from and what would come of them, and the chicks there
// are already. What a chick will be is all told before the egg is laid, and nothing about it is left to luck.

/** On the way in to it, while the nest is empty and there are two who could fill it. */
export function NestDot({ save }: { save: Save }) {
  const able = flockOf(save).filter((k) => canNest(save.memory, k));
  const { egg, chicks } = save.nest;
  return !egg && !chicks.length && able.length > 1 ? <span className="spend-dot" role="img" aria-label=", two could lay an egg">!</span> : null;
}

/** The nest from the side, with its egg or without, which glows more the warmer it is. */
function NestPicture({ warm, size }: { warm: number | null; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const sharp = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(size * sharp);
    const ctx = canvas.getContext("2d")!;
    ctx.scale((size * sharp) / 100, (size * sharp) / 100);
    ctx.lineCap = "round";
    oval(ctx, 50, 90, 42, 7, "rgba(20,8,2,0.25)");
    oval(ctx, 50, 70, 40, 14, "#8a5f1f");
    if (warm !== null) {
      for (let i = 0; i <= warm; i++) oval(ctx, 50, 48, 46 - i * 8, 46 - i * 8, "rgba(255,190,90,0.14)");
      ctx.save();
      ctx.translate(50, 78);
      ctx.scale(1.15, 1.15);
      drawEgg(ctx, 0, 0, true, 0.06);
      ctx.restore();
    }
    // The front of it goes over the bottom of the egg.
    ctx.fillStyle = "#c99a2a";
    ctx.beginPath();
    ctx.moveTo(9, 68);
    ctx.quadraticCurveTo(50, 86, 91, 68);
    ctx.quadraticCurveTo(86, 94, 50, 94);
    ctx.quadraticCurveTo(14, 94, 9, 68);
    ctx.fill();
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 17; i++) {
      const x = 12 + i * 4.6, y = 73 + Math.sin((i / 16) * Math.PI) * 8 + (i % 3) * 2;
      ctx.strokeStyle = i % 2 ? "#f0c24f" : "#8a5f1f";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (i % 3 ? 13 : -9), y + 3 + (i % 4));
      ctx.stroke();
    }
  }, [warm, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden="true" />;
}

/** So many out of so many, in dots. */
const Dots = ({ n, of, say }: { n: number; of: number; say: string }) => <span className="nest-dots" role="img" aria-label={say}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? "on" : ""} />)}</span>;

const TraitLines = ({ kind, traits }: { kind: FlockId; traits: Pair }) => <>{traits.map((id) => <p key={id}><strong>{TRAITS[id].name}:</strong> {TRAITS[id].line(kind, false)}</p>)}</>;

export function NestPage({ save, onNest, onBack }: { save: Save; onNest(turn: (save: Save) => Nest): void; onBack(): void }) {
  const { egg, chicks } = save.nest;
  /** Another pair is being picked, though there is an egg. */
  const [again, setAgain] = useState(false);
  const back = () => (again ? setAgain(false) : onBack());
  useEscape(back);
  return (
    <Page title="The nest" icon="nest" back={again ? "Back to the egg" : "Back to the flock"} onBack={back} aside={<p className="tally">{chicks.length} of {CHICKS_MOST} chicks</p>}>
      <div className="nest-page">
        <section>
          {egg && !again
            ? <EggNow egg={egg} onAgain={() => setAgain(true)} />
            : <Pairing save={save} onLay={(kind, other) => { play("land"); onNest((s) => lay(s.nest, s.memory, kind, other)); setAgain(false); }} />}
        </section>
        <section>
          <h3>Your chicks</h3>
          {!chicks.length && <p className="fine">None yet. A chick starts small and cheap, and is grown once you have held {CHICK_GROWN} nights with her. She takes the place of the grown one of her kind, with two small traits in place of one that grows.</p>}
          <ul className="nest-chicks">
            {chicks.map((c) => <ChickRow key={c.kind} save={save} chick={c} onGo={() => onNest((s) => giveAway(s.nest, c.kind))} />)}
          </ul>
          {chicks.length > 0 && <p className="fine">Say who goes along on the sheet before a night. They go wherever traits count.</p>}
        </section>
      </div>
    </Page>
  );
}

function EggNow({ egg, onAgain }: { egg: NestEgg; onAgain(): void }) {
  const { kind, other, traits, warm } = egg;
  const left = HATCH_AFTER - warm;
  return (
    <div className="nest-egg">
      <NestPicture warm={warm} size={128} />
      <div>
        <h3>A young {FLOCK[kind].name}, from {FLOCK[kind].name} and {FLOCK[other].name}</h3>
        <p className="nest-warm"><Dots n={warm} of={HATCH_AFTER} say={`Warmed for ${warm} of ${HATCH_AFTER} nights`} />Hold {left} {warm ? "more " : ""}{left > 1 ? "nights" : "night"} with both called out, and it hatches.</p>
        <TraitLines kind={kind} traits={traits} />
        <button className="ghost" onClick={onAgain}>Another pair</button>
      </div>
    </div>
  );
}

function Pairing({ save, onLay }: { save: Save; onLay(kind: FlockId, other: FlockId): void }) {
  const [two, setTwo] = useState<readonly FlockId[]>([]);
  const mine = flockOf(save);
  const able = mine.filter((k) => canNest(save.memory, k));
  const needs = (k: FlockId) => {
    const nights = save.memory[k]?.nights ?? 0;
    return nights < NEST_AFTER ? `${nights} of ${NEST_AFTER} nights` : "No trait yet";
  };
  /** A third takes the place of the first. */
  const pick = (k: FlockId) => {
    play("tap");
    setTwo(two.includes(k) ? two.filter((o) => o !== k) : [...two, k].slice(-2));
  };
  return (
    <>
      <h3>{able.length > 1 ? "Pick two for an egg" : "It takes two for an egg"}</h3>
      {two.length < 2 && <p className="fine">Each needs a trait and {NEST_AFTER} nights held. The egg is warmed by each night held with both called out, and hatches after {HATCH_AFTER}.</p>}
      <ul className={two.length > 1 ? "nest-birds few" : "nest-birds"}>
        {(two.length > 1 ? able : mine).map((k) => (
          <li key={k}>
            <button className={two.includes(k) ? "nest-bird on" : "nest-bird"} aria-pressed={two.includes(k)} disabled={!able.includes(k)} onClick={() => pick(k)}>
              <Portrait bird={k} size={two.length > 1 ? 34 : 42} />
              <span>{FLOCK[k].name}<small>{able.includes(k) ? TRAITS[save.memory[k]!.trait!].name : needs(k)}</small></span>
            </button>
          </li>
        ))}
      </ul>
      {two.length > 1 && (
        <div className="nest-offers">
          {[two, [two[1], two[0]]].map(([kind, other]) => <Offer key={kind} save={save} kind={kind} other={other} onLay={() => onLay(kind, other)} />)}
        </div>
      )}
    </>
  );
}

/** What an egg of one kind would come to. */
function Offer({ save, kind, other, onLay }: { save: Save; kind: FlockId; other: FlockId; onLay(): void }) {
  const [sure, setSure] = useSure(5000);
  const { egg } = save.nest;
  const own = save.memory[kind]!.trait!, others = save.memory[other]!.trait!;
  const { traits, instead } = bred(kind, own, others);
  const why = whyNotLay(save.nest, save.memory, kind, other);
  const small = CHICK_PART[0];
  return (
    <div className="nest-offer">
      <header>
        <Portrait bird={kind} size={50} grown={0} />
        <h3>A young {FLOCK[kind].name}<small>{priceOf(kind, save, chickPrice(kind, 0))} corn, {healthOf(kind, save, small)} health</small><small>Grown: {priceOf(kind, save)} corn, {healthOf(kind, save)} health</small></h3>
      </header>
      <TraitLines kind={kind} traits={traits} />
      {instead && <p className="fine">{instead === "same" ? `They have the same trait, so ${his(kind) ? "he gets another of his" : "she gets another of her"} kind's.` : `${FLOCK[other].name}'s ${TRAITS[others].name.toLowerCase()} would be no use to ${his(kind) ? "him" : "her"}, so this one is instead.`}</p>}
      {why
        ? <p className="nest-why">{why === "kind" ? `You have a chick of ${FLOCK[kind].name}'s kind already.` : `There is only room for ${CHICKS_MOST} chicks.`} One would have to go first.</p>
        : <button onClick={() => (egg && !sure ? setSure(true) : onLay())} aria-live="polite">{sure ? "Sure? The egg there now will go" : "Lay this one"}</button>}
    </div>
  );
}

function ChickRow({ save, chick, onGo }: { save: Save; chick: Chick; onGo(): void }) {
  const [sure, setSure] = useSure(5000);
  const { kind, age, traits } = chick;
  return (
    <li>
      <Portrait bird={kind} size={64} grown={age} />
      <div>
        <h3>{chickName(chick)} <small>{chickIs(kind, age)}</small></h3>
        <p className="fine">
          {age < CHICK_GROWN ? <><Dots n={age} of={CHICK_GROWN} say={`${age} of ${CHICK_GROWN} nights`} />Grown in {CHICK_GROWN - age} more {CHICK_GROWN - age > 1 ? "nights" : "night"}. </> : "All grown up. "}
          {priceOf(kind, save, chickPrice(kind, age))} corn, {healthOf(kind, save, CHICK_PART[age])} health
        </p>
      </div>
      <button className="ghost" onClick={() => (sure ? onGo() : setSure(true))} aria-live="polite">{sure ? `Sure? ${his(kind) ? "He" : "She"} goes to live on another farm` : "Let go"}</button>
      <div className="nest-traits"><TraitLines kind={kind} traits={traits} /></div>
    </li>
  );
}
