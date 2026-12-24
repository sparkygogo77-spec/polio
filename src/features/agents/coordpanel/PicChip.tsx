"use client";
/**
 * 📝 NOTES4 (J, 11 Dec 07:43: "instead of it saying picture lets bring in a picture icon but colored red this time and
 * the number on it is the picture being referred to"; 07:58: "once its done it becomes the green box, and its no longer
 * hoverable, it needs to be inline and shown and hoverable again and click to remove"): a picture in a note is a red
 * picture icon with its number, in the words where it was put. Hover shows the picture big over the workspace; a click
 * takes it out of the note.
 * 🎯 CROSSCHIP (J, 11 Dec 19:15: "right click delete images and chips … left click should open it over the workspace and allow me to
 * draw"): a press opens a copy in the picture editor (Done puts it in the prompt); a right press takes it out of the note.
 * 🏷 CHIPSNEXT: drawn as the one chip (`panel/chips`), red; a right press opens its looks, with "Take it out" next to the chip.
 */
import * as React from "react";
import { BigPicture } from "../panel/LinePicture";
import { openPastePic } from "@/features/studio/pastepic/store";
import { Chip } from "../panel/chips/Chip";

export const PIC_RED = "#ff4d5e";
/** Asked of a chip by a right press on it. */
export const CHIP_OUT = "polio:chip-out";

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
      aria-label={`Picture ${n}${src ? ": press to open it" : ""}${onRemove ? "; right press changes its look or takes it out" : ""}`}
      title={[`P${n}`, src ? "hover to see it big · press to draw on it" : "", onRemove ? "right press: its look, or take it out" : ""].filter(Boolean).join(" · ")}
      onMouseEnter={() => setBig(true)} onMouseLeave={() => setBig(false)}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => { e.stopPropagation(); setBig(false); if (src) void fetch(src).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then((b) => openPastePic(b, `P${n}`)).catch(() => undefined); }}
      style={{ display: "inline-flex", alignItems: "center", verticalAlign: "middle", margin: "0 2px", padding: 0, border: 0, background: "transparent", color: PIC_RED, font: "inherit", cursor: src || onRemove ? "pointer" : "default" }}>
      <Chip kind="pic"><span data-pic-chip-n="">{n}</span></Chip>
      {big && src ? <BigPicture src={src} n={n} edge={edge} /> : null}
    </button>
  );
}
