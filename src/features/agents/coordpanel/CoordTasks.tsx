"use client";
/**
 * 🧭 COORDFLOW (J, 8 Dec 2026: "I want to see this list of thinking in the coordinator pane and i want to see it
 * hovering over this coordinator bar as a floating dotted list of its tasks to complete … make the merge job one of
 * these tasks so it can be the final one i press to put everything together"):
 *
 * the coordinator's own task list as dots standing on its bar (in the bar's slot, so the column keeps room for it and
 * nothing lies over a chat): a ring for a task to come, a turning ring for the one it is on, a filled dot for one done;
 * what it is doing this minute under the head; and the merge as the last dot, J's to press. The list folds to its head.
 * Numbers and words: taskDots.ts. The feed: helper/feeds/tokens.ts (each chat's update_plan calls).
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../context";
import { post } from "../panel/MessageVoid";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { doneWords, dotsOf, mergePress, nowWords, readyMerges, type Dot, type MergeLike, type PlanChat } from "./taskDots";

const FOLD_KEY = "polio.coordflow.tasksFolded";
const INK = "#ece6ff", SOFT = "#b9b0d6", GOLD = "#ffd86b";

function Mark({ state, tone }: { state: Dot["state"]; tone: string }) {
  const size = 11;
  if (state === "completed") return <span aria-hidden data-task-mark="done" style={{ width: size, height: size, borderRadius: 99, background: tone, flex: "none", display: "inline-block" }} />;
  if (state === "in_progress") return <span aria-hidden data-task-mark="now" className="animate-spin" style={{ width: size, height: size, borderRadius: 99, border: `2px solid ${tone}`, borderTopColor: "transparent", flex: "none", display: "inline-block", animationDuration: "1.4s" }} />;
  return <span aria-hidden data-task-mark="next" style={{ width: size, height: size, borderRadius: 99, border: `1.5px dotted ${SOFT}`, flex: "none", display: "inline-block" }} />;
}

export function CoordTasks({ coordId, merges, tone }: { coordId: string; merges: readonly MergeLike[] | null | undefined; tone: string }) {
  useTokensLive();
  const chat = useTokenStore((s) => (s.byId[coordId] ?? null) as PlanChat | null);
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 15_000); return () => window.clearInterval(t); }, []);
  const [folded, setFolded] = React.useState(false);
  React.useEffect(() => { try { setFolded(localStorage.getItem(FOLD_KEY) === "1"); } catch { /* private window */ } }, []);
  const fold = (on: boolean) => { setFolded(on); try { localStorage.setItem(FOLD_KEY, on ? "1" : "0"); } catch { /* still folds */ } };
  const [said, setSaid] = React.useState("");
  const dots = dotsOf(chat, merges, now);
  const doing = nowWords(chat, now);
  const ready = readyMerges(merges).length;
  const pressMerge = async () => {
    setSaid("sending…");
    const r = await post(`${HELPER_ORIGIN}/lanes/press`, mergePress(coordId, merges), true);
    setSaid(r.ok ? "sent: the coordinator merges on its next turn" : r.says);
  };
  return (
    <div data-coord-tasks={dots.length - 1} data-coord-tasks-folded={folded ? "" : undefined} className="flex shrink-0 flex-col" style={{ padding: "5px 10px 4px", gap: 3, color: INK, fontSize: 11.5, borderBottom: "1px dotted rgba(255,255,255,.18)" }}>
      <button type="button" data-coord-tasks-head="" aria-expanded={!folded} onClick={() => fold(!folded)} className="flex items-baseline gap-2 text-left" style={{ minWidth: 0 }}>
        <b style={{ color: tone, flex: "none" }}>{folded ? "▸" : "▾"} Tasks</b>
        <span style={{ color: SOFT, flex: "none" }}>{doneWords(dots)}</span>
        {doing ? <span data-coord-tasks-now="" title={doing} style={{ color: SOFT, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontStyle: "italic" }}>· {doing}</span> : null}
      </button>
      {folded ? null : (
        <ol data-coord-tasks-list="" className="m-0 flex list-none flex-col p-0" style={{ gap: 2, maxHeight: 190, overflowY: "auto", scrollbarWidth: "thin" }}>
          {dots.map((d) => d.merge ? (
            <li key={d.key} data-coord-task="merge" className="flex items-center gap-2" style={{ paddingTop: 2 }}>
              <span aria-hidden style={{ width: 11, height: 11, borderRadius: 3, background: ready ? GOLD : "transparent", border: `1.5px solid ${GOLD}`, flex: "none", display: "inline-block" }} />
              <button type="button" data-coord-merge-press={ready} onClick={() => void pressMerge()} title="The last task: the coordinator merges everything ready, one at a time, then checks the live site"
                className="rounded-md font-black" style={{ padding: "1px 9px", fontSize: 11, color: "#1c1400", background: GOLD, border: "none" }}>⤵ {d.words}</button>
              {said ? <span role="status" data-coord-merge-said="" style={{ color: SOFT, fontSize: 10.5 }}>{said}</span> : null}
            </li>
          ) : (
            <li key={d.key} data-coord-task={d.state} className="flex items-center gap-2" style={{ color: d.state === "completed" ? SOFT : INK, minWidth: 0 }}>
              <Mark state={d.state} tone={tone} />
              <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: d.state === "in_progress" ? 800 : 500 }} title={d.words}>{d.words}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
