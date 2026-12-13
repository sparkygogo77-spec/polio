"use client";
/**
 * 📊 USAGELINES (J, 12 Dec 2026: "pick some good colors for the rest I will likely edit them, i should be able to with right
 * click for each status"): each status' colour, and the small menu a right-click on it opens. The colour is the chat panes'
 * own recolour (`setPartLook("line:<status>")`), so a status is one colour on the graph, in the summary and in the panes.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { setPartLook, useAllPartLooks } from "../../agents/panel/partLook";
import { STATUS, type LineStatus } from "./lineStatus";

const SWATCHES = ["#ffc08a", "#ff9f43", "#ff7d6b", "#ff5fa8", "#ff9fd6", "#c9a8ff", "#8f7dff", "#4d8dff", "#7fc8ff", "#3fe0d0", "#5fe89a", "#a8e6a0", "#d4f04a", "#ffe08a", "#ffc35a", "#f6f1ff"];

export type InkOf = (k: LineStatus) => string;
export function useStatusInk(): InkOf {
  const looks = useAllPartLooks();
  return React.useCallback((k) => looks[`line:${k}`]?.color ?? STATUS[k].ink, [looks]);
}

type Open = { status: LineStatus; x: number; y: number };
/**
 * Right-clicks inside `ref` that land on a status: `at` says which (a part's own `data-status` first). Taken before the
 * C-Panel's look menu, which would name the whole chart as the part.
 */
export function useInkMenu(ref: React.RefObject<HTMLElement | null>, at?: (e: MouseEvent) => LineStatus | null): React.ReactNode {
  const [open, setOpen] = React.useState<Open | null>(null);
  const find = React.useRef(at);
  find.current = at;
  React.useEffect(() => {
    const show = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t || !ref.current?.contains(t)) return;
      const named = t.closest("[data-status]")?.getAttribute("data-status") as LineStatus | null | undefined;
      const status = named && STATUS[named] ? named : find.current?.(e) ?? null;
      if (!status) return;
      e.preventDefault(); e.stopImmediatePropagation();
      setOpen({ status, x: e.clientX, y: e.clientY });
    };
    window.addEventListener("contextmenu", show, true);
    return () => window.removeEventListener("contextmenu", show, true);
  }, [ref]);
  const close = React.useCallback(() => setOpen(null), []);
  return open ? <InkMenu key={`${open.status}:${open.x}:${open.y}`} {...open} onClose={close} /> : null;
}

const hex = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : "#ffffff");
function InkMenu({ status, x, y, onClose }: Open & { onClose: () => void }) {
  const box = React.useRef<HTMLDivElement>(null);
  const ink = useStatusInk()(status);
  React.useEffect(() => {
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) onClose(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("pointerdown", out, true);
    window.addEventListener("keydown", esc, true);
    return () => { window.removeEventListener("pointerdown", out, true); window.removeEventListener("keydown", esc, true); };
  }, [onClose]);
  const set = (color: string) => setPartLook(`line:${status}`, { color });
  return createPortal(
    <div ref={box} data-ink-menu={status} role="dialog" aria-label={`Colour of ${STATUS[status].word}`} onContextMenu={(e) => e.preventDefault()}
      style={{ position: "fixed", zIndex: 220, left: Math.max(8, Math.min(x, window.innerWidth - 222)), top: Math.max(8, Math.min(y, window.innerHeight - 150)), width: 214, padding: 10, borderRadius: 10, background: "rgba(13,6,32,.98)", border: `1px solid ${ink}`, boxShadow: "0 10px 30px rgba(0,0,0,.6)", color: "#ece6ff", font: "600 12px/1.3 Inter, system-ui, sans-serif" }}>
      <b style={{ display: "block", color: ink, marginBottom: 7 }}>{STATUS[status].word}</b>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 5 }}>
        {SWATCHES.map((c) => <button key={c} type="button" data-ink-pick={c} aria-label={c} onClick={() => set(c)} style={{ height: 19, padding: 0, borderRadius: 5, background: c, border: c === ink ? "2px solid #fff" : "1px solid rgba(255,255,255,.25)", cursor: "pointer" }} />)}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}><input type="color" data-ink-any="" value={hex(ink)} onChange={(e) => set(e.target.value)} style={{ width: 28, height: 22, padding: 0, border: 0, background: "none", cursor: "pointer" }} />Any colour</label>
        <button type="button" data-ink-own="" onClick={() => setPartLook(`line:${status}`, { color: undefined })} style={{ marginLeft: "auto", height: 22, padding: "0 8px", borderRadius: 6, background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.25)", color: "inherit", cursor: "pointer" }}>Its own</button>
      </div>
    </div>, document.body);
}
