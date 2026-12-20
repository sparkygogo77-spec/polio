"use client";
/**
 * 🌋 DOOM_MOUNTAIN_SIM: the floating Doom Mountain Lift box. Strength scrolls (hover it and turn the wheel), every dial of
 * the grip, implosion, lift, carry, throw and landing is here, and the test buttons do what the mouse does in Play:
 * right-click grips (green), right-click again implodes, hold left rips it up and carries, let go places, right-click
 * while carrying throws.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { GripVertical, X } from "lucide-react";
import { Button, Slider, Switch } from "@/core/ui";
import type { PlayKit } from "./kit";
import { LIFT_DEFAULTS, LIFT_RANGES, MountainLiftLab, radiusFor, type LiftSettings, type Telemetry } from "./mountainLift";

const KEY = "polio.mountainLift.v1";
const load = (): LiftSettings => {
  try { return { ...LIFT_DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return { ...LIFT_DEFAULTS }; }
};

const STATE_WORDS: Record<Telemetry["state"], string> = {
  idle: "Ready", gripped: "Gripped (green)", imploding: "Imploding", lifting: "Ripping up", carrying: "Carrying",
  placed: "Placed", thrown: "Thrown", impacted: "Landed / blown",
};

export function MountainLiftPanel({ kit, onClose }: { kit?: PlayKit | null; onClose: () => void }) {
  const [lab, setLab] = React.useState<MountainLiftLab | null>(null);
  const [settings, setSettings] = React.useState<LiftSettings>(load);
  const [tel, setTel] = React.useState<Telemetry | null>(null);
  const [mouse, setMouse] = React.useState(true);
  const [at, setAt] = React.useState({ x: 0, y: 0 });
  const strengthRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!kit) return;
    const lab = new MountainLiftLab(kit, load());
    setLab(lab);
    lab.start();
    lab.onChange = () => setTel({ ...lab.engine.tel });
    const id = window.setInterval(() => { setTel({ ...lab.engine.tel }); setSettings((s) => (s.strength !== lab.engine.settings.strength || s.carryDistance !== lab.engine.settings.carryDistance ? { ...lab.engine.settings } : s)); }, 150);
    return () => { window.clearInterval(id); lab.dispose(); setLab(null); };
  }, [kit]);
  React.useEffect(() => { lab?.mouse(mouse); }, [lab, mouse]);

  const apply = React.useCallback((patch: Partial<LiftSettings>) => {
    if (lab) { lab.engine.set(patch); setSettings({ ...lab.engine.settings }); }
    else setSettings((s) => ({ ...s, ...patch }));
  }, [lab]);
  React.useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ } }, [settings]);

  /* the wheel over Strength turns it (and never zooms or scrolls anything behind) */
  React.useEffect(() => {
    const el = strengthRef.current; if (!el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); e.stopPropagation(); apply({ strength: (lab?.engine.settings.strength ?? settings.strength) + (e.deltaY < 0 ? 1 : -1) }); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [apply, lab, settings.strength]);

  const drag = (e: React.PointerEvent) => {
    const sx = e.clientX - at.x, sy = e.clientY - at.y;
    const move = (m: PointerEvent) => setAt({ x: m.clientX - sx, y: m.clientY - sy });
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  const groups = new Map<string, (keyof LiftSettings)[]>();
  for (const k of Object.keys(LIFT_RANGES) as (keyof LiftSettings)[]) {
    if (k === "strength") continue;
    const g = LIFT_RANGES[k][5]; groups.set(g, [...(groups.get(g) ?? []), k]);
  }
  const live = !!lab?.live, st = tel?.state ?? "idle";
  const act = (fn: () => boolean | void) => { if (lab) { fn(); setTel({ ...lab.engine.tel }); } };
  const e = lab?.engine;
  const holding = st === "lifting" || st === "carrying";

  const box = <div role="dialog" aria-label="Doom Mountain Lift" data-mountain-lift onWheel={(ev) => ev.stopPropagation()}
    onPointerDown={(ev) => ev.stopPropagation()}
    style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
    className="fixed bottom-4 right-4 z-[60] flex max-h-[78vh] w-72 flex-col overflow-hidden rounded-xl border border-white/10 bg-black/70 text-small text-white shadow-2xl backdrop-blur-md">
    <div className="flex cursor-grab items-center gap-1 border-b border-white/10 px-2 py-1.5" onPointerDown={drag}>
      <GripVertical className="size-3.5 opacity-60" />
      <span className="font-bold text-[#39ff6a]">⛰ Doom Mountain Lift</span>
      <span className="ml-auto rounded px-1.5 text-[11px]" style={{ background: st === "gripped" || st === "imploding" ? "#39ff6a33" : "#ffffff14", color: st === "gripped" || st === "imploding" ? "#39ff6a" : undefined }}>{STATE_WORDS[st]}</span>
      <button aria-label="Close" className="rounded p-0.5 hover:bg-white/10" onClick={onClose}><X className="size-3.5" /></button>
    </div>
    <div className="space-y-2 overflow-y-auto p-2">
      {!live && <p className="rounded bg-amber-500/15 px-2 py-1 text-amber-200">Press Play in the sandbox, then aim at a mountain.</p>}
      <div ref={strengthRef} tabIndex={0} title="Scroll to change" className="rounded-lg bg-white/5 p-1.5 outline-none ring-[#39ff6a] focus:ring-1"
        onKeyDown={(ev) => { if (ev.key === "ArrowUp" || ev.key === "ArrowRight") apply({ strength: settings.strength + 1 }); if (ev.key === "ArrowDown" || ev.key === "ArrowLeft") apply({ strength: settings.strength - 1 }); }}>
        <div className="flex items-baseline justify-between"><span>Strength <span className="opacity-60">(scroll)</span></span><b className="text-base text-[#39ff6a]">{settings.strength}</b></div>
        <div className="mt-1 flex gap-0.5">{Array.from({ length: 10 }, (_, i) => <button key={i} aria-label={`Strength ${i + 1}`}
          onClick={() => apply({ strength: i + 1 })} className="h-2.5 flex-1 rounded-sm" style={{ background: i < settings.strength ? "#39ff6a" : "#ffffff22" }} />)}</div>
        <div className="mt-1 opacity-70">Grip radius {Math.round(radiusFor(settings.strength) * settings.gripRadius)} blocks · holds {tel?.maxMass ?? "—"} blocks</div>
      </div>

      <div className="grid grid-cols-3 gap-1">
        <Button size="xs" disabled={!live} onClick={() => act(() => e!.grip())}>Grip</Button>
        <Button size="xs" disabled={st !== "gripped"} onClick={() => act(() => e!.implode())}>Implode</Button>
        <Button size="xs" disabled={st !== "gripped"} onClick={() => act(() => e!.lift())}>Lift & Carry</Button>
        <Button size="xs" disabled={!holding} onClick={() => act(() => e!.putDown())}>Place</Button>
        <Button size="xs" disabled={!holding} onClick={() => act(() => e!.throwIt())}>Throw</Button>
        <Button size="xs" variant="subtle" disabled={!lab} onClick={() => act(() => lab!.resetTerrain())}>Reset</Button>
      </div>
      <label className="flex items-center justify-between">Mouse controls in Play
        <Switch checked={mouse} onCheckedChange={setMouse} /></label>
      <p className="leading-snug opacity-70">Right-click: grip · right-click again: implode · hold left: rip up & carry · let go: place · right-click while carrying: throw · wheel while gripped: strength</p>

      {tel && <div className="grid grid-cols-2 gap-x-2 rounded-lg bg-white/5 p-1.5 tabular-nums">
        <span>Cap</span><b className="text-right">{tel.chunk} blocks</b>
        <span>Iron in cap</span><b className="text-right">{tel.ironInChunk}</b>
        <span>Iron bared</span><b className="text-right">{tel.ironExposed}</b>
        <span>Height</span><b className="text-right">{tel.height}</b>
        <span>Destroyed</span><b className="text-right">{tel.destroyed + tel.craterBlocks}</b>
        <span>Flying</span><b className="text-right">{tel.debrisLive}</b>
        <span>Mobs killed</span><b className="text-right text-red-300">{tel.killed}</b>
        <span>Launched</span><b className="text-right">{tel.launched}</b>
        <p className="col-span-2 mt-1 opacity-80">{tel.message}</p>
      </div>}

      {[...groups].map(([g, keys]) => <details key={g} className="rounded-lg bg-white/5 px-1.5 py-1">
        <summary className="cursor-pointer select-none font-medium">{g}</summary>
        <div className="mt-1 space-y-1.5">{keys.map((k) => {
          const [label, min, max, step, unit] = LIFT_RANGES[k];
          return <div key={k}>
            <div className="flex justify-between opacity-80">{label}<b>{settings[k]}{unit}</b></div>
            <Slider aria-label={label} min={min} max={max} step={step} value={[settings[k]]} onValueChange={([v]) => apply({ [k]: v })} />
          </div>;
        })}</div>
      </details>)}
      <Button size="xs" variant="ghost" onClick={() => apply({ ...LIFT_DEFAULTS })}>Default settings</Button>
    </div>
  </div>;
  return typeof document === "undefined" ? box : createPortal(box, document.body);
}
