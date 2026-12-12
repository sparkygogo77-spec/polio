"use client";
/**
 * 📝 NOTES4 (J, 11 Dec 07:43: "instead of it saying picture lets bring in a picture icon but colored red this time and
 * the number on it is the picture being referred to"; 07:58: "once its done it becomes the green box, and its no longer
 * hoverable, it needs to be inline and shown and hoverable again and click to remove"): a picture in a note is a red
 * picture icon with its number, in the words where it was put. Hover shows the picture big over the workspace; a click
 * takes it out of the note.
 * 🎯 CROSSCHIP (J, 11 Dec 19:15: "right click delete images and chips … left click should open it over the workspace and allow me to
 * draw"): a press opens a copy in the picture editor (Done puts it in the prompt); a right press takes it out of the note.
 */
import * as React from "react";
import { BigPicture } from "../panel/LinePicture";
import { openPastePic } from "@/features/studio/pastepic/store";

export const PIC_RED = "#ff4d5e";
/** Asked of a chip by a right press on it. */
export const CHIP_OUT = "polio:chip-out";

/** A small framed picture (a hill and a sun), in red. */
export function PicGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg aria-hidden data-pic-glyph="" width={size} height={Math.round(size * 0.82)} viewBox="0 0 14 11.5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
      <rect x="0.8" y="0.8" width="12.4" height="9.9" rx="1.6" />
      <path d="M2.6 8.9 5.6 5.4l2.2 2.4 1.5-1.5 2.2 2.6" />
      <circle cx="10" cy="3.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function PicChip({ n, src, onRemove, edge = PIC_RED }: { n: number; src?: string; onRemove?: () => void; edge?: string }) {
  const [big, setBig] = React.useState(false);
  /* The right press itself is the chip layer's (`pick/ChipLayer.tsx`): the C-Panel's look menu would take it before this button. */
  const me = React.useRef<HTMLButtonElement>(null);
  const gone = React.useRef(onRemove); gone.current = onRemove;
  React.useEffect(() => {
    const el = me.current;
    const out = () => { setBig(false); gone.current?.(); };
    el?.addEventListener(CHIP_OUT, out);
    return () => el?.removeEventListener(CHIP_OUT, out);
  }, []);
  return (
    <button ref={me} type="button" data-pic-chip={n} data-pic-chip-out={onRemove ? "" : undefined} data-pic-chip-src={src ? "" : undefined}
      aria-label={`Picture ${n}${src ? ": press to open it" : ""}${onRemove ? "; right press takes it out of this note" : ""}`}
      title={[`P${n}`, src ? "hover to see it big · press to draw on it" : "", onRemove ? "right press takes it out" : ""].filter(Boolean).join(" · ")}
      onMouseEnter={() => setBig(true)} onMouseLeave={() => setBig(false)}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => { e.stopPropagation(); setBig(false); if (src) void fetch(src).then((r) => r.blob()).then((b) => openPastePic(b, `P${n}`)).catch(() => undefined); }}
      style={{ display: "inline-flex", alignItems: "center", gap: 2, verticalAlign: "-2px", margin: "0 2px", padding: "0 4px 0 3px", height: 16, borderRadius: 4, border: `1px solid ${PIC_RED}`, background: "rgba(255,77,94,.16)", color: PIC_RED, font: "900 10.5px/1 ui-monospace, Menlo, Consolas, monospace", textShadow: "none", cursor: src || onRemove ? "pointer" : "default" }}>
      <PicGlyph size={13} />
      <span data-pic-chip-n="">{n}</span>
      {big && src ? <BigPicture src={src} n={n} edge={edge} /> : null}
    </button>
  );
}
