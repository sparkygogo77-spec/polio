"use client";
/**
 * 🕹 CONSOLE Part 2 (J, 28 Nov 2026: "I need a way to kind of create this box before it is placed here on the surface
 * of the board or as a completely new creation I can start dragging relevant pieces into immediately").
 *
 * NEW CONSOLES. New console opens an empty box floating over the Builder, in the console's own material. J drags
 * pieces into it at once (tool keys, the tool settings, Mark up, a graph: from the console along the bottom, from the
 * graphs over it, or from another box), moves it by its head, stretches it by its corner, and places it:
 * - Along the bottom: it becomes the console there (`ControlConsole.tsx` draws its pieces), until it is lifted off;
 * - On the board: it stands on the board's surface and scrolls with the board;
 * - Or it stays floating, a creation of its own.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { GripHorizontal, Pin, PinOff, PanelBottom, X } from "lucide-react";
import { play } from "@/core/audio/engine";
import { moveBox, placeBox, putPiece, removeBox, takePiece, useConsole, type ConsoleBox } from "./store";
import { Piece, pieceName, useMaterial } from "./pieces";
import { carriesPiece, pieceOf } from "./drag";

const pane = () => document.querySelector<HTMLElement>("[data-studio-pane]");

function Box({ box, onBoard }: { box: ConsoleBox; onBoard: boolean }) {
  const m = useMaterial();
  const [over, setOver] = React.useState(false);
  /* Its head moves it; its corner stretches it. */
  const drag = (e: React.PointerEvent, kind: "move" | "size") => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY, b0 = { ...box };
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (kind === "move") moveBox(box.id, { x: Math.round(b0.x + dx), y: Math.max(onBoard ? 0 : 40, Math.round(b0.y + dy)) });
      else moveBox(box.id, { w: Math.max(220, Math.round(b0.w + dx)), h: Math.max(110, Math.round(b0.h + dy)) });
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  /* On the board, its place is in the board's own coordinates, so it scrolls with the page. */
  const pinTo = (where: "board" | "free") => {
    play("tap");
    const p = pane(); if (!p) return;
    const r = p.getBoundingClientRect();
    placeBox(box.id, where, where === "board"
      ? { x: Math.round(box.x - r.left + p.scrollLeft), y: Math.round(box.y - r.top + p.scrollTop) }
      : { x: Math.round(box.x + r.left - p.scrollLeft), y: Math.round(box.y + r.top - p.scrollTop) });
  };
  const key = "tactile inline-flex size-6 items-center justify-center rounded-md border border-white/15 bg-black/35 [&_svg]:size-3.5";
  return (
    <section
      data-console-box={box.id}
      data-console-box-place={box.place}
      aria-label={box.name}
      className={onBoard ? "absolute z-20 flex flex-col overflow-hidden rounded-lg text-white" : "fixed z-40 flex flex-col overflow-hidden rounded-lg text-white"}
      style={{ left: box.x, top: box.y, width: box.w, height: box.h, border: `1px solid ${over ? m.lit : m.edge}`, ...m.face, boxShadow: `${m.face.boxShadow}, 0 8px 24px rgba(0,0,0,.55)${over ? `, 0 0 14px ${m.lit}` : ""}` }}
      onDragOver={(e) => { if (carriesPiece(e)) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { setOver(false); const p = pieceOf(e); if (p) { e.preventDefault(); play("tap"); putPiece(box.id, p); } }}
    >
      <header data-console-box-head="" onPointerDown={(e) => drag(e, "move")} className="flex h-8 shrink-0 cursor-grab items-center gap-1.5 px-2" style={{ borderBottom: `1px solid ${m.edge}55`, color: m.ink }}>
        <GripHorizontal aria-hidden className="size-3.5 opacity-70" />
        <b className="text-[12px] tracking-wide">{box.name}</b>
        <span className="flex-1" />
        <button type="button" data-console-box-bottom="" aria-label="Place console along the bottom" className={key} title="Place it along the bottom: it becomes the console there" onClick={() => { play("tap"); placeBox(box.id, "bottom"); }}><PanelBottom /></button>
        {onBoard
          ? <button type="button" data-console-box-float="" aria-label="Lift console off the board" className={key} title="Lift it off the board: it floats again" onClick={() => pinTo("free")}><PinOff /></button>
          : <button type="button" data-console-box-board="" aria-label="Place console on the board" className={key} title="Place it on the board: it stays on the board's surface and scrolls with it" onClick={() => pinTo("board")}><Pin /></button>}
        <button type="button" data-console-box-close="" aria-label="Close this console" className={key} title="Close this console (its pieces stay in the console along the bottom)" onClick={() => { play("tap"); removeBox(box.id); }}><X /></button>
      </header>
      <div data-console-box-body="" className="flex min-h-0 flex-1 flex-wrap content-start items-start gap-1.5 overflow-auto p-2">
        {box.pieces.length === 0 ? (
          <p data-console-box-empty="" className="m-auto rounded-md border border-dashed px-3 py-2 text-center text-[12px]" style={{ borderColor: `${m.lit}88`, color: m.ink }}>
            Drag tools, settings or graphs in here
          </p>
        ) : box.pieces.map((p) => (
          <span key={p} data-console-box-piece={p} className="group relative inline-flex">
            <Piece id={p} />
            <button type="button" aria-label={`Take ${pieceName(p)} out`} title={`Take ${pieceName(p)} out`} onClick={() => takePiece(box.id, p)}
              className="absolute -right-1.5 -top-1.5 hidden size-4 items-center justify-center rounded-full border border-white/30 bg-black text-white group-hover:flex [&_svg]:size-2.5"><X /></button>
          </span>
        ))}
      </div>
      <div data-console-box-corner="" onPointerDown={(e) => drag(e, "size")} className="absolute bottom-0 right-0 size-3 cursor-nwse-resize" style={{ borderRight: `2px solid ${m.lit}`, borderBottom: `2px solid ${m.lit}` }} />
    </section>
  );
}

export function ConsoleBoxes() {
  const boxes = useConsole((s) => s.boxes);
  const [host, setHost] = React.useState<HTMLElement | null>(null);
  React.useEffect(() => { setHost(pane()); }, [boxes.length]);
  const free = boxes.filter((b) => b.place === "free");
  const board = boxes.filter((b) => b.place === "board");
  return (
    <>
      {free.map((b) => <Box key={b.id} box={b} onBoard={false} />)}
      {host && board.length ? createPortal(<>{board.map((b) => <Box key={b.id} box={b} onBoard />)}</>, host) : null}
    </>
  );
}
