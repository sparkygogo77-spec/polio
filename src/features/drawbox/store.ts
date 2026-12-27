"use client";
/**
 * 🔲 DRAWBOX: the draft layer. Boxes stay (kept on this PC) until they are sent or deleted, over the board or the sandbox.
 * `on`: the tool is drawing (pointer goes to the layer); off, the boxes still show, faint, and the page works under them.
 */
import { create } from "zustand";
import { boxesLeft, boxKey, familyOf, type DBox } from "./boxes";

const KEY = "polio.drawbox.v1";
type State = { on: boolean; boxes: DBox[]; selected: number | null; note: string; said: string; nextId: number };

function load(): Pick<State, "boxes" | "nextId" | "note"> {
  if (typeof window === "undefined") return { boxes: [], nextId: 1, note: "" };
  try {
    const j = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { boxes?: DBox[]; note?: string } | null;
    const boxes = Array.isArray(j?.boxes) ? j!.boxes.filter((b) => b && typeof b.id === "number") : [];
    return { boxes, nextId: boxes.reduce((m, b) => Math.max(m, b.id), 0) + 1, note: typeof j?.note === "string" ? j.note : "" };
  } catch { return { boxes: [], nextId: 1, note: "" }; }
}

export const useDrawbox = create<State>(() => ({ on: false, selected: null, said: "", ...load() }));

useDrawbox.subscribe((s, p) => {
  if (typeof window === "undefined" || (s.boxes === p.boxes && s.note === p.note)) return;
  try { window.localStorage.setItem(KEY, JSON.stringify({ boxes: s.boxes, note: s.note })); } catch { /* full: the draft lives for this visit */ }
});

export const toggleDrawbox = () => useDrawbox.setState((s) => ({ on: !s.on, said: "" }));
export const closeDrawbox = () => useDrawbox.setState({ on: false, selected: null });
export const setBoxes = (f: (b: DBox[]) => DBox[]) => useDrawbox.setState((s) => ({ boxes: f(s.boxes) }));
export const patchBox = (id: number, p: Partial<DBox>) => setBoxes((bs) => bs.map((b) => (b.id === id ? { ...b, ...p } : b)));
export const addBox = (b: Omit<DBox, "id">) => {
  const id = useDrawbox.getState().nextId;
  useDrawbox.setState((s) => ({ boxes: [...s.boxes, { ...b, id }], nextId: id + 1, selected: id }));
  return id;
};
export const select = (id: number | null) => useDrawbox.setState({ selected: id });
export const clearBoxes = () => useDrawbox.setState({ boxes: [], selected: null, note: "" });
/** After a send went through: the boxes that went leave. The tool turns off only when none is left. */
export const clearSent = (sent: readonly DBox[]) => useDrawbox.setState((s) => {
  const boxes = boxesLeft(s.boxes, sent);
  if (!boxes.length) return { boxes, selected: null, note: "", on: false, said: "Sent: the coordinator has the boxes and the picture." };
  return { boxes, selected: boxes.some((b) => b.id === s.selected) ? s.selected : null, said: "Sent. What you drew or changed since is still here." };
});
/** The layer's keys. A key it uses goes no further, so Delete never takes the board's picked part as well. */
export function onBoxKey(e: KeyboardEvent) {
  const box = (e.target as HTMLElement | null)?.closest?.<HTMLElement>("input, textarea, select, [contenteditable]:not([contenteditable='false'])");
  const id = useDrawbox.getState().selected, does = boxKey(e.key, !!box, id);
  if (!does) return;
  e.preventDefault(); e.stopPropagation();
  if (does === "blur") box!.blur();
  else if (does === "close") closeDrawbox();
  else { setBoxes((bs) => { const fam = familyOf(bs, id!); return bs.filter((b) => !fam.includes(b.id)); }); select(null); }
}
