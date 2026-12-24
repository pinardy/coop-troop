import { useEffect, useRef, type ReactNode } from "react";
import { buzz, hasBuzz, setBuzz } from "../../audio/buzz";
import { setMusicOn, setMusicVolume } from "../../audio/music";
import { setShake } from "../../render/scene";
import { play, setMuted, setSfxVolume } from "../../audio/sounds";
import { Icon, type IconName } from "../common/Icon";
import type { Save } from "../save/save";
import { FullButton } from "../common/FullButton";
import { coarse, useStage } from "../common/stage";
import "../../styles/settings.css";

// The settings, on a sheet that goes over the title or over a paused night.

export type Setting = Pick<Save, "sfx" | "music" | "sfxVol" | "musicVol" | "auto" | "slow" | "shake" | "buzz" | "large">;

/** Makes the settings so, for the sounds, the yard and the hand. The size of the words is up to the stage. Ears hear loudness by ratio, so the halfway mark is a quarter of the power. */
export function applySettings(s: Setting) {
  setMuted(!s.sfx);
  setSfxVolume(s.sfxVol * s.sfxVol);
  setMusicOn(s.music);
  setMusicVolume(s.musicVol * s.musicVol);
  setShake(s.shake);
  setBuzz(s.buzz);
}

/** A slider from 0 to 10. The browser's own does not follow a finger on a stage that is turned a quarter. */
function Slider({ name, value, onSet }: { name: string; value: number; onSet(n: number): void }) {
  const track = useRef<HTMLSpanElement>(null);
  const { turned } = useStage();
  // Several moves can come before the new value does.
  const last = useRef(value);
  last.current = value;
  const to = (n: number) => {
    const m = Math.max(0, Math.min(10, n));
    if (m === last.current) return;
    last.current = m;
    onSet(m);
  };
  const follow = (e: React.PointerEvent) => {
    const r = track.current!.getBoundingClientRect();
    to(Math.round((turned ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width) * 10));
  };
  return (
    <div
      className="slider"
      role="slider"
      tabIndex={0}
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={10}
      aria-valuenow={value}
      aria-valuetext={value ? `${value} of 10` : "Off"}
      onPointerDown={(e) => {
        if (e.button) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        follow(e);
      }}
      onPointerMove={(e) => e.buttons > 0 && follow(e)}
      onKeyDown={(e) => {
        const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -3, PageUp: 3, Home: -10, End: 10 }[e.key];
        if (!by) return;
        e.preventDefault();
        to(value + by);
      }}
    >
      <span className="slider-track" ref={track}>
        <span className="slider-full" style={{ width: `${value * 10}%` }} />
        <span className="slider-knob" style={{ left: `${value * 10}%` }} />
      </span>
    </div>
  );
}

/** A setting that is on or off. The whole line is the button. */
export function Switch({ name, icon, line, on, onFlip }: { name: string; icon: IconName; line?: string; on: boolean; onFlip(): void }) {
  return (
    <button className="switch" role="switch" aria-checked={on} onClick={onFlip}>
      <Icon name={icon} />
      <span>
        {name}
        {line && <small>{line}</small>}
      </span>
      <span className="switch-knob" aria-hidden="true" />
    </button>
  );
}

/**
 * `pair` is for a night with two: what the yard does is the same on both devices, so only what this one does alone is offered.
 * `children` go under the rest, for anything else that has to do with this device and not with a night.
 */
export function Settings({ save, pair = false, onChange, onInstall, onBack, children }: {
  save: Setting;
  pair?: boolean;
  onChange(s: Partial<Setting>): void;
  onInstall?: () => void;
  onBack(): void;
  children?: ReactNode;
}) {
  // Esc and P put this sheet away, and not the pause underneath it too.
  const back = useRef(onBack);
  back.current = onBack;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !["Escape", "p", "P"].includes(e.key)) return;
      if (e.key !== "Escape" && (e.target as Element | null)?.closest?.("input, textarea")) return;
      e.preventDefault();
      e.stopPropagation();
      back.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  /** Made so at once, and then a noise to judge it by. */
  const set = (s: Partial<Setting>, quiet = false) => {
    applySettings({ ...save, ...s });
    onChange(s);
    if (!quiet) play("tap");
  };
  /** All the way down is off, and the volume it had is kept for when it is turned on again. */
  const volume = (on: "sfx" | "music", vol: "sfxVol" | "musicVol") => (n: number) => set(n ? { [on]: true, [vol]: n / 10 } : { [on]: false }, on === "music");
  const flip = (k: "sfx" | "music" | "auto" | "slow" | "shake" | "buzz" | "large") => () => {
    set({ [k]: !save[k] });
    if (k === "buzz") buzz();
  };

  return (
    <div className="sheet-wrap settings-wrap">
      <div className="sheet settings" role="dialog" aria-modal="true" aria-label="Settings">
        <h2><Icon name="settings" />Settings</h2>
        <div className="settings-cols">
          <section>
            <Switch name="Sound" icon="sound" on={save.sfx} onFlip={flip("sfx")} />
            <Slider name="Sound volume" value={save.sfx ? Math.round(save.sfxVol * 10) : 0} onSet={volume("sfx", "sfxVol")} />
            <Switch name="Music" icon="music" on={save.music} onFlip={flip("music")} />
            <Slider name="Music volume" value={save.music ? Math.round(save.musicVol * 10) : 0} onSet={volume("music", "musicVol")} />
          </section>
          <section>
            {pair && <p className="fine">With two playing, you pick the corn up yourselves and the yard keeps one speed for both.</p>}
            {!pair && <Switch name="Corn picks itself up" icon="corn" line="No need to tap it. Popcorn still wants a tap." on={save.auto} onFlip={flip("auto")} />}
            {!pair && <Switch name="Slow while placing" icon="slow" line="Half speed with a card in hand." on={save.slow} onFlip={flip("slow")} />}
          </section>
          <section>
            <Switch name="Larger text" icon="letters" line="In the menus and on the sheets." on={save.large} onFlip={flip("large")} />
            <Switch name="Screen shake" icon="shake" line="When something big goes off." on={save.shake} onFlip={flip("shake")} />
            {coarse() && hasBuzz() && <Switch name="Buzz" icon="buzz" line="When a bale goes." on={save.buzz} onFlip={flip("buzz")} />}
          </section>
        </div>
        {children && <div className="settings-more">{children}</div>}
        <div className="row">
          {onInstall && <button className="ghost" onClick={onInstall}><Icon name="install" />Install the game</button>}
          <FullButton className="ghost" />
          <button onClick={onBack} autoFocus><Icon name="done" />Done</button>
        </div>
      </div>
    </div>
  );
}
