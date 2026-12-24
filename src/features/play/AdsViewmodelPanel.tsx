"use client";

import { useEffect, useRef, useState } from "react";
import { GripHorizontal, X } from "lucide-react";
import { Button, Select, Slider } from "@/core/ui";
import {
  adsPresets, sightGunLabel, type Gun,
  sightPresets, defaultSightFor, normalizeSight, mergeSightSpecs, swapSightKind, sightPicture, sightAlignment,
  parseSightStore, SIGHT_STORAGE_KEY, FRONT_STYLES, REAR_STYLES, type CustomSightSpec,
} from "./adsViewmodelRules";
import { boundStage } from "@/features/tune/stageSettings";
import { openGunSettings, useGunSettings } from "./gunSettings/store";

/* A picked label stays on one line and ends in … when the box is narrow ("Reflex Red Dot · optic" beside Merge). */
const ONE_LINE = "min-w-0 [&>span:first-child]:min-w-0 [&>span:first-child]:truncate";
const options = Object.entries(adsPresets).map(([value, p]) => ({ value, label: p.label }));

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

/** The gun in hand by its own name, or null with none in hand. */
function heldGunName() {
  const kit = boundStage()?.playKit();
  return kit?.holdsGun() ? kit.itemNow().name || kit.gun.gunName() : null;
}

function readStore() {
  return parseSightStore(typeof localStorage === "undefined" ? null : localStorage.getItem(SIGHT_STORAGE_KEY));
}

/** 🎯 The sight editor: pick, tune, swap iron ↔ optic, merge an optic over irons, save. Saved in this browser, one sight for each
 *  kind of gun. `onSaved`: the gun in hand puts it on. `name`: what to call the gun (absent: the gun in hand's own name). */
export function SightEditor({ gun, name, onSaved }: { gun: Gun; name?: string; onSaved?: () => void }) {
  const gunLabel = sightGunLabel(gun, name ?? heldGunName());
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
    onSaved?.();
  };
  const edit = (patch: Partial<CustomSightSpec>) => setDraft(d => normalizeSight({ ...d, ...patch }));
  const align = sightAlignment(draft);
  const choices = Object.values(all).map(s => ({ value: s.id, label: `${s.label}${s.kind === "attachment" ? " · optic" : ""}` }));
  const slider = (name: string, value: number, min: number, max: number, step: number, set: (v: number) => void) =>
    <label className="flex items-center gap-2"><span className="w-20 shrink-0">{name}</span>
      <Slider aria-label={name} min={min} max={max} step={step} value={[value]} onValueChange={([v]) => set(v ?? value)} readout={v => v.toFixed(2)} /></label>;
  return <div className="space-y-2">
<<<<<<< ours
    <div data-sight-gun="" className="truncate" title={gunLabel}>Sight for {gunLabel}</div>
    <Select aria-label="Sight" className="w-full" options={choices} value={all[draft.id] ? draft.id : wornId}
=======
    <Select aria-label="Sight" className={`w-full ${ONE_LINE}`} options={choices} value={all[draft.id] ? draft.id : wornId}
>>>>>>> theirs
      onChange={v => all[v] && setDraft(all[v])} />
    <SightPreview spec={draft} />
    <div className={align.onAxis ? "text-up" : "text-down"} role="status">
      {align.onAxis ? "Dead centre on the barrel line" : `Off the barrel line by ${align.offAxisDeg.toFixed(2)}°`}
    </div>
    <div className="flex gap-2">
      <Select aria-label="Front style" className={`flex-1 ${ONE_LINE}`} options={FRONT_STYLES.map(v => ({ value: v, label: label(v) }))}
        value={draft.front.style} onChange={v => edit({ front: { ...draft.front, style: v as CustomSightSpec["front"]["style"] } })} />
      <Select aria-label="Rear style" className={`flex-1 ${ONE_LINE}`} options={REAR_STYLES.map(v => ({ value: v, label: label(v) }))}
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
      <Select aria-label="Merge with" className={`flex-1 ${ONE_LINE}`} options={choices.filter(c => c.value !== draft.id)} value={mergeWith} onChange={setMergeWith} />
      <Button size="xs" onClick={() => {
        const other = all[mergeWith]; if (!other) return;
        setDraft(draft.kind === "iron" ? mergeSightSpecs(draft, other) : mergeSightSpecs(other, draft));
      }}>Merge</Button>
    </div>
    <div className="flex gap-1">
      <Button size="xs" variant="primary" className="min-w-0 flex-1" title={`Save & wear on ${gunLabel}. Guns that aim like the ${adsPresets[gun].label} share it.`} onClick={() => {
        const id = sightPresets[draft.id] ? `${draft.id}-mine` : draft.id;
        const mine = normalizeSight({ ...draft, id, label: sightPresets[draft.id] ? `${draft.label} (mine)` : draft.label });
        setDraft(mine);
        save({ custom: [...store.custom.filter(c => c.id !== id), mine], worn: { ...store.worn, [gun]: id } });
      }}><span className="truncate">Save &amp; wear on {gunLabel}</span></Button>
      <Button size="xs" variant="ghost" onClick={() => {
        const worn = { ...store.worn }; delete worn[gun];
        save({ ...store, worn });
      }}>Default</Button>
    </div>
  </div>;
}

/** The sight editor in its own window: which gun, then the sight it wears. With a gun in hand it is Gun settings, at Sights. */
export function AdsViewmodelPanel({ onClose }: { onClose?: () => void } = {}) {
  const live = useGunSettings(s => s.live);
  useEffect(() => { if (live) { openGunSettings("sights"); onClose?.(); } }, [live]); // eslint-disable-line react-hooks/exhaustive-deps
  return live ? null : <SightWindow onClose={onClose} />;
}

function SightWindow({ onClose }: { onClose?: () => void }) {
  const [gun, setGun] = useState<Gun>("m1911");
  const [position, setPosition] = useState<{ left: number; top: number }>();
  const panel = useRef<HTMLElement>(null);
  const drag = useRef({ x: 0, y: 0 });

  return <section ref={panel} aria-label="Sight editor" style={position ?? { right: 12, top: 56 }}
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
        <GripHorizontal /> Sight editor
      </Button>
      {onClose && <Button variant="ghost" size="iconXs" aria-label="Close" onClick={onClose}><X /></Button>}
    </div>
<<<<<<< ours
    <Select aria-label="Gun" className="w-full" options={options} value={gun} onChange={v => setGun(v as Gun)} />
    <SightEditor gun={gun} name={adsPresets[gun].label} />
=======
    <Select aria-label="Gun" className={`w-full ${ONE_LINE}`} options={options} value={gun} onChange={v => setGun(v as Gun)} />
    <SightEditor gun={gun} />
>>>>>>> theirs
  </section>;
}
