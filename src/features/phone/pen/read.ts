/**
 * ✒️ PENPHONE: what a pen or finger event says, in plain words (no React, no page: `tests/penphone-rules.mjs` runs it).
 * Facts and sources: `handovers/open/penphone-findings.md`.
 */

/** The parts of a PointerEvent these rules read. */
export type Touch = { pointerType: string; pressure: number; tiltX: number; tiltY: number; buttons: number; button?: number; width?: number; height?: number };

export type Seen = { pen: boolean; press: boolean; lean: boolean; hover: boolean; side: boolean; finger: boolean; two: boolean; both: boolean };
export const NOTHING: Seen = { pen: false, press: false, lean: false, hover: false, side: false, finger: false, two: false, both: false };

/** Pointer Events: the barrel button is `buttons` 2, an eraser 32; some phones call the side button the eraser. */
export const sideHeld = (e: Pick<Touch, "buttons">) => (e.buttons & (2 | 32)) !== 0;
export const touching = (e: Pick<Touch, "buttons" | "pressure">) => (e.buttons & (1 | 32)) !== 0 || e.pressure > 0;

/** How far the pen leans from standing straight up, and which way, from tiltX / tiltY (degrees). */
export function lean(tiltX: number, tiltY: number): { by: number; way: string } {
  const r = Math.PI / 180;
  const tx = Math.tan(Math.max(-89, Math.min(89, tiltX)) * r), ty = Math.tan(Math.max(-89, Math.min(89, tiltY)) * r);
  const by = Math.round(Math.atan(Math.hypot(tx, ty)) / r);
  if (by < 3) return { by, way: "straight up" };
  const side = Math.abs(tx) > Math.abs(ty) * 0.5 ? (tx > 0 ? "right" : "left") : "";
  const fore = Math.abs(ty) > Math.abs(tx) * 0.5 ? (ty > 0 ? "towards you" : "away from you") : "";
  return { by, way: [side, fore].filter(Boolean).join(" and ") };
}

export const pressWords = (p: number) => (p <= 0 ? "not touching" : p < 0.25 ? "light" : p < 0.6 ? "medium" : "hard");

/** One line on what is happening right now. */
export function nowWords(e: Touch, fingers: number): string {
  if (e.pointerType === "pen") {
    const l = lean(e.tiltX, e.tiltY);
    const at = touching(e) ? `Pen, pressing ${pressWords(e.pressure)} (${Math.round(e.pressure * 100)}%)` : "Pen in the air, just above the glass";
    return `${at}, leaning ${l.by}°${l.by < 3 ? "" : ` ${l.way}`}${sideHeld(e) ? ", side button held" : ""}`;
  }
  if (e.pointerType === "touch") return fingers > 1 ? `${fingers} fingers` : "One finger";
  return "A mouse";
}

/** Adds one event to what has been seen. `pressures`: the pen's different pressures so far. */
export function see(was: Seen, e: Touch, fingers: number, penDown: boolean, pressures: ReadonlySet<number>): Seen {
  const pen = e.pointerType === "pen";
  return {
    pen: was.pen || pen,
    press: was.press || (pen && pressures.size >= 4),
    lean: was.lean || (pen && (e.tiltX !== 0 || e.tiltY !== 0)),
    hover: was.hover || (pen && !touching(e)),
    side: was.side || (pen && sideHeld(e)),
    finger: was.finger || e.pointerType === "touch",
    two: was.two || fingers >= 2,
    both: was.both || (penDown && fingers > 0),
  };
}

export type PenPhone = { name: string; pen: "in" | "extra" | "fold" | "none"; words: string };
const FOLD = "Open it and use the big inside screen; the outside one takes no pen. It needs an S Pen Fold Edition or an S Pen Pro. Samsung says any other pen can damage that screen.";

/** A Samsung model number ("SM-S928B") to its pen. null: not one this list knows. */
export function penPhone(model: string): PenPhone | null {
  const m = /SM-([A-Z])(\d{3})/i.exec(model);
  if (!m) return null;
  const k = `${m[1]!.toUpperCase()}${m[2]}`;
  const inside: Record<string, string> = { S908: "Galaxy S22 Ultra", S918: "Galaxy S23 Ultra", S928: "Galaxy S24 Ultra", S938: "Galaxy S25 Ultra", S948: "Galaxy S26 Ultra", N970: "Galaxy Note10", N971: "Galaxy Note10", N975: "Galaxy Note10+", N976: "Galaxy Note10+", N980: "Galaxy Note20", N981: "Galaxy Note20", N985: "Galaxy Note20 Ultra", N986: "Galaxy Note20 Ultra" };
  if (inside[k]) return { name: inside[k]!, pen: "in", words: "It takes an S Pen, and one slides into the phone." };
  if (k === "G998") return { name: "Galaxy S21 Ultra", pen: "extra", words: "It takes an S Pen, sold on its own." };
  const fold: Record<string, string> = { F926: "Galaxy Z Fold3", F936: "Galaxy Z Fold4", F946: "Galaxy Z Fold5", F956: "Galaxy Z Fold6" };
  if (fold[k]) return { name: fold[k]!, pen: "fold", words: FOLD };
  const plain: Record<string, string> = { S901: "Galaxy S22", S906: "Galaxy S22+", S911: "Galaxy S23", S916: "Galaxy S23+", S921: "Galaxy S24", S926: "Galaxy S24+", S931: "Galaxy S25", S936: "Galaxy S25+" };
  if (plain[k]) return { name: plain[k]!, pen: "none", words: "It has no pen layer (of this family only the Ultra has one), so an S Pen does nothing on it. Your finger, or a rubber-tip stylus, draws and drags everything." };
  if (k === "F966") return { name: "Galaxy Z Fold7", pen: "none", words: "Samsung took the pen layer out of this one, so no S Pen works on it. Your fingers do everything here." };
  return null;
}

export const PARTS: { id: keyof Seen; words: string; todo: string }[] = [
  { id: "pen", words: "Knows your pen from your finger", todo: "Touch the pad with the pen" },
  { id: "press", words: "Feels how hard you press", todo: "Draw a line, light then hard" },
  { id: "lean", words: "Feels the pen lean", todo: "Draw with the pen laid over" },
  { id: "hover", words: "Sees the pen before it touches", todo: "Hold the pen just above the glass" },
  { id: "side", words: "Feels the side button", todo: "Hold the side button and draw" },
  { id: "finger", words: "Feels your finger", todo: "Touch with one finger" },
  { id: "two", words: "Feels two fingers", todo: "Touch with two fingers" },
];

/** The result as a few words he can paste to a chat. */
export function report(seen: Seen, model: string, max: number): string {
  const yes = PARTS.filter((p) => seen[p.id]).map((p) => p.id), no = PARTS.filter((p) => !seen[p.id]).map((p) => p.id);
  return `My pen test: phone ${model || "unknown"}; works: ${yes.join(", ") || "nothing yet"}; not seen: ${no.join(", ") || "none"}; most fingers ${max}.`;
}
