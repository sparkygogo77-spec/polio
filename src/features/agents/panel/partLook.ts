"use client";
/**
 * 🖥 CPANEL6c (J, 7 Dec: "stuff like this should be insta updatable for anything really"): ONE way to restyle a part's
 * WORDS (text colour, font family) by the part's stable name, live, kept, restored on reload. A part names itself
 * (`pane:<chat id>`, `line:<kind>`, `head:<chat id>`), reads `usePartLook(name)`, and spreads the result on its words;
 * the right-click hue / font menu calls `setPartLook(name, { color, font })`. Never a background: a recolour is the words.
 *
 * 🎨 HUEFONT (J, 7 Dec 06:00: "it doesnt work on the interface where im changing it but it does where it comes from which
 * it only should once i confirm changes after seeing it in the interface"): a look made on the Interface board is STAGED
 * (`stagePartLook`): the board's copy wears it at once, the live part only after Confirm (`confirmStaged`). Weight, size
 * (a multiple of the part's own) and align ride with colour and font.
 */
import * as React from "react";
import { create } from "zustand";
import { loadStack } from "./fontboard/loadFont";
import { restoreSmall, saveSmall } from "@/core/keepSmall";

export type PartLook = {
  color?: string; font?: string; /** Text size in px. */ size?: number;
  /** Text size as a multiple of the part's own (the board's Font size). */ scale?: number;
  weight?: number; align?: "left" | "center" | "right" | "justify";
  /** 🔤 PANELFONT: an outline in the words' own colour, px, past the font's heaviest weight ("thicker font options"). */
  stroke?: number;
  /** 🧩 PANELCLICK (J, 11 Dec 09:04: "still cant edit the highlighted color of the font, need all the settings like i had
   *  for websites before"): the colour behind the words ("none" takes the highlight away), the website font popup's letter
   *  spacing (em) and line height, and italic, underline and capitals. */
  mark?: string; spacing?: number; leading?: number; italic?: boolean; underline?: boolean; caps?: "upper" | "lower" | "title";
};

export { THICK_MAX, thicknessOf, thicknessLook } from "./fontboard/picks";
const KEY = "polio.partLook.v1";
const usePart = create<Record<string, PartLook>>(() => ({}));
/** Looks made on the Interface board, waiting for Confirm: a name to its look, or null for "back to its own". */
export const useStaged = create<Record<string, PartLook | null>>(() => ({}));
let loaded = false;
function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try { const v = JSON.parse(window.localStorage.getItem(KEY) ?? "null"); if (v && typeof v === "object") { usePart.setState(v); for (const l of Object.values(v as Record<string, PartLook>)) loadStack(l?.font); } } catch { /* none */ }
  restoreSmall(KEY, (t) => { try { const v = JSON.parse(t) as Record<string, PartLook>; usePart.setState(v, true); for (const l of Object.values(v)) loadStack(l?.font); } catch { /* none */ } });
  window.addEventListener("storage", (e) => { if (e.key === KEY) { try { usePart.setState(JSON.parse(e.newValue ?? "{}"), true); } catch { /* keep */ } } });
}
/* Ctrl+Z on looks (J, 30 Dec: "ctrl z doesnt apply to fonts"). A drag through the colours is one step. */
type Looks = Record<string, PartLook>;
const back: Looks[] = [], ahead: Looks[] = [];
let lastName = "", lastAt = 0;
function remember(name: string) {
  const now = Date.now();
  if (name !== lastName || now - lastAt > 700) { back.push(usePart.getState()); if (back.length > 50) back.shift(); }
  lastName = name; lastAt = now; ahead.length = 0;
}
/** One look back, or forward again. False when there is none. */
export function stepLook(way: "undo" | "redo"): boolean {
  const from = way === "undo" ? back : ahead, to = from.pop();
  if (!to) return false;
  (way === "undo" ? ahead : back).push(usePart.getState());
  lastName = "";
  for (const l of Object.values(to)) loadStack(l?.font);
  usePart.setState(to, true);
  saveSmall(KEY, JSON.stringify(to));
  return true;
}
export function setPartLook(name: string, change: PartLook | null) {
  load();
  remember(name);
  const cur = { ...usePart.getState() };
  if (change === null) delete cur[name]; else cur[name] = { ...cur[name], ...change };
  loadStack(change?.font);
  usePart.setState(cur, true);
  saveSmall(KEY, JSON.stringify(cur));
}
export const getPartLook = (name: string): PartLook | undefined => { load(); return usePart.getState()[name]; };

const same = (a: PartLook | null | undefined, b: PartLook | null | undefined) => JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});
/** A look made on the board, for the live part once J confirms; one equal to what the live part wears is not waiting. */
export function stagePartLook(name: string, look: PartLook | null): void {
  load();
  loadStack(look?.font);
  const cur = { ...useStaged.getState() };
  const live = usePart.getState()[name];
  const want = look && Object.values(look).some((v) => v !== undefined) ? look : null;
  if (same(want, live)) delete cur[name]; else cur[name] = want;
  useStaged.setState(cur, true);
}
/** Put every waiting look on its live part. */
export function confirmStaged(): number {
  const all = Object.entries(useStaged.getState());
  for (const [name, l] of all) {
    if (l === null) { setPartLook(name, null); continue; }
    const clean = Object.fromEntries(Object.entries(l).filter(([, v]) => v !== undefined)) as PartLook;
    load();
    const cur = { ...usePart.getState(), [name]: clean };
    usePart.setState(cur, true);
    saveSmall(KEY, JSON.stringify(cur));
  }
  useStaged.setState({}, true);
  return all.length;
}
/** Forget the waiting looks (the board keeps them; they wait again on its next change). */
export const dropStaged = () => useStaged.setState({}, true);

/** The style that puts a part's own look on its words: colour, font, weight, size, align, spacing, line height, italic,
 *  underline, capitals, and its highlight (the colour behind the words) when J set one. */
export function lookStyle(l: PartLook | undefined): React.CSSProperties {
  const s: React.CSSProperties = {};
  if (l?.color) { s.color = l.color; s.WebkitTextFillColor = l.color; }
  if (l?.font) s.fontFamily = l.font;
  if (l?.weight) s.fontWeight = l.weight;
  if (l?.stroke) { s.WebkitTextStroke = `${l.stroke}px currentColor`; s.paintOrder = "stroke fill"; }
  if (l?.size) s.fontSize = l.size;
  else if (l?.scale && l.scale !== 1) s.fontSize = `${l.scale}em`;
  if (l?.align) s.textAlign = l.align;
  if (l?.mark) s.background = l.mark === "none" ? "transparent" : l.mark;
  if (typeof l?.spacing === "number") s.letterSpacing = `${l.spacing}em`;
  if (typeof l?.leading === "number") s.lineHeight = l.leading;
  if (l?.italic) s.fontStyle = "italic";
  if (l?.underline) s.textDecoration = "underline";
  if (l?.caps) s.textTransform = l.caps === "upper" ? "uppercase" : l.caps === "lower" ? "lowercase" : "capitalize";
  return s;
}
/** The look as given (not as a style): for the panel that edits it. */
export function usePartLookRaw(name: string): PartLook | undefined {
  React.useEffect(load, []);
  return usePart((s) => s[name]);
}
export function usePartLook(name: string): React.CSSProperties {
  React.useEffect(load, []);
  const l = usePart((s) => s[name]);
  return React.useMemo(() => lookStyle(l), [l]);
}

/** 🔤 PANELFONT round 2: every look by name (the "el:" ones become one stylesheet, `fontboard/anyPart.ts`). */
export function useAllPartLooks(): Record<string, PartLook> {
  React.useEffect(load, []);
  return usePart((s) => s);
}
/** 🔤 PANELFONT round 2 (J, 11 Dec: "reset the font"): every part's words back to their own look at once. */
export function resetAllLooks(): number {
  load();
  const n = Object.keys(usePart.getState()).length;
  remember("every look");
  usePart.setState({}, true);
  saveSmall(KEY, "{}");
  return n;
}
