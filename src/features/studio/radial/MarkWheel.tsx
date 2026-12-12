"use client";
/**
 * 📝 NOTELINE (J, 11 Dec 2026: "markup setting should be in the right click wheel"): Mark up's tools as keys of the
 * right-click wheel. A key opens Mark up with that tool in hand. The board's own wheel holds one "Mark up" key that turns
 * into this ring at the same place (`openMarkWheel`); the C-Panel's wheel has the same keys one step in (`MARK_KEYS`).
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { ArrowRight, Focus, Move, Pencil, PenLine, SquareDashed, SquarePlus, Type, ZoomIn, type LucideIcon } from "lucide-react";
import { openMarkup } from "@/features/markup/store";
import { SmallWheel, type WheelKey } from "./SmallWheel";

const TOOLS: [tool: string, label: string, icon: LucideIcon][] = [
  ["auto", "Draw", Pencil], ["area", "Area", SquareDashed], ["move", "Move", Move], ["arrow", "Arrow", ArrowRight],
  ["create", "Create", SquarePlus], ["rename", "Words", Type], ["edges", "Edges", ZoomIn], ["focus", "Focus", Focus],
];

/** Mark up with `tool` in hand: its layer may still be on its way in, so the tool is named again until it is drawn. */
export function markWith(tool: string) {
  openMarkup();
  let tries = 0;
  const name = () => {
    window.dispatchEvent(new CustomEvent("console:mark-tool", { detail: tool }));
    if (!document.querySelector(`[data-markup-tool="${tool}"][aria-pressed="true"]`) && tries++ < 40) window.setTimeout(name, 50);
  };
  window.setTimeout(name, 0);
}
export const MARK_KEYS: WheelKey[] = TOOLS.map(([id, label, icon]) => ({ id: `mark-${id}`, label, icon, act: () => markWith(id) }));
export const MARK_KEY: WheelKey = { id: "mark", label: "Mark up", icon: PenLine, keys: MARK_KEYS };

const useMarkWheel = create<{ at: { x: number; y: number } | null }>(() => ({ at: null }));
export const openMarkWheel = (x: number, y: number) => useMarkWheel.setState({ at: { x, y } });

/** Drawn beside the part wheel; nothing until it is opened. */
export function MarkWheelHost() {
  const at = useMarkWheel((s) => s.at);
  if (!at) return null;
  return createPortal(<SmallWheel data-mark-wheel="" at={at} keys={MARK_KEYS} title="Mark up" onClose={() => useMarkWheel.setState({ at: null })} />, document.body);
}
