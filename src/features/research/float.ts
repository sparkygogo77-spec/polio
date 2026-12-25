"use client";
/**
 * 📄 PAPERVIEW (J, 4 Dec: "same workspace console and everything for while im looking at research from a program im
 * designing"): research reports lifted off the workspace tabs as a multi-tab paper that floats over any Builder page;
 * J drags it by its head, resizes it by its corner, docks it to a side, or minimizes it to a pill. Where it stood and
 * which tabs are open are kept in this browser.
 */
import { create } from "zustand";

export type Dock = "free" | "left" | "right";
export type FloatTab = {
  path: string;
  title?: string;
  focusSection?: string;
  focusTerm?: string;
  focusSource?: string;
};
export type Float = {
  path: string | null;
  tabs: FloatTab[];
  minimized: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  dock: Dock;
};

export const MAX_FLOAT_TABS = 8;

export function normalizeFloatPath(path: string): string {
  const trimmed = path.trim();
  return trimmed.startsWith("/") ? trimmed : `/research/${trimmed}`;
}

const KEY = "polio.research.float";
const START: Float = { path: null, tabs: [], minimized: false, x: 40, y: 56, w: 560, h: 640, dock: "free" };

const isDock = (v: unknown): v is Dock => v === "free" || v === "left" || v === "right";

function capTabs(tabs: FloatTab[], keepPath: string): FloatTab[] {
  if (tabs.length <= MAX_FLOAT_TABS) return tabs;
  const next = [...tabs];
  while (next.length > MAX_FLOAT_TABS) {
    const dropIdx = next.findIndex((t) => t.path !== keepPath);
    next.splice(dropIdx >= 0 ? dropIdx : 0, 1);
  }
  return next;
}

function sanitizeTab(raw: unknown): FloatTab | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.path !== "string" || !o.path.trim()) return null;
  const tab: FloatTab = { path: normalizeFloatPath(o.path) };
  if (typeof o.title === "string" && o.title.trim()) tab.title = o.title.trim();
  if (typeof o.focusSection === "string" && o.focusSection.trim()) tab.focusSection = o.focusSection.trim();
  if (typeof o.focusTerm === "string" && o.focusTerm.trim()) tab.focusTerm = o.focusTerm.trim();
  if (typeof o.focusSource === "string" && o.focusSource.trim()) tab.focusSource = o.focusSource.trim();
  return tab;
}

const read = (): Float => {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return START;

    const x = typeof parsed.x === "number" && Number.isFinite(parsed.x) ? parsed.x : START.x;
    const y = typeof parsed.y === "number" && Number.isFinite(parsed.y) ? parsed.y : START.y;
    const w = typeof parsed.w === "number" && Number.isFinite(parsed.w) ? parsed.w : START.w;
    const h = typeof parsed.h === "number" && Number.isFinite(parsed.h) ? parsed.h : START.h;
    const dock: Dock = isDock(parsed.dock) ? parsed.dock : START.dock;

    const rawPath = typeof parsed.path === "string" && parsed.path.trim() ? normalizeFloatPath(parsed.path) : null;
    const seen = new Set<string>();
    const tabs: FloatTab[] = [];
    if (Array.isArray(parsed.tabs)) {
      for (const item of parsed.tabs) {
        const clean = sanitizeTab(item);
        if (clean && !seen.has(clean.path)) {
          seen.add(clean.path);
          tabs.push(clean);
        }
      }
    }
    if (rawPath && !seen.has(rawPath)) {
      tabs.push({ path: rawPath });
    }
    const keep = rawPath ?? tabs[tabs.length - 1]?.path ?? "";
    const finalTabs = capTabs(tabs, keep);
    const minimized = rawPath !== null && typeof parsed.minimized === "boolean" ? parsed.minimized : false;

    return { path: rawPath, tabs: finalTabs, minimized, x, y, w, h, dock };
  } catch {
    return START;
  }
};

export const useFloat = create<Float>(() => (typeof window === "undefined" ? START : read()));

let syncing = false;
useFloat.subscribe((s) => {
  if (syncing) return;
  if (s.path !== null) {
    const norm = normalizeFloatPath(s.path);
    const has = s.tabs.some((t) => t.path === norm);
    if (norm !== s.path || !has || s.tabs.length > MAX_FLOAT_TABS) {
      syncing = true;
      try {
        const appended = has ? s.tabs : [...s.tabs, { path: norm }];
        const nextTabs = capTabs(appended, norm);
        useFloat.setState({ path: norm, tabs: nextTabs, minimized: has ? s.minimized : false });
      } finally {
        syncing = false;
      }
      return;
    }
  }
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* this tab only */
    }
  }
});

export type OpenFloatOptions = { title?: string; section?: string; term?: string; source?: string; dock?: Dock };

export function openFloatPaper(
  path: string,
  optsOrDock?: Dock | OpenFloatOptions,
): void {
  if (!path.trim()) return;
  const opts: OpenFloatOptions | undefined = typeof optsOrDock === "string" ? { dock: optsOrDock } : optsOrDock;
  const normPath = normalizeFloatPath(path);
  const hasFocus = opts !== undefined && ("section" in opts || "term" in opts || "source" in opts);
  const nextSection = opts?.section?.trim() || undefined;
  const nextTerm = opts?.term?.trim() || undefined;
  const nextSource = opts?.source?.trim() || undefined;
  const nextTitle = opts?.title?.trim() || undefined;

  useFloat.setState((s) => {
    const idx = s.tabs.findIndex((t) => t.path === normPath);
    let nextTabs: FloatTab[];
    if (idx >= 0) {
      nextTabs = s.tabs.map((t, i) => {
        if (i !== idx) return t;
        const updated: FloatTab = {
          path: t.path,
          ...(nextTitle !== undefined ? { title: nextTitle } : t.title !== undefined ? { title: t.title } : {}),
        };
        if (hasFocus) {
          if (nextSection) updated.focusSection = nextSection;
          if (nextTerm) updated.focusTerm = nextTerm;
          if (nextSource) updated.focusSource = nextSource;
        } else {
          if (t.focusSection) updated.focusSection = t.focusSection;
          if (t.focusTerm) updated.focusTerm = t.focusTerm;
          if (t.focusSource) updated.focusSource = t.focusSource;
        }
        return updated;
      });
    } else {
      const created: FloatTab = { path: normPath };
      if (nextTitle) created.title = nextTitle;
      if (nextSection) created.focusSection = nextSection;
      if (nextTerm) created.focusTerm = nextTerm;
      if (nextSource) created.focusSource = nextSource;
      nextTabs = capTabs([...s.tabs, created], normPath);
    }

    return {
      path: normPath,
      tabs: nextTabs,
      minimized: false,
      ...(opts?.dock !== undefined ? { dock: opts.dock } : {}),
    };
  });
}

export function closeFloatTab(path: string): void {
  const normPath = normalizeFloatPath(path);
  useFloat.setState((s) => {
    const idx = s.tabs.findIndex((t) => t.path === normPath);
    if (idx === -1) {
      if (s.path === normPath) {
        const fallback = s.tabs[0]?.path ?? null;
        return fallback ? { path: fallback } : { path: null, tabs: [], minimized: false };
      }
      return s;
    }
    const nextTabs = s.tabs.filter((_, i) => i !== idx);
    if (nextTabs.length === 0) {
      return { path: null, tabs: [], minimized: false };
    }
    if (s.path === normPath) {
      const nextActive = nextTabs[idx] ?? nextTabs[idx - 1] ?? nextTabs[0];
      return {
        tabs: nextTabs,
        path: nextActive ? nextActive.path : null,
        ...(nextActive ? {} : { minimized: false }),
      };
    }
    return { tabs: nextTabs };
  });
}

export function pickFloatTab(path: string): void {
  const normPath = normalizeFloatPath(path);
  useFloat.setState((s) => {
    if (!s.tabs.some((t) => t.path === normPath)) return s;
    if (s.path === normPath && !s.minimized) return s;
    return { path: normPath, minimized: false };
  });
}

export function setFloatTabTitle(path: string, title: string): void {
  const normPath = normalizeFloatPath(path);
  const clean = title.trim();
  if (!clean) return;
  useFloat.setState((s) => {
    const idx = s.tabs.findIndex((t) => t.path === normPath);
    if (idx === -1) return s;
    const current = s.tabs[idx];
    if (!current || current.title === clean) return s;
    return {
      tabs: s.tabs.map((t, i) => (i === idx ? { ...t, title: clean } : t)),
    };
  });
}

export function setFloatMinimized(minimized: boolean): void {
  useFloat.setState((s) => (s.path === null || s.minimized === minimized ? s : { minimized }));
}

export function toggleFloatMinimized(): void {
  useFloat.setState((s) => (s.path === null ? s : { minimized: !s.minimized }));
}

export function clearFloatFocus(path?: string): void {
  useFloat.setState((s) => {
    const target = path !== undefined ? normalizeFloatPath(path) : s.path;
    if (!target) return s;
    const idx = s.tabs.findIndex((t) => t.path === target);
    if (idx === -1) return s;
    const current = s.tabs[idx];
    if (!current || (!current.focusSection && !current.focusTerm && !current.focusSource)) return s;
    const cleaned: FloatTab = { path: current.path };
    if (current.title !== undefined) cleaned.title = current.title;
    return {
      tabs: s.tabs.map((t, i) => (i === idx ? cleaned : t)),
    };
  });
}

export function closeAllFloatTabs(): void {
  useFloat.setState({ path: null, tabs: [], minimized: false });
}
