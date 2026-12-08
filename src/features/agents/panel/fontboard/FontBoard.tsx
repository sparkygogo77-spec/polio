"use client";
/**
 * 🎨 HUEFONT (J, 7 Dec 20:26: "give me the option to customize the font with hundreds of options and a color picker
 * spectrum board, the settings can open off to the side for the coordinator as its own personal little settings board so
 * i dont have to leave the main work"): the side board. Right-click a named C-Panel part and it opens docked BESIDE the
 * C-Panel (its outer edge, never over it), working live on that part: colour on a spectrum, 500+ families (each fetched
 * only when it scrolls into view or is picked), size, weight, align, back to its own.
 */
import * as React from "react";
import { CHAT_FONTS, FONT_ORDER } from "../textPrefs";
import { getPartLook, setPartLook, usePartLookRaw, type PartLook } from "../partLook";
import { FONT_LIST, stackOf, familyIn, type FontKind } from "./fontList";
import { loadFamily } from "./loadFont";
import { Spectrum } from "./Spectrum";

const NAME_WORDS = (n: string) => n.replace(/^[a-z]+:/, (m) => `${m.slice(0, -1)} · `).replace(/local_[0-9a-f-]+/, "this chat");
const KINDS: { id: FontKind | "all"; label: string }[] = [{ id: "all", label: "All" }, { id: "sans", label: "Sans" }, { id: "serif", label: "Serif" }, { id: "display", label: "Display" }, { id: "hand", label: "Hand" }, { id: "mono", label: "Mono" }];
const W = 272;

/** Where the board docks: just outside the C-Panel's outer edge (right, else left), at its top; null if there is no C-Panel. */
export function dockBeside(): { x: number; y: number; h: number } {
  const host = document.querySelector("[data-agents-left]")?.getBoundingClientRect();
  const vw = window.innerWidth, vh = window.innerHeight;
  if (!host || host.width === 0) return { x: Math.max(8, vw - W - 12), y: 12, h: vh - 24 };
  const right = host.right + 8, left = host.left - 8 - W;
  const x = right + W <= vw - 4 ? right : left >= 4 ? left : Math.max(4, vw - W - 4);
  const y = Math.max(8, Math.min(host.top, vh - 360));
  return { x, y, h: Math.min(vh - y - 8, Math.max(360, host.height)) };
}

function FontRow({ f, on, pick }: { f: (typeof FONT_LIST)[number]; on: boolean; pick: () => void }) {
  const me = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    const el = me.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { loadFamily(f.name); io.disconnect(); } });
    io.observe(el);
    return () => io.disconnect();
  }, [f.name]);
  return (
    <button ref={me} type="button" data-huefont-family={f.name} aria-pressed={on} onClick={pick}
      style={{ display: "block", width: "100%", textAlign: "left", padding: "3px 8px", fontSize: 14, lineHeight: "20px", fontFamily: stackOf(f), color: on ? "#04121c" : "#f6f1ff", background: on ? "#9fe3ff" : "transparent", border: 0, borderRadius: 5, cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
      {f.name}
    </button>
  );
}

export function FontBoard({ name, onClose }: { name: string; onClose: () => void }) {
  const look = usePartLookRaw(name) ?? getPartLook(name) ?? {};
  const set = (c: PartLook) => setPartLook(name, c);
  const [at, setAt] = React.useState(() => dockBeside());
  React.useEffect(() => { const r = () => setAt(dockBeside()); window.addEventListener("resize", r); return () => window.removeEventListener("resize", r); }, []);
  const [q, setQ] = React.useState("");
  const [kind, setKind] = React.useState<FontKind | "all">("all");
  const worn = familyIn(look.font)?.name;
  const shown = React.useMemo(() => { const s = q.trim().toLowerCase(); return FONT_LIST.filter((f) => (kind === "all" || f.kind === kind) && (!s || f.name.toLowerCase().includes(s))); }, [q, kind]);
  const lab: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, fontSize: 11, color: "#cfc8e6" };
  const chip = (on: boolean): React.CSSProperties => ({ fontSize: 10, padding: "1px 7px", borderRadius: 99, border: `1px solid ${on ? "#9fe3ff" : "rgba(255,255,255,.25)"}`, background: on ? "#9fe3ff" : "transparent", color: on ? "#04121c" : "#f6f1ff", cursor: "pointer" });
  return (
    <div data-part-look-panel={name} data-huefont-board="" role="dialog" aria-label="Look of this part" onContextMenu={(e) => e.preventDefault()}
      style={{ position: "fixed", left: at.x, top: at.y, height: at.h, zIndex: 2147483000, width: W, padding: "10px 12px", borderRadius: 12, background: "rgba(14,9,26,.97)", border: "1px solid rgba(190,170,255,.45)", boxShadow: "0 10px 30px rgba(0,0,0,.55)", color: "#f6f1ff", display: "flex", flexDirection: "column", gap: 9, font: "12px system-ui, sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <b style={{ fontSize: 12, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Look · {NAME_WORDS(name)}</b>
        <button type="button" data-huefont-close="" aria-label="Close" onClick={onClose} style={{ fontSize: 13, color: "#cfc8e6", padding: "0 4px" }}>✕</button>
      </div>
      <Spectrum value={/^#[0-9a-f]{6}$/i.test(look.color ?? "") ? look.color : undefined} onChange={(hex) => set({ color: hex })} />
      <input data-part-look-colour="" type="color" hidden readOnly value={/^#[0-9a-f]{6}$/i.test(look.color ?? "") ? look.color : "#e8e3f6"} />
      <label style={lab}>Size
        <input data-part-look-size="" type="range" min={8} max={24} step={1} value={look.size ?? 12} onChange={(e) => set({ size: Number(e.target.value), scale: undefined })} style={{ width: 150 }} />
      </label>
      <label style={lab}>Weight
        <input data-huefont-weight="" type="range" min={300} max={800} step={100} value={look.weight ?? 400} onChange={(e) => set({ weight: Number(e.target.value) })} style={{ width: 150 }} />
      </label>
      <div style={lab}>Align
        <span style={{ display: "flex", gap: 4 }}>
          {(["left", "center", "right", "justify"] as const).map((a) => (
            <button key={a} type="button" data-huefont-align={a} aria-pressed={look.align === a} onClick={() => set({ align: look.align === a ? undefined : a })} style={chip(look.align === a)}>{a}</button>
          ))}
        </span>
      </div>
      <label style={lab}>Quick
        <select data-part-look-font="" value={FONT_ORDER.find((k) => CHAT_FONTS[k].family === look.font) ?? ""} onChange={(e) => { const k = e.target.value as keyof typeof CHAT_FONTS; set(k ? { font: CHAT_FONTS[k].family, weight: CHAT_FONTS[k].weight } : { font: undefined }); }} style={{ background: "#000", color: "#fff", border: "1px solid rgba(255,255,255,.3)", borderRadius: 5, fontSize: 11, padding: "1px 4px" }}>
          <option value="">its own</option>
          {FONT_ORDER.map((k) => <option key={k} value={k}>{CHAT_FONTS[k].label}</option>)}
        </select>
      </label>
      <input data-huefont-search="" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Find one of ${FONT_LIST.length} fonts`} spellCheck={false}
        style={{ background: "#000", color: "#fff", border: "1px solid rgba(255,255,255,.3)", borderRadius: 6, fontSize: 12, padding: "4px 8px" }} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
        {KINDS.map((k) => <button key={k.id} type="button" data-huefont-kind={k.id} aria-pressed={kind === k.id} onClick={() => setKind(k.id)} style={chip(kind === k.id)}>{k.label}</button>)}
      </div>
      <div data-huefont-list="" style={{ flex: 1, minHeight: 80, overflowY: "auto", borderRadius: 7, background: "rgba(255,255,255,.04)" }}>
        {shown.map((f) => <FontRow key={f.name} f={f} on={worn === f.name} pick={() => { loadFamily(f.name); set({ font: stackOf(f) }); }} />)}
        {shown.length ? null : <div style={{ padding: 8, color: "#cfc8e6" }}>No font by that name.</div>}
      </div>
      <button type="button" data-part-look-reset="" onClick={() => setPartLook(name, null)} style={{ alignSelf: "flex-start", fontSize: 11, color: "#ffb3b3", border: "1px solid rgba(255,179,179,.5)", borderRadius: 6, padding: "1px 8px" }}>Back to its own look</button>
    </div>
  );
}
