"use client";
/**
 * 🧭 WORKSPACE2 (J, 29 Nov 2026: "shouldnt be able to open library over a question it should switch to associated info
 * in the cpanel for everytime theres something in the workspace"): the space right of the C-Panel holds one thing at a
 * time. A question or picture round, a check's picture, a model, an inbox view (Questions, Pictures, the Library, a
 * build folder), Graphs or the skill tree: opening one closes whichever was there.
 *
 * Each view keeps its own open state where it always lived; this file only watches them (zustand `.subscribe`, outside
 * React) and, when one opens, shuts the others. Views held in React state (rounds and checks, in AgentsManager) hand in
 * their own closer with `useWorkspaceSlot`.
 */
import * as React from "react";
import { create } from "zustand";
import { closeInbox, useInbox } from "./inbox/store";
import { openGraphs, useGraphs } from "./graphs/GraphsPage";
import { closeSkillTree, useSkillTree } from "./skilltree/store";
import { setColumns, useFloatModels } from "../models/float/store";

export type WorkspaceWho = "round" | "check" | "model" | "inbox" | "graphs" | "skilltree";

/** What is in the workspace now, or null when the board shows. */
export const useWorkspace = create<{ who: WorkspaceWho | null }>(() => ({ who: null }));

const closers = new Map<WorkspaceWho, Set<() => void>>();
const add = (who: WorkspaceWho, close: () => void) => {
  const set = closers.get(who) ?? new Set();
  set.add(close);
  closers.set(who, set);
  return () => { set.delete(close); };
};
add("inbox", closeInbox);
add("graphs", () => openGraphs(false));
add("skilltree", closeSkillTree);
add("model", () => { if (useFloatModels.getState().columns.length) setColumns([]); });

/** `who` opened: it is the one thing in the workspace, and every other view shuts. */
export function claimWorkspace(who: WorkspaceWho) {
  if (useWorkspace.getState().who === who) return;
  useWorkspace.setState({ who });
  for (const [other, set] of closers) if (other !== who) for (const close of [...set]) close();
}
/** `who` shut on its own: the workspace is empty, unless something else already holds it. */
export function releaseWorkspace(who: WorkspaceWho) {
  if (useWorkspace.getState().who === who) useWorkspace.setState({ who: null });
}

/** Follow a store's "is it open" and claim or release as it changes. */
function watch<S>(store: { getState: () => S; subscribe: (fn: (s: S, prev: S) => void) => () => void }, who: WorkspaceWho, isOpen: (s: S) => boolean) {
  if (isOpen(store.getState())) useWorkspace.setState({ who });
  store.subscribe((s, prev) => {
    const now = isOpen(s), was = isOpen(prev);
    if (now && !was) claimWorkspace(who);
    else if (!now && was) releaseWorkspace(who);
  });
}
if (typeof window !== "undefined") {
  watch(useInbox, "inbox", (s) => s.open !== null || s.folder !== null);
  watch(useGraphs, "graphs", (s) => s.open);
  watch(useSkillTree, "skilltree", (s) => s.owner !== null);
  watch(useFloatModels, "model", (s) => s.columns.length > 0);
  (window as unknown as { __workspace?: unknown }).__workspace = { who: () => useWorkspace.getState().who };
}

/**
 * A view held in React state: while `open`, it holds the workspace (claimed as it opens); when another view claims the
 * workspace, `close` runs. The latest `close` is always the one called.
 */
export function useWorkspaceSlot(who: WorkspaceWho, open: boolean, close: () => void) {
  const latest = React.useRef(close);
  latest.current = close;
  React.useEffect(() => add(who, () => latest.current()), [who]);
  React.useEffect(() => {
    if (open) claimWorkspace(who);
    else releaseWorkspace(who);
  }, [who, open]);
}
