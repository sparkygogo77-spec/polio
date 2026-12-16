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

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.22)", CYAN = "#46e6ff", FONT = "700 11.5px Inter, system-ui, sans-serif";
const IDS = new Set(["damage", "rounds", "reload", "rate", "kick", "volume"]);

export function GunTune({ url, name, onClose, style }: { url: string; name: string; onClose?: () => void; style?: React.CSSProperties }) {
  useTune((s) => s.all);
  const v = partValues(url, "gun"), list = settingsFor("Gun").filter((s) => IDS.has(s.id));
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <div data-gun-tune={name} role="group" aria-label={`${name}: its own numbers`} onPointerDown={stop} onMouseDown={stop} onKeyDown={stop} onWheel={stop}
      style={{ width: 236, padding: "7px 9px", borderRadius: 10, background: "rgba(10,8,26,.9)", border: `1px solid ${EDGE}`, color: INK, font: FONT, ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
        <SlidersHorizontal size={14} color={CYAN} /><span className="truncate" style={{ flex: 1 }}>{name}</span>
        <button type="button" data-gun-tune-reset="" title="Its own numbers again" onClick={() => resetPart(url, "gun")} className="tactile" style={btn}><RotateCcw size={12} /></button>
        {onClose ? <button type="button" data-gun-tune-close="" title="Close" onClick={onClose} className="tactile" style={btn}><X size={12} /></button> : null}
      </div>
      {list.map((s) => {
        const now = v[s.id] ?? s.value;
        return (
          <label key={s.id} data-gun-tune-row={s.id} style={{ display: "grid", gridTemplateColumns: "70px 1fr 40px", alignItems: "center", gap: 6, padding: "2px 0" }}>
            <span style={{ color: DIM }}>{s.label}</span>
            <input type="range" min={s.min} max={s.max} step={s.step} value={now} aria-label={s.label} onChange={(e) => setValue(url, "gun", s.id, Number(e.target.value))} style={{ width: "100%", accentColor: CYAN }} />
            <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{Math.round(now * 100) / 100}{s.unit === "×" ? "×" : ""}</span>
          </label>
        );
      })}
    </div>
  );
}
const btn: React.CSSProperties = { width: 22, height: 22, padding: 0, display: "grid", placeItems: "center", borderRadius: 6, color: "#fff", background: "rgba(255,255,255,.09)", border: `1px solid ${EDGE}`, cursor: "pointer" };
