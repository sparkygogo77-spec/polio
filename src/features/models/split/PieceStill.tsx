"use client";
/**
 * 🔭 MODELFOCUS part 2: an Interface's piece as a still, for a column beside another. Only one build is live on the
 * board at a time, so a piece in a column is drawn from its build's saved document: its screen pictures, cut to the
 * piece's own box and fitted to the column.
 *
 * 🔭 SIDEBYSIDE (J, 28 Nov 2026: "the whole everything is selected and i cant back out of it, cluttered as hell"): it
 * opens as it is, pictures only. A section's outline and name show only under the pointer or once pressed; Escape or
 * a press on nothing lets go (`picked.ts`). The wheel zooms it at the pointer, a drag pans it, a double-click fits it.
 */
import * as React from "react";
import { docOfStored, useBuilds } from "@/features/builds/store";
import { useStudio, type StudioNode } from "@/features/studio/board/store";
import { usePicture, type Picture } from "@/features/studio/pictures/pictures";
import type { Column } from "../float/store";
import { pick, usePicked } from "./picked";

type Part = StudioNode & { picture?: Picture | null };
type Box = { x: number; y: number; w: number; h: number };

/** The parts drawn in a piece: on its page, overlapping its box, in the document's order (pictures under boxes). */
export function partsIn(nodes: readonly Part[], piece: string): { box: Box; parts: Part[] } | null {
  const n = nodes.find((x) => x.id === piece);
  if (!n) return null;
  const box = { x: n.x, y: n.y, w: Math.max(1, n.w), h: Math.max(1, n.h) };
  const parts = nodes.filter((p) => p.pageId === n.pageId && p.w > 0 && p.h > 0 && p.x < box.x + box.w && box.x < p.x + p.w && p.y < box.y + box.h && box.y < p.y + p.h);
  return { box, parts };
}

/** Zoom kept between a fit and 12 times it. */
export const zoomClamp = (z: number) => Math.min(12, Math.max(1, z));

function Pic({ pic, style }: { pic: Picture; style: React.CSSProperties }) {
  const { src } = usePicture(pic);
  return src ? <img src={src} alt={pic.alt ?? ""} draggable={false} className="pointer-events-none absolute select-none" style={{ ...style, objectFit: "fill" }} /> : null;
}

export function PieceStill({ col, colKey }: { col: Extract<Column, { kind: "piece" }>; colKey: string }) {
  const active = useBuilds((s) => s.activeId === col.build);
  const live = useStudio((s) => (active ? s.nodes : null));
  const [stored, setStored] = React.useState<Part[] | null>(null);
  React.useEffect(() => {
    if (active) return;
    let gone = false;
    void docOfStored(col.build).then((d) => { if (!gone) setStored(((d as { nodes?: Part[] } | null)?.nodes ?? []) as Part[]); });
    return () => { gone = true; };
  }, [active, col.build]);
  const nodes = (active ? live : stored) as Part[] | null;
  const host = React.useRef<HTMLDivElement>(null);
  const [room, setRoom] = React.useState({ w: 0, h: 0 });
  React.useEffect(() => {
    const el = host.current;
    if (!el) return;
    const read = () => setRoom({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  /* J's own view of it: zoom (times the fit) and pan (pixels), kept until he double-clicks. */
  const [view, setView] = React.useState({ z: 1, x: 0, y: 0 });
  const [hover, setHover] = React.useState<string | null>(null);
  const picked = usePicked((s) => (s.col === colKey ? s.part : null));

  const got = nodes ? partsIn(nodes, col.piece) : null;
  const pad = 12;
  const fit = got && room.w ? Math.min((room.w - pad * 2) / got.box.w, (room.h - pad * 2) / got.box.h) : 0;
  const k = fit * view.z;
  const w = got ? got.box.w * k : 0, h = got ? got.box.h * k : 0;
  const left = (room.w - (got?.box.w ?? 0) * fit) / 2 + view.x, top = (room.h - (got?.box.h ?? 0) * fit) / 2 + view.y;

  React.useEffect(() => {
    const el = host.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const r = el.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top;
      setView((v) => {
        const z = zoomClamp(v.z * (e.deltaY > 0 ? 1 / 1.15 : 1.15));
        if (z === v.z) return v;
        /* The point under the pointer stays under it. */
        const baseL = left - v.x, baseT = top - v.y;
        const ux = (px - (baseL + v.x)) / v.z, uy = (py - (baseT + v.y)) / v.z;
        return { z, x: px - baseL - ux * z, y: py - baseT - uy * z };
      });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [left, top]);

  const drag = React.useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null);
  const down = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x: view.x, y: view.y, moved: false };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.px, dy = e.clientY - d.py;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    setView((v) => ({ ...v, x: d.x + dx, y: d.y + dy }));
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved) return;
    /* A press, not a drag: the section under it is picked, or nothing (a press on nothing lets go). */
    /* The column holds the pointer while pressed, so the release is told to it: look at what is under the pointer. */
    const at = document.elementFromPoint(e.clientX, e.clientY);
    const under = host.current?.contains(at) ? at?.closest?.("[data-piece-still-part]")?.getAttribute("data-piece-still-part") ?? null : null;
    pick(under ? colKey : null, under);
  };

  const shown = (id: string) => id === hover || id === picked;
  return (
    <div ref={host} data-piece-still={col.piece} data-build={col.build} data-zoom={view.z.toFixed(2)} className="absolute inset-0 overflow-hidden"
      style={{ cursor: drag.current?.moved ? "grabbing" : "grab", touchAction: "none" }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; }} onPointerLeave={() => setHover(null)}
      onDoubleClick={() => setView({ z: 1, x: 0, y: 0 })}>
      {nodes && !got ? <p className="m-0 p-3 text-[12px] text-white/60">This piece is no longer in its build.</p> : null}
      {got && k > 0 ? (
        <div data-piece-still-frame="" className="absolute" style={{ left, top, width: w, height: h, borderRadius: 4, overflow: "hidden" }}>
          {got.parts.map((p) => {
            const style: React.CSSProperties = { left: (p.x - got.box.x) * k, top: (p.y - got.box.y) * k, width: p.w * k, height: p.h * k };
            if (p.picture) return <Pic key={p.id} pic={p.picture} style={style} />;
            if (p.id === col.piece) return null;
            const on = shown(p.id);
            /* A section is there to be found, not shown: nothing drawn until the pointer is on it or it is pressed. */
            return (
              <div key={p.id} data-piece-still-part={p.id} data-picked={p.id === picked ? "" : undefined} className="absolute"
                style={{ ...style, border: on ? `1px solid ${p.id === picked ? "rgba(255,180,84,.9)" : "rgba(169,139,255,.7)"}` : "1px solid transparent", borderRadius: 3 }}
                onPointerEnter={() => setHover(p.id)} onPointerLeave={() => setHover((h0) => (h0 === p.id ? null : h0))}>
                {on && p.w * k > 60 && p.h * k > 16 ? <span data-piece-still-label="" className="absolute left-1 top-0.5 truncate rounded px-1 text-[10px] text-white/90" style={{ maxWidth: "calc(100% - 8px)", background: "rgba(8,6,18,.75)" }}>{p.label}</span> : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
