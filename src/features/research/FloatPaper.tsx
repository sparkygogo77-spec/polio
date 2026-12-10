"use client";
import * as React from "react";
import { openPage, WorkspacePageContext } from "@/core/shell/workspacePages";
import { useFloat, type Dock } from "./float";
import { ReportPage } from "./ReportPage";
import { Styles } from "./parts";

const DOCKS: { id: Dock; name: string }[] = [{ id: "left", name: "Left" }, { id: "free", name: "Free" }, { id: "right", name: "Right" }];

export function FloatPaper({ path }: { path: string }) {
  const { x, y, w, h, dock } = useFloat();
  const box = React.useRef<HTMLElement>(null);
  const id = path.split("/").pop()!;
  /* ♊ NEONFIX: the drag's window listeners are taken off on pointerup, on pointercancel and when the paper closes
     mid-drag (`dragOff`); a paper with no positioned parent (hidden, or not laid out yet) is not dragged. */
  const dragOff = React.useRef<(() => void) | null>(null);
  React.useEffect(() => () => dragOff.current?.(), []);
  const drag = (e: React.PointerEvent) => {
    if ((e.target as Element).closest("button")) return;
    const el = box.current;
    const room = el?.offsetParent;
    if (!el || !(room instanceof HTMLElement)) return;
    dragOff.current?.();
    const from = { px: e.clientX, py: e.clientY, x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
    const move = (m: PointerEvent) => useFloat.setState({
      dock: "free", w: from.w, h: Math.min(from.h, 640),
      x: Math.max(0, Math.min(room.clientWidth - 80, from.x + m.clientX - from.px)),
      y: Math.max(0, Math.min(room.clientHeight - 40, from.y + m.clientY - from.py)),
    });
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); dragOff.current = null; };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    dragOff.current = up;
  };
  /* The corner is the browser's own resize grip; what it left is kept. */
  const keepSize = () => {
    const el = box.current;
    if (el && dock === "free" && (el.offsetWidth !== w || el.offsetHeight !== h)) useFloat.setState({ w: el.offsetWidth, h: el.offsetHeight });
  };
  const place: React.CSSProperties = dock === "free"
    ? { left: x, top: y, width: w, height: h, maxWidth: "100%", maxHeight: "calc(100% - var(--console-h, 0px))", resize: "both" }
    : { [dock]: 8, top: 44, bottom: "calc(var(--console-h, 0px) + 8px)", width: "min(520px, 48%)" };
  return (
    <section ref={box} data-float-paper={id} data-dock={dock} aria-label="Floating report" onPointerUp={keepSize} className="rs-page rs-float" style={{ position: "absolute", zIndex: 47, ...place }}>
      <Styles />
      <div data-float-head="" onPointerDown={drag} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 8px", cursor: "move", touchAction: "none", borderBottom: "1px solid var(--border)", flex: "none" }}>
        <span style={{ fontSize: 12, color: "var(--fg-muted)", flex: 1 }}>⠿ Report</span>
        {DOCKS.map((d) => <button key={d.id} className="rs-btn" data-dock-to={d.id} aria-pressed={dock === d.id} onClick={() => useFloat.setState({ dock: d.id })}>{d.name}</button>)}
        <button className="rs-btn" data-float-tab="" onClick={() => { useFloat.setState({ path: null }); openPage(path); }}>Open as tab</button>
        <button className="rs-btn" data-float-close="" aria-label="Close the floating report" onClick={() => useFloat.setState({ path: null })}>×</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
        <WorkspacePageContext.Provider value={null}><ReportPage path={path} params={{ id }} /></WorkspacePageContext.Provider>
      </div>
    </section>
  );
}
