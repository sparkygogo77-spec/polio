"use client";
/**
 * 🔲 DRAWBOX: the layer. Press where the thing should live and drag out: a box grows from that centre. Press inside a
 * box to draw a box in it (boxes on boxes, on a grid). Only the picked box shows its controls: a one-line prompt,
 * attempts (1 to 6), its colour, a round handle (square to circle), a move grip, a size corner and ×. The others fold
 * to their one line. Off, the boxes stay faint over the page (a draft) until sent or deleted.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { boxAt, familyOf, fromCentre, MAX_BOXES, MAX_ITER, moveBy, ordered, radiusOf, roundFrom, sizeTo, type DBox } from "./boxes";
import { addBox, clearBoxes, closeDrawbox, patchBox, select, setBoxes, toggleDrawbox, useDrawbox } from "./store";
import { lookAt, sendBoxes, underOf } from "./send";

const GOLD = "#ffcf4a";
const PANEL = "rgba(10,6,18,.95)";
const LINE = "rgba(255,255,255,.16)";
const MONO = "ui-monospace, monospace";

type Drag =
  | { kind: "draw"; c: [number, number]; parent: DBox | null; id: number | null }
  | { kind: "move"; id: number; start: [number, number]; from: { x: number; y: number } }
  | { kind: "size"; id: number }
  | { kind: "round"; id: number };

const fillOf = (c: string, a: number) => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return c; const p = m[1]!.split(/[,/ ]+/).filter(Boolean); return `rgba(${p[0]},${p[1]},${p[2]},${a})`; };
const hexOf = (c: string) => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return /^#[0-9a-f]{6}$/i.test(c) ? c : "#201830"; return `#${m[1]!.split(/[,/ ]+/).filter(Boolean).slice(0, 3).map((v) => Math.round(Number(v)).toString(16).padStart(2, "0")).join("")}`; };

export function DrawboxLayer() {
  const { on, boxes, selected, said } = useDrawbox();
  const [mounted, setMounted] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const drag = React.useRef<Drag | null>(null);
  React.useEffect(() => setMounted(true), []);

  /* Escape leaves the tool; Delete removes the picked box (not while typing in it). */
  React.useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest?.("input, textarea");
      if (e.key === "Escape") { e.preventDefault(); if (typing) (typing as HTMLElement).blur(); else closeDrawbox(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && !typing && useDrawbox.getState().selected !== null) {
        const id = useDrawbox.getState().selected!;
        setBoxes((bs) => { const fam = familyOf(bs, id); return bs.filter((b) => !fam.includes(b.id)); }); select(null);
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [on]);

  const onMove = React.useCallback((e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p: [number, number] = [e.clientX, e.clientY];
    const bs = useDrawbox.getState().boxes;
    if (d.kind === "draw") {
      if (d.id === null) {
        if (Math.hypot(p[0] - d.c[0], p[1] - d.c[1]) < 6 || bs.length >= MAX_BOXES) return;
        const look = d.parent ? { ...d.parent.look } : lookAt(d.c[0], d.c[1]);
        d.id = addBox({ parent: d.parent?.id ?? null, ...fromCentre(d.c, p, d.parent), round: d.parent ? 0.25 : 0.12, prompt: "", iterations: 3, look, custom: d.parent?.custom ?? false, under: underOf(d.c[0], d.c[1]) });
      } else patchBox(d.id, fromCentre(d.c, p, d.parent));
    } else if (d.kind === "move") setBoxes((all) => moveBy(all, d.id, d.from, p[0] - d.start[0], p[1] - d.start[1]));
    else if (d.kind === "size") setBoxes((all) => sizeTo(all, d.id, p));
    else if (d.kind === "round") {
      const b = bs.find((x) => x.id === d.id);
      if (b) patchBox(b.id, { round: roundFrom(b, Math.max(b.x + b.w - p[0], p[1] - b.y)) });
    }
  }, []);
  const onUp = React.useCallback(() => {
    const d = drag.current;
    drag.current = null;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    if (d?.kind === "draw" && d.id === null) select(d.parent?.id ?? null);
  }, [onMove]);
  const begin = (d: Drag) => {
    drag.current = d;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };
  React.useEffect(() => () => { window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); }, [onMove, onUp]);

  const down = (e: React.PointerEvent) => {
    if (!on || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("[data-drawbox-control]")) return;
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur?.();
    const c: [number, number] = [e.clientX, e.clientY];
    begin({ kind: "draw", c, parent: boxAt(useDrawbox.getState().boxes, c), id: null });
  };
  const grip = (kind: "move" | "size" | "round", b: DBox) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    select(b.id);
    begin(kind === "move" ? { kind, id: b.id, start: [e.clientX, e.clientY], from: { x: b.x, y: b.y } } : { kind, id: b.id });
  };

  const send = async () => {
    if (!boxes.length || busy) return;
    setBusy(true);
    const r = await sendBoxes(boxes);
    setBusy(false);
    if (r) useDrawbox.setState({ said: r });
    else { clearBoxes(); useDrawbox.setState({ said: "Sent: the coordinator has the boxes and the picture.", on: false }); }
  };

  if (!mounted || (!on && !boxes.length)) return null;
  const list = ordered(boxes);
  const nOf = new Map(list.map((b, i) => [b.id, i + 1]));
  const sel = boxes.find((b) => b.id === selected) ?? null;
  const vw = typeof window === "undefined" ? 1200 : window.innerWidth, vh = typeof window === "undefined" ? 800 : window.innerHeight;

  return createPortal(
    <div data-drawbox-layer={on ? "on" : "draft"} onPointerDown={down}
      style={{ position: "fixed", inset: 0, zIndex: 95, pointerEvents: on ? "auto" : "none", cursor: on ? "crosshair" : undefined, touchAction: "none", userSelect: "none" }}>
      {list.map((b) => {
        const n = nOf.get(b.id)!, picked = on && b.id === selected;
        return (
          <div key={b.id} data-drawbox-box={n} data-drawbox-parent={b.parent === null ? "" : nOf.get(b.parent)} data-drawbox-round={b.round}
            style={{ position: "absolute", left: b.x, top: b.y, width: b.w, height: b.h, borderRadius: radiusOf(b), background: fillOf(b.look.fill, on ? 0.62 : 0.32),
              border: `1px ${picked ? "solid" : "dashed"} ${picked ? GOLD : b.look.edge}`, boxShadow: picked ? `0 0 0 1px ${GOLD}55, 0 0 14px ${GOLD}33` : `0 0 10px ${fillOf(b.look.edge, 0.25)}`,
              color: b.look.ink, opacity: on ? 1 : 0.7, overflow: "visible" }}>
            {/* Folded: its number and its prompt on one line. */}
            <div style={{ position: "absolute", left: 6, top: 3, right: 6, font: `700 10.5px ${MONO}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", pointerEvents: "none", color: GOLD }}>
              {n}<span style={{ color: b.look.ink, fontWeight: 500 }}>{b.prompt.trim() ? ` ${b.prompt.trim()}` : ""}</span>{b.iterations > 1 ? <span style={{ opacity: 0.7 }}> ×{b.iterations}</span> : null}
            </div>
            {picked ? (
              <>
                <span data-drawbox-control="" data-drawbox-move="" title="Move (with what is inside)" onPointerDown={grip("move", b)}
                  style={{ position: "absolute", left: -7, top: -7, width: 14, height: 14, borderRadius: 4, background: GOLD, cursor: "move", boxShadow: "0 0 0 2px #0c0818" }} />
                <span data-drawbox-control="" data-drawbox-round-handle="" title="Drag in to round the corners, all the way to a circle" onPointerDown={grip("round", b)}
                  style={{ position: "absolute", left: b.w - 7 - Math.round(radiusOf(b) * 0.6), top: -7 + Math.round(radiusOf(b) * 0.6), width: 14, height: 14, borderRadius: 7, background: "#0c0818", border: `2px solid ${GOLD}`, cursor: "nesw-resize" }} />
                <span data-drawbox-control="" data-drawbox-size="" title="Drag to size" onPointerDown={grip("size", b)}
                  style={{ position: "absolute", right: -7, bottom: -7, width: 14, height: 14, borderRadius: 3, background: GOLD, cursor: "nwse-resize", boxShadow: "0 0 0 2px #0c0818" }} />
              </>
            ) : null}
          </div>
        );
      })}
      {on && sel ? <Controls b={sel} n={nOf.get(sel.id)!} vw={vw} vh={vh} /> : null}
      <Bar on={on} count={boxes.length} busy={busy} said={said} send={send} vw={vw} />
    </div>,
    document.body,
  );
}

/** The picked box's controls, just under it (above it near the bottom): prompt, attempts, colour, delete. */
function Controls({ b, n, vw, vh }: { b: DBox; n: number; vw: number; vh: number }) {
  const width = Math.max(240, Math.min(380, b.w));
  const left = Math.max(6, Math.min(vw - width - 6, b.x));
  const top = b.y + b.h + 44 > vh - 50 ? Math.max(6, b.y - 40) : b.y + b.h + 8;
  const input = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { input.current?.focus(); }, [b.id]);
  const step = (d: number) => patchBox(b.id, { iterations: Math.max(1, Math.min(MAX_ITER, b.iterations + d)) });
  return (
    <div data-drawbox-control="" data-drawbox-controls={n} onPointerDown={(e) => e.stopPropagation()}
      style={{ position: "absolute", left, top, width, display: "flex", alignItems: "center", gap: 4, padding: "3px 4px", borderRadius: 8, background: PANEL, border: `1px solid ${LINE}`, boxShadow: `0 0 12px ${GOLD}22`, font: `11px ${MONO}`, color: "#f6f1ff", cursor: "default" }}>
      <b style={{ color: GOLD, padding: "0 2px" }}>{n}</b>
      <input ref={input} data-drawbox-prompt="" value={b.prompt} placeholder={b.parent === null ? "What lives here: icon or interface, how it moves" : "This part: what it is"}
        onChange={(e) => patchBox(b.id, { prompt: e.target.value })} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter" || e.key === "Escape") (e.target as HTMLInputElement).blur(); }}
        style={{ flex: 1, minWidth: 0, background: "transparent", border: "none", outline: "none", color: "#fff", font: `12px ${MONO}` }} />
      <span title="Attempts: how many versions to make (1 to 6)" style={{ display: "flex", alignItems: "center", gap: 1, border: `1px solid ${LINE}`, borderRadius: 6 }}>
        <button type="button" data-drawbox-less="" aria-label="Fewer attempts" onClick={() => step(-1)} style={btn}>−</button>
        <span data-drawbox-iterations={b.iterations} style={{ minWidth: 16, textAlign: "center" }}>×{b.iterations}</span>
        <button type="button" data-drawbox-more="" aria-label="More attempts" onClick={() => step(1)} style={btn}>+</button>
      </span>
      <label title="Its colour (it takes the panel's colour until you pick one)" style={{ width: 16, height: 16, borderRadius: 4, background: b.look.fill, border: `1px solid ${LINE}`, position: "relative", cursor: "pointer", flex: "none" }}>
        <input type="color" data-drawbox-colour="" value={hexOf(b.look.fill)} onChange={(e) => patchBox(b.id, { look: { ...b.look, fill: e.target.value }, custom: true })}
          style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} />
      </label>
      <button type="button" data-drawbox-delete="" aria-label="Delete this box" title="Delete this box (and the boxes in it)" onClick={() => { setBoxes((bs) => { const fam = familyOf(bs, b.id); return bs.filter((x) => !fam.includes(x.id)); }); select(null); }} style={{ ...btn, color: "#ff8a8a" }}>×</button>
    </div>
  );
}
const btn: React.CSSProperties = { background: "transparent", border: "none", color: "inherit", font: `700 12px ${MONO}`, padding: "0 4px", cursor: "pointer" };

/** One small bar while drawing, or while a draft waits: how many boxes, Send, Clear, and draw on/off. */
function Bar({ on, count, busy, said, send, vw }: { on: boolean; count: number; busy: boolean; said: string; send: () => void; vw: number }) {
  return (
    <div data-drawbox-control="" data-drawbox-bar={count} onPointerDown={(e) => e.stopPropagation()}
      style={{ position: "absolute", left: Math.max(6, vw / 2 - 170), bottom: 14, width: 340, display: "flex", alignItems: "center", gap: 6, padding: "4px 6px", borderRadius: 10, background: PANEL, border: `1px solid ${LINE}`, boxShadow: `0 0 14px ${GOLD}22`, color: "#f6f1ff", font: `11px ${MONO}`, pointerEvents: "auto", cursor: "default" }}>
      <span style={{ color: GOLD, fontWeight: 700 }}>🔲 {count}</span>
      <span data-drawbox-said="" style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", opacity: 0.8 }} title={said}>
        {said || (count ? (on ? "Press inside a box to draw a part in it" : "Draft boxes") : "Press where it lives, drag out")}
      </span>
      <button type="button" data-drawbox-send="" disabled={!count || busy} onClick={send} title="Send every box, its words and a picture to the coordinator"
        style={{ ...btn, background: count ? GOLD : "transparent", color: count ? "#1a1200" : "#888", borderRadius: 6, padding: "2px 8px" }}>{busy ? "…" : "Send"}</button>
      {count ? <button type="button" data-drawbox-clear="" onClick={clearBoxes} title="Delete every box" style={btn}>Clear</button> : null}
      <button type="button" data-drawbox-toggle="" onClick={toggleDrawbox} title={on ? "Stop drawing (the boxes stay)" : "Draw more boxes"} style={btn}>{on ? "Done" : "Draw"}</button>
    </div>
  );
}
