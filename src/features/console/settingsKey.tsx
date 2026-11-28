"use client";
/**
 * 🕹 CONSOLE3 (J, 28 Nov 2026, his mark on the C-Panel: "SETTINGS SHOULD BE WHERE LINE 11 IS!!!"): the Settings key
 * stands at the left of the coordinator's bottom terminal line, where the "+N" edits count sits, instead of a row of
 * its own under the panel. It is the one door to the Settings section: pressed, the section opens under the
 * coordinator (pressed again, it folds). A press on a part on the board no longer opens it (StudioPage `wanted`).
 *
 * The C-Panel (AgentsLeft) says whether it has a Settings section and whether it is open; the line (AgentsManager)
 * draws the key. While no line draws it (no coordinator docked), the C-Panel keeps its own Settings row.
 */
import * as React from "react";
import { create } from "zustand";
import { SlidersHorizontal } from "lucide-react";

type SettingsDoor = { has: boolean; open: boolean; set: ((open: boolean) => void) | null; keys: number };
export const useSettingsDoor = create<SettingsDoor>(() => ({ has: false, open: false, set: null, keys: 0 }));

/** The C-Panel says what it holds. */
export function useOfferSettings(has: boolean, open: boolean, set: ((open: boolean) => void) | undefined) {
  React.useEffect(() => { useSettingsDoor.setState({ has, open, set: set ?? null }); }, [has, open, set]);
  React.useEffect(() => () => useSettingsDoor.setState({ has: false, set: null }), []);
}

/** The key, at the left of the terminal line. */
export function SettingsLineKey({ tone }: { tone: string }) {
  const has = useSettingsDoor((s) => s.has);
  const open = useSettingsDoor((s) => s.open);
  React.useEffect(() => {
    useSettingsDoor.setState((s) => ({ keys: s.keys + 1 }));
    return () => useSettingsDoor.setState((s) => ({ keys: Math.max(0, s.keys - 1) }));
  }, []);
  if (!has) return null;
  const words = open ? "Fold the settings" : "Open the settings: parts, look, motion, pages, site, draw";
  return (
    <button type="button" data-cpanel-settings-open="" data-settings-line-key="" aria-pressed={open} title={words} aria-label={words}
      onClick={() => useSettingsDoor.getState().set?.(!open)}
      style={{ flex: "none", alignSelf: "flex-end", display: "inline-flex", alignItems: "center", gap: 4, height: 22, margin: "5px 0 5px 4px", padding: "0 6px", borderRadius: 6, fontSize: 11.5, fontWeight: 800, color: open ? "#04121c" : tone, background: open ? tone : `${tone}26`, border: `1px solid ${tone}aa`, boxShadow: `0 1px 0 ${tone}44, inset 0 1px 0 rgba(255,255,255,.14)`, cursor: "pointer" }}>
      <SlidersHorizontal aria-hidden style={{ width: 13, height: 13 }} />Settings
    </button>
  );
}
