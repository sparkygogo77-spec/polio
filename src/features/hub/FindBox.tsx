"use client";
/**
 * 🔎 The hub's search box (Add a model, Home → Projects): type to narrow, Enter takes the first one, Esc clears. Keys
 * typed in it stay in it (the Builder's own shortcuts and the sandbox's walk keys never hear them).
 */
import * as React from "react";
import { Search, X } from "lucide-react";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)";

export function FindBox({ id, value, onChange, onEnter, label, placeholder, count, style }: {
  id: string; value: string; onChange: (v: string) => void; onEnter?: () => void; label: string; placeholder: string;
  /** How many match, said beside the words while something is typed. */ count?: number; style?: React.CSSProperties;
}) {
  const box = React.useRef<HTMLInputElement>(null);
  return (
    <div data-find={id} role="search" style={{ display: "flex", alignItems: "center", gap: 6, height: 28, padding: "0 8px", minWidth: 0, borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(12,10,28,0.94)", ...style }}
      onPointerDown={(e) => e.stopPropagation()}>
      <Search size={13} aria-hidden style={{ color: DIM, flex: "none" }} />
      <input ref={box} data-find-input={id} type="text" inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false} aria-label={label} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && !value) { box.current?.blur(); }
          else if (e.key === "Escape") { e.preventDefault(); onChange(""); }
          else if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); onEnter?.(); }
          e.stopPropagation(); e.nativeEvent.stopImmediatePropagation();
        }}
        onKeyUp={(e) => e.stopPropagation()}
        style={{ flex: 1, minWidth: 0, height: "100%", padding: 0, border: 0, outline: "none", background: "transparent", color: INK, font: "500 12px Inter, system-ui, sans-serif" }} />
      {value ? <span data-find-count="" aria-live="polite" style={{ color: DIM, font: "600 11px Inter, system-ui, sans-serif", flex: "none" }}>{count}</span> : null}
      {value ? (
        <button type="button" data-find-clear={id} aria-label="Clear the search" title="Clear (Esc)" onClick={() => { onChange(""); box.current?.focus(); }} className="tactile"
          style={{ display: "grid", placeItems: "center", width: 20, height: 20, flex: "none", padding: 0, border: 0, borderRadius: 6, background: "transparent", color: DIM, cursor: "pointer" }}><X size={12} /></button>
      ) : null}
    </div>
  );
}
