"use client";
/**
 * 📑 PROPERPAGES 2 (J, 11 Dec 2026: "i shouldnt be seeing this screens page or the cycler in the top bar if im not in a
 * website or putting interfaces on a board for the reason that i dont have a good side by side mix and match cross
 * editor workspace yet"): whether the board is what J is on.
 *
 *  - The board shows, with the build cycle and the page chips in the bar, only while nothing else is in the workspace
 *    and a website or a board of interfaces is in use: it has something on it, or J opened that website (or made that
 *    board) just now. Emptied by hand it stays until he leaves it for Home.
 *  - Anywhere else its frame is not drawn and its keys are gone from the bar; models floating on the nebula stay.
 *  - Where the empty board would have stood, the workspace opens on what he last used: a page or a model, else his
 *    newest sandbox, else the cards a sandbox opens from (`whenNothing`).
 */
import { create } from "zustand";
import { staysEmpty, isWorkspaceFree, newestSandbox, type LastUsed } from "./boardRule";
import { openHome, useHome } from "./store";
import { focusFloating, isSandbox, quietly, restoringView, useFloatModels } from "@/features/models/float/store";
import { queueModel, type OpenModel } from "@/features/models/float/open";
import { isWorkspacePath, openPage, showPages, useWorkspacePages } from "@/core/shell/workspacePages";
import { useWorkspace } from "@/features/agents/workspace";
import { kindOf, useBuilds } from "@/features/builds/store";
import { useStudio } from "@/features/studio/board/store";
import { listScenes, plainName } from "@/features/creatures/scenefile";

/** True while the board is in front and in use: its frame, the build cycle and the page chips are drawn. */
export const useBoardShows = create<{ shows: boolean }>()(() => ({ shows: false }));

const LAST_KEY = "polio.workspace.last";
export function readLast(): LastUsed | null {
  try {
    const v = JSON.parse(localStorage.getItem(LAST_KEY) ?? "null") as LastUsed | null;
    if (v?.kind === "page") return typeof v.path === "string" && isWorkspacePath(v.path) ? v : null;
    return v?.kind === "model" && typeof v.id === "string" && typeof v.name === "string" ? v : null;
  } catch { return null; }
}
const keepLast = (v: LastUsed) => { try { localStorage.setItem(LAST_KEY, JSON.stringify(v)); } catch { /* this visit */ } };

/** Something to open in the board's place: what he last used, or a sandbox he has kept. */
function nextUp(): (() => void) | null {
  const last = readLast();
  if (last?.kind === "page") return () => openPage(last.path);
  if (last?.kind === "model") {
    if (useFloatModels.getState().models.some((m) => m.id === last.id)) return () => focusFloating(last.id);
    if (last.url && /^https?:/.test(last.url)) return () => view({ name: last.name, url: last.url!, project: last.project, ext: last.ext });
  }
  let scene = null;
  try { scene = newestSandbox(listScenes(localStorage)); } catch { /* none kept */ }
  return scene ? () => view({ name: plainName(scene.name), url: scene.main }) : null;
}
/** 🏠 HOMEFLOAT: his newest sandbox comes up behind Home, which stays. False when he has kept none. */
export function sandboxBehind(): boolean {
  let scene = null;
  try { scene = newestSandbox(listScenes(localStorage)); } catch { /* none kept */ }
  if (!scene) return false;
  /* The model view lives on the board: it is drawn now, under Home. */
  useHome.setState({ boardReady: true });
  quietly(() => view({ name: plainName(scene.name), url: scene.main }));
  return true;
}
export const somethingLast = () => nextUp() !== null;

/** Into the workspace's model view; before the board has mounted it waits there, with no page load. Brought up quietly, it comes under Home, which stays. */
function view(m: OpenModel) {
  const hook = (window as unknown as { __floatModels?: { view?: (m: OpenModel) => string | null } }).__floatModels;
  if (hook?.view) hook.view(m); else queueModel(restoringView() ? { ...m, behind: true } : m);
}

let whenNothing: () => void = () => {};
/** Home says what to show when he has used nothing yet (the cards a sandbox opens from). */
export const setWhenNothing = (fn: () => void) => { whenNothing = fn; };

/* ------------------------------------------------------------------ watching */
/** The build J is in: opened or made just now, or left with something on it. Forgotten when he goes Home. */
let held: string | null = null;
/** J pressed this website's own card: he is on its board, empty or not, even when it is the one already open. */
export const enterBoard = (id: string) => { held = id; };
let known = new Set<string>();
let floatsBefore = new Set<string>();
let timer: number | null = null;
let cloak: HTMLStyleElement | null = null;

const buildId = () => useBuilds.getState().activeId ?? "";
const filled = () => { const s = useStudio.getState(); return s.nodes.length > 0 || s.shapes.length > 0 || s.spaces.length > 0; };
const free = () => isWorkspaceFree({
  home: useHome.getState().open, who: useWorkspace.getState().who, columns: useFloatModels.getState().columns.length,
  pages: useWorkspacePages.getState().shown && useWorkspacePages.getState().tabs.length > 0,
});

function setCloak(on: boolean) {
  if (on && !cloak) {
    cloak = document.createElement("style");
    cloak.setAttribute("data-board-cloak", "");
    cloak.textContent = "[data-studio-pane]{visibility:hidden!important}[data-studio-pane] [data-float-model]{visibility:visible}";
    document.head.append(cloak);
  } else if (!on && cloak) { cloak.remove(); cloak = null; }
}

/** `swapping`: a build was just opened and the last one's parts are still on the board, so they say nothing about it. */
function refresh(swapping = false) {
  const isFree = free();
  if (isFree && !swapping && filled()) held = buildId();
  const use = held !== null && held === buildId();
  const shows = isFree && use;
  if (useBoardShows.getState().shows !== shows) { flips += 1; useBoardShows.setState({ shows }); }
  const bare = isFree && !use;
  setCloak(bare);
  if (!bare) { if (timer !== null) { window.clearTimeout(timer); timer = null; } return; }
  if (timer === null) timer = window.setTimeout(land, 500);
}

/** Nothing took the workspace: open what he last used. (A round, a page or a site on its way has claimed it by now.) */
function land() {
  timer = null;
  if (!useStudio.persist.hasHydrated() || !useBuilds.persist.hasHydrated()) { timer = window.setTimeout(land, 250); return; }
  refresh();
  if (timer !== null) { window.clearTimeout(timer); timer = null; } else return;
  if (!document.querySelector("[data-studio-pane]")) return;
  /* Models he has just floated on the nebula are what he is on. */
  if (useFloatModels.getState().models.some((m) => !isSandbox(m) && !floatsBefore.has(m.id))) return;
  const go = nextUp();
  if (!go) { openHome(); whenNothing(); return; }
  go();
  /* Its file is gone: Home, never a bare nebula. */
  window.setTimeout(() => { if (free() && !useBoardShows.getState().shows) openHome(); }, 4000);
}

/** For the check (tests/screensgate.mjs): how often the board came and went, so a flicker shows. */
let flips = 0;
if (typeof window !== "undefined") (window as unknown as { __boardShows?: unknown }).__boardShows = () => ({ ...useBoardShows.getState(), flips, held, filled: filled(), build: buildId() });

let started = false;
/** Once per document, after Home has landed. `cameForIt`: J pressed a build on another page to get here. */
export function startBoardShows(cameForIt: boolean) {
  if (started || typeof window === "undefined") return;
  started = true;
  const ids = () => new Set(useBuilds.getState().projects.map((p) => p.id));
  const floats = () => new Set(useFloatModels.getState().models.map((m) => m.id));
  known = ids();
  useBuilds.persist.onFinishHydration(() => { known = ids(); refresh(); });
  useStudio.persist.onFinishHydration(() => refresh());
  try { for (const m of JSON.parse(localStorage.getItem("polio.float-models.v1") ?? "[]") as { id: string }[]) floatsBefore.add(m.id); } catch { /* none */ }
  if (cameForIt) held = buildId();

  useHome.subscribe((s, prev) => {
    if (s.open === prev.open) return;
    if (s.open) { held = null; known = ids(); floatsBefore = floats();
      /* An open page stands over Home: it is put away (its tab is kept) and comes back as what he last used. */
      if (useWorkspacePages.getState().shown) showPages(false);
    }
    refresh();
  });
  useBuilds.subscribe((s, prev) => {
    if (s.activeId === prev.activeId) return;
    /* A website he opens is his to be on, empty or not; an Interface only with screens on it, or made just now. */
    if (staysEmpty(s.activeId, kindOf(s.projects.find((p) => p.id === s.activeId)), known)) held = s.activeId;
    refresh(true);
  });
  useStudio.subscribe((s, prev) => { if (s.nodes !== prev.nodes || s.shapes !== prev.shapes || s.spaces !== prev.spaces) refresh(); });
  useWorkspace.subscribe(() => refresh());
  useFloatModels.subscribe((s, prev) => {
    if (s.columns === prev.columns) return;
    const c = s.columns.find((x) => x.kind === "model"), m = c ? s.models.find((x) => x.id === c.id) : null;
    if (m) keepLast({ kind: "model", id: m.id, name: m.name, url: m.url, project: m.project, ext: m.ext });
    refresh();
  });
  useWorkspacePages.subscribe((s) => {
    if (s.shown && s.active && s.tabs.some((t) => t.path === s.active)) keepLast({ kind: "page", path: s.active });
    refresh();
  });
  refresh();
}
