"use client";
/**
 * 📎 NOTEAT (J, 7 Dec 21:17: "If I am typing in a note or a prompt that isnt the most recent one or any prompt im typing
 * in as a matter of fact. the c panel control of the iterations button should add an iterations icon … to that prompt"):
 * the prompt box J typed in last, wherever it is in the Builder, so a C-Panel key acts on it and not only on the
 * coordinator's own line. A chip goes in the way a key press would (the box's own onChange runs), so each box keeps
 * its rules (tokens heal whole, pictures keep their lines).
 */

import { keptLine } from "../inlineTokens";

let last: HTMLTextAreaElement | null = null;
let watching = false;

const usable = (el: Element | null): el is HTMLTextAreaElement =>
  !!el && el instanceof HTMLTextAreaElement && !el.readOnly && !el.disabled && !el.closest("[data-noteat-skip]");

/** Starts listening once per page: a focus on any prompt box makes it the one the keys act on. */
export function watchPromptFocus() {
  if (watching || typeof document === "undefined") return;
  watching = true;
  document.addEventListener("focusin", (e) => { if (usable(e.target as Element)) last = e.target as HTMLTextAreaElement; }, true);
}

/** The box J typed in last, while it is still on the page. */
export function lastPromptBox(): HTMLTextAreaElement | null {
  if (last && !last.isConnected) last = null;
  return last;
}

/** The coordinator's own line (MessageVoid or the manager's terminal): its Iterations chip rides the store as before. */
export const isCoordinatorBox = (el: HTMLTextAreaElement | null) => !!el?.closest("[data-void-text-input]");

/** The box a C-Panel key acts on: the one typed in last, else the coordinator's line on screen. */
export function targetBox(): HTMLTextAreaElement | null {
  const el = lastPromptBox();
  if (el) return el;
  return document.querySelector<HTMLTextAreaElement>("textarea[data-void-text-input]");
}

const setValue = Object.getOwnPropertyDescriptor(typeof HTMLTextAreaElement === "undefined" ? Object : HTMLTextAreaElement.prototype, "value")?.set;

/**
 * Changes a box's words as typing would: `change` gets the words and the caret and gives them back; the box's onChange
 * runs, then the caret goes where `change` put it. False when nothing changed.
 */
export function changeBox(el: HTMLTextAreaElement, change: (text: string, caret: number) => { text: string; caret: number }, focus = true): boolean {
  /* The terminal line shows its chips with hard spaces; every change is made to the words as kept. */
  const before = keptLine(el.value);
  const caret = el.selectionStart ?? before.length;
  const r = change(before, caret);
  if (r.text === before) return false;
  if (setValue) setValue.call(el, r.text); else el.value = r.text;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  if (focus) el.focus({ preventScroll: true });
  requestAnimationFrame(() => { if (el.isConnected) el.setSelectionRange(r.caret, r.caret); });
  return true;
}
