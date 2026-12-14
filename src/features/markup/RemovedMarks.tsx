"use client";
/**
 * 🖍 MARKNOTES (J, 13 Dec 2026: "wheni remove something it doesnt come up as being removed on the actual thing anymore"):
 * every part J marked for removal is greyed and crossed on the part itself, wherever it is now, with Mark up open or shut,
 * until it is sent or dropped. The cross was drawn once at the spot the part had when marked, and only while Mark up was
 * open, so a part that moves, opens on a hover or stands in the 3D scene lost it.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { useKept } from "./kept";
import { useMarkup } from "./store";
import type { RemoveEdit } from "./edits";

const RED = "#ff4d4d";
/* The very element, and the way back to it when the page draws it anew. */
const seen = new Map<number, { el: WeakRef<Element>; path: string }>();

/** A path the same part answers to when it is drawn again: its own data marks, else its place under the nearest part that has some. */
export function pathOf(el: Element): string {
  const own = (e: Element) => {
    const id = e.getAttribute("data-node-id");
    if (id) return `[data-node-id="${CSS.escape(id)}"]`;
    const marks = [...e.attributes].filter((a) => a.name.startsWith("data-") && a.value.length < 60 && !/hover|state|active|open|frozen/.test(a.name));
    return marks.length ? e.tagName.toLowerCase() + marks.slice(0, 3).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join("") : "";
  };
  const steps: string[] = [];
  for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
    const q = own(e), at = e.parentElement ? [...e.parentElement.children].indexOf(e) + 1 : 1;
    steps.unshift(q || `${e.tagName.toLowerCase()}:nth-child(${at})`);
    const path = steps.join(" > ");
    if (q && document.querySelectorAll(path).length === 1) return path;
  }
  return steps.join(" > ");
}
export function rememberRemoved(id: number, el: Element) { seen.set(id, { el: new WeakRef(el), path: pathOf(el) }); }

function partNow(e: RemoveEdit): Element | null {
  const was = seen.get(e.id), el = was?.el.deref();
  if (el?.isConnected) return el;
  const q = was?.path ?? (e.target.nodeId ? `[data-node-id="${CSS.escape(e.target.nodeId)}"]` : "");
  if (!q) return null;
  let next: Element | null = null;
  try { next = document.querySelector(q); } catch { return null; }
  if (next && was) was.el = new WeakRef(next);
  return next;
}

export function RemovedMarks() {
  const edits = useKept((s) => s.edits);
  const marking = useMarkup((s) => s.on);
  const gone = React.useMemo(() => edits.filter((e): e is RemoveEdit => e.kind === "remove"), [edits]);
  const svgs = React.useRef(new Map<number, SVGSVGElement>());
  React.useEffect(() => {
    if (!gone.length) return;
    let raf = 0;
    const follow = () => {
      raf = requestAnimationFrame(follow);
      for (const e of gone) {
        const svg = svgs.current.get(e.id);
        if (!svg) continue;
        const el = partNow(e), r = el?.getBoundingClientRect();
        /* Not on the page now (its menu is shut): on its last spot while marking, else nothing to cross. */
        const b = r && r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : marking && !el ? e.box : null;
        const to = b ? `${b.x}|${b.y}|${b.w}|${b.h}` : "";
        if (svg.dataset.at === to) continue;
        svg.dataset.at = to;
        svg.style.display = b ? "block" : "none";
        if (b) { svg.style.left = `${b.x}px`; svg.style.top = `${b.y}px`; svg.style.width = `${b.w}px`; svg.style.height = `${b.h}px`; }
      }
    };
    follow();
    return () => cancelAnimationFrame(raf);
  }, [gone, marking]);
  if (!gone.length || typeof document === "undefined") return null;
  return createPortal(
    <>
      {gone.map((e) => (
        <svg key={e.id} ref={(s) => { if (s) svgs.current.set(e.id, s); else svgs.current.delete(e.id); }} data-markup-removed={edits.indexOf(e) + 1} data-markup-ui="" aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none"
          style={{ position: "fixed", display: "none", zIndex: 89, pointerEvents: "none", background: "rgba(40,40,48,.62)", outline: `2px solid ${RED}` }}>
          <path d="M0 0L100 100M100 0L0 100" stroke={RED} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
        </svg>
      ))}
    </>,
    document.body,
  );
}
