"use client";

import { useEffect, useRef, useState } from "react";
import { GripHorizontal, X } from "lucide-react";
import { Button, CopyButton, Segmented, Slider } from "@/core/ui";
import { useSettingValue } from "@/core/settings/useSetting";
import {
  MOMENTUM_SIM_SPEC as spec, simulateShot,
  type Caliber, type HitZone, type Mob, type MomentumHit,
} from "./momentumKnockback";
import {
  PHYSICS_FIELDS, PHYSICS_KEYS, PHYSICS_PRESETS, airScale, applyPhysicsPreset, limbStrength, presetOf,
  resetPhysicsSettings, splashRadius, tuneHit, updatePhysicsSettings, usePhysicsSettings, type PhysicsPreset,
} from "./physicsSettings";

const labels: Record<Caliber, string> = {
  "9mm": "9mm", "5.56": "5.56", "12ga_buck": "12ga buck", ".338_awm": ".338 AWM", raygun: "Raygun",
};
const options = (table: object) => Object.keys(table).map(value => ({
  value, label: value[0]!.toUpperCase() + value.slice(1),
}));
const json = JSON.stringify(spec, null, 2);

function Arc({ hit, fired, air }: { hit: MomentumHit; fired: boolean; air: number }) {
  const motion = useSettingValue<string>("effects.motion");
  const animate = fired && motion !== "off";
  const sign = Math.sign(hit.pitch);
  const drift = sign * Math.min(58, Math.abs(hit.pitch) * 9);
  const lift = hit.pose === "backward_launch" ? Math.min(68, 21 * air) : 0;
  const y = { head: 27, chest: 45, stomach: 60, legs: 82 }[hit.zone];
  // Sample a rotating body and its head trace from the same side-view projection.
  const frames = Array.from({ length: 21 }, (_, i) => {
    const t = i / 20;
    const angle = sign * 90 * t;
    const x = 160 + drift * t;
    const ground = 97 - lift * 4 * t * (1 - t);
    const height = sign ? 70 : 70 * (1 - t);
    const radians = angle * Math.PI / 180;
    return {
      transform: "translate(" + x + " " + ground + ") rotate(" + angle + ") scale(1 " + height / 70 + ")",
      point: [x + height * Math.sin(radians), ground - height * Math.cos(radians)].join(","),
    };
  });
  const [step, setStep] = useState(0);
  // Low gravity hangs longer: time in the air goes with the square root of the height.
  const pace = lift ? 27 * Math.sqrt(air) : 27;
  useEffect(() => {
    if (!animate) return;
    const start = performance.now();
    let id = requestAnimationFrame(tick);
    function tick(now: number) {
      const next = Math.max(0, Math.min(20, Math.floor((now - start) / pace)));
      setStep(next);
      if (next < 20) id = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(id);
  }, [animate, pace]);
  const frame = frames[animate ? step : fired ? 20 : 0]!;
  return (
    <svg viewBox="0 0 320 115" className="w-full rounded-md bg-elevated" role="img"
      aria-label={hit.fall + " fall, shooter on left"}>
      <path d="M10 104H310" stroke="currentColor" opacity=".3" />
      <g className="text-accent" stroke="currentColor" fill="none">
        <path d={`M12 ${y}H145l-6 -4m6 4l-6 4`} />
        <polyline points={frames.map(f => f.point).join(" ")} strokeDasharray="3 3" strokeWidth="2" />
        <circle cx="160" cy={y} r="10" opacity=".6" />
      </g>
      <g transform={frame.transform}>
        <circle cy="-70" r="7" fill="currentColor" />
        <path d="M0 -57V-32L-9 0M0 -32L10 0M-12 -35L0 -53L13 -38"
          stroke="currentColor" strokeWidth="7" strokeLinecap="round" fill="none" />
      </g>
      <circle cx="160" cy={y} r="3" className="fill-accent" />
    </svg>
  );
}

/** 🎛 WAVE24: the saved physics numbers. The slider itself sends at most one change a frame. */
function PhysicsControls() {
  const s = usePhysicsSettings();
  const preset = presetOf(s);
  return (
    <details open className="border-t border-border pt-2">
      <summary className="cursor-pointer font-semibold">Physics &amp; Controllability Settings</summary>
      <div className="mt-2 grid gap-1.5">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Physics presets">
          {(Object.keys(PHYSICS_PRESETS) as PhysicsPreset[]).map(name => (
            <Button key={name} size="xs" variant={preset === name ? "primary" : "default"} aria-pressed={preset === name}
              onClick={() => applyPhysicsPreset(name)}>{name}</Button>
          ))}
        </div>
        {PHYSICS_KEYS.map(key => {
          const f = PHYSICS_FIELDS[key];
          return (
            <div key={key}>
              <div className="flex justify-between text-plain">
                <span className="text-fg-muted">{f.label}</span>
                <span className="tabular-nums">{s[key].toFixed(2)}{f.unit}</span>
              </div>
              <Slider aria-label={f.label} min={f.min} max={f.max} step={f.step} value={[s[key]]}
                onValueChange={v => updatePhysicsSettings({ [key]: v[0]! })} />
            </div>
          );
        })}
        <div className="text-plain text-fg-muted">
          Splash {splashRadius(s).toFixed(1)} blocks · legs come off at {Math.round(limbStrength(s) * 100)}% blast
        </div>
        <div className="text-plain text-fg-muted">Saved. Gravity and knockback change this lab&apos;s shot; live guns and mobs are not connected yet.</div>
        <Button size="xs" onClick={() => resetPhysicsSettings()}>Reset to Defaults</Button>
      </div>
    </details>
  );
}

export function MomentumLabPanel({ onClose }: { onClose?: () => void }) {
  const [mob, setMob] = useState<Mob>("zombie");
  const [zone, setZone] = useState<HitZone>("chest");
  const [round, setRound] = useState<Caliber>("9mm");
  const [speed, setSpeed] = useState(-5);
  const [shot, setShot] = useState(0);
  const [pos, setPos] = useState({ left: 16, top: 72 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const target = { mob, zone, vx: speed, vz: 0 };
  const physics = usePhysicsSettings();
  const targets = [target, { ...target, vx: 0 }];
  const hits = simulateShot(round, targets).map((hit, i) => tuneHit(hit, targets[i]!, physics));
  const first = hits[0]!;

  return (
    <aside aria-label="Momentum lab" style={pos}
      className="fixed z-50 grid max-h-[calc(100dvh-5rem)] w-[min(22rem,calc(100vw-2rem))] gap-3 overflow-auto rounded-lg border border-border bg-panel p-3 text-large text-fg shadow-xl">
      <header className="flex items-center">
        <div className="flex flex-1 cursor-grab touch-none items-center gap-2 select-none active:cursor-grabbing"
          onPointerDown={e => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX - pos.left, y: e.clientY - pos.top };
          }}
          onLostPointerCapture={() => { drag.current = null; }}
          onPointerMove={e => {
            if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const box = e.currentTarget.closest("aside")!.getBoundingClientRect();
            setPos({
              left: Math.max(0, Math.min(innerWidth - box.width, e.clientX - drag.current.x)),
              top: Math.max(0, Math.min(innerHeight - box.height, e.clientY - drag.current.y)),
            });
          }}>
          <GripHorizontal size={16} /><strong>Momentum lab</strong>
        </div>
        {onClose && <Button variant="ghost" size="iconXs" aria-label="Close lab" onClick={onClose}><X /></Button>}
      </header>
      <div className="grid gap-1.5">
        <Segmented size="xs" aria-label="Caliber" className="flex-wrap h-auto min-h-6 justify-between"
          options={Object.entries(labels).map(([value, label]) => ({ value, label }))}
          value={round} onChange={v => { setRound(v as Caliber); setShot(0); }} />
        <Segmented size="xs" aria-label="Target" className="justify-between" options={options(spec.massKg)}
          value={mob} onChange={v => { setMob(v as Mob); setShot(0); }} />
        <Segmented size="xs" aria-label="Hit zone" className="justify-between" options={options(spec.zones)}
          value={zone} onChange={v => { setZone(v as HitZone); setShot(0); }} />
      </div>
      <div>
        <div className="flex justify-between text-plain text-fg-muted">
          <span>Toward shooter</span><b className="text-fg">{speed.toFixed(1)} m/s</b><span>Away</span>
        </div>
        <Slider aria-label="Signed target speed" min={-8} max={8} step={0.5} value={[speed]}
          onValueChange={v => { setSpeed(v[0]!); setShot(0); }} />
      </div>
      <Arc key={shot} hit={first} fired={shot > 0} air={airScale(physics)} />
      <div aria-live="polite" className="grid gap-1">
        <div className="flex justify-between font-semibold capitalize">
          <span>{first.fall} fall</span><span className="text-accent">{first.pose.replaceAll("_", " ")}</span>
        </div>
        <div className="text-plain text-fg-muted">{spec.massKg[mob]} kg · {first.vx.toFixed(2)} m/s after impact · {first.events.join(" + ")}</div>
        {hits.map((hit, i) => (
          <div key={i} className="flex justify-between border-t border-border pt-1 text-plain">
            <span>Target {i + 1} · {hit.penetrated ? "Through" : "Stopped"}</span>
            <span className="tabular-nums">{hit.incoming.toFixed(1)} → {hit.residual.toFixed(1)} energy</span>
          </div>
        ))}
      </div>
      <PhysicsControls />
      <footer className="flex gap-2">
        <Button variant="primary" className="flex-1" sound="confirm" onClick={() => setShot(n => n + 1)}>Shoot!</Button>
        <CopyButton text={json} label="Momentum sim-spec" tooltip="Copy Unreal sim-spec" size="md">Copy Unreal sim-spec</CopyButton>
      </footer>
    </aside>
  );
}
