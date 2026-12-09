"use client";
/**
 * ✨ NEWSHOVER (J, 8 Dec 2026, 01:53): each chat pane lists the What's new lines its chat added (`addsOf.ts`).
 *
 * 🟡 GOLDTEXT (J, 8 Dec 21:00: "remove the "added line" on top and just make the lines gold. but they do work, they
 * should go away one i click each away or i can click the bottom and the ones above go with it, reset the ugly
 * highlight boxes i put on each box because it wasnt acting right when i tried editing the interfaces"):
 *   · no "✨ Added · hover to see it" header row: the lines alone, in gold;
 *   · a press on a line clears it AND every line above it (press the top one to clear one at a time, the bottom one
 *     to clear them all); what is cleared is kept in this browser (`polio.paneAdds.gone.v1`) and in every pane;
 *   · no hover boxes: the line no longer gets a box behind it, and hovering no longer opens panels by itself or draws
 *     the glowing outline on the workspace (it fought his interface edits). The whole line shows on hover.
 */
import * as React from "react";
import { create } from "zustand";
import { MERGES } from "./merges";
import { addsFor, throughKeys } from "./addsOf";

const SANS = "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif";
const DIM = "#a59fb8";
/** The gold of the lines. */
export const ADD_GOLD = "#ffd666";
const SHOWN = 4;
const GONE_KEY = "polio.paneAdds.gone.v1";

const useGone = create<{ gone: Record<string, true>; loaded: boolean }>(() => ({ gone: {}, loaded: false }));
function loadGone() {
  if (useGone.getState().loaded || typeof window === "undefined") return;
  let gone: Record<string, true> = {};
  try { const v = JSON.parse(window.localStorage.getItem(GONE_KEY) ?? "[]") as unknown; if (Array.isArray(v)) for (const k of v) if (typeof k === "string") gone[k] = true; } catch { gone = {}; }
  useGone.setState({ gone, loaded: true });
}
function clearLines(keys: readonly string[]) {
  const gone = { ...useGone.getState().gone };
  for (const k of keys) gone[k] = true;
  useGone.setState({ gone });
  try { window.localStorage.setItem(GONE_KEY, JSON.stringify(Object.keys(gone).slice(-500))); } catch { /* cleared in this tab only */ }
}

/** The pane's What's new lines still standing; nothing when its chat added none or every one was cleared. */
export function PaneAdds({ code }: { code?: string | null }) {
  React.useEffect(loadGone, []);
  const gone = useGone((s) => s.gone);
  const adds = React.useMemo(() => addsFor(MERGES, code).filter((a) => !gone[a.key]), [code, gone]);
  const [more, setMore] = React.useState(false);
  if (!adds.length) return null;
  const list = more ? adds : adds.slice(0, SHOWN);
  return (
    <div data-pane-adds={code ?? ""} className="flex min-w-0 flex-col" style={{ gap: 1, marginTop: 3, font: `600 10.5px/1.3 ${SANS}` }} onClick={(e) => e.stopPropagation()}>
      {list.map((a, i) => (
        <button key={a.key} type="button" data-pane-add={a.key} onClick={() => clearLines(throughKeys(list, i))}
          title={`${a.words}\n\nPress to clear this line${i ? ` and the ${i === 1 ? "one" : i} above it` : ""}`}
          aria-label={`${a.words}. Press to clear this line${i ? " and the ones above it" : ""}`}
          className="block min-w-0 truncate text-left" style={{ color: ADD_GOLD, background: "none", border: 0, padding: 0, margin: 0, font: "inherit", cursor: "pointer" }}>
          {a.words}
        </button>
      ))}
      {adds.length > SHOWN ? (
        <button type="button" data-pane-adds-more="" onClick={() => setMore((m) => !m)} className="self-start" style={{ color: DIM, fontSize: 10, background: "none", border: 0, padding: 0, cursor: "pointer" }}>
          {more ? "▴ fewer" : `+${adds.length - SHOWN} more`}
        </button>
      ) : null}
    </div>
  );
}
