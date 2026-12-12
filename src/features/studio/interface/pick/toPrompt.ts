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
 * - 🎯 CROSSCHIP (19:15, 20:11): the chip is the part's own picture (`chipStore`), taken as it goes in; `areaToPrompt` does the
 *   same for a boxed area of the screen.
 * The chip's name and its code file are kept (`keepRef`), so Send spells out which part it is.
 */
import { MessageSquarePlus, ThumbsDown, ThumbsUp } from "lucide-react";
import { publish } from "@/core/toasts/store";
import type { MenuEntry } from "@/core/types";
import { insertAt, tokensIn, uiToken, unbroken } from "@/features/agents/panel/inlineTokens";
import { changeBox, lastPromptBox } from "@/features/agents/panel/mention/focus";
import { readRefs } from "@/features/agents/panel/mention/refs";
import { codeOf, loadHooks, nameOf, partAt } from "./dissect";
import { keepMeta, pictureFailed, setChipPicture } from "./chipStore";
import { holderOf, partsIn, pathTo, pictureOfPart } from "./partPicture";
import type { Crop } from "./snapshot";

export type Verdict = "up" | "down" | "remove";
const SAID: Record<Verdict, string> = { up: "J likes this design", down: "J does not like this design", remove: "J wants this part removed" };

/** The next part number: one past any part chip kept or in the line. */
function nextN(box: HTMLTextAreaElement): number {
  let n = 0;
  for (const k of Object.keys(readRefs())) { const m = /^\[ui\s(\d+)/.exec(k); if (m) n = Math.max(n, Number(m[1])); }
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

/** What goes before the chip in the line, and after it. */
const dressed = (token: string, v?: Verdict) => (v === "up" ? `👍 ${token}` : v === "down" ? `👎 ${token}` : v === "remove" ? `${token} remove this` : token);

const NAME = 16;

/** Puts a chip in the line at once; its picture and the parts in it follow when they are ready. */
function land(el: Element, d: { name: string; where: string }, noise: RegExp, verdict?: Verdict, area?: Crop): { token: string; ready: Promise<boolean> } | null {
  const box = lineBox();
  if (!box) {
    publish({ key: "ui-chip", title: "No prompt line open", body: "Open the C-Panel, then add the part again.", level: "info", source: "notes4" });
    return null;
  }
  /* Short enough to stay on one line of the box with its picture; the whole name is on the hover and in what Send says. */
  const token = unbroken(uiToken(nextN(box), d.name.slice(0, NAME).trim()));
  const r = el.getBoundingClientRect();
  const at: Crop = area ?? { x: r.left, y: r.top, w: r.width, h: r.height };
  const meta = {
    token, name: d.name, where: d.where, said: verdict ? SAID[verdict] : "", path: pathTo(el, noise), w: Math.round(at.w), h: Math.round(at.h), parts: [], moved: "", at: Date.now(),
    ...(area ? { area: { x: area.x - r.left, y: area.y - r.top, w: area.w, h: area.h } } : {}),
  };
  keepMeta(meta);
  changeBox(box, (text, caret) => insertAt(text, caret, dressed(token, verdict)));
  const ready = (async () => {
    /* The copy of the part is made first, before anything on the page has moved on. */
    const picture = pictureOfPart(el, area);
    const parts = await partsIn(el, at, !area).catch(() => []);
    keepMeta({ ...meta, parts });
    try { await setChipPicture(token, await picture); return true; } catch { pictureFailed(token); return false; }
  })();
  return { token, ready };
}

/** Puts a part in the prompt line as a chip (with 👍 or 👎 before it when given). False when there is no line to put it in. */
export async function partToPrompt(el: Element | null, verdict?: Verdict): Promise<boolean> {
  return !!(await partChip(el, verdict));
}
/** The same, giving the chip back: its token, and when its picture is there. */
export async function partChip(el: Element | null, verdict?: Verdict) {
  const d = await describePart(el);
  if (!el || !d) return null;
  const idx = await loadHooks();
  return land(partAt(el, idx) ?? el, d, idx.noise, verdict);
}

/** 🎯 CROSSCHIP (J, 16 Nov: "select and reduce to a small area for changes that arent limited to strokes just re arrangement"): a boxed area of the screen as a chip. */
export async function areaChip(box: Crop) {
  const idx = await loadHooks();
  const el = holderOf(box);
  const d = await describePart(el);
  return land(el, { name: `Area of ${d?.name ?? "the screen"}`, where: d?.where ?? "" }, idx.noise, undefined, box);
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
