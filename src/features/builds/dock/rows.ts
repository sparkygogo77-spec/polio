/**
 * DOCK: the coordinator rows the Builds dock shows, from the Agents manager's columns. Pure, so a test reads it.
 */
import { coordLabel, currentOf, type Column } from "../../agents/manager.ts";
import type { LaneChat } from "../../agents/lanes.ts";

export interface DockRow {
  id: string;
  /** "C14 · 🧭 PIONEER": number, emoji, code word. */
  label: string;
  colour: string;
  /** "active" a live coordinator; "last" the most recently retired. */
  kind: "active" | "last";
  newest: boolean;
}

/** The rows the dock shows: every live coordinator, newest first, then the most recently retired one. Pure. */
export function dockRows(cols: Column[]): DockRow[] {
  const cur = currentOf(cols);
  const live = [...cols].sort((a, b) => b.n - a.n).map<DockRow>((c) => ({ id: c.id, label: coordLabel(c), colour: c.colours.outer, kind: "active", newest: c === cur }));
  const gone: LaneChat | undefined = cols.flatMap((c) => c.retired)[0];
  if (gone) {
    const n = /(\d+)/.exec(gone.realName ?? gone.name)?.[1] ?? "";
    live.push({ id: gone.id, label: coordLabel({ label: `C${n}`, name: gone.name, coord: gone }), colour: gone.colour ?? "#8a8499", kind: "last", newest: false });
  }
  return live;
}


/**
 * LIVE (Merges 95): the Helper is connected when ITS page says this browser is paired ("live"), and no send has come
 * back refused since. Not the Builder's own read of `/health`, which Chrome may refuse on the https site while the
 * Helper's page in the frame still loads.
 */
export const pairedHere = (c: { frame: string; refused: boolean }) => c.frame === "live" && !c.refused;
