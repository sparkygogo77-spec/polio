"use client";
/**
 * 🔠 QBOARD: the Questions board's text size (A− / A+, remembered) and a small Customise panel (text size, line
 * spacing, compact or roomy, What / Why / How open or only the question, hide answered). One look for the whole board,
 * kept in this browser (`qboardLook.ts`).
 */
import * as React from "react";
import { DEFAULT_LOOK, LOOK_KEY, SIZE_MAX, SIZE_MIN, parseLook, sizePercent, stepSize, textZoom, type BoardLook } from "./qboardLook";

const INK = "#f6f1ff", SOFT = "#d9d0ee", BLUE = "#9fe3ff";

let current: BoardLook | null = null;
const listeners = new Set<() => void>();
function read(): BoardLook {
  if (current) return current;
  try { current = parseLook(localStorage.getItem(LOOK_KEY)); } catch { current = { ...DEFAULT_LOOK }; }
  return current;
}
export function setLook(patch: Partial<BoardLook>): void {
  current = { ...read(), ...patch };
  try { localStorage.setItem(LOOK_KEY, JSON.stringify(current)); } catch { /* this visit only */ }
  listeners.forEach((f) => f());
}
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
/** J's board look; the default on the server and before the browser's copy is read. */
export function useBoardLook(): BoardLook {
  return React.useSyncExternalStore(subscribe, read, () => DEFAULT_LOOK);
}

/** 🔠 QBOARD 2: J's text size for the in-chat question, the Feed and the C-Panel rows (1 at the default size). */
export function useTextZoom(): number { return textZoom(useBoardLook()); }

const key = (on = false): React.CSSProperties => ({ height: 26, minWidth: 30, padding: "0 9px", borderRadius: 7, fontSize: 12, fontWeight: 800, color: on ? "#04121c" : INK, background: on ? BLUE : "rgba(255,255,255,.1)", border: `1px solid ${on ? BLUE : "rgba(255,255,255,.28)"}`, cursor: "pointer" });

function Choice<T extends string>({ label, name, value, options, onPick }: { label: string; name: string; value: T; options: { v: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <div data-qboard-choice={name} role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span style={{ minWidth: 92, fontSize: 12, color: SOFT }}>{label}</span>
      {options.map((o) => <button key={o.v} type="button" role="radio" aria-checked={value === o.v} data-qboard-choice-key={o.v} onClick={() => onPick(o.v)} style={key(value === o.v)}>{o.label}</button>)}
    </div>
  );
}

export function BoardLookBar() {
  const look = useBoardLook();
  const [open, setOpen] = React.useState(false);
  return (
    <div data-qboard-bar="" className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" data-qboard-smaller="" aria-label="Smaller text" title="Smaller text" disabled={look.size <= SIZE_MIN} onClick={() => setLook({ size: stepSize(look.size, -1) })} style={{ ...key(), opacity: look.size <= SIZE_MIN ? 0.45 : 1 }}>A−</button>
        <span data-qboard-size={look.size} style={{ minWidth: 38, textAlign: "center", fontSize: 12, color: SOFT }}>{sizePercent(look.size)}</span>
        <button type="button" data-qboard-bigger="" aria-label="Bigger text" title="Bigger text" disabled={look.size >= SIZE_MAX} onClick={() => setLook({ size: stepSize(look.size, 1) })} style={{ ...key(), fontSize: 14, opacity: look.size >= SIZE_MAX ? 0.45 : 1 }}>A+</button>
        <button type="button" data-qboard-customise="" aria-expanded={open} onClick={() => setOpen((o) => !o)} style={key(open)}>⚙ Customise</button>
      </div>
      {open ? (
        <section data-qboard-panel="" aria-label="Customise the questions board" className="flex flex-col gap-2 rounded-lg" style={{ padding: "9px 11px", background: "rgba(159,227,255,.07)", border: "1px solid rgba(159,227,255,.35)" }}>
          <Choice label="Line spacing" name="spacing" value={look.spacing} options={[{ v: "tight", label: "Tight" }, { v: "normal", label: "Normal" }, { v: "loose", label: "Loose" }]} onPick={(v) => setLook({ spacing: v })} />
          <Choice label="Cards" name="density" value={look.density} options={[{ v: "compact", label: "Compact" }, { v: "roomy", label: "Roomy" }]} onPick={(v) => setLook({ density: v })} />
          <Choice label="Show" name="detail" value={look.detail} options={[{ v: "question", label: "Only the question" }, { v: "full", label: "What · Why · How" }]} onPick={(v) => setLook({ detail: v })} />
          <label data-qboard-hide-answered="" className="flex items-center gap-2" style={{ fontSize: 12, color: SOFT, cursor: "pointer" }}>
            <input type="checkbox" checked={look.hideAnswered} onChange={(e) => setLook({ hideAnswered: e.target.checked })} /> Hide answered questions
          </label>
          <button type="button" data-qboard-reset="" className="self-start underline" style={{ fontSize: 11.5, color: BLUE }} onClick={() => setLook({ ...DEFAULT_LOOK })}>Back to the default</button>
        </section>
      ) : null}
    </div>
  );
}
