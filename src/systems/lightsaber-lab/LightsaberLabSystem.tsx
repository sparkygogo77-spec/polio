"use client";
/**
 * LIGHTSABER PHYSICS LAB (J, 16 Dec 2026: "give me lightsabers and all their physics im talking thru and through like im creating
 * things, hyper detail and featured and interactable"). A bench: build the saber, pick a drill, swing at it, tune every number.
 * The physics runs here, not in the 3D view, so the lab still plays (drawn flat) when WebGL is missing or lost.
 */
import * as React from "react";
import { Hand, Magnet, Power, RotateCcw, Shield, Volume2, VolumeX } from "lucide-react";
import type { SystemMountProps } from "../types";
import {
  CRYSTALS, MATERIALS, SWINGS, TUNE_IDS, TUNING, cleanParams, createWorld, norm, resetTargets, setDrill, setGuard, setLit, startSwing, stepWorld, throwSaber, tipSpeed,
  type CrystalId, type Drill, type MaterialId, type SaberEvent, type SaberKind, type SaberParams, type SaberWorld, type SwingId,
} from "./saberPhysics";
import { HILT_CHOICES, createSaberScene, type HiltParts, type SaberScene } from "./saberScene";
import { createSaberAudio, type SaberAudio } from "./saberAudio";
import { drawFlat } from "./flatView";

const KEY = "polio.lightsaber-lab.v1";
type Setup = { params: SaberParams; crystal: CrystalId; kind: SaberKind; hilt: HiltParts; volume: number };
const KINDS: [SaberKind, string][] = [["single", "Single"], ["double", "Double-bladed"], ["crossguard", "Crossguard"]];
const DRILLS: [Drill, string, string][] = [
  ["cut", "Cutting", "Swing through the posts. Cut faces glow, then cool."],
  ["duel", "Sparring", "It parries most strikes. Meet slowly and the blades lock."],
  ["deflect", "Deflecting", "Press Guard just before a bolt lands to send it back."],
];
const PAD: SwingId[] = ["upLeft", "up", "upRight", "left", "stab", "right", "downLeft", "down", "downRight"];
const ARROWS: Partial<Record<SwingId, string>> = { upLeft: "↖", up: "↑", upRight: "↗", left: "←", stab: "Stab", right: "→", downLeft: "↙", down: "↓", downRight: "↘" };
const KEYS: Record<string, SwingId> = { w: "up", a: "left", s: "down", d: "right", x: "stab", c: "spin" };

function readSetup(): Setup {
  let raw: Partial<Record<keyof Setup, unknown>> = {};
  try { raw = (JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}) as typeof raw; } catch { /* a fresh bench */ }
  const h = (raw.hilt ?? {}) as Partial<HiltParts>;
  const part = <K extends keyof HiltParts>(k: K): HiltParts[K] => (HILT_CHOICES[k].includes(h[k] as HiltParts[K]) ? h[k] as HiltParts[K] : HILT_CHOICES[k][0]!);
  return {
    params: cleanParams(raw.params as Record<string, unknown>),
    crystal: Object.hasOwn(CRYSTALS, String(raw.crystal)) ? raw.crystal as CrystalId : "blue",
    kind: KINDS.some(([k]) => k === raw.kind) ? raw.kind as SaberKind : "single",
    hilt: { emitter: part("emitter"), switch: part("switch"), grip: part("grip"), pommel: part("pommel") },
    volume: typeof raw.volume === "number" && raw.volume >= 0 && raw.volume <= 1 ? raw.volume : 0.5,
  };
}

const chip = (on: boolean) => `rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition active:scale-95 disabled:opacity-40 ${on ? "border-sky-400 bg-sky-500/20 text-sky-100" : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500"}`;
const card = "space-y-2 rounded-xl border border-slate-800 bg-slate-900/90 p-3";

export function LightsaberLabSystem(_props: SystemMountProps) {
  const [setup, setSetup] = React.useState<Setup>(readSetup);
  const [drill, pickDrill] = React.useState<Drill>("cut");
  const [material, pickMaterial] = React.useState<MaterialId | "mixed">("mixed");
  const [hud, setHud] = React.useState({ lit: false, tip: 0, top: 0, flying: false, guard: false, lock: 0, score: { cuts: 0, clashes: 0, deflects: 0, perfect: 0, hurt: 0, remoteHits: 0, catches: 0 } });
  /** Why there is no 3D; empty while there is. */
  const [flat, setFlat] = React.useState("");
  const [tries, retry] = React.useReducer((n: number) => n + 1, 0);
  const host = React.useRef<HTMLDivElement>(null);
  const flatCanvas = React.useRef<HTMLCanvasElement>(null);
  const [world] = React.useState<SaberWorld>(() => createWorld({ params: setup.params, kind: setup.kind }));
  const live = React.useRef(setup);
  const view = React.useRef<SaberScene | null>(null);
  const audio = React.useRef<SaberAudio | null>(null);
  const top = React.useRef(0);

  const change = (patch: Partial<Setup>) => {
    const next = { ...live.current, ...patch };
    live.current = next;
    world.params = next.params; world.kind = next.kind;
    if (patch.volume !== undefined) audio.current?.volume(patch.volume);
    setSetup(next);
  };
  React.useEffect(() => {
    const t = window.setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(setup)); } catch { /* this visit only */ } }, 250);
    return () => window.clearTimeout(t);
  }, [setup]);

  React.useEffect(() => {
    const el = host.current;
    if (!el) return;
    try { view.current = createSaberScene(el, () => setFlat("The 3D view stopped (the graphics card was reset).")); setFlat(""); }
    catch { setFlat("This browser has no 3D (WebGL) right now."); }
    return () => { view.current?.dispose(); view.current = null; };
  }, [tries]);
  React.useEffect(() => { if (flat) { view.current?.dispose(); view.current = null; } }, [flat]);

  React.useEffect(() => {
    let raf = 0, last = performance.now(), n = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      stepWorld(world, dt);
      const events: SaberEvent[] = world.events.splice(0), speed = tipSpeed(world);
      top.current = Math.max(top.current, world.saber.lit ? speed : 0);
      audio.current?.hum(world.saber.ignition, speed);
      events.forEach((e) => audio.current?.play(e));
      const { crystal, hilt, params } = live.current;
      if (view.current) view.current.draw(world, { crystal, hilt }, events, dt * params.timeScale);
      else {
        const c = flatCanvas.current, g = c?.getContext("2d");
        if (c && g) {
          const w = c.clientWidth || 640, h = c.clientHeight || 400;
          if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
          drawFlat(g, world, crystal, w, h);
        }
      }
      if (n++ % 8 === 0) setHud({ lit: world.saber.lit, tip: speed, top: top.current, flying: !!world.flight, guard: world.guard, lock: world.lockTime, score: { ...world.score } });
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); audio.current?.close(); audio.current = null; };
  }, [world]);

  const ignite = (on = !world.saber.lit) => {
    if (on && !audio.current) audio.current = createSaberAudio(live.current.volume);
    setLit(world, on);
    setHud((h) => ({ ...h, lit: on }));
  };
  const swing = (id: SwingId) => { if (!world.saber.lit) ignite(true); startSwing(world, id); };
  const launch = () => { if (!world.saber.lit) ignite(true); throwSaber(world); };
  const guard = (on: boolean) => { setGuard(world, on); setHud((h) => ({ ...h, guard: on })); };
  const reset = () => { resetTargets(world); world.score = { cuts: 0, clashes: 0, deflects: 0, perfect: 0, hurt: 0, remoteHits: 0, catches: 0 }; top.current = 0; };

  /* the pointer: move to aim, flick to swing that way, click to stab, right-drag to look round */
  const drag = React.useRef<{ x: number; y: number; look: boolean } | null>(null);
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.focus({ preventScroll: true });
    if (e.button === 1) return;
    drag.current = { x: e.clientX, y: e.clientY, look: e.button === 2 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.look) { view.current?.orbit(e.movementX, e.movementY); return; }
    const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 2 - 1, y = 1 - ((e.clientY - r.top) / r.height) * 2;
    world.aim = norm([x * 1.3, 0.45 + y * 0.9, -0.7]);
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current; drag.current = null;
    if (!d || d.look) return;
    const dx = e.clientX - d.x, dy = d.y - e.clientY;
    if (Math.hypot(dx, dy) < 18) { swing("stab"); return; }
    const round: SwingId[] = ["right", "upRight", "up", "upLeft", "left", "downLeft", "down", "downRight"];
    swing(round[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8]!);
  };
  const onKey = (e: React.KeyboardEvent, down: boolean) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "g") { if (!e.repeat) guard(down); }
    else if (!down || e.repeat) { if (k !== " ") return; }
    else if (k === " ") ignite();
    else if (k === "f") launch();
    else if (k === "r") reset();
    else if (KEYS[k]) swing(KEYS[k]);
    else return;
    e.preventDefault(); e.stopPropagation();
  };
  /* the page must not scroll under a zoom, and React's own wheel handler cannot stop it */
  const stage = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = stage.current; if (!el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); e.stopPropagation(); view.current?.zoom(e.deltaY); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  const s = hud.score;
  const numbers: [string, string][] = [["Tip speed", `${hud.tip.toFixed(1)} m/s`], ["Fastest", `${hud.top.toFixed(1)} m/s`],
    ...(drill === "cut" ? [["Cuts", String(s.cuts)], ["Catches", String(s.catches)]] : drill === "duel" ? [["Clashes", String(s.clashes)], ["Blade lock", hud.lock > 0.02 ? `${hud.lock.toFixed(1)} s` : "no"]]
      : [["Deflected", `${s.deflects} (${s.perfect} perfect)`], ["Hits", `${s.remoteHits} on it, ${s.hurt} on you`]]) as [string, string][]];

  return (
    <div data-lightsaber-lab="" data-saber-lit={hud.lit ? "" : undefined} data-saber-view={flat ? "flat" : "3d"} className="mx-auto flex w-full max-w-7xl flex-col gap-3 p-4 text-xs text-slate-200">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 p-3">
        <button type="button" data-saber-ignite="" aria-pressed={hud.lit} onClick={() => ignite()} className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold text-slate-950 transition active:scale-95" style={{ background: CRYSTALS[setup.crystal].hex }}>
          <Power className="size-4" />{hud.lit ? "Retract" : "Ignite"}
        </button>
        <div role="group" aria-label="Crystal colour" className="flex gap-1">
          {(Object.keys(CRYSTALS) as CrystalId[]).map((id) => (
            <button key={id} type="button" data-saber-crystal={id} aria-label={CRYSTALS[id].name} title={CRYSTALS[id].name} aria-pressed={setup.crystal === id} onClick={() => change({ crystal: id })}
              className={`size-7 rounded-full border-2 transition active:scale-90 ${setup.crystal === id ? "border-white" : "border-transparent opacity-75 hover:opacity-100"}`} style={{ background: CRYSTALS[id].hex }} />
          ))}
        </div>
        <span className="flex-1" />
        <div role="group" aria-label="Drill" className="flex flex-wrap gap-1">
          {DRILLS.map(([id, name]) => <button key={id} type="button" data-saber-drill={id} aria-pressed={drill === id} className={chip(drill === id)} onClick={() => { setDrill(world, id); pickDrill(id); }}>{name}</button>)}
        </div>
        <button type="button" onClick={reset} className={chip(false)}><RotateCcw className="mr-1 inline size-3.5" />Reset</button>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-8">
          <div ref={stage} role="application" aria-label="Lightsaber stage. Space ignites, W A S D swing, X stabs, C spins, F throws, G guards, R resets." tabIndex={0} data-saber-stage=""
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { drag.current = null; }} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
            onKeyDown={(e) => onKey(e, true)} onKeyUp={(e) => onKey(e, false)} onBlur={() => guard(false)}
            className="relative h-[clamp(340px,60vh,640px)] cursor-crosshair touch-none select-none overflow-hidden rounded-xl border border-slate-800 bg-[#070a12] outline-none focus-visible:border-sky-400">
            <div ref={host} className="absolute inset-0" hidden={!!flat} />
            {flat && <canvas ref={flatCanvas} data-saber-flat="" className="absolute inset-0 size-full" />}
            <div className="pointer-events-none absolute left-3 top-3 rounded-lg bg-slate-950/80 px-2.5 py-1.5 text-slate-300">{DRILLS.find(([id]) => id === drill)![2]}</div>
            {flat && (
              <div role="status" className="absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/40 bg-slate-950/90 px-3 py-2 text-amber-200" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
                <span className="flex-1">{flat} Showing the flat view; everything still works.</span>
                <button type="button" data-saber-retry="" className={chip(false)} onClick={retry}>Try 3D again</button>
              </div>
            )}
          </div>
          <dl data-saber-readout="" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {numbers.map(([k, v]) => <div key={k} className="rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2"><dt className="text-slate-400">{k}</dt><dd className="font-mono text-sm font-bold text-white">{v}</dd></div>)}
          </dl>
        </div>

        <div className="flex flex-col gap-3 lg:col-span-4">
          <section aria-label="Moves" className={card}>
            <div className="flex gap-3">
              <div className="grid grid-cols-3 gap-1">
                {PAD.map((id) => <button key={id} type="button" data-saber-swing={id} aria-label={`Swing: ${SWINGS[id].name}`} disabled={hud.flying} className={`${chip(false)} h-9 w-12 px-0`} onClick={() => swing(id)}>{ARROWS[id]}</button>)}
              </div>
              <div className="flex flex-1 flex-col gap-1">
                <button type="button" data-saber-swing="spin" disabled={hud.flying} className={chip(false)} onClick={() => swing("spin")}>Spin</button>
                <button type="button" data-saber-throw="" aria-pressed={hud.flying} className={chip(hud.flying)} onClick={launch}>{hud.flying ? <><Magnet className="mr-1 inline size-3.5" />Call back</> : <><Hand className="mr-1 inline size-3.5" />Throw</>}</button>
                <button type="button" data-saber-guard="" aria-pressed={hud.guard} className={chip(hud.guard)} onPointerDown={() => guard(true)} onPointerUp={() => guard(false)} onPointerLeave={() => guard(false)} onPointerCancel={() => guard(false)}
                  onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) guard(true); }} onKeyUp={() => guard(false)} onBlur={() => guard(false)}><Shield className="mr-1 inline size-3.5" />Guard (hold)</button>
              </div>
            </div>
            <p className="text-slate-400">On the stage: move to aim, flick to swing, click to stab, right-drag to look round. Keys: Space, WASD, X, C, F, G, R.</p>
            {drill === "cut" && (
              <label className="flex items-center justify-between gap-2">Posts
                <select data-saber-material="" value={material} onChange={(e) => { const m = e.target.value as MaterialId | "mixed"; world.material = m; pickMaterial(m); resetTargets(world); }} className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5">
                  <option value="mixed">Wood, steel and stone</option>
                  {(Object.keys(MATERIALS) as MaterialId[]).map((id) => <option key={id} value={id}>{MATERIALS[id].name}</option>)}
                </select>
              </label>
            )}
          </section>

          <section aria-label="Build the saber" className={card}>
            <div className="flex flex-wrap gap-1">{KINDS.map(([id, name]) => <button key={id} type="button" data-saber-kind={id} aria-pressed={setup.kind === id} className={chip(setup.kind === id)} onClick={() => change({ kind: id })}>{name}</button>)}</div>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(HILT_CHOICES) as (keyof HiltParts)[]).map((k) => (
                <label key={k} className="space-y-1 capitalize text-slate-400">{k}
                  <select data-saber-part={k} value={setup.hilt[k]} onChange={(e) => change({ hilt: { ...setup.hilt, [k]: e.target.value } })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 capitalize text-slate-200">
                    {HILT_CHOICES[k].map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2">{setup.volume ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
              <input type="range" aria-label="Volume" min={0} max={1} step={0.05} value={setup.volume} onChange={(e) => change({ volume: Number(e.target.value) })} className="w-full accent-sky-400" />
            </label>
          </section>
        </div>

        <details open className={`${card} lg:col-span-12`}>
          <summary className="cursor-pointer font-bold text-white">Physics</summary>
          <div className="grid grid-cols-1 gap-x-5 gap-y-2 pt-2 sm:grid-cols-2 lg:grid-cols-4">
            {TUNE_IDS.map((id) => {
              const t = TUNING[id];
              return <label key={id} className="space-y-1">
                <span className="flex justify-between"><span>{t.label}</span><span className="font-mono text-sky-300">{Number(setup.params[id].toFixed(2))}{t.unit}</span></span>
                <input type="range" data-saber-tune={id} min={t.min} max={t.max} step={t.step} value={setup.params[id]} onChange={(e) => change({ params: cleanParams({ ...live.current.params, [id]: Number(e.target.value) }) })} className="w-full accent-sky-400" />
              </label>;
            })}
          </div>
          <button type="button" data-saber-defaults="" className={chip(false)} onClick={() => change({ params: cleanParams() })}>Back to the starting numbers</button>
        </details>
      </div>
    </div>
  );
}
