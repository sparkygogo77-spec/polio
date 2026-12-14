"use client";
/**
 * 💬 COORDCHAT (J's mark-up, 12 Dec 2026 02:29, marks 4 and 5: "all of the controls should be hid behind the settings"):
 * one key shows every other control of the coordinator's head.
 *
 * 🛰 WORKPEEK (J, 13 Dec 2026 23:32: "make the task list a peak into the status line … as its own scrollable box but the
 * tasks should be a icon so i can always bring that list back up"): the task list is one line, the step it is on; a press
 * opens the list in a small box that scrolls, and its icon stays whatever the list does. Beside it, the background work's
 * own icon. Every chat has both: the coordinator in its head, the others in their open pane.
 */
import * as React from "react";
import { create } from "zustand";
import { ListChecks, SlidersHorizontal, Workflow } from "lucide-react";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { runningIn, stepNow } from "../coordpanel/peek/peek";
import { loadOpen, setOpen, usePeek, usePeekOpen } from "../coordpanel/peek/store";
import { WorkBox } from "../coordpanel/peek/WorkBox";
import { elapsed, nowOf, type LiveChat } from "./coordLive";
import { Mark, Tasks, useSecond } from "./LiveReply";

const useHead = create<{ controls: boolean }>(() => ({ controls: false }));
export const useHeadControls = () => useHead((s) => s.controls);

const key = (on: boolean, dim = false): React.CSSProperties => ({ display: "inline-flex", alignItems: "center", gap: 4, height: 24, padding: "0 6px", borderRadius: 7, fontSize: 11, fontWeight: 800, fontVariantNumeric: "tabular-nums", color: on ? "#04121c" : "#fff", background: on ? "#ffffffe0" : "rgba(0,0,0,.45)", border: "1px solid rgba(255,255,255,.4)", cursor: "pointer", opacity: dim ? 0.65 : 1 });
const ICON = { width: 13, height: 13 } as const;

/** Every coordinator opens as the last one did; any other chat as it was left. The work box stands ready in the coordinator's head, taking no room until something runs. */
function useOpen(id: string, coord: boolean) {
  React.useEffect(() => loadOpen(), []);
  const k = coord ? "coordinator" : id;
  const tasks = usePeekOpen((s) => s.tasks[k] ?? false), work = usePeekOpen((s) => s.work[k]);
  return { k, tasks, work: work ?? coord, asked: work !== undefined };
}
const useChat = (id: string) => { useTokensLive(); return useTokenStore((s) => s.byId[id]) as LiveChat | undefined; };

/** The two steady icons: the task list, and the background work. */
export function HeadTasksKey({ id, coord = false }: { id: string; coord?: boolean }) {
  const plan = useChat(id)?.plan, items = plan?.items ?? [];
  const open = useOpen(id, coord);
  const on = usePeek((s) => runningIn(s.byChat[id]?.read));
  const done = items.filter((x) => x.status === "completed").length;
  const taskWords = open.tasks ? "Fold its task list" : items.length ? "Show its task list" : "Its task list: none written yet";
  const workWords = open.work ? "Fold its background work" : "Its background work: workflows, helpers and commands";
  return (
    <>
      <button type="button" data-head-tasks-key={`${done}/${items.length}`} aria-expanded={open.tasks} title={taskWords} aria-label={items.length ? `Tasks: ${done} of ${items.length} done` : taskWords} onClick={(e) => { e.stopPropagation(); setOpen("tasks", open.k, !open.tasks); }} style={key(open.tasks, !items.length)}><ListChecks aria-hidden style={ICON} />{items.length ? `${done}/${items.length}` : null}</button>
      <button type="button" data-head-work-key={on} aria-expanded={open.work} title={workWords} aria-label={on ? `Background work: ${on} running` : workWords} onClick={(e) => { e.stopPropagation(); setOpen("work", open.k, !open.work); }} style={key(open.work)}><Workflow aria-hidden style={ICON} />{on || null}</button>
    </>
  );
}

/** Under the keys: the step it is on in one line, or the whole list; then the background work. */
export function HeadTasks({ id, scrub, coord = false }: { id: string; scrub: (s: string) => string; coord?: boolean }) {
  const chat = useChat(id), open = useOpen(id, coord);
  const busy = !!nowOf(chat, Date.now())?.busy, now = useSecond(busy), v = nowOf(chat, now);
  const items = chat?.plan?.items ?? [], step = v?.plan ? stepNow(items) : null;
  const took = v?.busy ? <span style={{ flex: "none", marginLeft: "auto", color: "#b9b3c6", fontVariantNumeric: "tabular-nums" }}>{elapsed(now - v.since)}</span> : null;
  const cut: React.CSSProperties = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
  return (
    <>
      {open.tasks ? (
        <div data-head-tasks="" onClick={(e) => e.stopPropagation()} style={{ marginTop: 6, borderRadius: 9, background: "rgba(0,0,0,.72)", fontSize: 11.5, lineHeight: "16px", maxHeight: 190, overflowY: "auto", overscrollBehavior: "contain", scrollbarWidth: "thin", cursor: "default" }}>
          {items.length ? <Tasks plan={{ ...chat!.plan!, items: items.map((x) => ({ ...x, content: scrub(x.content) })) }} folded={false} /> : <div data-head-tasks-none="" style={{ padding: "5px 10px", color: "#b9b3c6" }}>No task list yet.</div>}
          {v?.busy ? <div data-head-doing="" style={{ display: "flex", gap: 8, padding: "0 10px 6px", color: "#b9b3c6", minWidth: 0 }}><span style={cut}>{scrub(v.doing)}</span>{took}</div> : null}
        </div>
      ) : step ? (
        <button type="button" data-head-step={step.state} title="Show its task list" onClick={(e) => { e.stopPropagation(); setOpen("tasks", open.k, true); }} style={{ display: "flex", alignItems: "center", gap: 7, width: "100%", minWidth: 0, marginTop: 6, padding: "3px 9px", border: 0, borderRadius: 8, background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 11.5, lineHeight: "16px", textAlign: "left", cursor: "pointer" }}>
          <span data-coord-task={step.state} style={{ display: "inline-flex", flex: "none" }}><Mark state={step.state} /></span><span style={cut}>{scrub(step.words)}</span>{took}
        </button>
      ) : null}
      {open.work ? <WorkBox chat={id} scrub={scrub} quiet={!open.asked} /> : null}
    </>
  );
}

/** Any other chat's pane: the same two icons, the same line, the same boxes. */
export function PanePeek({ id, scrub }: { id: string; scrub: (s: string) => string }) {
  return (
    <div data-pane-peek={id} style={{ marginTop: 4 }}>
      <span style={{ display: "inline-flex", gap: 5 }}><HeadTasksKey id={id} /></span>
      <HeadTasks id={id} scrub={scrub} />
    </div>
  );
}

export function HeadControlsKey() {
  const open = useHeadControls();
  const words = open ? "Hide the controls" : "Settings: every control of this panel";
  return <button type="button" data-head-controls-key="" aria-expanded={open} aria-label={words} title={words} onClick={(e) => { e.stopPropagation(); useHead.setState({ controls: !open }); }} style={key(open)}><SlidersHorizontal aria-hidden style={ICON} /></button>;
}
