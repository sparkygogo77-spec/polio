"use client";
/**
 * 🖥 CPANEL7 (J, 7 Dec 00:18: "I NEED THE BUILDERS PANEL PUT INTO THE CPANEL THAT WE HAVE FOR THE BUILDER"): the Builder's
 * edit panel (colour, font, size) for the C-Panel part J selected there. Right-click any named part in the C-Panel
 * (`data-part-look`) and it opens beside the pointer, working live on that part through `setPartLook`, kept after a reload.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { CHAT_FONTS, FONT_ORDER } from "./textPrefs";
import { getPartLook, setPartLook, usePartLookRaw } from "./partLook";

const NAME_WORDS = (n: string) => n.replace(/^[a-z]+:/, (m) => `${m.slice(0, -1)} · `).replace(/local_[0-9a-f-]+/, "this chat");

export function PartLookPanel() {
  const [at, setAt] = React.useState<{ name: string; x: number; y: number } | null>(null);
  React.useEffect(() => {
    const open = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target.closest("[data-agents-left] [data-part-look]") : null;
      const name = t?.getAttribute("data-part-look");
      if (!t || !name) return;
      e.preventDefault(); e.stopPropagation();
      setAt({ name, x: Math.min(e.clientX, window.innerWidth - 250), y: Math.min(e.clientY, window.innerHeight - 230) });
    };
    const shut = (e: Event) => { if (!(e.target instanceof Element) || !e.target.closest("[data-part-look-panel]")) setAt(null); };
    document.addEventListener("contextmenu", open, true);
    document.addEventListener("pointerdown", shut, true);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAt(null); };
    window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("contextmenu", open, true); document.removeEventListener("pointerdown", shut, true); window.removeEventListener("keydown", esc); };
  }, []);
  return at ? createPortal(<Panel key={at.name} {...at} />, document.body) : null;
}

function Panel({ name, x, y }: { name: string; x: number; y: number }) {
  const look = usePartLookRaw(name) ?? getPartLook(name) ?? {};
  const set = (c: Parameters<typeof setPartLook>[1]) => setPartLook(name, c);
  const lab: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, fontSize: 11, color: "#cfc8e6" };
  return (
    <div data-part-look-panel={name} role="dialog" aria-label="Edit this part" style={{ position: "fixed", left: x, top: y, zIndex: 2147483000, width: 236, padding: "9px 11px", borderRadius: 10, background: "rgba(14,9,26,.97)", border: "1px solid rgba(190,170,255,.45)", boxShadow: "0 10px 30px rgba(0,0,0,.55)", color: "#f6f1ff", display: "flex", flexDirection: "column", gap: 8, font: "12px system-ui, sans-serif" }}>
      <b style={{ fontSize: 12 }}>Edit · {NAME_WORDS(name)}</b>
      <label style={lab}>Colour
        <input data-part-look-colour="" type="color" value={/^#[0-9a-f]{6}$/i.test(look.color ?? "") ? look.color : "#e8e3f6"} onChange={(e) => set({ color: e.target.value })} style={{ width: 44, height: 22, padding: 0, background: "none", border: 0 }} />
      </label>
      <label style={lab}>Font
        <select data-part-look-font="" value={FONT_ORDER.find((k) => CHAT_FONTS[k].family === look.font) ?? ""} onChange={(e) => set({ font: e.target.value ? CHAT_FONTS[e.target.value as keyof typeof CHAT_FONTS].family : undefined })} style={{ background: "#000", color: "#fff", border: "1px solid rgba(255,255,255,.3)", borderRadius: 5, fontSize: 11, padding: "1px 4px" }}>
          <option value="">its own</option>
          {FONT_ORDER.map((k) => <option key={k} value={k}>{CHAT_FONTS[k].label}</option>)}
        </select>
      </label>
      <label style={lab}>Size
        <input data-part-look-size="" type="range" min={8} max={24} step={1} value={look.size ?? 12} onChange={(e) => set({ size: Number(e.target.value) })} style={{ width: 110 }} />
      </label>
      <button type="button" data-part-look-reset="" onClick={() => setPartLook(name, null)} style={{ alignSelf: "flex-start", fontSize: 11, color: "#ffb3b3", border: "1px solid rgba(255,179,179,.5)", borderRadius: 6, padding: "1px 8px" }}>Back to its own look</button>
    </div>
  );
}
