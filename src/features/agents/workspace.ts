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
import { restoringView, setColumns, useFloatModels } from "../models/float/store";
import { leaveHome, useHome } from "@/features/home/store";
import { useFiles } from "./coordpanel/files/store";
import { useLibraryAt } from "../modlib/at";
import { showPages, useWorkspacePages } from "@/core/shell/workspacePages";

/* 🪟 WORKSPACE4: "page", the tabs of pages opened beside the coordinator (`core/shell/workspacePages.ts`). */
export type WorkspaceWho = "round" | "check" | "model" | "inbox" | "graphs" | "skilltree" | "page";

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
/* Pages are hidden, not closed: their tabs stay, and the "pages open" chip brings them back. */
add("page", () => showPages(false));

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
/*
 * 🧭 WORKSPACE3 (J, 29 Nov 2026: "it should switch to associated info in the cpanel for everytime theres something in
 * the workspace"): the C-Panel's Files follow what is open. A model in the workspace opens Files on that model's
 * project; the Library opens Files on the project it shows. When that thing shuts (or a round or question takes the
 * workspace), Files shut again, unless J moved them somewhere else himself in the meantime.
 */
let followed: string | null = null;
const keyOf = (at: string[]) => at.join("|");
function followFiles(at: string[]) {
  const s = useFiles.getState();
  /* ❓ QFIX2 item 9 (J, 2 Dec 03:39: "the folder needs to stop opening anytime a model is opened"): newer than
     WORKSPACE3's follow: what opens in the workspace never opens Files; they open only on their own button. */
  if (!s.open) return;
  if (s.open && keyOf(s.at) === keyOf(at)) { followed = keyOf(at); return; }
  if (s.open && followed === null) return; // J opened Files himself: leave them where he put them
  useFiles.setState({ open: true, at });
  followed = keyOf(at);
}
function unfollowFiles() {
  if (followed === null) return;
  const s = useFiles.getState();
  if (s.open && keyOf(s.at) === followed) useFiles.setState({ open: false, at: [] });
  followed = null;
}
/** The project folder (`models:<id>`) of the first model in the workspace, or null. */
export function modelFolder(st: ReturnType<typeof useFloatModels.getState>): string | null {
  for (const c of st.columns) {
    if (c.kind !== "model") continue;
    const m = st.models.find((x) => x.id === c.id);
    if (m?.project?.id) return m.project.id.startsWith("models:") ? m.project.id : `models:${m.project.id}`;
    const p = m?.url ? (() => { try { return new URL(m.url).searchParams.get("project"); } catch { return null; } })() : null;
    if (p) return `models:${p}`;
  }
  return null;
}
function followWhatIsOpen() {
  const who = useWorkspace.getState().who;
  if (who === "model") {
    const f = modelFolder(useFloatModels.getState());
    if (f) followFiles([f]);
    return;
  }
  if (who === "inbox" && useInbox.getState().open === "library") {
    const p = useLibraryAt.getState().project;
    followFiles(p ? [`models:${p}`] : []);
    return;
  }
  /* A round, question or check shows its own page in the C-Panel's body, which Files would cover: they shut. */
  if ((who === "round" || who === "check") && useFiles.getState().open) { followed = null; useFiles.setState({ open: false }); return; }
  unfollowFiles();
}
/* A press on the head's Files key (or a step inside) that leaves the followed folder hands Files back to J. */
const handBack = () => { const s = useFiles.getState(); if (followed !== null && (!s.open || keyOf(s.at) !== followed)) followed = null; };

if (typeof window !== "undefined") {
  watch(useInbox, "inbox", (s) => s.open !== null || s.folder !== null);
  watch(useGraphs, "graphs", (s) => s.open);
  watch(useSkillTree, "skilltree", (s) => s.owner !== null);
  watch(useWorkspacePages, "page", (s) => s.shown && s.tabs.length > 0);
  watch(useFloatModels, "model", (s) => s.columns.length > 0);
  useWorkspace.subscribe(followWhatIsOpen);
  useFloatModels.subscribe((s, prev) => { if (s.columns !== prev.columns || s.models !== prev.models) followWhatIsOpen(); });
  useInbox.subscribe((s, prev) => { if (s.open !== prev.open) followWhatIsOpen(); });
  useLibraryAt.subscribe(followWhatIsOpen);
  useFiles.subscribe(handBack);
  /*
   * 🏠 HOMEFIX (J, 2 Dec 2026: "when opening a model the home page stays open but receives and x to close it in the top
   * right, it should automatically be closed when something else is opened from the left menu"): one rule. Anything
   * opening in the workspace (a model, a round or question, Usage, the inbox, a page, the skill tree) takes Home down;
   * Home comes back only from its own button. A model coming back by itself on load is not J opening it.
   */
  const homeGives = () => { if (useHome.getState().open && !restoringView()) leaveHome(); };
  useWorkspace.subscribe((s, prev) => { if (s.who && s.who !== prev.who) homeGives(); });
  useFloatModels.subscribe((s, prev) => { if (s.columns !== prev.columns && s.columns.length) homeGives(); });
  useInbox.subscribe((s, prev) => { if ((s.open && s.open !== prev.open) || (s.folder && s.folder !== prev.folder)) homeGives(); });
  useWorkspacePages.subscribe((s, prev) => { if (s.shown && s.tabs.length && (s.opened !== prev.opened || !prev.shown)) homeGives(); });
  useGraphs.subscribe((s, prev) => { if (s.open && !prev.open) homeGives(); });
  (window as unknown as { __workspace?: unknown }).__workspace = { who: () => useWorkspace.getState().who, followed: () => followed };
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
