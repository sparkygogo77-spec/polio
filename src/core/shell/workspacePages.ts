"use client";
/**
 * 🪟 WORKSPACE4 (J, 1 Dec 2026: "I want EVERY SINGLE WORKSPACE WE ARE WORKING ON TO OPEN BESIDE THE COORDINATOR IN A
 * WORKSPACE THAT IS CLOSABLE SO I CAN EDIT ... BY MARKUP OR THE SELECT CROSSHAIR").
 *
 * The one shared host for pages: a route marked `workspace: true` (core/types.ts) opens here as a tab, and the
 * Builder shows the tabs in its workspace, right of the coordinator column (`features/agents/pages/PagesHost.tsx`).
 * Several pages sit as tabs; × closes one (never Esc: J, 1 Dec, Esc backs out of Mark up and rounds), and closing the last gives the board back.
 *
 * Other code opens a page with `openPage(path)`; a page tells the host which chat owns it with
 * `useWorkspaceOwner(code)`, so Mark up sends marks on it to that chat.
 */
import * as React from "react";
import { create } from "zustand";
import { resolveRoute } from "@/core/registry";

export type PageTab = { path: string; title: string; owner?: string };
/** `opened`: when a page was last asked for (the host puts the coordinator column beside it). */
type Pages = { tabs: PageTab[]; active: string | null; shown: boolean; opened?: number };

/** 🏠 HOMEFIX 3 (J, 17 Dec: "i hate this part of the builder it doesnt work … remove this"): pages taken out of the Builder.
 *  A tab kept for one is dropped when the tabs are read; an old link to one lands on Home (`RouteView.tsx`). */
export const GONE: readonly string[] = ["/builder/environments"];
export const isGone = (path: string) => GONE.some((g) => path === g || path.startsWith(`${g}/`) || path.startsWith(`${g}?`));

const KEY = "polio.workspace.pages";
const read = (): Pages => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Pages> | null;
    const tabs = Array.isArray(v?.tabs) ? v!.tabs.filter((t): t is PageTab => !!t && typeof t.path === "string" && typeof t.title === "string" && !isGone(t.path)).slice(0, 12) : [];
    const active = tabs.some((t) => t.path === v?.active) ? v!.active! : tabs[0]?.path ?? null;
    return { tabs, active, shown: tabs.length > 0 && v?.shown !== false, opened: typeof v?.opened === "number" ? v.opened : 0 };
  } catch { return { tabs: [], active: null, shown: false }; }
};

export const useWorkspacePages = create<Pages>(() => (typeof window === "undefined" ? { tabs: [], active: null, shown: false } : read()));
if (typeof window !== "undefined") {
  useWorkspacePages.subscribe((s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* this tab only */ } });
  /* 🏠 HOMEFIX 3: a gone page dropped on reading is dropped from what is kept too. */
  try { const kept = localStorage.getItem(KEY); if (kept && GONE.some((g) => kept.includes(`"${g}`))) localStorage.setItem(KEY, JSON.stringify(useWorkspacePages.getState())); } catch { /* this tab only */ }
}

/** The address without a trailing slash, query or hash. */
export const cleanPath = (path: string) => (path.split(/[?#]/)[0]!.replace(/\/+$/, "") || "/");

/** Whether a path is a page that opens in the workspace. */
export function isWorkspacePath(path: string): boolean {
  return !!resolveRoute(cleanPath(path))?.route.workspace;
}

/** Open `path` as a tab (or bring its tab forward) and show the workspace's pages. */
export function openPage(path: string, title?: string) {
  const p = cleanPath(path);
  const hit = resolveRoute(p);
  const name = title || hit?.route.title || p;
  useWorkspacePages.setState((s) => ({
    tabs: s.tabs.some((t) => t.path === p) ? s.tabs : [...s.tabs, { path: p, title: name }].slice(-12),
    active: p,
    shown: true,
    opened: Date.now(),
  }));
}

/** Close one tab; the one before it (or after) comes forward, and with none left the workspace gives the board back. */
export function closePage(path: string) {
  useWorkspacePages.setState((s) => {
    const i = s.tabs.findIndex((t) => t.path === path);
    if (i < 0) return s;
    const tabs = s.tabs.filter((t) => t.path !== path);
    const active = s.active === path ? (tabs[i - 1] ?? tabs[i] ?? null)?.path ?? null : s.active;
    return { tabs, active, shown: tabs.length > 0 && s.shown };
  });
}

/** Hide or show the pages without closing them (another view took the workspace, or J brought them back). */
export const showPages = (shown: boolean) => useWorkspacePages.setState((s) => ({ shown: shown && s.tabs.length > 0 }));
export const pickPage = (path: string) => useWorkspacePages.setState({ active: path, shown: true });

function setTab(path: string, patch: Partial<PageTab>) {
  useWorkspacePages.setState((s) => {
    const t = s.tabs.find((x) => x.path === path);
    if (!t || Object.entries(patch).every(([k, v]) => t[k as keyof PageTab] === v)) return s;
    return { tabs: s.tabs.map((x) => (x.path === path ? { ...x, ...patch } : x)) };
  });
}

/** The path of the workspace tab a component is drawn in, or null outside the workspace. */
export const WorkspacePageContext = React.createContext<string | null>(null);
export const useInWorkspace = () => React.useContext(WorkspacePageContext) !== null;

/**
 * A page names the chat that owns it (its code word, e.g. "📚 RESEARCH") and, if it likes, a better tab title.
 * Outside the workspace this does nothing.
 */
export function useWorkspaceOwner(owner: string | undefined, title?: string) {
  const path = React.useContext(WorkspacePageContext);
  React.useEffect(() => {
    if (!path) return;
    setTab(path, { ...(owner ? { owner: owner.trim().slice(0, 80) } : {}), ...(title ? { title: title.slice(0, 80) } : {}) });
  }, [path, owner, title]);
}
