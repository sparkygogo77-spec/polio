"use client";
/** 📄 DOCOPEN: how a document looks: its letters, their size, and the paper's and the words' colours. One look for every document. */
import * as React from "react";
import { FONT_LIST, stackOf } from "@/features/agents/panel/fontboard/fontList";
import { loadStack } from "@/features/agents/panel/fontboard/loadFont";
import { MONO, PLAIN, setDocLook, useDocs } from "./store";

const PRESETS = [
  { id: "light", name: "Black on white", paper: PLAIN.paper, ink: PLAIN.ink },
  { id: "dark", name: "White on black", paper: "#000000", ink: "#ffffff" },
];
const KINDS = [["sans", "Plain"], ["serif", "Book"], ["mono", "Typewriter"], ["hand", "Handwritten"], ["display", "Poster"]] as const;

/** The look as styles for the words' box; loads its font. */
export function useDocFace(): React.CSSProperties {
  const look = useDocs((s) => s.look);
  React.useEffect(() => { if (look.font) loadStack(look.font); }, [look.font]);
  return { background: look.paper, color: look.ink, caretColor: look.ink, fontFamily: look.font || MONO, fontSize: look.size, lineHeight: 1.55 };
}

export function LookBar() {
  const look = useDocs((s) => s.look);
  const box: React.CSSProperties = { height: 26, borderRadius: 7, border: "1px solid rgba(127,211,255,.55)", background: "#10141f", color: "#f6f1ff", fontSize: 12, fontWeight: 700 };
  const well: React.CSSProperties = { width: 26, height: 22, padding: 0, border: 0, background: "transparent", cursor: "pointer" };
  const label: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 700, color: "#f6f1ff" };
  return (
    <div data-doc-look="" role="group" aria-label="How your documents look" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
      {PRESETS.map((p) => {
        const on = look.paper === p.paper && look.ink === p.ink;
        return <button key={p.id} type="button" data-doc-preset={p.id} aria-pressed={on} aria-label={p.name} title={p.name} onClick={() => setDocLook({ paper: p.paper, ink: p.ink })}
          style={{ ...box, width: 32, background: p.paper, color: p.ink, cursor: "pointer", outline: on ? "2px solid #7fd3ff" : "none", outlineOffset: 1 }}>Aa</button>;
      })}
      <label style={label}>Background<input type="color" data-doc-paper="" value={look.paper} onChange={(e) => setDocLook({ paper: e.target.value })} style={well} /></label>
      <label style={label}>Words<input type="color" data-doc-ink="" value={look.ink} onChange={(e) => setDocLook({ ink: e.target.value })} style={well} /></label>
      <select data-doc-font="" aria-label="Font" title="Font" value={look.font} onChange={(e) => setDocLook({ font: e.target.value })} style={{ ...box, width: 150 }}>
        <option value="">Plain typewriter</option>
        {KINDS.map(([kind, name]) => <optgroup key={kind} label={name}>{FONT_LIST.filter((f) => f.kind === kind).map((f) => <option key={f.name} value={stackOf(f)}>{f.name}</option>)}</optgroup>)}
      </select>
      <select data-doc-size="" aria-label="Letter size" title="Letter size" value={look.size} onChange={(e) => setDocLook({ size: Number(e.target.value) })} style={{ ...box, width: 58 }}>
        {[11, 12, 13, 14, 16, 18, 20, 24, 28, 34].map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
    </div>
  );
}
