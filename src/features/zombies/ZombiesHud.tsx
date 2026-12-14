"use client";
/**
 * 🧟 ZOMBIESAND: the sandbox's Zombies switch, its HUD and its sliders.
 *
 * - `ZombiesToggle` (in the sandbox's foot bar): turns the mode on and off. On, the round starts round the player.
 * - `ZombiesHud` (top left of the sandbox, clear of the map and the background picker): round, points, health, the
 *   1911's rounds; the round's big words (Round 2, Round over, Down, a power-up) come in and go out in the middle.
 * - `ZombiesTune` (in the foot bar, behind the HUD's ⚙): start round, players, game speed. Sandbox only: the game reads
 *   zombies.json, so these never make the two disagree on a rule, only on where and how fast this sandbox plays it.
 *
 * `window.__zombies` (tests and scripts): state, shoot, reload, restart, tune.
 */
import * as React from "react";
import { create } from "zustand";
import type { ModelStage } from "@/features/models/viewer";
import { ZombieMode, TUNE_DEFAULT, type ZombieState, type ZombieTune } from "@/features/models/stage/zombies";
import type { Part } from "./rules";

const KEY = "polio.sandbox.zombies.v1";
const readTune = (): ZombieTune => { try { return { ...TUNE_DEFAULT, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<ZombieTune>) }; } catch { return TUNE_DEFAULT; } };

export const useZombies = create<{ on: boolean; tuneOpen: boolean; st: ZombieState | null; act: { reload: () => void; restart: () => void } | null; tune: ZombieTune; set: (p: Partial<{ on: boolean; tuneOpen: boolean }>) => void; setTune: (t: Partial<ZombieTune>) => void }>((set, get) => ({
  on: false, tuneOpen: false, st: null, act: null, tune: TUNE_DEFAULT,
  set: (p) => set(p),
  setTune: (t) => { const tune = { ...get().tune, ...t }; set({ tune }); try { localStorage.setItem(KEY, JSON.stringify(tune)); } catch { /* private window */ } },
}));

const INK = "#f6f1ff", DIM = "#a9b6c8", RED = "#ff5a4d", BG = "rgba(10,6,20,.84)", EDGE = "rgba(255,255,255,.18)";
const btn: React.CSSProperties = { height: 24, color: "#fff", background: "rgba(255,255,255,.08)", border: `1px solid ${EDGE}` };

/** The foot bar's switch. */
export function ZombiesToggle() {
  const on = useZombies((s) => s.on);
  return (
    <button type="button" data-zombies-toggle={on ? "on" : "off"} aria-pressed={on} title={on ? "Zombies on: rounds of zombies come for you. Press to stop." : "Zombies: rounds of zombies at their own speeds, the 1911 (click a zombie to shoot, R reloads)"}
      className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold"
      style={{ ...btn, background: on ? "rgba(255,90,77,.32)" : btn.background, border: `1px solid ${on ? RED : EDGE}` }}
      onClick={() => useZombies.getState().set({ on: !on, tuneOpen: false })}><span aria-hidden>🧟</span>Zombies</button>
  );
}

/** The foot bar's sliders (shown while ⚙ is open). */
export function ZombiesTune() {
  const { on, tuneOpen, tune, setTune, st, act } = useZombies();
  if (!on || !tuneOpen) return null;
  const row = (k: keyof ZombieTune, label: string, min: number, max: number, step: number, fmt: (v: number) => string) => (
    <label key={k} className="inline-flex shrink-0 items-center gap-1 text-[11px]" style={{ color: DIM }}>
      {label}
      <input data-zombies-slider={k} type="range" min={min} max={max} step={step} value={tune[k]} onChange={(e) => setTune({ [k]: Number(e.target.value) })} style={{ width: 80 }} />
      <b style={{ color: INK, minWidth: 28 }}>{fmt(tune[k])}</b>
    </label>
  );
  return (
    <div data-zombies-tune="" className="flex flex-wrap items-center gap-x-3 gap-y-1" style={{ flexBasis: "100%" }}>
      {st ? <>
        <b className="text-[12px]" style={{ color: RED }}>Round {st.round}</b><b className="text-[12px]" style={{ color: INK }}>{st.points} pts</b>
        <span className="text-[11.5px]" style={{ color: DIM }}>health {st.down ? "down" : st.hp} · 1911 {st.reloading ? "reloading" : `${st.mag} / ${st.reserve}`} · {st.alive} up</span>
        <button type="button" data-zombies-reload="" className="tactile rounded px-1.5 text-[11.5px]" style={btn} title="Reload (R)" onClick={() => act?.reload()}>Reload</button>
        <button type="button" data-zombies-restart="" className="tactile rounded px-1.5 text-[11.5px]" style={btn} title="Start again from the start round" onClick={() => act?.restart()}>Start again</button>
      </> : null}
      {row("startRound", "Start round", 1, 50, 1, String)}
      {row("players", "Players", 1, 4, 1, String)}
      {row("gameSpeed", "Game speed", 0.25, 4, 0.25, (v) => `${v}×`)}
      <span className="text-[10.5px]" style={{ color: DIM }}>sandbox only · the game reads zombies.json</span>
    </div>
  );
}

/** The HUD over the sandbox, and the mode's life: made when Zombies goes on, dropped when it goes off. */
export function ZombiesHud({ stage }: { stage: () => ModelStage | null }) {
  const on = useZombies((s) => s.on), tune = useZombies((s) => s.tune), tuneOpen = useZombies((s) => s.tuneOpen);
  const [st, setSt] = React.useState<ZombieState | null>(null);
  const [now, setNow] = React.useState(0);

  React.useEffect(() => { useZombies.setState({ tune: readTune() }); return () => useZombies.getState().set({ on: false, tuneOpen: false }); }, []);

  /* The mode lives on the stage while the switch is on. */
  React.useEffect(() => {
    if (!on) return;
    let mode: ZombieMode | null = null, gone = false;
    const make = () => {
      const s = stage();
      if (!s || gone) return false;
      if (!s.zombieMode) s.zombieMode = new ZombieMode(s, useZombies.getState().tune);
      mode = s.zombieMode;
      s.wakeLoop();
      useZombies.setState({ act: { reload: () => mode?.reload(), restart: () => mode?.restart() } });
      return true;
    };
    const wait = make() ? 0 : window.setInterval(() => { if (make()) window.clearInterval(wait); }, 300);
    const read = window.setInterval(() => { if (mode) { const now = mode.state(); setSt(now); useZombies.setState({ st: now }); setNow(performance.now()); } }, 150);
    (window as unknown as { __zombies?: unknown }).__zombies = {
      state: () => mode?.state() ?? null,
      shoot: (n = 0, part: Part = "body") => mode?.shootNth(n, part) ?? null,
      reload: () => mode?.reload(),
      restart: () => mode?.restart(),
      tune: (t: Partial<ZombieTune>) => { useZombies.getState().setTune(t); mode?.setTune(t); },
    };
    return () => {
      gone = true;
      window.clearInterval(wait); window.clearInterval(read);
      const s = stage();
      if (s?.zombieMode) { s.zombieMode.dispose(); s.zombieMode = null; }
      delete (window as unknown as { __zombies?: unknown }).__zombies;
      setSt(null); useZombies.setState({ st: null, act: null });
    };
  }, [on, stage]);

  /* A slider moved: the running mode takes it at once. */
  React.useEffect(() => { stage()?.zombieMode?.setTune(tune); }, [tune, stage]);

  if (!on || !st) return null;
  const m = st.moment && now - st.moment.at < 2600 ? st.moment : null;
  const hpShare = Math.max(0, Math.min(1, st.hp / 100));
  return (
    <>
      {/* 🪟 SANDFACE (J, 13 Dec: "the zombie one should be n icon"): the round on it, his health as its ring; a press opens its numbers below */}
      <button type="button" data-zombies-hud="" data-zombies-round={st.round} data-zombies-points={st.points} data-zombies-hp={st.hp} data-zombies-ammo={`${st.mag}/${st.reserve}`} data-markup-pass="" aria-pressed={tuneOpen} aria-label={`Zombies, round ${st.round}`}
        title={`Round ${st.round} · ${st.points} pts · health ${st.down ? "down" : st.hp} · ${st.mag} / ${st.reserve} rounds · ${st.alive} up. Press for its keys`} className="tactile absolute grid place-items-center"
        style={{ top: 4, left: 8, width: 34, height: 34, padding: 3, borderRadius: 999, border: 0, background: `conic-gradient(${st.down ? RED : hpShare < 0.6 ? "#ffb84d" : "#6ee7a0"} ${hpShare * 360}deg, rgba(255,255,255,.16) 0)`, color: INK, zIndex: 4, fontFamily: "Inter, system-ui, sans-serif" }}
        onPointerDown={(e) => e.stopPropagation()} onClick={() => useZombies.getState().set({ tuneOpen: !tuneOpen })}>
        <span className="grid h-full w-full place-items-center rounded-full text-[15px]" style={{ background: BG }}><span aria-hidden>🧟</span></span>
        <b className="absolute rounded-full px-1 text-[11px] leading-[15px]" style={{ right: -5, bottom: -3, background: RED, color: "#fff" }}>{st.round}</b>
      </button>
      {m ? (
        /* The round's big words: in from small and faint, held, then out upward (rule 0: every change seen). */
        <div key={m.key} data-zombies-moment={m.text} aria-live="polite" className="pointer-events-none absolute inset-x-0 flex flex-col items-center"
          style={{ top: "28%", zIndex: 3, color: INK, textShadow: "0 2px 14px rgba(0,0,0,.8)", animation: "zmMoment 2.6s ease forwards", fontFamily: "Inter, system-ui, sans-serif" }}>
          <style>{`@keyframes zmMoment{0%{opacity:0;transform:scale(.6)}12%{opacity:1;transform:scale(1.08)}20%{transform:scale(1)}78%{opacity:1;transform:translateY(0)}100%{opacity:0;transform:translateY(-24px)}}`}</style>
          <b style={{ fontSize: 46, fontWeight: 900, color: RED, letterSpacing: 1 }}>{m.text}</b>
          {m.sub ? <span style={{ fontSize: 14, color: DIM }}>{m.sub}</span> : null}
        </div>
      ) : null}
    </>
  );
}
