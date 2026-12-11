"use client";
/**
 * 📝 NOTES4 (J, 11 Dec 2026): a part of the Builder into the prompt line, as a chip.
 * - 07:57: "shift enter should add the exact thing i select to the prompt as a chip for the interface": the crosshair's
 *   Shift+Enter (or Shift+click) puts the outlined part in the C-Panel's line as `[ui N name]`.
 * - 08:39: "i should not only be able to right click import interfaces as chips, but be able to right click thumbs up or
 *   down designs and prompt the issue": the right-click menu's "Into the prompt", 👍 and 👎 do the same, the thumb
 *   before the chip, and the caret after it for the words.
 * - 08:50: "trying to import an interface is reloading the builder and not doing it? its from the c panel chat panes":
 *   the chip stays in the line; nothing changes page or build.
 * The chip's name and its code file are kept (`keepRef`), so Send spells out which part it is.
 */
import { MessageSquarePlus, ThumbsDown, ThumbsUp } from "lucide-react";
import { publish } from "@/core/toasts/store";
import type { MenuEntry } from "@/core/types";
import { insertAt, tokensIn, uiToken } from "@/features/agents/panel/inlineTokens";
import { changeBox, lastPromptBox } from "@/features/agents/panel/mention/focus";
import { keepRef, readRefs } from "@/features/agents/panel/mention/refs";
import { codeOf, loadHooks, nameOf, partAt } from "./dissect";

export type Verdict = "up" | "down";

/** The next part number: one past any part chip kept or in the line. */
function nextN(box: HTMLTextAreaElement): number {
  let n = 0;
  for (const k of Object.keys(readRefs())) { const m = /^\[ui (\d+)/.exec(k); if (m) n = Math.max(n, Number(m[1])); }
  for (const t of tokensIn(box.value)) if (t.kind === "ui") n = Math.max(n, t.n);
  return n + 1;
}

/** The prompt line a part goes to: the C-Panel's line, else the box typed in last. */
function lineBox(): HTMLTextAreaElement | null {
  return document.querySelector<HTMLTextAreaElement>("textarea[data-terminal-line]") ?? document.querySelector<HTMLTextAreaElement>("textarea[data-void-text-input]") ?? lastPromptBox();
}

/** What a part is called and where its code is, read from the Builder's own index. */
export async function describePart(el: Element | null): Promise<{ name: string; where: string } | null> {
  if (!el) return null;
  const idx = await loadHooks();
  const part = partAt(el, idx) ?? el;
  const f = codeOf(part, idx).files[0];
  return { name: nameOf(part, idx.noise) || part.tagName.toLowerCase(), where: f ? `${f.file}${f.line ? `:${f.line}` : ""}` : "" };
}

/** Puts a part in the prompt line as a chip (with 👍 or 👎 before it when given). False when there is no line to put it in. */
export async function partToPrompt(el: Element | null, verdict?: Verdict): Promise<boolean> {
  const d = await describePart(el);
  if (!d) return false;
  const box = lineBox();
  if (!box) {
    publish({ key: "ui-chip", title: "No prompt line open", body: "Open the C-Panel, then add the part again.", level: "info", source: "notes4" });
    return false;
  }
  const token = uiToken(nextN(box), d.name);
  keepRef(token, [d.where ? `drawn in ${d.where}` : "", verdict === "up" ? "J likes this design" : verdict === "down" ? "J does not like this design" : ""].filter(Boolean).join("; "));
  const put = verdict === "up" ? `👍 ${token}` : verdict === "down" ? `👎 ${token}` : token;
  changeBox(box, (text, caret) => insertAt(text, caret, put));
  return true;
}

/** The element a right-click was on (the menu itself left out). */
export function elementAt(x: number, y: number): Element | null {
  return document.elementsFromPoint(x, y).find((e) => !e.closest("[data-rightmenu], [data-panelfont-menu], [data-dissect-ui]")) ?? null;
}

/** The right-click menu's three: into the prompt, 👍, 👎 (on whatever was right-clicked). */
export function promptEntries(): MenuEntry[] {
  return [
    { type: "separator" },
    { id: "notes4.ui-chip", label: "Into the prompt as a chip", icon: MessageSquarePlus, hint: "This part, named, in the C-Panel's line", onSelect: (t) => void partToPrompt(elementAt(t.x, t.y)) },
    { id: "notes4.ui-up", label: "👍 This design", icon: ThumbsUp, hint: "Into the prompt with a thumbs up", onSelect: (t) => void partToPrompt(elementAt(t.x, t.y), "up") },
    { id: "notes4.ui-down", label: "👎 This design: say what's wrong", icon: ThumbsDown, hint: "Into the prompt with a thumbs down; type the issue after it", onSelect: (t) => void partToPrompt(elementAt(t.x, t.y), "down") },
  ];
}
