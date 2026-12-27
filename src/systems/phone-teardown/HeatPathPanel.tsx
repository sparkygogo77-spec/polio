"use client";
import * as React from "react";
import {
  ambientTemps,
  HEAT_RAMP_CSS,
  heatRgb,
  linkWatts,
  loadWatts,
  PART_SCALE,
  SKIN_SCALE,
  skinField,
  steadyTemps,
  stepTemps,
  THERMAL_LOADS,
  THERMAL_MODELS,
  type PhoneId,
  type PhoneSpec,
  type ThermalLoad,
  type ThermalTemps,
} from "./specs";

const TICK_MS = 200;
/** Phone minutes pass 60 times faster than the clock, so a long session settles while you watch. */
const SPEED = 60;

export interface LiveHeat {
  temps: ThermalTemps;
  load: ThermalLoad;
  ambient: number;
  elapsedS: number;
  setLoad: (l: ThermalLoad) => void;
  setAmbient: (c: number) => void;
  settle: () => void;
  coolDown: () => void;
}

/** Live temperatures for the phone on show. The clock only runs while the heat view is open. */
export function useLiveHeat(phoneId: PhoneId, running: boolean): LiveHeat {
  const [load, setLoadState] = React.useState<ThermalLoad>("gaming");
  const [ambient, setAmbient] = React.useState(25);
  const [sim, setSim] = React.useState(() => ({ phoneId, temps: ambientTemps(25), elapsedS: 0 }));

  // A new phone starts cold instead of inheriting the other one's heat.
  const current = sim.phoneId === phoneId ? sim : { phoneId, temps: ambientTemps(ambient), elapsedS: 0 };
  if (current !== sim) setSim(current);

  React.useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const seconds = (TICK_MS / 1000) * SPEED;
      setSim((s) => (s.phoneId === phoneId ? { ...s, temps: stepTemps(phoneId, s.temps, load, ambient, seconds), elapsedS: s.elapsedS + seconds } : s));
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [phoneId, running, load, ambient]);

  return {
    temps: current.temps,
    load,
    ambient,
    elapsedS: current.elapsedS,
    setLoad: (l) => {
      setLoadState(l);
      setSim((s) => ({ ...s, elapsedS: 0 }));
    },
    setAmbient,
    settle: () => setSim((s) => ({ ...s, temps: steadyTemps(phoneId, load, ambient) })),
    coolDown: () => setSim({ phoneId, temps: ambientTemps(ambient), elapsedS: 0 }),
  };
}

const css = (t: number, scale: [number, number]) => `rgb(${heatRgb(t, scale).join(",")})`;

function Scale({ range: [lo, hi], note }: { range: [number, number]; note?: string }) {
  return (
    <div className="pt-1.5 text-[10px] text-slate-400">
      <div className="flex items-center gap-2 font-mono">
        {lo}°
        <span className="h-2 flex-1 rounded-sm" style={{ background: HEAT_RAMP_CSS }} />
        {hi}°
      </div>
      {note}
    </div>
  );
}

export function HeatPathPanel({ phone, heat }: { phone: PhoneSpec; heat: LiveHeat }) {
  const model = THERMAL_MODELS[phone.id];
  const { temps, load, ambient } = heat;
  const shell = phone.layers.find((l) => l.category === "shell")!;
  const chip = phone.layers.find((l) => l.category === "silicon")!;
  const skin = React.useMemo(
    () => skinField(phone.id, temps, [shell.dimsMm[0], shell.dimsMm[1]], chip.offsetMm),
    [phone.id, temps, shell, chip],
  );
  const chipOut = linkWatts(phone.id, temps, "soc", "spreader");
  const path = [
    { label: model.pathLabels[0], t: temps.soc, w: chipOut },
    { label: model.pathLabels[1], t: temps.spreader, w: linkWatts(phone.id, temps, "spreader", "frame") },
    { label: model.pathLabels[2], t: temps.frame, w: linkWatts(phone.id, temps, "frame", "back") },
  ];
  const others = [
    ["Battery", temps.battery],
    ["Cameras", temps.camera],
    ["USB-C board", temps.port],
    ["Screen", temps.front],
  ] as const;
  const back = [
    ["Hottest spot", skin.maxC],
    ["Average", temps.back],
    ["Coolest spot", skin.minC],
  ] as const;

  return (
    <div data-heat-path={load} className="flex-1 space-y-3 overflow-auto pr-1 text-xs">
      <div className="grid grid-cols-2 gap-1.5">
        {THERMAL_LOADS.map((l) => (
          <button
            key={l.id}
            type="button"
            data-heat-load={l.id}
            aria-pressed={load === l.id}
            onClick={() => heat.setLoad(l.id)}
            className={`rounded-lg border px-2.5 py-1.5 text-left transition ${
              load === l.id ? "border-orange-400/70 bg-orange-500/15 text-orange-100" : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700"
            }`}
          >
            <span className="flex justify-between font-semibold">
              {l.label}
              <span className="font-mono font-normal">{loadWatts(phone.id, l.id).toFixed(1)} W</span>
            </span>
            <span className="block text-[10px] text-slate-400">{l.note}</span>
          </button>
        ))}
      </div>

      <label className="flex items-center gap-3 text-[11px] text-slate-300">
        Room
        <input type="range" min={0} max={45} value={ambient} onChange={(e) => heat.setAmbient(Number(e.target.value))} className="flex-1 accent-orange-400" />
        <span className="w-12 text-right font-mono">{ambient} °C</span>
      </label>

      <div className="space-y-1 rounded-xl border border-slate-800 bg-slate-950/80 p-3">
        {path.map((p, i) => (
          <React.Fragment key={p.label}>
            <div className="flex items-center gap-2">
              <span className="size-3 shrink-0 rounded-sm" style={{ background: css(p.t, PART_SCALE) }} />
              <span className="flex-1 text-slate-100">{p.label}</span>
              <span data-heat-temp={i} className="font-mono text-sm text-white">{p.t.toFixed(1)} °C</span>
            </div>
            <div className="pl-1 text-[11px] text-slate-400">
              {p.w >= 0 ? "↓" : "↑"} {Math.abs(p.w).toFixed(2)} W
            </div>
          </React.Fragment>
        ))}
        <div className="pt-1 text-slate-300">Back glass, then the air</div>
        <Scale range={PART_SCALE} />
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
        {others.map(([label, t]) => (
          <div key={label} className="flex items-center gap-2 rounded-lg bg-slate-950/80 px-2.5 py-1.5">
            <span className="size-2.5 shrink-0 rounded-sm" style={{ background: css(t, PART_SCALE) }} />
            <span className="flex-1 text-slate-400">{label}</span>
            <span className="font-mono text-slate-100">{t.toFixed(1)} °C</span>
          </div>
        ))}
      </div>

      <div className="space-y-1 rounded-xl border border-slate-800 bg-slate-950/80 p-3">
        <div className="font-semibold text-white">Back glass, where your hand is</div>
        {back.map(([label, t], i) => (
          <div key={label} className="flex items-center gap-2">
            <span className="size-3 shrink-0 rounded-sm" style={{ background: css(t, SKIN_SCALE) }} />
            <span className="flex-1 text-slate-200">{label}</span>
            <span data-heat-skin={i} className="font-mono text-white">{t.toFixed(1)} °C</span>
          </div>
        ))}
        <Scale range={SKIN_SCALE} note="A finer scale than the parts above." />
      </div>

      <div className="flex items-center gap-2 text-[11px]">
        <button type="button" data-heat-settle="" onClick={heat.settle} className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-slate-200 hover:bg-slate-800">
          Skip to settled
        </button>
        <button type="button" onClick={heat.coolDown} className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-slate-200 hover:bg-slate-800">
          Start from cold
        </button>
        <span className="ml-auto font-mono text-slate-400">{Math.floor(heat.elapsedS / 60)} min on this load</span>
      </div>

      <p className="text-[10px] text-slate-400">Runs {SPEED}× faster than real time. Temperatures are modelled estimates, not lab readings.</p>
    </div>
  );
}
