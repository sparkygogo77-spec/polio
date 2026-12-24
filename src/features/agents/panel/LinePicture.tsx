"use client";
/* 💬 CARDLINE item 1 (J, 29 Nov 2026: "hovering images in the terminal line should open a larger one for viewing in the
   workspace over whatever is there, and clickign the picture should delete it instead of the small corner x button"):
   a picture in a chat's prompt row. Hover shows it large over the workspace (the Builder's board area, whatever is open
   there); a click deletes it. No corner ×. */
import * as React from "react";
import { createPortal } from "react-dom";

type Box = { left: number; top: number; width: number; height: number };

/** Where the workspace is on screen: the board area, or the whole window when there is none. */
export function workspaceBox(): Box {
  const el = document.querySelector<HTMLElement>("[data-board-stage]") ?? document.querySelector<HTMLElement>("[data-studio-scroll]");
  const r = el?.getBoundingClientRect();
  if (r && r.width > 80 && r.height > 80) return { left: r.left, top: r.top, width: r.width, height: r.height };
  return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
}

export function LinePicture({ src, n, edge, onDelete, w = 30, h = 22 }: { src: string; n: number; edge: string; onDelete: () => void; w?: number; h?: number }) {
  const [big, setBig] = React.useState<Box | null>(null);
  return (
    <>
      <button type="button" data-void-picture="" aria-label={`Picture ${n}: press to delete it`} title={`Picture ${n}: hover to see it big · press to delete it`}
        onMouseEnter={() => setBig(workspaceBox())} onMouseLeave={() => setBig(null)} onFocus={() => setBig(workspaceBox())} onBlur={() => setBig(null)}
        onClick={() => { setBig(null); onDelete(); }}
        style={{ display: "inline-flex", flex: "none", padding: 0, border: "none", background: "transparent", cursor: "pointer" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src ? <img src={src} alt={`Picture ${n} of your message`} draggable={false} style={{ width: w, height: h, objectFit: "cover", borderRadius: 4, border: `1px solid ${edge}` }} />
          /* no picture came: its number stands there, so it can still be pressed away */
          : <span aria-hidden style={{ width: w, height: h, display: "grid", placeItems: "center", boxSizing: "border-box", borderRadius: 4, border: `1px dashed ${edge}`, fontSize: 9, color: "#fff" }}>{n}</span>}
      </button>
      {big ? <BigPicture src={src} edge={edge} n={n} box={big} /> : null}
    </>
  );
}

/**
 * 💬 QHUB7 (J, 30 Nov: "hovering on images inline in the chat no loonger expand in the workspace how they should"): the
 * big view CARDLINE gave the prompt row's pictures, for any picture in a chat: set in the typed words, or on a sent line.
 */
export function BigPicture({ src, edge, n = 0, box }: { src: string; edge: string; n?: number; box?: Box }) {
  const at = React.useMemo(() => box ?? workspaceBox(), [box, src]);
  if (!src) return null;
  return createPortal(
    <div data-void-picture-big={n} aria-hidden style={{ position: "fixed", ...at, zIndex: 90, pointerEvents: "none", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, boxSizing: "border-box", background: "rgba(0,0,0,.55)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {/* 🧩 CPANELLEFT (J, 8 Dec: "it does not expand properly it is minimized in the workspace"): the picture is
          stretched to the workspace (kept in shape), not left at its own small size. */}
      <img data-void-picture-full="" src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", filter: `drop-shadow(0 0 1.5px ${edge}) drop-shadow(0 12px 30px rgba(0,0,0,.6))` }} />
    </div>,
    document.body,
  );
}
