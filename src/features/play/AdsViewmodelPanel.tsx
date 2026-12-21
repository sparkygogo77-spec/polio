"use client";

import { useEffect, useRef, useState } from "react";
import { GripHorizontal, X } from "lucide-react";
import { Button, CopyButton, Select, Slider, Switch } from "@/core/ui";
import {
  adsPresets, resolveLeftHandOffset, sampleCoupledBreathing, solveAdsViewmodel,
  stepReloadBar, type Box, type Gun,
  sightPresets, defaultSightFor, normalizeSight, mergeSightSpecs, swapSightKind, sightPicture, sightAlignment,
  parseSightStore, SIGHT_STORAGE_KEY, FRONT_STYLES, REAR_STYLES, type CustomSightSpec,
} from "./adsViewmodelRules";

const options = Object.entries(adsPresets).map(([value, p]) => ({ value, label: p.label }));

// Rear projection, using the same Y and Z axes as the clearance solver.
function Envelope({ bounds: { min, max }, ghost = false }: { bounds: Box; ghost?: boolean }) {
  return <rect x={min[2]} y={-max[1]} width={max[2] - min[2]} height={max[1] - min[1]}
    rx={0.4} fill="currentColor" fillOpacity={ghost ? 0 : 0.18} stroke="currentColor"
    strokeWidth={0.26} strokeDasharray={ghost ? "0.6 0.5" : undefined} />;
}

const label = (v: string) => v.replace(/_/g, " ");

/** The sight picture at full ADS: rear blades, front element, glow, and a faint cross at the true centre. */
function SightPreview({ spec }: { spec: CustomSightSpec }) {
  const pic = sightPicture(spec, 200);
  const glow = spec.glow.color, k = spec.glow.intensity;
  return <svg viewBox="0 0 200 200" role="img" aria-label={`Sight picture: ${spec.label}`} className="w-full rounded-md bg-[#1d2a33]">
    <defs><filter id="sight-glow"><feGaussianBlur stdDeviation={1 + 2 * k} /><feMerge><feMergeNode /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
    <path d="M0 100H200 M100 0V200" stroke="#fff" opacity=".12" strokeDasharray="3 4" />
    {pic.shapes.map((sh, i) => {
      const lit = sh.glow && k > 0;
      const colour = lit ? glow : sh.role.startsWith("optic") ? "#6b7880" : sh.role.startsWith("cowitness") ? "#3b4248" : "#0d1114";
      const f = lit ? "url(#sight-glow)" : undefined;
      if (sh.type === "rect") return <rect key={i} x={sh.x} y={sh.y} width={Math.max(0.5, sh.w)} height={Math.max(0.5, sh.h)}
        fill={sh.role === "optic_frame" ? "none" : colour} stroke={sh.role === "optic_frame" ? colour : undefined} strokeWidth={sh.role === "optic_frame" ? 4 : undefined}
        opacity={sh.role.startsWith("cowitness") ? 0.7 : 1} filter={f} />;
      if (sh.type === "circle") return <circle key={i} cx={sh.cx} cy={sh.cy} r={Math.max(0.5, sh.r)} fill={sh.fill ? colour : "none"}
        stroke={sh.fill ? undefined : colour} strokeWidth={sh.fill ? undefined : 1.6} filter={f} />;
      return <line key={i} x1={sh.x1} y1={sh.y1} x2={sh.x2} y2={sh.y2} stroke={lit ? glow : colour} strokeWidth={1.2} />;
    })}
    <circle cx={pic.aim.x} cy={pic.aim.y} r={1.2} fill="#fff" opacity=".8" />
  </svg>;
}

function readStore() {
  return parseSightStore(typeof localStorage === "undefined" ? null : localStorage.getItem(SIGHT_STORAGE_KEY));
}

/** 🎯 The sight editor: pick, tune, swap iron ↔ optic, merge an optic over irons, save. Saved in this browser. */
function SightEditor({ gun }: { gun: Gun }) {
  const [store, setStore] = useState(() => ({ custom: [] as CustomSightSpec[], worn: {} as Partial<Record<Gun, string>> }));
  useEffect(() => setStore(readStore()), []);
  const all: Record<string, CustomSightSpec> = { ...sightPresets, ...Object.fromEntries(store.custom.map(c => [c.id, c])) };
  const wornId = store.worn[gun] ?? defaultSightFor[gun];
  const [draft, setDraft] = useState<CustomSightSpec>(() => all[wornId] ?? sightPresets.raygun_inline!);
  const [mergeWith, setMergeWith] = useState("reflex_red");
  useEffect(() => { setDraft(all[store.worn[gun] ?? defaultSightFor[gun]] ?? sightPresets.raygun_inline!); }, [gun, store.worn[gun]]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = (next: typeof store) => {
    setStore(next);
    try { localStorage.setItem(SIGHT_STORAGE_KEY, JSON.stringify(next)); } catch { /* storage full or blocked: keep it for this visit */ }
  };
  const edit = (patch: Partial<CustomSightSpec>) => setDraft(d => normalizeSight({ ...d, ...patch }));
  const align = sightAlignment(draft);
  const choices = Object.values(all).map(s => ({ value: s.id, label: `${s.label}${s.kind === "attachment" ? " · optic" : ""}` }));
  const slider = (name: string, value: number, min: number, max: number, step: number, set: (v: number) => void) =>
    <label className="flex items-center gap-2"><span className="w-20 shrink-0">{name}</span>
      <Slider aria-label={name} min={min} max={max} step={step} value={[value]} onValueChange={([v]) => set(v ?? value)} readout={v => v.toFixed(2)} /></label>;
  return <section aria-label="Sight editor" className="space-y-2 rounded-md border border-border p-2">
    <b>Sight editor</b>
    <Select aria-label="Sight" className="w-full" options={choices} value={all[draft.id] ? draft.id : wornId}
      onChange={v => all[v] && setDraft(all[v])} />
    <SightPreview spec={draft} />
    <div className={align.onAxis ? "text-up" : "text-down"} role="status">
      {align.onAxis ? "Dead centre on the barrel line" : `Off the barrel line by ${align.offAxisDeg.toFixed(2)}°`}
    </div>
    <div className="flex gap-2">
      <Select aria-label="Front style" className="flex-1" options={FRONT_STYLES.map(v => ({ value: v, label: label(v) }))}
        value={draft.front.style} onChange={v => edit({ front: { ...draft.front, style: v as CustomSightSpec["front"]["style"] } })} />
      <Select aria-label="Rear style" className="flex-1" options={REAR_STYLES.map(v => ({ value: v, label: label(v) }))}
        value={draft.rear.style} onChange={v => edit({ rear: { ...draft.rear, style: v as CustomSightSpec["rear"]["style"] } })} />
    </div>
    <details><summary className="cursor-pointer">Shape and aim</summary>
      <div className="space-y-1 pt-1">
        {slider("Front width", draft.front.width, 0.05, 2, 0.01, v => edit({ front: { ...draft.front, width: v } }))}
        {slider("Front height", draft.front.height, 0.05, 2.5, 0.01, v => edit({ front: { ...draft.front, height: v } }))}
        {slider("Ring", draft.front.ringRadius, 0, 2, 0.01, v => edit({ front: { ...draft.front, ringRadius: v } }))}
        {slider("Dot", draft.front.dotSize, 0, 0.6, 0.01, v => edit({ front: { ...draft.front, dotSize: v } }))}
        {slider("Rear width", draft.rear.width, 0.2, 4, 0.05, v => edit({ rear: { ...draft.rear, width: v } }))}
        {slider("Rear height", draft.rear.height, 0.1, 2.5, 0.05, v => edit({ rear: { ...draft.rear, height: v } }))}
        {slider("Rear gap", draft.rear.gap, 0.05, 2, 0.01, v => edit({ rear: { ...draft.rear, gap: v } }))}
        {slider("Elevation", draft.elevation, -1, 1, 0.01, v => edit({ elevation: v }))}
        {slider("Windage", draft.windage, -1, 1, 0.01, v => edit({ windage: v }))}
        {slider("Glow", draft.glow.intensity, 0, 1, 0.05, v => edit({ glow: { ...draft.glow, intensity: v } }))}
        <label className="flex items-center gap-2"><span className="w-20">Glow colour</span>
          <input type="color" aria-label="Glow colour" value={draft.glow.color} onChange={e => edit({ glow: { ...draft.glow, color: e.target.value } })} /></label>
        <Button size="xs" variant="ghost" onClick={() => edit({ elevation: 0, windage: 0 })}>Centre on barrel</Button>
      </div>
    </details>
    <div className="flex flex-wrap items-center gap-1">
      <Button size="xs" onClick={() => setDraft(swapSightKind(draft))}>{draft.kind === "iron" ? "Swap to optic" : "Swap to irons"}</Button>
      <Select aria-label="Merge with" className="min-w-0 flex-1" options={choices.filter(c => c.value !== draft.id)} value={mergeWith} onChange={setMergeWith} />
      <Button size="xs" onClick={() => {
        const other = all[mergeWith]; if (!other) return;
        setDraft(draft.kind === "iron" ? mergeSightSpecs(draft, other) : mergeSightSpecs(other, draft));
      }}>Merge</Button>
    </div>
    <div className="flex gap-1">
      <Button size="xs" variant="primary" className="flex-1" onClick={() => {
        const id = sightPresets[draft.id] ? `${draft.id}-mine` : draft.id;
        const mine = normalizeSight({ ...draft, id, label: sightPresets[draft.id] ? `${draft.label} (mine)` : draft.label });
        setDraft(mine);
        save({ custom: [...store.custom.filter(c => c.id !== id), mine], worn: { ...store.worn, [gun]: id } });
      }}>Save &amp; wear on {adsPresets[gun].label}</Button>
      <Button size="xs" variant="ghost" onClick={() => {
        const worn = { ...store.worn }; delete worn[gun];
        save({ ...store, worn });
      }}>Default</Button>
    </div>
    <CopyButton size="sm" className="w-full" tooltip="Copy sight JSON" text={JSON.stringify(draft, null, 2)}>Copy sight JSON</CopyButton>
  </section>;
}

export function AdsViewmodelPanel({ onClose }: { onClose?: () => void } = {}) {
  const [gun, setGun] = useState<Gun>("m1911");
  const [blend, setBlend] = useState(1);
  const [breathing, setBreathing] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const [bar, setBar] = useState(() => stepReloadBar(0, 1));
  const [position, setPosition] = useState<{ left: number; top: number }>();
  const panel = useRef<HTMLElement>(null);
  const drag = useRef({ x: 0, y: 0 });
  const loading = bar.stage !== "ready";
  const reloadStart = useRef(0);

  useEffect(() => {
    if (!breathing && !loading) return;
    let frame: number;
    function tick(now: number) {
      if (breathing) setSeconds(now / 1000);
      if (loading) {
        const sample = (now - reloadStart.current) / 2400;
        setBar(last => stepReloadBar(last.progress, sample));
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [breathing, loading]);

  const p = adsPresets[gun];
  const view = solveAdsViewmodel(gun, blend);
  const parts = Object.values(p.parts);
  const fit = resolveLeftHandOffset(p.hand, parts, p.minClearance);
  const pose = sampleCoupledBreathing(seconds, blend, breathing ? 0.35 : 0).gun;
  const x = 150 * (1 + view.xAnchor);
  const y = 64 * (1 - view.yAnchor);

  return <section ref={panel} aria-label="ADS viewmodel" style={position ?? { right: 12, top: 56 }}
    className="fixed z-40 max-h-[85dvh] w-80 max-w-[96vw] space-y-3 overflow-auto rounded-lg border border-border bg-panel p-3 text-large text-fg shadow-xl"
    onPointerDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
    <div className="flex items-center">
      <Button variant="ghost" size="sm" className="flex-1 touch-none cursor-grab justify-start"
        title="Drag to move or double-click to reset" onDoubleClick={() => setPosition(undefined)}
        onPointerDown={e => {
          const rect = panel.current!.getBoundingClientRect();
          drag.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const rect = panel.current!.getBoundingClientRect();
          setPosition({
            left: Math.max(0, Math.min(innerWidth - rect.width, e.clientX - drag.current.x)),
            top: Math.max(0, Math.min(innerHeight - rect.height, e.clientY - drag.current.y)),
          });
        }}>
        <GripHorizontal /> ADS viewmodel
      </Button>
      {onClose && <Button variant="ghost" size="iconXs" aria-label="Close" onClick={onClose}><X /></Button>}
    </div>
    <Select aria-label="Gun" className="w-full" options={options} value={gun} onChange={v => setGun(v as Gun)} />
    <div className="flex items-center gap-3">
      ADS <Slider aria-label="ADS blend" min={0} max={1} step={0.01} value={[blend]}
        onValueChange={([value]) => setBlend(value ?? 0)} readout={v => Math.round(v * 100) + "%"} />
    </div>
    <figure className="rounded-md border border-border bg-active">
      <svg viewBox="0 0 300 128" role="img" aria-label="Rear sight and support hand. Dashed outline shows the original hand position.">
        <path d="M0 64H300 M150 0V128" stroke="currentColor" opacity=".15" strokeDasharray="3 4" />
        <g transform={`translate(${x} ${y}) scale(${view.scale * 2.3}) translate(${pose.z} ${4 - pose.y})`}>
          {parts.map((part, i) => <Envelope key={i} bounds={part} />)}
          <path d="M-2 -3V-4.6H-1V-3 M1 -3V-4.6H2V-3" fill="currentColor" />
          <circle cy="-4" r=".32" fill="currentColor" className="text-accent" />
          <g className="text-fg-muted"><Envelope bounds={p.hand} ghost /></g>
          <g className="text-up"><Envelope bounds={fit.hand} /></g>
        </g>
        <path d={`M${x - 28} ${y}h16 m24 0h16`} stroke="currentColor" className="text-accent" />
      </svg>
      <figcaption className="flex justify-between px-2 pb-2 text-plain tabular-nums">
        <span>{view.scale.toFixed(2)}× · {view.fov.toFixed(1)}° FOV</span>
        <span className="text-up">Hand gap {fit.clearance.toFixed(2)} cm</span>
      </figcaption>
    </figure>
    <label className="flex items-center justify-between">Shared breathing
      <Switch checked={breathing} onCheckedChange={setBreathing} />
    </label>
    <div className="flex items-center justify-between">
      <Button size="xs" disabled={loading} onClick={() => {
        reloadStart.current = performance.now();
        setBar(stepReloadBar(0, 0));
      }}>Demo reload</Button>
      <span className="tabular-nums capitalize">{bar.stage.replace("_", " ")} · {Math.floor(bar.progress * 100)}%</span>
    </div>
    <div role="progressbar" aria-label="Reload" aria-valuenow={bar.progress * 100} className="h-1 overflow-hidden rounded-full bg-active">
      <div className="h-full origin-left bg-accent" style={{ transform: `scaleX(${bar.progress})` }} />
    </div>
    <SightEditor gun={gun} />
    <CopyButton size="sm" className="w-full" tooltip="Copy tuning JSON"
      text={JSON.stringify({ gun, blend, breathing, preset: p, view, handOffset: fit.offset }, null, 2)}>
      Copy tuning JSON
    </CopyButton>
  </section>;
}
