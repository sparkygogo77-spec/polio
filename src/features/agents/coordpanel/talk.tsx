"use client";
/**
 * 🎛️ PANEL2 part 2 (J's Builder mark-up, 24 Nov 2026, about 10:45 am).
 *
 *   · item 10 ("my responses should all be collapsible, edits all individually expandable because every one open is too
 *     much at once, make the text make more sense … it says line across or circle around i dont want to see that"):
 *     J's own message in the conversation is folded to one short line; open, his words show whole and each edit is a
 *     line of its own that opens alone. An edit says what he asked, never how it was drawn ("Line across …",
 *     "Circle round …"), and an edit said twice shows once;
 *   · item 11 ("resize or zoom in and out … the conversation size within the terminal"): one text size for the
 *     conversation, − and + over it or Ctrl and the wheel, kept in this browser; the chats' own terminals share it.
 */
import * as React from "react";
import { create } from "zustand";
import { ChevronRight, Minus, Plus } from "lucide-react";

/* ------------------------------------------------------------ item 10: J's notes, folded */

export interface NoteEdit { n: string; ask: string; on: string }
/** A sent message split into J's own words and his edits ("1. Line across "A", "B" +2: "make it bigger""). */
export function readNote(text: string): { words: string; edits: NoteEdit[] } {
  const words: string[] = [];
  const edits: NoteEdit[] = [];
  const seen = new Set<string>();
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(\d+)[.)]\s+(.*)$/);
    if (!m) { if (line.trim()) words.push(line.trim()); continue; }
    const e = plainEdit(m[1]!, m[2]!);
    const key = `${e.ask}|${e.on}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    edits.push(e);
  }
  return { words: words.join("\n"), edits };
}

/** One edit in plain words: what J asked, and what it is on, with the drawing's own words taken off. */
export function plainEdit(n: string, raw: string): NoteEdit {
  const body = raw.replace(/^(Line across|Circle round|Circle on|Arrow at|Line|Circle|Arrow|Area|Move|Swap|Rename)\b:?\s*/i, "");
  /* "…": "the note" at the end is what he asked; what comes before is what it is on. */
  const q = body.match(/^(.*?):\s*"([\s\S]*)"\s*$/);
  const on = (q ? q[1]! : body).replace(/\s*\+\d+\s*$/, "").replace(/"/g, "").trim();
  const ask = q ? q[2]!.trim() : "";
  return { n, ask: ask || (on ? `this, on ${on}` : "this"), on };
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export function YouNote({ text, tone }: { text: string; tone: string }) {
  const { words, edits } = React.useMemo(() => readNote(text), [text]);
  const [open, setOpen] = React.useState(false);
  const [one, setOne] = React.useState<string | null>(null);
  const first = (words || edits[0]?.ask || "").split("\n")[0] ?? "";
  const short = `${cut(first, 70)}${edits.length ? ` · ${edits.length} ${edits.length === 1 ? "edit" : "edits"}` : ""}`;
  /* A short note with no edits needs no fold. */
  if (!edits.length && words.length <= 90 && !words.includes("\n")) return <span data-void-text="">{words}</span>;
  return (
    <span data-void-text="" data-you-note={open ? "open" : "shut"} style={{ display: "block", whiteSpace: "normal" }}>
      <button type="button" data-you-fold="" aria-expanded={open} onClick={() => { setOpen((o) => !o); setOne(null); }} title={open ? "Fold this message" : "Open this message"}
        style={{ display: "flex", alignItems: "flex-start", gap: 4, width: "100%", padding: 0, border: 0, background: "transparent", color: "inherit", font: "inherit", textAlign: "left", cursor: "pointer" }}>
        <ChevronRight aria-hidden style={{ width: "1em", height: "1em", flexShrink: 0, marginTop: ".25em", transition: "transform .15s", transform: open ? "rotate(90deg)" : undefined }} />
        <span style={{ minWidth: 0 }}>{open ? (words ? <span data-you-words="" style={{ whiteSpace: "pre-wrap" }}>{words}</span> : `${edits.length} ${edits.length === 1 ? "edit" : "edits"}`) : short}</span>
      </button>
      {open && edits.length ? (
        <span data-you-edits={edits.length} style={{ display: "flex", flexDirection: "column", gap: 2, marginTop: 4 }}>
          {edits.map((e) => {
            const on = one === e.n;
            return (
              <span key={e.n} data-you-edit={e.n} data-open={on ? "1" : "0"} style={{ display: "block" }}>
                <button type="button" aria-expanded={on} onClick={() => setOne(on ? null : e.n)}
                  style={{ display: "flex", alignItems: "flex-start", gap: 5, width: "100%", padding: 0, border: 0, background: "transparent", color: "inherit", font: "inherit", fontSize: ".92em", textAlign: "left", cursor: "pointer" }}>
                  <b style={{ color: tone, flexShrink: 0 }}>{e.n}</b>
                  <span style={{ minWidth: 0, whiteSpace: on ? "pre-wrap" : "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{on ? e.ask : cut(e.ask, 60)}</span>
                </button>
                {on && e.on && !e.ask.endsWith(e.on) ? <span data-you-edit-on="" style={{ display: "block", paddingLeft: "1.4em", fontSize: ".85em", opacity: 0.7 }}>on {e.on}</span> : null}
              </span>
            );
          })}
        </span>
      ) : null}
    </span>
  );
}

/* ------------------------------------------------------------ item 11: the conversation's text size */

export const ZOOM_KEY = "polio.agents.convZoom";
export const ZOOM_MIN = 0.8, ZOOM_MAX = 1.8, ZOOM_STEP = 0.1;
const clampZoom = (z: number) => Math.round(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z)) * 10) / 10;
const useZoom = create<{ z: number; read: boolean }>(() => ({ z: 1, read: false }));

export function useConvZoom(): [number, (z: number) => void] {
  const z = useZoom((s) => s.z);
  React.useEffect(() => {
    if (useZoom.getState().read) return;
    let kept = NaN;
    try { kept = Number(localStorage.getItem(ZOOM_KEY)); } catch { /* private window */ }
    useZoom.setState({ z: Number.isFinite(kept) && kept > 0 ? clampZoom(kept) : 1, read: true });
  }, []);
  const set = React.useCallback((n: number) => { const v = clampZoom(n); useZoom.setState({ z: v }); try { localStorage.setItem(ZOOM_KEY, String(v)); } catch { /* this visit only */ } }, []);
  return [z, set];
}

export function ZoomKeys({ zoom, onZoom, tone }: { zoom: number; onZoom: (z: number) => void; tone: string }) {
  const key: React.CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 20, height: 20, padding: 0, borderRadius: 5, color: "#fff", background: "rgba(0,0,0,.6)", border: "1px solid rgba(255,255,255,.28)" };
  return (
    <span data-void-zoom-keys="" style={{ position: "absolute", zIndex: 3, top: 6, right: 10, display: "inline-flex", alignItems: "center", gap: 3, fontSize: 10, color: "#cfd6e4" }}>
      <button type="button" data-void-zoom="out" aria-label="Smaller text" title="Smaller text (Ctrl and the wheel)" disabled={zoom <= ZOOM_MIN} onClick={() => onZoom(zoom - ZOOM_STEP)} style={{ ...key, opacity: zoom <= ZOOM_MIN ? 0.4 : 1 }}><Minus style={{ width: 11, height: 11 }} /></button>
      <span aria-live="polite" style={{ minWidth: 30, textAlign: "center", color: zoom === 1 ? "#cfd6e4" : tone }}>{Math.round(zoom * 100)}%</span>
      <button type="button" data-void-zoom="in" aria-label="Bigger text" title="Bigger text (Ctrl and the wheel)" disabled={zoom >= ZOOM_MAX} onClick={() => onZoom(zoom + ZOOM_STEP)} style={{ ...key, opacity: zoom >= ZOOM_MAX ? 0.4 : 1 }}><Plus style={{ width: 11, height: 11 }} /></button>
    </span>
  );
}
