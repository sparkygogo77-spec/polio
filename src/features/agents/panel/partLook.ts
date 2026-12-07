"use client";
/**
 * 🖥 CPANEL6c (J, 7 Dec: "stuff like this should be insta updatable for anything really"): ONE way to restyle a part's
 * WORDS (text colour, font family) by the part's stable name, live, kept, restored on reload. A part names itself
 * (`pane:<chat id>`, `line:<kind>`, `head:<chat id>`), reads `usePartLook(name)`, and spreads the result on its words;
 * the right-click hue / font menu calls `setPartLook(name, { color, font })`. Never a background: a recolour is the words.
 */
import * as React from "react";
import { create } from "zustand";

export type PartLook = { color?: string; font?: string; /** Text size in px. */ size?: number };
const KEY = "polio.partLook.v1";
const usePart = create<Record<string, PartLook>>(() => ({}));
let loaded = false;
function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try { const v = JSON.parse(window.localStorage.getItem(KEY) ?? "null"); if (v && typeof v === "object") usePart.setState(v); } catch { /* none */ }
  window.addEventListener("storage", (e) => { if (e.key === KEY) { try { usePart.setState(JSON.parse(e.newValue ?? "{}"), true); } catch { /* keep */ } } });
}
export function setPartLook(name: string, change: PartLook | null) {
  load();
  const cur = { ...usePart.getState() };
  if (change === null) delete cur[name]; else cur[name] = { ...cur[name], ...change };
  usePart.setState(cur, true);
  try { window.localStorage.setItem(KEY, JSON.stringify(cur)); } catch { /* shown, not kept */ }
}
export const getPartLook = (name: string): PartLook | undefined => { load(); return usePart.getState()[name]; };
/** The style that puts a part's own look on its words: text colour and font family, nothing else. */
export function lookStyle(l: PartLook | undefined): React.CSSProperties {
  const s: React.CSSProperties = {};
  if (l?.color) s.color = l.color;
  if (l?.font) s.fontFamily = l.font;
  if (l?.size) s.fontSize = l.size;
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
