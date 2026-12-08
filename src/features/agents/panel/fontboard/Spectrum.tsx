"use client";
/**
 * 🎨 HUEFONT (J, 7 Dec 20:26: "a color picker spectrum board"): a saturation-by-brightness square over a hue strip, and
 * the hex it lands on. Drag either; every move is the colour at once.
 */
import * as React from "react";

export function hsvToHex(h: number, s: number, v: number): string {
  const f = (n: number) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return "#" + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}
export function hexToHsv(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1]!, 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = d === 0 ? 0 : max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return [(h + 360) % 360, max === 0 ? 0 : d / max, max];
}

export function Spectrum({ value, onChange }: { value: string | undefined; onChange: (hex: string) => void }) {
  const [hsv, setHsv] = React.useState<[number, number, number]>(() => hexToHsv(value ?? "") ?? [260, 0.1, 0.95]);
  const [typed, setTyped] = React.useState(value ?? "");
  React.useEffect(() => { const v = hexToHsv(value ?? ""); if (v && hsvToHex(...v) !== hsvToHex(...hsv)) setHsv(v); setTyped(value ?? ""); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const put = (n: [number, number, number]) => { setHsv(n); const hex = hsvToHex(...n); setTyped(hex); onChange(hex); };
  const drag = (el: HTMLElement, e: React.PointerEvent, at: (fx: number, fy: number) => void) => {
    const go = (x: number, y: number) => { const r = el.getBoundingClientRect(); at(Math.min(1, Math.max(0, (x - r.left) / r.width)), Math.min(1, Math.max(0, (y - r.top) / r.height))); };
    el.setPointerCapture(e.pointerId);
    go(e.clientX, e.clientY);
    const mv = (ev: PointerEvent) => go(ev.clientX, ev.clientY);
    const up = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); };
    el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up);
  };
  const [h, s, v] = hsv;
  return (
    <div data-huefont-spectrum="" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div data-huefont-sv="" onPointerDown={(e) => drag(e.currentTarget, e, (fx, fy) => put([h, fx, 1 - fy]))}
        style={{ position: "relative", height: 120, borderRadius: 7, cursor: "crosshair", touchAction: "none", background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${h} 100% 50%))` }}>
        <span style={{ position: "absolute", left: `${s * 100}%`, top: `${(1 - v) * 100}%`, width: 12, height: 12, margin: -6, borderRadius: 99, border: "2px solid #fff", boxShadow: "0 0 0 1px #000", background: hsvToHex(h, s, v), pointerEvents: "none" }} />
      </div>
      <div data-huefont-hue="" onPointerDown={(e) => drag(e.currentTarget, e, (fx) => put([fx * 359.9, s, v]))}
        style={{ position: "relative", height: 14, borderRadius: 7, cursor: "ew-resize", touchAction: "none", background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}>
        <span style={{ position: "absolute", left: `${(h / 360) * 100}%`, top: -2, width: 6, height: 18, marginLeft: -3, borderRadius: 3, border: "2px solid #fff", boxShadow: "0 0 0 1px #000", pointerEvents: "none" }} />
      </div>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <span style={{ width: 22, height: 22, borderRadius: 6, background: value || "transparent", border: "1px solid rgba(255,255,255,.35)" }} />
        <input data-huefont-hex="" value={typed} spellCheck={false} onChange={(e) => { setTyped(e.target.value); const n = hexToHsv(e.target.value); if (n) put(n); }}
          style={{ flex: 1, background: "#000", color: "#fff", border: "1px solid rgba(255,255,255,.3)", borderRadius: 5, fontSize: 11, padding: "2px 6px", fontFamily: "ui-monospace, Consolas, monospace" }} />
      </div>
    </div>
  );
}
