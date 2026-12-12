"use client";
/**
 * 🧭 COORDFLOW (J, 8 Dec 2026: "lets make it extend from each chat pane so i can watch them live all as one graph in
 * the coordinator panel"): the one token graph inside
 * the coordinator's own column, under its chat panes: the coordinator and each of its chats one line in the pane's
 * colour, live every 5 s. It folds to its head line; the fold is kept in this browser.
 * 📈 USAGELIVE (J, 11 Dec: "a little rectangular portion for it floating under the top part maybe instaed of below the
 * chat panes as a toggle button"): docked, it sits under the head; the chart is the Usage page's own (usage/live).
 */
import * as React from "react";
import type { ChatName } from "../graph/tokenLay";
import { UsageLive } from "../../usage/live/UsageLive";

const FOLD_KEY = "polio.coordflow.graphFolded";

export function ColumnGraph({ chats, tone }: { chats: readonly ({ id: string } & ChatName)[]; tone: string }) {
  const [folded, setFolded] = React.useState(false);
  React.useEffect(() => { try { setFolded(localStorage.getItem(FOLD_KEY) === "1"); } catch { /* private window */ } }, []);
  const fold = (on: boolean) => { setFolded(on); try { localStorage.setItem(FOLD_KEY, on ? "1" : "0"); } catch { /* still folds */ } };
  /* The panel hands a new list at every draw: keep the same one while nothing in it changed. */
  const sig = chats.map((c) => [c.id, c.label, c.emoji, c.colour].join("|")).join(";");
  const same = React.useMemo(() => chats, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!chats.length) return null;
  return (
    <section data-column-graph={chats.length} className="flex shrink-0 flex-col" style={{ gap: 4, padding: "6px 4px 2px", borderTop: `1px dotted ${tone}66` }}>
      <button type="button" data-column-graph-head="" aria-expanded={!folded} onClick={() => fold(!folded)} className="text-left" style={{ fontSize: 11.5, color: "#ece6ff" }}>
        <b style={{ color: tone }}>{folded ? "▸" : "▾"} Usage</b>
      </button>
      {folded ? null : <UsageLive only={same} compact />}
    </section>
  );
}
