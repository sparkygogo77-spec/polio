"use client";
/**
 * 🔫 The Gun panel: Aim, Hold, Shooting and Look for the gun in hand (C113 UI audit, section 3).
 *
 * 🎛 SANDGUN3 (J, 16 Dec 2026, notes 167 and 169: "why do i only have settings for the beam instead of the power im on?", "i need my
 * options menu built in here"): the gun's own numbers (damage, bullets, reload, fire rate, kick, loudness), as on the anvil and the
 * right-click wheel, in a small panel inside the gun view and beside the round in the sandbox. One store (anvil/tune), so a change
 * here is the same change everywhere.
 */
import * as React from "react";
import { RotateCcw, X } from "lucide-react";
import { settingsFor, type Values } from "@/features/models/anvil/forgeRules";
import { dropValues, partValues, setValue, useTune } from "@/features/models/anvil/tune";
import { boundStage } from "@/features/tune/stageSettings";
import { rifleDefaults } from "@/features/play/rifleDefaults";
import { defaultAdsSize } from "@/features/play/adsViewmodelRules";

import { TEXTURES } from "../anvil/shape";
import { Button, Segmented, Tabs, TabsContent, TabsList, TabsTrigger } from "@/core/ui";
import { oneHanded, setOneHanded, watchHands } from "./handling";
import { HOLD_AXES, usePose } from "./PoseControls";
import type { HipPose, PoseMode } from "./place";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.22)", CYAN = "#46e6ff", FONT = "700 11.5px Inter, system-ui, sans-serif";

export const ATTACHMENT_ROUND_SLIDERS = [
  { id: "damage", label: "Damage / FMJ", min: 5, max: 200, step: 1, fallback: 40, unit: "" },
  { id: "rate", label: "Fire Rate (Rapid Switch)", min: 60, max: 1200, step: 10, fallback: 630, unit: " RPM" },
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

function RoundPresets({ url, onChanged }: { url: string; onChanged?: () => void }) {
  return <>{ROUND_PRESETS.map((p) => (
    <Button key={p.id} type="button" size="xs" variant="ghost" data-round-preset={p.id}
      onClick={() => { for (const [k, val] of Object.entries(p.values)) setValue(url, "gun", k, val); onChanged?.(); }}>
      {p.label}
    </Button>
  ))}</>;
}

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
          <RoundPresets url={url} onChanged={onChanged} />
          <Button type="button" size="xs" variant="ghost" data-round-reset="" className="ml-auto" onClick={reset}>
            <RotateCcw className="size-3" /> Reset
          </Button>
        </div>
        {ATTACHMENT_ROUND_SLIDERS.map((s) => {
          const now = v[s.id] ?? (s.id === "rounds" ? rifleDefaults(url)?.rounds : undefined) ?? s.fallback;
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

export { defaultAdsSize };

/* "All guns" is the shared aiming pose (`poseFor("ads")`), which `gun.ts` adds to each gun's own numbers. One pose step is
   `per` of the slider's unit there, so both scopes read in the same units. */
const ALL_GUNS: Record<Exclude<(typeof ADS_TUNE_SLIDERS)[number]["id"], "adsPersp">, { key: keyof HipPose; base: number; per: number }> = {
  adsSize: { key: "size", base: 1, per: 0.01 },
  adsDist: { key: "reach", base: 0, per: 0.01 },
  adsX: { key: "out", base: 0, per: 0.005 },
  adsY: { key: "down", base: 0, per: -0.005 },
};
const ALL_SIZE = { min: 0.5, max: 1.5 };

type Tab = "aim" | "hold" | "shooting" | "look";
const TABS: [Tab, string][] = [["aim", "Aim"], ["hold", "Hold"], ["shooting", "Shooting"], ["look", "Look"]];
const SHOOTING: [string, string][] = [["damage", "Damage"], ["rate", "Fire rate"], ["rounds", "Magazine"], ["reload", "Reload speed"],
  ["range", "Range"], ["kick", "Recoil"], ["volume", "Loudness"]];
const FINISH = ["shine", "metal", "shade"];
/** The tab stays put while guns and panels change. */
let lastTab: Tab = "aim";

const tidy = (v: number) => Math.round(v * 1e4) / 1e4 || 0;
type RowProps = { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void };
function Row({ label, value, min, max, step, unit = "", onChange, ...data }: RowProps & Record<`data-${string}`, string>) {
  return (
    <label {...data} style={{ display: "grid", gridTemplateColumns: "84px minmax(0,1fr) 48px", alignItems: "center", gap: 6, padding: "2px 0" }}>
      <span style={{ color: DIM }}>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} style={{ width: "100%", accentColor: CYAN }} />
      <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{Number(value.toFixed(step < 0.01 ? 3 : 2))}{unit}</span>
    </label>
  );
}

export function GunTune({ url, name, onClose, style }: { url: string; name: string; onClose?: () => void; style?: React.CSSProperties }) {
  useTune((s) => s.all);
  const [tab, setTab] = React.useState<Tab>(lastTab);
  const [scope, setScope] = React.useState<"this" | "all">("this");
  const [stance, setStance] = React.useState<Exclude<PoseMode, "ads">>("rest");
  const redraw = () => boundStage()?.wakeFights();
  const [adsPose, saveAds] = usePose("ads", redraw);
  const [hold, saveHold] = usePose(stance, redraw);

  const v: Values = partValues(url, "gun"), list = settingsFor("Gun");
  const defaults: Values = rifleDefaults(name + " " + url) ?? {};
  const put = (id: string, n: number) => setValue(url, "gun", id, n);
  const setting = (id: string, label?: string) => {
    const s = list.find((x) => x.id === id);
    return s ? <Row key={id} {...{ [FINISH.includes(id) ? "data-gun-material-row" : "data-gun-tune-row"]: id }}
      label={label ?? s.label} min={s.min} max={s.max} step={s.step} value={v[id] ?? defaults[id] ?? s.value} unit={s.unit === "×" ? "×" : ""} onChange={(n) => put(id, n)} /> : null;
  };
  /* only what the open tab shows goes back, so a reset here never wipes the other tabs */
  const reset = () => {
    if (tab === "aim") { if (scope === "all") saveAds(); else dropValues(url, "gun", [...ADS_TUNE_SLIDERS.map((s) => s.id), "aim"]); }
    else if (tab === "hold") { saveHold(); dropValues(url, "gun", SCALE_TUNE_SLIDERS.map((s) => s.id)); }
    else dropValues(url, "gun", tab === "shooting" ? SHOOTING.map(([id]) => id) : [...FINISH, "tex", "tint", "much"]);
  };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <div data-gun-tune={name} role="group" aria-label={`${name}: its own numbers`} onPointerDown={stop} onMouseDown={stop} onKeyDown={stop} onWheel={stop}
      style={{ maxHeight: "min(75vh, 95%)", overflowY: "auto", width: 272, padding: "7px 9px", borderRadius: 10, background: "rgba(10,8,26,.9)", border: `1px solid ${EDGE}`, color: INK, font: FONT, ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
        <span className="truncate" title={name} style={{ flex: 1 }}>{name}</span>
        <button type="button" data-gun-tune-reset="" title="Reset this tab" aria-label="Reset this tab" onClick={reset} className="tactile" style={btn}><RotateCcw size={12} /></button>
        {onClose ? <button type="button" data-gun-tune-close="" title="Close" aria-label="Close" onClick={onClose} className="tactile" style={btn}><X size={12} /></button> : null}
      </div>
      <Tabs value={tab} onValueChange={(t) => { lastTab = t as Tab; setTab(lastTab); }}>
        <TabsList className="flex h-7 w-full" aria-label="Gun settings">
          {TABS.map(([id, label]) => <TabsTrigger key={id} value={id} data-gun-tab={id} className="flex-1 px-1">{label}</TabsTrigger>)}
        </TabsList>

        {/* every tab stays mounted (hidden), so its rows can be found whichever one is open */}
        <TabsContent value="aim" forceMount hidden={tab !== "aim"} className="mt-2">
          <Segmented size="xs" aria-label="Change aiming for" value={scope} onChange={(s) => setScope(s as typeof scope)}
            options={[{ value: "this", label: "This gun" }, { value: "all", label: "All guns" }]} className="mb-1" />
          {ADS_TUNE_SLIDERS.map((s) => {
            if (scope === "this") return <Row key={s.id} data-gun-ads-row={s.id} data-gun-ads-scope="this" label={s.label} min={s.min} max={s.max} step={s.step} unit={s.unit}
              value={v[s.id] ?? (s.id === "adsSize" ? defaultAdsSize(`${name} ${url}`) : s.fallback)} onChange={(n) => put(s.id, n)} />;
            if (s.id === "adsPersp") return null;
            const { key, base, per } = ALL_GUNS[s.id];
            return <Row key={s.id} data-gun-ads-row={s.id} data-gun-ads-scope="all" label={s.label} step={s.step} unit={s.unit}
              {...(s.id === "adsSize" ? ALL_SIZE : { min: s.min, max: s.max })}
              value={tidy(base + adsPose[key] * per)} onChange={(n) => saveAds({ ...adsPose, [key]: tidy((n - base) / per) })} />;
          })}
          {/* zoom speed is only kept per gun */}
          {scope === "this" ? setting("aim", "Zoom speed") : null}
        </TabsContent>

        <TabsContent value="hold" forceMount hidden={tab !== "hold"} className="mt-2">
          <div className="mb-1 flex items-center justify-between gap-1">
            <Segmented size="xs" aria-label="Hold while" value={stance} onChange={(s) => setStance(s as typeof stance)}
              options={[{ value: "rest", label: "Rest" }, { value: "walk", label: "Walk" }, { value: "fly", label: "Flight" }]} />
            <span style={{ color: DIM }}>All guns</span>
            <HandToggle />
          </div>
          {HOLD_AXES.map(([key, label, unit]) => <Row key={key} data-gun-hold-row={key} label={label} unit={unit} min={-10} max={15} step={1}
            value={hold[key]} onChange={(n) => saveHold({ ...hold, [key]: n })} />)}
          <div className="mt-1 border-t border-border pt-1">
            {SCALE_TUNE_SLIDERS.map((s) => <Row key={s.id} data-gun-ads-row={s.id} label={s.label} min={s.min} max={s.max} step={s.step} unit={s.unit}
              value={v[s.id] ?? s.fallback} onChange={(n) => put(s.id, n)} />)}
          </div>
        </TabsContent>

        <TabsContent value="shooting" forceMount hidden={tab !== "shooting"} className="mt-2">
          <div className="mb-1 flex flex-wrap gap-1" role="group" aria-label="Presets"><RoundPresets url={url} /></div>
          {SHOOTING.map(([id, label]) => setting(id, label))}
        </TabsContent>

        <TabsContent value="look" forceMount hidden={tab !== "look"} className="mt-2">
          <div className="flex gap-1 pb-1" aria-label="Materials" role="group">
            {TEXTURES.map((t, i) => <Button type="button" key={t.name} size="xs" title={t.name} aria-label={t.name}
              aria-pressed={v.tex === i} className="flex-1 aria-pressed:border-accent" style={{ backgroundColor: "#" + t.colour.toString(16).padStart(6, "0") }}
              onClick={() => put("tex", i)} />)}
          </div>
          {FINISH.map((id) => setting(id, id === "shade" ? "Brightness" : undefined))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
const btn: React.CSSProperties = { width: 22, height: 22, padding: 0, display: "grid", placeItems: "center", borderRadius: 6, color: "#fff", background: "rgba(255,255,255,.09)", border: `1px solid ${EDGE}`, cursor: "pointer" };
