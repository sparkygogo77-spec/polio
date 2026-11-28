"use client";
/**
 * ⌨️ START KEYS (J, 27 Nov 2026: "I need a setting to automatically start these two because i was trying to get to a
 * popup that only exists on hover"): one key starts Mark up and one starts the crosshair, so the pointer never has to
 * leave what it is over. Both are set in Settings → Mark up, and never fire while typing in a box.
 */
import * as React from "react";
import { comboMatches, parseShortcut } from "@/core/lib/keys";
import { isTypingTarget } from "@/core/lib/env";
import { getSetting } from "@/core/settings/store";
import { togglePick } from "@/features/studio/interface/pick/PickMode";
import { toggleMarkup } from "./store";

export const MARKUP_KEY = "markup.key";
export const PICK_KEY = "markup.pickKey";

const matches = (spec: string | undefined, e: KeyboardEvent) => {
  const combos = spec?.trim() ? parseShortcut(spec) : [];
  return combos.length === 1 && !!combos[0]!.key && comboMatches(combos[0]!, e);
};

/** Installs the two keys while the Builder is open. */
export function useStartKeys() {
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat || isTypingTarget(e.target)) return;
      const run = matches(getSetting<string>(MARKUP_KEY), e) ? toggleMarkup : matches(getSetting<string>(PICK_KEY), e) ? togglePick : null;
      if (!run) return;
      e.preventDefault();
      e.stopPropagation();
      run();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
}
