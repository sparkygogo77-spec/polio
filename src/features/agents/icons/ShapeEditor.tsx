"use client";
/**
 * 🔷 BOXEDIT (J, 8 Dec 2026 17:44: "i icons become EDITABLE as they should since i want vectoring stretching all of the
 * above all in one symbol editors within our current workspaces, it should be square"): the shape of one library icon,
 * edited in place in the Library's Icons tab.
 *
 * A square stage with the icon in its middle and four handles: the right edge stretches it across, the bottom edge
 * down, the corner both alike, the round knob on top turns it (Shift: 15° steps). Flip across, flip down, and Back
 * (as drawn). Every change is kept at once and drawn wherever that icon is drawn (`chosen.tsx` `shapeIcon`). The icon
 * stays a vector: the drawing is stretched, never a picture of it.
 */
import * as React from "react";
import { FlipHorizontal2, FlipVertical2, RotateCcw } from "lucide-react";
import { OptionIcon, shapeIcon, useIconLibrary } from "./chosen";
import { PLAIN_SHAPE, isPlain, pullShape, turn, type Option, type Shape, type SlotId, type VariantId } from "./iconRules";

const INK = "#f6f1ff", DIM = "#a9b6c8", TONE = "#31e3d2", SANS = "Inter, system-ui, sans-serif";
const STAGE = 132, ICON = 56;
type Grip = "x" | "y" | "xy" | "turn";

export function ShapeEditor({ slot, option, variant, Built, name }: { slot: SlotId; option: Option; variant: VariantId; Built: React.ComponentType<{ size?: number; title?: string; style?: React.CSSProperties }>; name: string }) {
  const shape = useIconLibrary((s) => s.shapes[slot]) ?? PLAIN_SHAPE;
  const stage = React.useRef<HTMLDivElement>(null);
  const held = React.useRef<{ grip: Grip; x: number; y: number; start: Shape; a0: number } | null>(null);
  const angle = (x: number, y: number) => { const r = stage.current!.getBoundingClientRect(); return (Math.atan2(y - (r.top + r.height / 2), x - (r.left + r.width / 2)) * 180) / Math.PI; };

  const grab = (grip: Grip) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    held.current = { grip, x: e.clientX, y: e.clientY, start: shape, a0: angle(e.clientX, e.clientY) };
  };
  const pull = (e: React.PointerEvent) => {
    const h = held.current;
    if (!h) return;
    if (h.grip === "turn") { shapeIcon(slot, { ...h.start, rot: turn(h.start.rot + angle(e.clientX, e.clientY) - h.a0, e.shiftKey) }); return; }
    shapeIcon(slot, pullShape(h.start, h.grip, (e.clientX - h.x) / ICON, (e.clientY - h.y) / ICON));
  };
  const drop = () => { held.current = null; };
  const knob = (grip: Grip, style: React.CSSProperties, cursor: string, title: string) => (
    <span data-icon-shape-grip={grip} title={title} onPointerDown={grab(grip)} onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop}
      style={{ position: "absolute", cursor, background: TONE, border: "1.5px solid #0b0a14", borderRadius: grip === "turn" ? 999 : 3, boxShadow: `0 0 6px ${TONE}99`, touchAction: "none", ...style }} />
  );
  const btn = (key: string, on: boolean, title: string, onClick: () => void, child: React.ReactNode) => (
    <button key={key} type="button" data-icon-shape-do={key} aria-pressed={on} title={title} onClick={onClick}
      style={{ display: "inline-flex", alignItems: "center", gap: 5, height: 26, padding: "0 9px", borderRadius: 8, border: `1px solid ${on ? TONE : "rgba(255,255,255,.18)"}`, background: on ? `${TONE}2e` : "rgba(8,6,18,.6)", color: INK, fontSize: 11.5, fontWeight: 700, cursor: "pointer", fontFamily: SANS }}>{child}</button>
  );

  return (
    <div data-icon-shape-editor={slot} data-icon-shape-plain={isPlain(shape) ? "" : undefined} style={{ flex: "0 0 auto", display: "flex", gap: 12, alignItems: "center", paddingTop: 8, borderTop: "1px solid rgba(255,255,255,.12)", color: INK, fontFamily: SANS }}>
      <div ref={stage} data-icon-shape-stage="" style={{ position: "relative", width: STAGE, height: STAGE, flex: "none", borderRadius: 10, border: "1px solid rgba(255,255,255,.18)", background: "rgba(8,6,18,.7)", backgroundImage: "linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px)", backgroundSize: "11px 11px", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <OptionIcon option={option} variant={variant} shape={shape} size={ICON} Built={Built} />
        {knob("x", { right: -5, top: "50%", width: 8, height: 26, marginTop: -13 }, "ew-resize", "Drag: stretch it across")}
        {knob("y", { bottom: -5, left: "50%", width: 26, height: 8, marginLeft: -13 }, "ns-resize", "Drag: stretch it down")}
        {knob("xy", { right: -6, bottom: -6, width: 13, height: 13 }, "nwse-resize", "Drag: grow or shrink it alike")}
        {knob("turn", { top: 6, left: "50%", width: 12, height: 12, marginLeft: -6 }, "grab", "Drag round: turn it (Shift: 15° steps)")}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 7, minWidth: 0 }}>
        <span style={{ fontSize: 11.5, color: DIM }}>Shape of your <b style={{ color: INK }}>{name}</b> icon: drag the handles. Kept at once, wherever it is drawn.</span>
        <span data-icon-shape-says="" className="num" style={{ fontSize: 11.5, color: TONE, fontWeight: 700 }}>
          {Math.round(shape.sx * 100)}% across · {Math.round(shape.sy * 100)}% down · {shape.rot}°{shape.flipX ? " · flipped across" : ""}{shape.flipY ? " · flipped down" : ""}
        </span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {btn("flip-x", shape.flipX, "Flip it across", () => shapeIcon(slot, { ...shape, flipX: !shape.flipX }), <><FlipHorizontal2 size={13} /> Flip across</>)}
          {btn("flip-y", shape.flipY, "Flip it down", () => shapeIcon(slot, { ...shape, flipY: !shape.flipY }), <><FlipVertical2 size={13} /> Flip down</>)}
          {btn("back", false, "Back to the shape it was drawn in", () => shapeIcon(slot, null), <><RotateCcw size={13} /> Back</>)}
        </div>
      </div>
    </div>
  );
}
