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
import { partValues, resetPart, setValue, useTune } from "@/features/models/anvil/tune";

import { TEXTURES } from "../anvil/shape";
import { Button } from "@/core/ui";
import { oneHanded, setOneHanded, watchHands } from "./handling";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.22)", CYAN = "#46e6ff", FONT = "700 11.5px Inter, system-ui, sans-serif";

export function HandToggle() {
  const single = React.useSyncExternalStore(watchHands, oneHanded, () => false);
  return <Button size="xs" type="button" aria-label="One-handed view" aria-pressed={single}
    title="Switch between one and two hands" onClick={() => setOneHanded(!single)}>{single ? "1H" : "2H"}</Button>;
}

export function GunTune({ url, name, onClose, style }: { url: string; name: string; onClose?: () => void; style?: React.CSSProperties }) {
  useTune((s) => s.all);
  const v = partValues(url, "gun"), list = settingsFor("Gun");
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
