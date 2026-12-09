/**
 * 🗂 PANE3: which layout the sandbox pane uses and which tab is open, remembered in this browser (the tab per sandbox).
 * Pure helpers, no React, so `tests/pane3-unit.mjs` runs them with Node alone.
 *
 * Layouts (J's picture round): "tabs3" World · Creature · Fight; "tabs2" World · Creature (Fight folded into
 * Creature); "folds" one column, every section folded to a one-line head; "rail" a slim strip of icons that opens one
 * section at a time beside it. "all" is every section open in one column: what a test driver gets when it has not
 * chosen a layout, so the senses, fights, biomes, playin and groundup tests keep finding their controls.
 */
export type Layout = "icons" | "tabs3" | "tabs2" | "folds" | "rail" | "all";
export type Tab = "world" | "creature" | "fight";
export const LAYOUTS: Layout[] = ["icons", "tabs3", "tabs2", "folds", "rail"];
/** 🧰 SANDPANELS (J, 9 Dec): every panel its own icon in the sandbox's top left, opened one press each. */
export const DEFAULT_LAYOUT: Layout = "icons";
export const LAYOUT_KEY = "polio.sandbox.layout.v1";
export const TAB_KEY = "polio.sandbox.tabs.v1";

type Store = { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void } | null | undefined;

/** The layout chosen in this browser; a test driver with none chosen gets every section open. */
export function layoutOf(store: Store, driver: boolean): Layout {
  let v: string | null = null;
  try { v = store?.getItem(LAYOUT_KEY) ?? null; } catch { /* private window */ }
  if (v === "all" || (LAYOUTS as string[]).includes(v ?? "")) return v as Layout;
  return driver ? "all" : DEFAULT_LAYOUT;
}

/** The tabs a layout shows, in order (none for the column layouts). */
export function tabsOf(layout: Layout): Tab[] {
  return layout === "tabs3" ? ["world", "creature", "fight"] : layout === "tabs2" ? ["world", "creature"] : [];
}

/** Which tab a section lands on in this layout (two tabs: Fight goes into Creature). */
export function tabFor(layout: Layout, tab: Tab): Tab {
  return layout === "tabs2" && tab === "fight" ? "creature" : tab;
}

/** The sandbox's key for the remembered tab: its main model's file (the same sandbox opens on the same tab). */
export function sandboxKey(url: string | undefined): string {
  if (!url) return "view";
  try { return new URL(url).searchParams.get("path") ?? url; } catch { return url; }
}

function readTabs(store: Store): Record<string, string> {
  try { return JSON.parse(store?.getItem(TAB_KEY) ?? "{}") as Record<string, string>; } catch { return {}; }
}

/** The tab this sandbox had open (Creature the first time), kept to the tabs this layout has. */
export function tabOf(store: Store, key: string, tabs: Tab[]): Tab {
  const v = readTabs(store)[key] as Tab | undefined;
  if (v && tabs.includes(v)) return v;
  return tabs.includes("creature") ? "creature" : tabs[0] ?? "creature";
}

export function keepTab(store: Store, key: string, tab: Tab): void {
  try { store?.setItem(TAB_KEY, JSON.stringify({ ...readTabs(store), [key]: tab })); } catch { /* private window */ }
}
