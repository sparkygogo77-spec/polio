"use client";
/**
 * 🔫 Gun settings for a gun in a view (nobody holds it in Play): the same six groups as in Play (C129GUNSET,
 * `play/gunSettings`). With a gun in hand there is one panel, and this one sends you to it.
 *
 * 🎛 SANDGUN3 (J, 16 Dec 2026, notes 167 and 169: "why do i only have settings for the beam instead of the power im on?", "i need my
 * options menu built in here"): the gun's own numbers (damage, bullets, reload, fire rate, kick, loudness), as on the anvil and the
 * right-click wheel, in a small panel inside the gun view and beside the round in the sandbox. One store (anvil/tune), so a change
 * here is the same change everywhere.
 */
import * as React from "react";
import { RotateCcw, X } from "lucide-react";
import { dropValues, partValues, setValue, useTune } from "@/features/models/anvil/tune";
import { rifleDefaults } from "@/features/play/rifleDefaults";
import { defaultAdsSize } from "@/features/play/adsViewmodelRules";
import { openGunSettings, useGunSettings } from "@/features/play/gunSettings/store";
import { Button } from "@/core/ui";

export { ADS_TUNE_SLIDERS, HandToggle, SCALE_TUNE_SLIDERS } from "@/features/play/gunSettings/rows";
export { defaultAdsSize };

/* the body brings the live gun's code with it, so it comes when a panel is opened */
const Body = React.lazy(() => import("@/features/play/gunSettings/GunSettingsBody").then((m) => ({ default: m.GunSettingsBody })));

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
  const live = useGunSettings((s) => s.live);
  const v = partValues(url, "gun");
  const set = (id: string, value: number) => { setValue(url, "gun", id, value); onChanged?.(); };
  const reset = () => { dropValues(url, "gun", ATTACHMENT_ROUND_SLIDERS.map((s) => s.id)); onChanged?.(); };
  if (live) return <Button type="button" size="xs" data-attachment-round-tuning="" onClick={() => openGunSettings("fire")}>Open Gun settings</Button>;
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

export function GunTune({ url, name, onClose, style }: { url: string; name: string; onClose?: () => void; style?: React.CSSProperties }) {
  const { live, group } = useGunSettings();
  const [query, setQuery] = React.useState("");
  React.useEffect(() => { if (live) { openGunSettings(); onClose?.(); } }, [live]); // eslint-disable-line react-hooks/exhaustive-deps
  if (live) return null;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <div data-gun-tune={name} role="group" aria-label={`${name}: Gun settings`} onPointerDown={stop} onMouseDown={stop} onKeyDown={stop} onWheel={stop}
      className="w-72 overflow-y-auto overscroll-contain rounded-xl border border-border-strong bg-panel/95 p-2.5 text-plain text-fg shadow-lg" style={{ maxHeight: "min(75vh, 95%)", ...style }}>
      <div className="mb-2 flex items-center gap-1.5">
        <b className="min-w-0 flex-1 truncate" title={name}>Gun settings · {name}</b>
        {onClose ? <Button type="button" size="iconXs" variant="ghost" data-gun-tune-close="" aria-label="Close" onClick={onClose}><X /></Button> : null}
      </div>
      <React.Suspense fallback={null}>
        <Body url={url} name={name} group={group} setGroup={(g) => useGunSettings.setState({ group: g })} query={query} setQuery={setQuery} />
      </React.Suspense>
    </div>
  );
}
