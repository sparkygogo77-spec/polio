"use client";
/**
 * 🔷 BOXEDIT: the box sizer, over every Builder page (mounted once in `AppShell`). Rules in `boxRules.ts`.
 *
 * Hold Alt and the box under the pointer is outlined with three handles: the right edge (width), the bottom edge
 * (height) and the corner (the box and its words together). A drag sizes it and keeps it at once, in this browser;
 * a double-click on a handle puts that box back. Parts on the site's board are not boxes here: they have their own
 * handles (`studio/board/NodeView.tsx`).
 */
import * as React from "react";
import { create } from "zustand";
import { SIZES_KEY, dragTo, namesOf, readSizes, sizeWords, sizesCss, type Handle, type Sized, type Sizes } from "./boxRules";

export const useBoxSizes = create<{ sizes: Sizes }>()(() => ({ sizes: {} }));

function keep(sizes: Sizes) {
  useBoxSizes.setState({ sizes });
  try { window.localStorage.setItem(SIZES_KEY, JSON.stringify(sizes)); } catch { /* kept for this visit only */ }
}
/** Sets one box's size (or puts it back with null); kept at once. */
export function sizeBox(selector: string, s: Sized | null) {
  const next = { ...useBoxSizes.getState().sizes };
  if (s) next[selector] = s; else delete next[selector];
  keep(next);
}
if (typeof window !== "undefined") (window as unknown as { __boxSizes?: unknown }).__boxSizes = { state: () => useBoxSizes.getState(), size: sizeBox };

const SKIP = "[data-box-sizer],[data-node-id],canvas,html,body";
/** The framed box under the pointer: the nearest thing with a border, a fill or a shadow, big enough to hold. */
function boxAt(x: number, y: number): HTMLElement | null {
  const vw = window.innerWidth, vh = window.innerHeight;
  for (const hit of document.elementsFromPoint(x, y)) {
    if (!(hit instanceof HTMLElement) || hit.closest("[data-box-sizer]")) continue;
    if (hit.closest("[data-node-id]")) return null;
    for (let el: HTMLElement | null = hit; el && el !== document.body; el = el.parentElement) {
      if (el.matches(SKIP)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 48 || r.height < 24) continue;
      if (r.width * r.height > vw * vh * 0.9) return null;
      const cs = getComputedStyle(el);
      if (cs.display === "inline" || cs.display === "contents") continue;
      const framed = parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0 || cs.boxShadow !== "none" || !/^(transparent|rgba\(\d+, \d+, \d+, 0\))$/.test(cs.backgroundColor) || cs.backgroundImage !== "none";
      if (framed) return el;
    }
    return null;
  }
  return null;
}

/** A selector that finds this box and no other, built from its own marks and its parents'. */
export function selectorFor(el: HTMLElement): string | null {
  const unique = (s: string) => { try { return document.querySelectorAll(s).length === 1 && document.querySelector(s) === el; } catch { return false; } };
  /* From the box up: at each step its own marks are tried with the path below them; else the step is its place. */
  const below: string[] = [];
  const join = (head: string) => [head, ...below].join(" > ");
  for (let cur: Element | null = el; cur && cur !== document.body; cur = cur.parentElement) {
    const names = namesOf(Array.from(cur.attributes, (a) => ({ name: a.name, value: a.value })));
    for (const n of names) { const s = join(n); if (unique(s)) return s; }
    const p = cur.parentElement;
    below.unshift(`${cur.tagName.toLowerCase()}${names[0] ?? ""}:nth-child(${p ? Array.prototype.indexOf.call(p.children, cur) + 1 : 1})`);
    if (below.join(" > ").length > 360) return null;
  }
  const full = ["body", ...below].join(" > ");
  return unique(full) ? full : null;
}

type Held = { el: HTMLElement; sel: string; r: DOMRect };
const MARK = "#31e3d2";

export function BoxSizer() {
  const sizes = useBoxSizes((s) => s.sizes);
  const [held, setHeld] = React.useState<Held | null>(null);
  const [said, setSaid] = React.useState("");
  const drag = React.useRef<{ handle: Handle; x: number; y: number; start: Sized; sel: string } | null>(null);
  const alt = React.useRef(false);
  const last = React.useRef({ x: -1, y: -1 });
  /* A second press on a handle within 400 ms is the double-click that puts the box back (the drag holds the pointer, so the page's own dblclick never comes). */
  const pressed = React.useRef(0);

  React.useEffect(() => {
    try { useBoxSizes.setState({ sizes: readSizes(window.localStorage.getItem(SIZES_KEY)) }); } catch { /* none kept */ }
    const onStorage = (e: StorageEvent) => { if (e.key === SIZES_KEY) useBoxSizes.setState({ sizes: readSizes(e.newValue) }); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const look = React.useCallback((x: number, y: number) => {
    if (drag.current) return;
    /* On a handle (they reach a little past the box) the box stays the one held. */
    if (alt.current && document.elementFromPoint(x, y)?.closest("[data-box-handle]")) return;
    const el = alt.current ? boxAt(x, y) : null;
    if (!el) { setHeld(null); return; }
    setHeld((h) => {
      if (h && h.el === el) return { ...h, r: el.getBoundingClientRect() };
      const sel = selectorFor(el);
      return sel ? { el, sel, r: el.getBoundingClientRect() } : null;
    });
  }, []);

  React.useEffect(() => {
    const move = (e: PointerEvent) => { last.current = { x: e.clientX, y: e.clientY }; alt.current = e.altKey || !!drag.current; look(e.clientX, e.clientY); };
    const down = (e: KeyboardEvent) => { if (e.key === "Alt") { e.preventDefault(); alt.current = true; look(last.current.x, last.current.y); } };
    const up = (e: KeyboardEvent) => { if (e.key === "Alt") { e.preventDefault(); alt.current = false; if (!drag.current) setHeld(null); } };
    const off = () => { alt.current = false; if (!drag.current) setHeld(null); };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", off);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("keydown", down, true); window.removeEventListener("keyup", up, true); window.removeEventListener("blur", off); };
  }, [look]);

  const grab = (handle: Handle) => (e: React.PointerEvent) => {
    if (!held || e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const now = performance.now();
    if (now - pressed.current < 400) { pressed.current = 0; back(); return; }
    pressed.current = now;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const kept = useBoxSizes.getState().sizes[held.sel];
    drag.current = { handle, x: e.clientX, y: e.clientY, sel: held.sel, start: { w: held.r.width, h: held.r.height, f: kept?.f ?? 1, ...(kept?.clip ? { clip: true } : {}) } };
  };
  const pull = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const next = dragTo(d.start, d.handle, e.clientX - d.x, e.clientY - d.y);
    useBoxSizes.setState({ sizes: { ...useBoxSizes.getState().sizes, [d.sel]: next } });
    setSaid(sizeWords(next));
    setHeld((h) => (h ? { ...h, r: h.el.getBoundingClientRect() } : h));
  };
  const drop = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    keep(useBoxSizes.getState().sizes);
    const s = useBoxSizes.getState().sizes[d.sel];
    setSaid(s ? `Kept · ${sizeWords(s)}` : "Kept");
    if (!alt.current) setHeld(null);
  };
  const back = () => { if (!held) return; sizeBox(held.sel, null); setSaid("Back as it was"); requestAnimationFrame(() => setHeld((h) => (h ? { ...h, r: h.el.getBoundingClientRect() } : h))); };

  React.useEffect(() => { if (!held) setSaid(""); }, [held]);

  const css = React.useMemo(() => sizesCss(sizes), [sizes]);
  const r = held?.r;
  const knob = (handle: Handle, style: React.CSSProperties, cursor: string, title: string) => (
    <span data-box-handle={handle} title={title} onPointerDown={grab(handle)} onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop}
      style={{ position: "absolute", pointerEvents: "auto", cursor, background: MARK, border: "1.5px solid #0b0a14", borderRadius: 3, boxShadow: `0 0 8px ${MARK}aa`, touchAction: "none", ...style }} />
  );
  return (
    <>
      <style data-box-sizes={Object.keys(sizes).length} dangerouslySetInnerHTML={{ __html: css }} />
      {r ? (
        <div data-box-sizer="" data-box-sizer-for={held!.sel} style={{ position: "fixed", left: r.left, top: r.top, width: r.width, height: r.height, zIndex: 2147483000, pointerEvents: "none", outline: `2px dashed ${MARK}`, outlineOffset: 1, borderRadius: 4 }}>
          {knob("e", { right: -5, top: "50%", width: 8, height: 28, marginTop: -14 }, "ew-resize", "Drag: the box's width. Double-click: back as it was")}
          {knob("s", { bottom: -5, left: "50%", width: 28, height: 8, marginLeft: -14 }, "ns-resize", "Drag: the box's height. Double-click: back as it was")}
          {knob("se", { right: -7, bottom: -7, width: 14, height: 14, borderRadius: 4 }, "nwse-resize", "Drag: the box and its words together. Double-click: back as it was")}
          <span data-box-said="" style={{ position: "absolute", left: 0, top: r.top > 24 ? -22 : r.height + 6, whiteSpace: "nowrap", padding: "1px 7px", borderRadius: 999, background: "rgba(8,6,18,.92)", border: `1px solid ${MARK}`, color: "#f6f1ff", font: "600 11px Inter, system-ui, sans-serif" }}>
            {said || `${sizes[held!.sel] ? sizeWords(sizes[held!.sel]!) : `${Math.round(r.width)}×${Math.round(r.height)}`} · edge: box · corner: box and words`}
          </span>
        </div>
      ) : null}
    </>
  );
}
