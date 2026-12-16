"use client";
/**
 * 🎛 SANDGUN (J, 16 Dec 2026: "make a menu that lets me customize my reticle within my current workshop view in game (which
 * also means in the builder)", "give me a ton of new gun reticle options, detailed"): the reticle you see in the middle of the
 * held view, drawn from the one list the game's lab reads (`reticles.json`), and the menu that sets it: design, colour, size,
 * thickness, gap, glow, see-through, and whether it shows only from the hip.
 */
import * as React from "react";
import { create } from "zustand";
import LIST from "./reticles.json";

type Shape = { t: string; r?: number; a?: number; len?: number; r1?: number; r2?: number; w?: number; h?: number; s?: number; x?: number; y?: number; open?: number };
export type Design = { id: string; name: string; shapes: Shape[] };
export type ReticleSet = typeof LIST.defaults;
export const DESIGNS = LIST.designs as Design[];
export const COLOURS = LIST.colours;
const KEY = "polio.held.reticle.v1";
const read = (): ReticleSet => { try { return { ...LIST.defaults, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<ReticleSet>) }; } catch { return { ...LIST.defaults }; } };
export const useReticle = create<ReticleSet>()(() => (typeof window === "undefined" ? { ...LIST.defaults } : read()));
export function setReticle(p: Partial<ReticleSet>) { useReticle.setState(p); try { localStorage.setItem(KEY, JSON.stringify(useReticle.getState())); } catch { /* full */ } }

/** One design drawn in a box `px` wide. */
export function ReticleSvg({ design, set, px }: { design: Design; set: Pick<ReticleSet, "colour" | "thickness" | "gap" | "glow" | "opacity">; px: number }) {
  const u = px / 32, c = set.colour, sw = set.thickness, g = set.gap;
  const pol = (a: number, r: number) => [16 + Math.cos((a * Math.PI) / 180) * r, 16 + Math.sin((a * Math.PI) / 180) * r] as const;
  const el = design.shapes.map((s, i) => {
    const x = 16 + (s.x ?? 0), y = 16 + (s.y ?? 0), line = { stroke: c, strokeWidth: sw / u, fill: "none", strokeLinecap: "square" as const };
    switch (s.t) {
      case "dot": return <circle key={i} cx={x} cy={y} r={s.r ?? 1} fill={c} />;
      case "ring": {
        if (!s.open) return <circle key={i} cx={x} cy={y} r={s.r} {...line} />;
        const [x1, y1] = pol(90 + s.open / 2, s.r!), [x2, y2] = pol(90 - s.open / 2, s.r!);
        return <path key={i} d={`M ${x1} ${y1} A ${s.r} ${s.r} 0 1 1 ${x2} ${y2}`} {...line} />;
      }
      case "arm": { const [x1, y1] = pol(s.a!, g * 0.6), [x2, y2] = pol(s.a!, g * 0.6 + s.len!); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} {...line} />; }
      case "tick": {
        if (s.w) { const [cx, cy] = pol(s.a!, s.r1!); return <line key={i} x1={cx - s.w / 2} y1={cy} x2={cx + s.w / 2} y2={cy} {...line} />; }
        const [x1, y1] = pol(s.a!, s.r1!), [x2, y2] = pol(s.a!, s.r2!); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} {...line} />;
      }
      case "chev": return <polyline key={i} points={`${16 - s.w!},${16 + s.h!} 16,16 ${16 + s.w!},${16 + s.h!}`} {...line} />;
      case "tri": { const h = s.s! * 0.87; return <polygon key={i} points={`16,${16 - h * 0.6} ${16 - s.s! / 2},${16 + h * 0.4} ${16 + s.s! / 2},${16 + h * 0.4}`} {...line} />; }
      case "box": return <rect key={i} x={16 - s.w! / 2} y={16 - s.h! / 2} width={s.w} height={s.h} {...line} />;
      case "diamond": return <polygon key={i} points={`16,${16 - s.r!} ${16 + s.r!},16 16,${16 + s.r!} ${16 - s.r!},16`} {...line} />;
      case "bracket": { const w = s.w! / 2, h = s.h! / 2, k = Math.min(w, h) * 0.5; return <path key={i} d={`M ${16 - w + k} ${16 - h} H ${16 - w} V ${16 + h} H ${16 - w + k} M ${16 + w - k} ${16 - h} H ${16 + w} V ${16 + h} H ${16 + w - k}`} {...line} />; }
      default: return null;
    }
  });
  return (
    <svg width={px} height={px} viewBox="0 0 32 32" aria-hidden style={{ display: "block", overflow: "visible", opacity: set.opacity, filter: set.glow > 0 ? `drop-shadow(0 0 ${1 + set.glow * 3}px ${c})` : undefined }}>
      {el}
    </svg>
  );
}

const SLIDERS: { id: keyof ReticleSet; label: string; min: number; max: number; step: number }[] = [
  { id: "size", label: "Size", min: 10, max: 80, step: 1 }, { id: "thickness", label: "Thickness", min: 0.5, max: 4, step: 0.25 }, { id: "gap", label: "Gap", min: 0, max: 10, step: 0.5 },
  { id: "glow", label: "Glow", min: 0, max: 1, step: 0.05 }, { id: "opacity", label: "See-through", min: 0.2, max: 1, step: 0.05 },
];
const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.22)", CYAN = "#46e6ff";
/** The menu: every design as a tile, then colour and the sliders. */
export function ReticleMenu({ style }: { style?: React.CSSProperties }) {
  const set = useReticle();
  return (
    <div data-reticle-menu="" role="dialog" aria-label="Your reticle" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}
      style={{ width: 300, maxHeight: "100%", overflowY: "auto", padding: 10, borderRadius: 10, background: "rgba(10,8,26,.94)", border: `1px solid ${EDGE}`, color: INK, font: "700 11.5px Inter, system-ui, sans-serif", ...style }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 4 }}>
        {DESIGNS.map((d) => <button key={d.id} type="button" data-reticle={d.id} aria-pressed={set.design === d.id} title={d.name} onClick={() => setReticle({ design: d.id })} className="tactile"
          style={{ height: 40, borderRadius: 7, cursor: "pointer", display: "grid", placeItems: "center", background: set.design === d.id ? "rgba(70,230,255,.18)" : "rgba(255,255,255,.05)", border: `1px solid ${set.design === d.id ? CYAN : EDGE}` }}><ReticleSvg design={d} set={{ ...set, glow: 0, opacity: 1 }} px={28} /></button>)}
      </div>
      <div style={{ display: "flex", gap: 5, margin: "9px 0 4px" }}>
        {COLOURS.map((c) => <button key={c} type="button" data-reticle-colour={c} aria-label={c} aria-pressed={set.colour === c} onClick={() => setReticle({ colour: c })} style={{ width: 22, height: 22, borderRadius: 6, cursor: "pointer", background: c, border: `2px solid ${set.colour === c ? "#fff" : "transparent"}` }} />)}
        <input type="color" aria-label="Any colour" value={set.colour} onChange={(e) => setReticle({ colour: e.target.value })} style={{ width: 26, height: 22, padding: 0, border: 0, background: "transparent" }} />
      </div>
      {SLIDERS.map((s) => (
        <label key={s.id} style={{ display: "grid", gridTemplateColumns: "78px 1fr 34px", alignItems: "center", gap: 6, height: 24, color: DIM }}>
          {s.label}<input type="range" data-reticle-slider={s.id} min={s.min} max={s.max} step={s.step} value={set[s.id] as number} onChange={(e) => setReticle({ [s.id]: Number(e.target.value) } as Partial<ReticleSet>)} />
          <span style={{ color: INK, textAlign: "right" }}>{set[s.id] as number}</span>
        </label>
      ))}
      <label style={{ display: "flex", alignItems: "center", gap: 6, height: 24, color: DIM }}><input type="checkbox" data-reticle-hip="" checked={set.hipOnly} onChange={(e) => setReticle({ hipOnly: e.target.checked })} />Only from the hip (the sight's own dot when aiming)</label>
    </div>
  );
}
