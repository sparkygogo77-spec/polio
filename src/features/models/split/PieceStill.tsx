"use client";
/**
 * 🔭 MODELFOCUS part 2: an Interface's piece as a still, for a column beside another. Only one build is live on the
 * board at a time, so a piece in a column is drawn from its build's saved document: its screen pictures and its
 * sections' boxes, cut to the piece's own box and fitted to the column. Nothing in it can be moved; a press on the
 * piece's name in the dropdown takes it back to the board, where it can.
 */
import * as React from "react";
import { docOfStored, useBuilds } from "@/features/builds/store";
import { useStudio, type StudioNode } from "@/features/studio/board/store";
import { usePicture, type Picture } from "@/features/studio/pictures/pictures";
import type { Column } from "../float/store";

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

function Pic({ pic, style }: { pic: Picture; style: React.CSSProperties }) {
  const { src } = usePicture(pic);
  return src ? <img src={src} alt={pic.alt ?? ""} draggable={false} className="absolute select-none" style={{ ...style, objectFit: "fill" }} /> : null;
}

export function PieceStill({ col }: { col: Extract<Column, { kind: "piece" }> }) {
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
  const got = nodes ? partsIn(nodes, col.piece) : null;
  const pad = 12;
  const k = got && room.w ? Math.min((room.w - pad * 2) / got.box.w, (room.h - pad * 2) / got.box.h) : 0;
  const w = got ? got.box.w * k : 0, h = got ? got.box.h * k : 0;
  return (
    <div ref={host} data-piece-still={col.piece} data-build={col.build} className="absolute inset-0">
      {nodes && !got ? <p className="m-0 p-3 text-[12px] text-white/60">This piece is no longer in its build.</p> : null}
      {got && k > 0 ? (
        <div data-piece-still-frame="" className="absolute overflow-hidden" style={{ left: (room.w - w) / 2, top: (room.h - h) / 2, width: w, height: h, borderRadius: 4 }}>
          {got.parts.map((p) => {
            const style: React.CSSProperties = { left: (p.x - got.box.x) * k, top: (p.y - got.box.y) * k, width: p.w * k, height: p.h * k };
            if (p.picture) return <Pic key={p.id} pic={p.picture} style={style} />;
            if (p.id === col.piece) return null;
            return (
              <div key={p.id} data-piece-still-part={p.id} className="absolute" style={{ ...style, border: "1px solid rgba(169,139,255,.55)", borderRadius: 3 }}>
                {p.w * k > 60 && p.h * k > 16 ? <span className="absolute left-1 top-0.5 truncate text-[10px] text-white/75" style={{ maxWidth: "calc(100% - 8px)" }}>{p.label}</span> : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
