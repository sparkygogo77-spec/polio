"use client";
/** A part's own knobs (ready looks, colour, numbers), shared by the hand panel (rings, lanterns) and Gun settings. */
import * as React from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/core/ui";
import { groupOf, settingsFor, slotOf, type PartKind, type Values } from "@/features/models/anvil/forgeRules";
import { TEXTURES } from "@/features/models/anvil/shape";
import { dropValues, partBase, partValues, partWords, resetPart, setValue, useTune } from "@/features/models/anvil/tune";
import { colourSet, DESIGNS } from "../handRules";
import type { PlayKit } from "../kit";

export const INK = "#f6f1ff", DIM = "rgba(235,238,255,.72)", ON = "#ffd27a", SHADOW = "0 1px 2px #000, 0 0 5px rgba(0,0,0,.75)";
export const chip = (on: boolean): React.CSSProperties => ({ width: 32, height: 32, display: "grid", placeItems: "center", borderRadius: 16, color: on ? "#1a1206" : INK, background: on ? ON : "rgba(12,14,24,.38)", border: `1px solid ${on ? ON : "rgba(255,255,255,.22)"}`, backdropFilter: "blur(3px)", padding: 0, cursor: "pointer", flex: "none" });

/** The parts on the model in your hand, by their slot. */
export function partsOf(kit: PlayKit): { id: string; kind: PartKind }[] {
  const out = new Map<string, PartKind>();
  kit.itemNow().root?.traverse((o) => { const s = slotOf(o.name); if (s && !out.has(groupOf(s.slot))) out.set(groupOf(s.slot), s.kind); });
  return [...out].map(([id, kind]) => ({ id, kind }));
}
export const NAMES: Record<string, string> = { gun: "Gun", mag: "Magazine", rail: "Light", guard: "Laser", side: "Laser", muzzle: "Silencer", sight: "Sight", grip: "Grip", moves: "Moves", tries: "Try" };

/** `only`: just these numbers (and a reset that leaves the others alone); the colours and materials always show. */
export function Knobs({ url, part, kind, done, only }: { url: string; part: string; kind: PartKind | "Gun" | "Lantern" | "Thing"; done: () => void; only?: readonly string[] }) {
  const all = useTune((s) => s.all), v: Values = partValues(url, part), base = partBase(url, part), list = settingsFor(kind, null, partWords(url, part)).filter((s) => !only || only.includes(s.id));
  void all;
  const put = (id: string, n: number) => { setValue(url, part, id, n); done(); }, hex = `#${(v.tint ?? 0xb9bcc2).toString(16).padStart(6, "0")}`;
  const row = (id: string, label: string, min: number, max: number, step: number, value: number) => (
    <label key={id} style={{ display: "grid", gridTemplateColumns: "108px 1fr 38px", alignItems: "center", gap: 6, font: "500 11px Inter,system-ui,sans-serif", color: DIM, textShadow: SHADOW }}>
      <span data-hand-knob-label="" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
      <input type="range" data-hand-knob={id} min={min} max={max} step={step} value={value} onChange={(e) => put(id, Number(e.target.value))} style={{ width: "100%", minWidth: 0, accentColor: ON, height: 14 }} />
      <span data-hand-knob-value="" style={{ color: INK, textAlign: "right", whiteSpace: "nowrap" }}>{Math.round(value * 100) / 100}</span>
    </label>);
  return (
    <>
      <div style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap" }}>
        {DESIGNS.map((d) => <button key={d.id} type="button" data-hand-design={d.id} title={d.label} aria-label={d.label} onClick={() => { dropValues(url, part, ["shine", "metal", "shade", "tint", "much"]); for (const [k, n] of Object.entries(d.values)) setValue(url, part, k, n); done(); }} style={{ width: 20, height: 20, borderRadius: 10, border: "1px solid rgba(255,255,255,.55)", background: d.show, padding: 0, cursor: "pointer" }} />)}
        <input type="color" data-hand-colour="" title="Any colour" aria-label="Any colour" value={hex} onChange={(e) => { const c = colourSet(e.target.value, v.much); setValue(url, part, "much", c.much); put("tint", c.tint); }} style={{ width: 24, height: 22, padding: 0, border: 0, background: "none", cursor: "pointer" }} />
        <button type="button" data-hand-reset="" title="All its own again" aria-label="All its own again" onClick={() => { if (only) dropValues(url, part, [...only, "tex", "tint", "much"]); else resetPart(url, part); done(); }} style={{ ...chip(false), width: 22, height: 22, marginLeft: "auto" }}><RotateCcw style={{ width: 12, height: 12 }} /></button>
      </div>
      {kind === "Gun" && <div className="flex gap-1" role="group" aria-label="Materials">
        {TEXTURES.map((texture,i) => <Button key={texture.name} size="xs" className="flex-1 aria-pressed:border-accent"
          aria-label={texture.name} title={texture.name} aria-pressed={v.tex === i}
          style={{backgroundColor:"#"+texture.colour.toString(16).padStart(6,"0")}} onClick={()=>put("tex",i)}/>)}
      </div>}
      {v.tint !== undefined ? row("much", "Colour", 0.05, 1, 0.05, v.much ?? 1) : null}
      {list.map((s) => row(s.id, s.label, s.min, s.max, s.step, v[s.id] ?? base[s.id] ?? s.value))}
    </>
  );
}
