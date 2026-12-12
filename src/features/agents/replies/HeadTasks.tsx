"use client";
/**
 * 💬 COORDCHAT (J's mark-up, 12 Dec 2026 02:29, marks 4 and 5: "lets put the tasks as a abox that opens below the top row
 * of the top c panel that takes up the green existing there and all of the controls should be hid behind the settings"):
 * the coordinator's head is its top row, its task list right under it, and one key that shows every other control.
 */
import * as React from "react";
import { create } from "zustand";
import { ListChecks, SlidersHorizontal } from "lucide-react";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { elapsed, nowOf, type LiveChat } from "./coordLive";
import { Tasks, useSecond } from "./LiveReply";

const KEY = "polio.coordHead.v1";
/** Kept in this browser: the task box starts open, the controls shut. */
const useHead = create<{ tasks: boolean; controls: boolean; loaded: boolean }>(() => ({ tasks: true, controls: false, loaded: false }));
function load() {
  if (useHead.getState().loaded) return;
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { tasks?: unknown }; useHead.setState({ loaded: true, ...(typeof v.tasks === "boolean" ? { tasks: v.tasks } : {}) }); } catch { useHead.setState({ loaded: true }); }
}
const flipTasks = () => { const tasks = !useHead.getState().tasks; useHead.setState({ tasks }); try { localStorage.setItem(KEY, JSON.stringify({ tasks })); } catch { /* this visit only */ } };
export const useHeadControls = () => useHead((s) => s.controls);

const key = (on: boolean): React.CSSProperties => ({ display: "inline-flex", alignItems: "center", gap: 4, height: 24, padding: "0 6px", borderRadius: 7, fontSize: 11, fontWeight: 800, fontVariantNumeric: "tabular-nums", color: on ? "#04121c" : "#fff", background: on ? "#ffffffe0" : "rgba(0,0,0,.45)", border: "1px solid rgba(255,255,255,.4)", cursor: "pointer" });

function useNow(id: string) {
  useTokensLive();
  React.useEffect(() => load(), []);
  const chat = useTokenStore((s) => s.byId[id]) as LiveChat | undefined;
  const now = useSecond(!!nowOf(chat, Date.now())?.busy);
  return { v: nowOf(chat, now), now };
}

/** In the top row, after the questions and the cube. */
export function HeadTasksKey({ id }: { id: string }) {
  const { v } = useNow(id);
  const open = useHead((s) => s.tasks);
  if (!v?.plan) return null;
  const done = v.plan.items.filter((x) => x.status === "completed").length;
  return <button type="button" data-head-tasks-key={`${done}/${v.plan.items.length}`} aria-expanded={open} title={open ? "Fold its task list" : "Show its task list"} aria-label={`Tasks: ${done} of ${v.plan.items.length} done`} onClick={(e) => { e.stopPropagation(); flipTasks(); }} style={key(open)}><ListChecks aria-hidden style={{ width: 13, height: 13 }} />{done}/{v.plan.items.length}</button>;
}

/** Under the top row, over the head's own colour. */
export function HeadTasks({ id, scrub }: { id: string; scrub: (s: string) => string }) {
  const { v, now } = useNow(id);
  const open = useHead((s) => s.tasks);
  if (!open || !v?.plan) return null;
  return (
    <div data-head-tasks="" style={{ marginTop: 7, borderRadius: 9, background: "rgba(0,0,0,.72)", fontSize: 11.5, lineHeight: "16px", maxHeight: 190, overflowY: "auto", overscrollBehavior: "contain", scrollbarWidth: "thin" }}>
      <Tasks plan={v.plan} folded={false} />
      {v.busy ? <div data-head-doing="" style={{ display: "flex", gap: 8, padding: "0 10px 6px", color: "#a09ba8", minWidth: 0 }}><span style={{ minWidth: 0, flex: "1 1 auto", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{scrub(v.doing)}</span><span style={{ flex: "none", fontVariantNumeric: "tabular-nums" }}>{elapsed(now - v.since)}</span></div> : null}
    </div>
  );
}

export function HeadControlsKey() {
  const open = useHeadControls();
  const words = open ? "Hide the controls" : "Settings: every control of this panel";
  return <button type="button" data-head-controls-key="" aria-expanded={open} aria-label={words} title={words} onClick={(e) => { e.stopPropagation(); useHead.setState({ controls: !open }); }} style={key(open)}><SlidersHorizontal aria-hidden style={{ width: 13, height: 13 }} /></button>;
}
