"use client";
/**
 * 📝 NOTES4 (J, 11 Dec 07:43: "instead of it saying picture lets bring in a picture icon but colored red this time and
 * the number on it is the picture being referred to"; 07:58: "once its done it becomes the green box, and its no longer
 * hoverable, it needs to be inline and shown and hoverable again and click to remove"): a picture in a note is a red
 * picture icon with its number, in the words where it was put. Hover shows the picture big over the workspace; a click
 * takes it out of the note.
 */
import * as React from "react";
import { BigPicture } from "../panel/LinePicture";

export const PIC_RED = "#ff4d5e";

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
  return (
    <button type="button" data-pic-chip={n} data-pic-chip-src={src ? "" : undefined}
      aria-label={onRemove ? `Picture ${n}: press to take it out of this note` : `Picture ${n}`}
      title={src ? `P${n}: hover to see it big${onRemove ? " · press to take it out" : ""}` : `P${n}${onRemove ? " · press to take it out" : ""}`}
      onMouseEnter={() => setBig(true)} onMouseLeave={() => setBig(false)}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => { e.stopPropagation(); setBig(false); onRemove?.(); }}
      style={{ display: "inline-flex", alignItems: "center", gap: 2, verticalAlign: "-2px", margin: "0 2px", padding: "0 4px 0 3px", height: 16, borderRadius: 4, border: `1px solid ${PIC_RED}`, background: "rgba(255,77,94,.16)", color: PIC_RED, font: "900 10.5px/1 ui-monospace, Menlo, Consolas, monospace", textShadow: "none", cursor: onRemove ? "pointer" : "default" }}>
      <PicGlyph size={13} />
      <span data-pic-chip-n="">{n}</span>
      {big && src ? <BigPicture src={src} n={n} edge={edge} /> : null}
    </button>
  );
}
