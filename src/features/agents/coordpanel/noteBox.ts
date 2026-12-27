/**
 * 📝 NOTES3 (J, 11 Dec 2026: "let me customize the box"): how the box of notes above the C-Panel line looks, J's own
 * pick, kept in this browser: its ground colour and how solid it is, the words' size, and how far ahead of the words
 * the chat panels move up. No React here, so the test reads it under Node.
 * 🎨 TEXMAKE (J, 11 Dec 22:57: "the background of my choice"): the ground can be a spectrum or a texture he made
 * (`paint`, see `features/texmake`); it lies over the colour, and null is the plain colour.
 */
import { create } from "zustand";
import { hearOtherTabs, isPlain, parsed, rebase } from "../../../core/otherTabs.ts";
import { paintCss, paintOf, type Paint } from "../../texmake/paint.ts";

export interface NoteBox { ground: string; solid: number; size: number; lead: number; paint: Paint | null }
/* 📝 NOTES4 (J, 11 Dec 07:44: "lets make the panel the notes sits on a littlebetter of a color"): a dark blue-black ground
   by default, nearly solid, and a wider lead so the chats stay clear of the notes; a new key so the new look shows. */
export const BOX_KEY = "polio.noteBox.v2";
export const BOX_DEFAULT: NoteBox = { ground: "#0b1020", solid: 0.9, size: 12.5, lead: 26, paint: null };
export const BOX_LIMITS = { solid: [0, 1], size: [10, 18], lead: [0, 60] } as const;

const clamp = (v: unknown, [lo, hi]: readonly [number, number], d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
/** A kept box read back; anything that is not one falls back to the default, field by field. */
export function boxOf(raw: unknown): NoteBox {
  const v = (raw && typeof raw === "object" ? raw : {}) as Partial<NoteBox>;
  return {
    ground: typeof v.ground === "string" && /^#[0-9a-f]{6}$/i.test(v.ground) ? v.ground.toLowerCase() : BOX_DEFAULT.ground,
    solid: clamp(v.solid, BOX_LIMITS.solid, BOX_DEFAULT.solid),
    size: clamp(v.size, BOX_LIMITS.size, BOX_DEFAULT.size),
    lead: clamp(v.lead, BOX_LIMITS.lead, BOX_DEFAULT.lead),
    paint: paintOf(v.paint),
  };
}
/** The box's ground as a CSS `background`: what he made, or the colour, at `solid` strength (0 is none). */
export function groundOf(b: NoteBox): string {
  if (b.solid <= 0) return "transparent";
  const made = b.paint ? paintCss(b.paint, b.solid) : null;
  if (made) return made;
  const a = Math.round(b.solid * 255).toString(16).padStart(2, "0");
  return `${b.ground}${a}`;
}

/** Words on a made or see-through ground wear a dark edge, so any colour behind them reads. */
export const edgeOn = (b: NoteBox): boolean => b.paint !== null || b.solid < 0.5;

export const useNoteBox = create<{ box: NoteBox; loaded: boolean }>(() => ({ box: BOX_DEFAULT, loaded: false }));
/** The last copy this tab shared with the browser. */
let base: NoteBox = BOX_DEFAULT;
function held(): NoteBox | undefined {
  try { const v = parsed(localStorage.getItem(BOX_KEY)); return isPlain(v) ? boxOf(v) : undefined; } catch { return undefined; }
}
/** The fields this tab changed, over what the browser holds. */
const joined = (saved: NoteBox): NoteBox => boxOf(rebase<unknown>({ ...base }, { ...useNoteBox.getState().box }, { ...saved }));
/* Another tab's change is taken in; nothing is written. Before the first read, that read brings it. */
hearOtherTabs(BOX_KEY, () => {
  const saved = held();
  if (!saved || !useNoteBox.getState().loaded) return;
  const box = joined(saved);
  base = saved;
  useNoteBox.setState({ box });
});

export function loadNoteBox() {
  if (useNoteBox.getState().loaded || typeof localStorage === "undefined") return;
  base = held() ?? BOX_DEFAULT;
  useNoteBox.setState({ box: base, loaded: true });
}
/** Some fields changed, the others as saved; null resets all of them. */
export function setNoteBox(change: Partial<NoteBox> | null) {
  loadNoteBox();
  const saved = held() ?? base;
  const box = change ? boxOf({ ...joined(saved), ...change }) : BOX_DEFAULT;
  base = saved;
  useNoteBox.setState({ box });
  try { localStorage.setItem(BOX_KEY, JSON.stringify(box)); base = box; } catch { /* too full: this visit, or the next save there is room for */ }
}
