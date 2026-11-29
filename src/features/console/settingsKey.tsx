"use client";
/**
 * 🕹 CONSOLE3 Part 5 (J, 28 Nov 2026: "it should not be its own coordinator panel and the settings button should not be
 * in the coordinator panels terminal line, put it at the top near the chat slider and have the settings open in the body
 * of the coordinator panel"): the key stands in the C-Panel's head beside the chats slider (`SettingsHeadKey`), and
 * Settings opens in the C-Panel's own body in place of the chat cards (AgentsManager reads `body`); no second panel.
 *
 * Before (CONSOLE3, his mark "SETTINGS SHOULD BE WHERE LINE 11 IS!!!"): the Settings key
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

type SettingsDoor = { has: boolean; open: boolean; set: ((open: boolean) => void) | null; keys: number; body: React.ReactNode };
export const useSettingsDoor = create<SettingsDoor>(() => ({ has: false, open: false, set: null, keys: 0, body: null }));

/** The C-Panel says what it holds. */
export function useOfferSettings(has: boolean, open: boolean, set: ((open: boolean) => void) | undefined, body: React.ReactNode = null) {
  React.useEffect(() => { useSettingsDoor.setState({ has, open, set: set ?? null, body }); }, [has, open, set, body]);
  React.useEffect(() => () => useSettingsDoor.setState({ has: false, set: null, body: null }), []);
}

/** Settings is shown in the C-Panel's body (a head key is there to bring the chats back). */
export const useSettingsInBody = () => useSettingsDoor((s) => s.open && s.has && s.keys > 0 && !!s.body);

/** The key, in the C-Panel's head beside the chats slider. */
export function SettingsHeadKey({ style }: { style: React.CSSProperties }) {
  const has = useSettingsDoor((s) => s.has);
  const open = useSettingsDoor((s) => s.open);
  React.useEffect(() => {
    useSettingsDoor.setState((s) => ({ keys: s.keys + 1 }));
    return () => useSettingsDoor.setState((s) => ({ keys: Math.max(0, s.keys - 1) }));
  }, []);
  if (!has) return null;
  const words = open ? "Settings open: press to show the chats again" : "Settings: parts, look, motion, pages, site, draw (opens here, in place of the chats)";
  return (
    <button type="button" data-cpanel-settings-open="" data-settings-head-key="" data-panel-icon="settings" aria-pressed={open} title={words} aria-label={open ? "Settings open" : "Settings"}
      onClick={() => useSettingsDoor.getState().set?.(!open)} style={style}>
      <SlidersHorizontal aria-hidden style={{ width: 14, height: 14 }} />
    </button>
  );
}
