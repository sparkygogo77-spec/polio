"use client";
/**
 * 🧭 COORDFLOW (J, 8 Dec 2026: "lets make it extend from each chat pane so i can watch them live all as one graph in
 * the coordinator panel"): the one token graph (graph/TokenGraph.tsx, every bump a step, thinking a bright ring) inside
 * the coordinator's own column, under its chat panes: the coordinator and each of its chats one line in the pane's
 * colour, live every 5 s. It folds to its head line; the fold is kept in this browser.
 */
import * as React from "react";
import { TokenGraph } from "../graph/TokenGraph";
import type { ChatName } from "../graph/tokenLay";

const FOLD_KEY = "polio.coordflow.graphFolded";

export function ColumnGraph({ chats, tone }: { chats: readonly ({ id: string } & ChatName)[]; tone: string }) {
  const [folded, setFolded] = React.useState(false);
  React.useEffect(() => { try { setFolded(localStorage.getItem(FOLD_KEY) === "1"); } catch { /* private window */ } }, []);
  const fold = (on: boolean) => { setFolded(on); try { localStorage.setItem(FOLD_KEY, on ? "1" : "0"); } catch { /* still folds */ } };
  const ids = React.useMemo(() => chats.map((c) => c.id), [chats]);
  const names = React.useMemo(() => new Map(chats.map((c) => [c.id, c])), [chats]);
  if (!chats.length) return null;
  return (
    <section data-column-graph={chats.length} className="flex shrink-0 flex-col" style={{ gap: 4, padding: "6px 4px 2px", borderTop: `1px dotted ${tone}66` }}>
      <button type="button" data-column-graph-head="" aria-expanded={!folded} onClick={() => fold(!folded)} className="text-left" style={{ fontSize: 11.5, color: "#ece6ff" }}>
        <b style={{ color: tone }}>{folded ? "▸" : "▾"} Tokens</b> <span style={{ color: "#b9b0d6" }}>· this column's chats on one live graph</span>
      </button>
      {folded ? null : <TokenGraph only={ids} nameOf={(id) => names.get(id) ?? null} />}
    </section>
  );
}
