"use client";
/** 🎯 CROSSCHIP: takes a chip out of whichever prompt box holds it, as a key press would. */
import { keptLine, removeToken } from "@/features/agents/panel/inlineTokens";
import { changeBox } from "@/features/agents/panel/mention/focus";

export function dropChip(raw: string, box?: HTMLTextAreaElement | null): boolean {
  const el = box ?? [...document.querySelectorAll<HTMLTextAreaElement>("textarea")].find((t) => keptLine(t.value).includes(raw));
  if (!el) return false;
  return changeBox(el, (text, caret) => {
    const at = text.indexOf(raw), next = removeToken(text, raw);
    return { text: next, caret: caret > at ? Math.max(Math.min(at, next.length), caret - (text.length - next.length)) : caret };
  });
}
