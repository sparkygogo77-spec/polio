"use client";
import * as React from "react";
import { Button } from "@/core/ui";
import { oneHanded, setOneHanded, watchHands } from "@/features/models/held/handling";

/** The sliders every gun has, saved per gun in `polio.anvil.tune.v1`. */
export const ADS_TUNE_SLIDERS = [
  { id: "adsSize", label: "ADS Size", min: 0.4, max: 1.8, step: 0.01, fallback: 1, unit: "×" },
  { id: "adsDist", label: "Distance", min: -0.25, max: 0.35, step: 0.01, fallback: 0, unit: "m" },
  { id: "adsPersp", label: "Rear shrink", min: -0.5, max: 1, step: 0.02, fallback: 0, unit: "" },
  { id: "adsX", label: "Left/Right", min: -0.08, max: 0.08, step: 0.002, fallback: 0, unit: "" },
  { id: "adsY", label: "Up/Down", min: -0.08, max: 0.08, step: 0.002, fallback: 0, unit: "" },
] as const;
export const SCALE_TUNE_SLIDERS = [
  { id: "fpScale", label: "1P Size", min: 0.4, max: 2, step: 0.05, fallback: 1, unit: "×" },
  { id: "fpWidth", label: "1P Thickness", min: 0.6, max: 1.6, step: 0.05, fallback: 1, unit: "×" },
  { id: "tpScale", label: "3P Size", min: 0.4, max: 2, step: 0.05, fallback: 1, unit: "×" },
  { id: "tpWidth", label: "3P Thickness", min: 0.6, max: 1.6, step: 0.05, fallback: 1, unit: "×" },
] as const;

export type RowProps = { label: string; value: number; min: number; max: number; step: number; unit?: string; title?: string; onChange: (v: number) => void };
export function Row({ label, value, min, max, step, unit = "", title, onChange, ...data }: RowProps & Record<`data-${string}`, string>) {
  return (
    <label {...data} title={title} className="grid grid-cols-[96px_minmax(0,1fr)_56px] items-center gap-1.5 py-0.5">
      <span data-gs-label="" className="truncate text-fg-muted">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} className="w-full min-w-0 accent-accent" />
      <b className="whitespace-nowrap text-right font-semibold tabular-nums">{Number(value.toFixed(step < 0.01 ? 3 : 2))}{unit}</b>
    </label>
  );
}

export function HandToggle() {
  const single = React.useSyncExternalStore(watchHands, oneHanded, () => false);
  return <Button size="xs" type="button" aria-label="One-handed view" aria-pressed={single}
    title="Switch between one and two hands" onClick={() => setOneHanded(!single)}>{single ? "1H" : "2H"}</Button>;
}
