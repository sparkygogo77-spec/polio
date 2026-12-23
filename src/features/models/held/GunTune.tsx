"use client";
/**
 * 🎛 SANDGUN3 (J, 16 Dec 2026, notes 167 and 169: "why do i only have settings for the beam instead of the power im on?", "i need my
 * options menu built in here"): the gun's own numbers (damage, bullets, reload, fire rate, kick, loudness), as on the anvil and the
 * right-click wheel, in a small panel inside the gun view and beside the round in the sandbox. One store (anvil/tune), so a change
 * here is the same change everywhere.
 */
import * as React from "react";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { settingsFor } from "@/features/models/anvil/forgeRules";
import { dropValues, partValues, resetPart, setValue, useTune } from "@/features/models/anvil/tune";

import { TEXTURES } from "../anvil/shape";
import { Button } from "@/core/ui";
import { oneHanded, setOneHanded, watchHands } from "./handling";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.22)", CYAN = "#46e6ff", FONT = "700 11.5px Inter, system-ui, sans-serif";

export const ATTACHMENT_ROUND_SLIDERS = [
  { id: "damage", label: "Damage / FMJ", min: 5, max: 200, step: 1, fallback: 40, unit: "" },
  { id: "rate", label: "Fire Rate (Rapid Switch)", min: 60, max: 1200, step: 10, fallback: 625, unit: " RPM" },
  { id: "rounds", label: "Mag Size", min: 1, max: 100, step: 1, fallback: 8, unit: "" },
  { id: "reload", label: "Reload Speed", min: 0.4, max: 3, step: 0.05, fallback: 1, unit: "×" },
  { id: "range", label: "Barrel Range", min: 0.3, max: 2.5, step: 0.05, fallback: 1, unit: "×" },
  { id: "aim", label: "Scope Zoom Speed (30fps slide)", min: 0.3, max: 3, step: 0.05, fallback: 1, unit: "×" },
] as const;

const ROUND_PRESETS: { id: string; label: string; values: Record<string, number> }[] = [
  { id: "fmj", label: "FMJ", values: { damage: 65, range: 1.35 } },
  { id: "fastmag", label: "Fast Mag", values: { reload: 1.7 } },
  { id: "extmag", label: "Ext Mag", values: { rounds: 24, reload: 0.85 } },
  { id: "rapid", label: "Rapid Switch", values: { rate: 1050 } },
];

/** Collapsible attachment & round nerf/buff sliders persisted in `useTune` (`polio.anvil.tune.v1`). */
export function AttachmentRoundTuning({ url, onChanged }: { url: string; onChanged?: () => void }) {
  useTune((s) => s.all);
  const v = partValues(url, "gun");
  const set = (id: string, value: number) => { setValue(url, "gun", id, value); onChanged?.(); };
  const reset = () => { dropValues(url, "gun", ATTACHMENT_ROUND_SLIDERS.map((s) => s.id)); onChanged?.(); };
  return (
    <details data-attachment-round-tuning="" className="rounded-md border border-border bg-elevated/50 px-2 py-1">
      <summary className="cursor-pointer select-none font-semibold text-accent">Attachment &amp; Round Tuning</summary>
      <div className="mt-1.5 flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-1">
          {ROUND_PRESETS.map((p) => (
            <Button key={p.id} type="button" size="xs" variant="ghost" data-round-preset={p.id}
              onClick={() => { for (const [k, val] of Object.entries(p.values)) setValue(url, "gun", k, val); onChanged?.(); }}>
              {p.label}
            </Button>
          ))}
          <Button type="button" size="xs" variant="ghost" data-round-reset="" className="ml-auto" onClick={reset}>
            <RotateCcw className="size-3" /> Reset
          </Button>
        </div>
        {ATTACHMENT_ROUND_SLIDERS.map((s) => {
          const now = v[s.id] ?? s.fallback;
          return (
            <label key={s.id} data-round-tune-row={s.id} className="flex flex-col gap-0.5 text-plain">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-fg-muted">{s.label}</span>
                <b className="shrink-0 tabular-nums">{Math.round(now * 100) / 100}{s.unit}</b>
              </div>
              <input type="range" min={s.min} max={s.max} step={s.step} value={now} aria-label={s.label}
                onChange={(e) => set(s.id, Number(e.target.value))} className="w-full accent-accent" />
            </label>
          );
        })}
      </div>
    </details>
  );
}

export function HandToggle() {
  const single = React.useSyncExternalStore(watchHands, oneHanded, () => false);
  return <Button size="xs" type="button" aria-label="One-handed view" aria-pressed={single}
    title="Switch between one and two hands" onClick={() => setOneHanded(!single)}>{single ? "1H" : "2H"}</Button>;
}

export const ADS_TUNE_SLIDERS = [
  { id: "fpScale", label: "1P Size", min: 0.4, max: 2, step: 0.05, fallback: 1, unit: "×" },
  { id: "fpWidth", label: "1P Thickness", min: 0.6, max: 1.6, step: 0.05, fallback: 1, unit: "×" },
  { id: "tpScale", label: "3P Size", min: 0.4, max: 2, step: 0.05, fallback: 1, unit: "×" },
  { id: "tpWidth", label: "3P Thickness", min: 0.6, max: 1.6, step: 0.05, fallback: 1, unit: "×" },
  { id: "adsSize", label: "ADS Size", min: 0.4, max: 1.8, step: 0.05, fallback: 1, unit: "×" },
  { id: "adsDist", label: "ADS Distance", min: -0.25, max: 0.35, step: 0.01, fallback: 0, unit: "m" },
  { id: "adsX", label: "ADS Left/Right", min: -0.08, max: 0.08, step: 0.002, fallback: 0, unit: "" },
  { id: "adsY", label: "ADS Up/Down", min: -0.08, max: 0.08, step: 0.002, fallback: 0, unit: "" },
] as const;

export function GunTune({ url, name, onClose, style }: { url: string; name: string; onClose?: () => void; style?: React.CSSProperties }) {
  useTune((s) => s.all);
  const v = partValues(url, "gun"), list = settingsFor("Gun");
  const isB23R = /b23r/i.test(`${name} ${url}`);
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const isFinish = (s: typeof list[number]) => ["metal", "shine", "shade"].includes(s.id);
  const row = (s: typeof list[number]) => {
    const now = v[s.id] ?? s.value;
    return (
      <label key={s.id} data-gun-tune-row={isFinish(s) ? undefined : s.id} data-gun-material-row={isFinish(s) ? s.id : undefined} style={{ display: "grid", gridTemplateColumns: "92px minmax(0,1fr) 40px", alignItems: "center", gap: 6, padding: "2px 0" }}>
        <span style={{ color: DIM }}>{s.label}</span>
        <input type="range" min={s.min} max={s.max} step={s.step} value={now} aria-label={s.label} onChange={(e) => setValue(url, "gun", s.id, Number(e.target.value))} style={{ width: "100%", accentColor: CYAN }} />
        <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{Math.round(now * 100) / 100}{s.unit === "×" ? "×" : ""}</span>
      </label>
    );
  };
  return (
    <div data-gun-tune={name} role="group" aria-label={`${name}: its own numbers`} onPointerDown={stop} onMouseDown={stop} onKeyDown={stop} onWheel={stop}
      style={{ maxHeight: "min(75vh, 95%)", overflowY: "auto", width: 272, padding: "7px 9px", borderRadius: 10, background: "rgba(10,8,26,.9)", border: `1px solid ${EDGE}`, color: INK, font: FONT, ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
        <HandToggle /><SlidersHorizontal size={14} color={CYAN} /><span className="truncate" style={{ flex: 1 }}>{name}</span>
        <button type="button" data-gun-tune-reset="" title="Its own numbers again" onClick={() => resetPart(url, "gun")} className="tactile" style={btn}><RotateCcw size={12} /></button>
        {onClose ? <button type="button" data-gun-tune-close="" title="Close" onClick={onClose} className="tactile" style={btn}><X size={12} /></button> : null}
      </div>
      <div className="mb-1 border-b border-border pb-1">
        <div className="text-plain" style={{ color: CYAN, marginBottom: 2 }}>ADS View</div>
        {ADS_TUNE_SLIDERS.map((s) => {
          const fallback = s.id === "adsSize" && isB23R ? 0.72 : s.fallback;
          const now = v[s.id] ?? fallback;
          return (
            <label key={s.id} data-gun-ads-row={s.id} style={{ display: "grid", gridTemplateColumns: "92px minmax(0,1fr) 40px", alignItems: "center", gap: 6, padding: "2px 0" }}>
              <span style={{ color: DIM }}>{s.label}</span>
              <input type="range" min={s.min} max={s.max} step={s.step} value={now} aria-label={s.label} onChange={(e) => setValue(url, "gun", s.id, Number(e.target.value))} style={{ width: "100%", accentColor: CYAN }} />
              <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{Math.round(now * 100) / 100}{s.unit}</span>
            </label>
          );
        })}
      </div>
      {list.filter(s => !isFinish(s)).map(row)}
      <div className="mt-1 border-t border-border pt-1 text-plain">Material</div>
      <div className="flex gap-1 py-1" aria-label="Materials" role="group">
        {TEXTURES.map((t, i) => <Button type="button" key={t.name} size="xs" title={t.name} aria-label={t.name}
          aria-pressed={v.tex === i} className="flex-1 aria-pressed:border-accent" style={{ backgroundColor: '#' + t.colour.toString(16).padStart(6,'0') }}
          onClick={() => setValue(url, "gun", "tex", i)} />)}
      </div>
      {list.filter(isFinish).map(row)}
    </div>
  );
}
const btn: React.CSSProperties = { width: 22, height: 22, padding: 0, display: "grid", placeItems: "center", borderRadius: 6, color: "#fff", background: "rgba(255,255,255,.09)", border: `1px solid ${EDGE}`, cursor: "pointer" };
