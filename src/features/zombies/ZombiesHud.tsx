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

export const useZombies = create<{ on: boolean; tuneOpen: boolean; tune: ZombieTune; set: (p: Partial<{ on: boolean; tuneOpen: boolean }>) => void; setTune: (t: Partial<ZombieTune>) => void }>((set, get) => ({
  on: false, tuneOpen: false, tune: TUNE_DEFAULT,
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
  const { on, tuneOpen, tune, setTune } = useZombies();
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
      {row("startRound", "Start round", 1, 50, 1, String)}
      {row("players", "Players", 1, 4, 1, String)}
      {row("gameSpeed", "Game speed", 0.25, 4, 0.25, (v) => `${v}×`)}
      <span className="text-[10.5px]" style={{ color: DIM }}>sandbox only · the game reads zombies.json</span>
    </div>
  );
}

/** The HUD over the sandbox, and the mode's life: made when Zombies goes on, dropped when it goes off. */
export function ZombiesHud({ stage }: { stage: () => ModelStage | null }) {
  const on = useZombies((s) => s.on), tune = useZombies((s) => s.tune);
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
      return true;
    };
    const wait = make() ? 0 : window.setInterval(() => { if (make()) window.clearInterval(wait); }, 300);
    const read = window.setInterval(() => { if (mode) { setSt(mode.state()); setNow(performance.now()); } }, 150);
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
      setSt(null);
    };
  }, [on, stage]);

  /* A slider moved: the running mode takes it at once. */
  React.useEffect(() => { stage()?.zombieMode?.setTune(tune); }, [tune, stage]);

  if (!on || !st) return null;
  const m = st.moment && now - st.moment.at < 2600 ? st.moment : null;
  const hpShare = Math.max(0, Math.min(1, st.hp / 100));
  return (
    <>
      <div data-zombies-hud="" data-markup-pass="" className="absolute flex items-center gap-2 overflow-hidden whitespace-nowrap rounded-lg px-2"
        style={{ top: 4, left: 8, maxWidth: "calc(100% - 170px)", height: 30, background: BG, border: `1px solid ${st.down ? RED : EDGE}`, color: INK, zIndex: 4, fontFamily: "Inter, system-ui, sans-serif" }}
        onPointerDown={(e) => e.stopPropagation()}>
        <b data-zombies-round={st.round} className="text-[13px]" style={{ color: RED }} title={`${st.spawned} of ${st.total} in · ${st.alive} up${st.phase === "pause" ? ` · next round in ${Math.ceil(st.pauseLeft)} s` : ""}`}>🧟 Round {st.round}</b>
        <span data-zombies-points={st.points} className="text-[12px] font-bold" title="Your points: +10 a hit, +50 a kill, +100 a head kill">{st.points} pts</span>
        <span data-zombies-hp={st.hp} title={st.down ? "Down" : `Health ${st.hp} of 100: it comes back after 3 s without a hit`} className="inline-flex items-center gap-1 text-[11px]" style={{ color: DIM }}>
          <span style={{ display: "inline-block", width: 44, height: 6, borderRadius: 3, background: "rgba(255,255,255,.12)", overflow: "hidden" }}><span style={{ display: "block", width: `${hpShare * 100}%`, height: "100%", background: st.down ? RED : hpShare < 0.6 ? "#ffb84d" : "#6ee7a0", transition: "width .2s" }} /></span>
          {st.down ? "down" : st.hp}
        </span>
        <span data-zombies-ammo={`${st.mag}/${st.reserve}`} className="text-[11.5px]" style={{ color: st.mag ? INK : RED }} title="The 1911: click a zombie to shoot; R reloads">1911 {st.reloading ? "reloading…" : `${st.mag} / ${st.reserve}`}</span>
        <span className="text-[11px]" style={{ color: DIM }}>{st.alive} up</span>
        <button type="button" data-zombies-reload="" className="tactile rounded px-1 text-[11px]" style={btn} title="Reload (R)" onClick={() => stage()?.zombieMode?.reload()}>R</button>
        <button type="button" data-zombies-restart="" className="tactile rounded px-1 text-[11px]" style={btn} title="Start again from the start round" onClick={() => stage()?.zombieMode?.restart()}>↺</button>
        <button type="button" data-zombies-tune-open="" aria-pressed={useZombies.getState().tuneOpen} className="tactile rounded px-1 text-[11px]" style={btn} title="Sliders: start round, players, game speed (in the bar below)" onClick={() => useZombies.getState().set({ tuneOpen: !useZombies.getState().tuneOpen })}>⚙</button>
      </div>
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
