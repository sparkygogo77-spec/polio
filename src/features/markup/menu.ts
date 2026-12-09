/**
 * ✏️ MARKUP3 (J, 8 Dec 2026 19:58: "make the right click menu i made the universal one throughout the entire website and
 * implement the ability to use the cross hair import interface button we have as an option within, markup as well, make
 * controls that i would use and a recommendations panel of controls that i can get rid of or keep"; 20:21: "make right
 * click for everything the customize button … i need relevant options for everything i click on"):
 *
 * every right-click anywhere on the Builder (the one menu, `core/context-menu`, which now also opens over the sandbox)
 * ends with Mark up here and the crosshair import, then the controls J kept, then "Suggested controls": a short list
 * he ticks to keep (it moves up into the menu) or unticks to drop. Kept in this browser.
 */
import { Copy, Crosshair, MapPin, MessageSquare, PanelTop, PenLine, Sparkles } from "lucide-react";
import type { ContextTarget, MenuEntry } from "@/core/types";

export const KEPT_KEY = "polio.menu.kept.v1";

export type Suggestion = { id: string; label: string; hint: string; run: (t: ContextTarget) => void };

const words = (t: ContextTarget) => (t.element instanceof HTMLElement ? t.element.innerText : t.element.textContent ?? "").trim().slice(0, 4000);
const clip = (s: string) => { void navigator.clipboard?.writeText(s).catch(() => undefined); };

/** Where an element is, as a short CSS path an agent can find again. */
export function whereOf(el: Element | null): string {
  const parts: string[] = [];
  for (let e = el, i = 0; e && e !== document.body && i < 6; e = e.parentElement, i++) {
    const data = [...e.attributes].find((a) => a.name.startsWith("data-") && a.name !== "data-ctx-id");
    if (e.id) { parts.unshift(`#${e.id}`); break; }
    parts.unshift(data ? `[${data.name}${data.value ? `="${data.value.slice(0, 40)}"` : ""}]` : e.tagName.toLowerCase());
  }
  return parts.join(" > ");
}

/** The suggestions: things J (or an agent) would reach for on anything he right-clicks. */
export const SUGGESTED: Suggestion[] = [
  { id: "copy-words", label: "Copy its words", hint: "The words of what you right-clicked", run: (t) => clip(words(t)) },
  { id: "copy-where", label: "Copy where it is (for a chat)", hint: "A short path a chat can find this by", run: (t) => clip(whereOf(t.element === document.body ? document.elementFromPoint(t.x, t.y) : t.element)) },
  { id: "coordinator", label: "Open the coordinator panel", hint: "The C-Panel", run: () => { void import("@/features/agents/store").then((m) => m.openDock()); } },
  { id: "float", label: "Float the coordinator panel", hint: "Its live twin over the board", run: () => { void import("@/features/agents/FloatPanel").then((m) => m.toggleFloat()); } },
];
const ICON: Record<string, typeof Copy> = { "copy-words": Copy, "copy-where": MapPin, coordinator: MessageSquare, float: PanelTop };

export function readKept(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEPT_KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x): x is string => SUGGESTED.some((s) => s.id === x)) : []; } catch { return []; }
}
export function setKept(id: string, keep: boolean): string[] {
  const next = keep ? [...new Set([...readKept(), id])] : readKept().filter((x) => x !== id);
  try { localStorage.setItem(KEPT_KEY, JSON.stringify(next)); } catch { /* this page only */ }
  return next;
}

/** The entries every right-click ends with. `act` carries Mark up and the crosshair (kept out so this stays pure). */
export function universalEntries(kept: readonly string[], act: { markup: (t: ContextTarget) => void; pick: () => void }): MenuEntry[] {
  const out: MenuEntry[] = [
    { type: "separator" },
    { id: "markup3.markup", label: "Mark up here", icon: PenLine, hint: "Draw and write on what you right-clicked", onSelect: (t) => act.markup(t) },
    { id: "markup3.pick", label: "Import with the crosshair", icon: Crosshair, hint: "Pick a part onto a board", onSelect: () => act.pick() },
  ];
  for (const s of SUGGESTED) if (kept.includes(s.id)) out.push({ id: `markup3.kept.${s.id}`, label: s.label, icon: ICON[s.id], hint: s.hint, onSelect: (t) => s.run(t) });
  out.push({
    id: "markup3.suggested", label: "Suggested controls", icon: Sparkles, hint: "Tick to keep in this menu, untick to drop",
    children: SUGGESTED.map((s) => ({ id: `markup3.keep.${s.id}`, label: s.label, hint: s.hint, checked: kept.includes(s.id), onSelect: () => { setKept(s.id, !kept.includes(s.id)); } })),
  });
  return out;
}
