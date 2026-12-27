"use client";
/**
 * 💭 BUBBLE: MARK UP'S EDITS ARE KEPT, AND THEY GO IN THE COORDINATOR'S MESSAGE BOX (J, 2026-11-17: "id rather the
 * comments go straight into the coordinator prompt box"; "I will need an option that lets me save things like this
 * better so i dont have to lose my progress when i close it").
 *
 * Every edit J makes in Mark up is kept here and in this browser (localStorage), with its picture and a small chip
 * picture of the part it is about, so closing the Builder, leaving Mark up, or a Helper that is off loses nothing.
 * The coordinator's message box (`agents/panel/MessageVoid.tsx`) shows the kept edits as chips beside J's words, and
 * its Send carries both in one press (`pressOf`). A send that fails keeps every edit, with "Send again".
 *
 * Focus (a box round part of the screen, the rest darkened, optionally zoomed) is kept here too: pictures made while
 * it is on are of the box only.
 */
import { create } from "zustand";
import { doOrder, pressEdits, summaryOf, type Edit } from "./edits.ts";
import type { Box } from "./geometry.ts";
import { arranged } from "../editbatch/batch.ts";
import { readRestarts } from "../agents/park/lines.ts";

export type Pic = { mime: string; data: string };
/** What an edit's pictures were made from: a new move, a resized area or a re-dragged copy makes them again. */
export const sigOf = (e: Edit): string => JSON.stringify(e.kind === "stroke" ? [e.kind, e.points.length, e.points[0], e.points[e.points.length - 1]] : e.kind === "area" ? [e.kind, e.box] : e.kind === "create" ? [e.kind, e.box, e.fill, e.ink.length, e.ink.at(-1)?.length ?? 0] : e.kind === "rename" ? [e.kind, e.box, e.to] : e.kind === "move" || e.kind === "swap" ? [e.kind, e.from, e.drop] : [e.kind, e.box, e.kind === "look" ? e.from : e.kind === "reshape" ? e.shape : e.kind === "edge" ? [e.line.kind, e.line.side, e.action] : 0]);
/** One edit's pictures: the edit drawn on its part of the screen (for the chat), and a small picture of the part (for its chip). */
export type Pics = { sig: string; picture: Pic | null; chip: string | null; missing: string[] };

type State = {
  edits: Edit[];
  pics: Record<number, Pics>;
  focus: Box | null;
  zoom: boolean;
  /** Why the last send failed, while the edits wait for "Send again". */
  failed: string;
  /** 🖍️ MARKUP4 Part 6 (J, 25 Nov: "make sure subsequent lines/changes are numbered consecutively"): the number the
   *  first waiting edit wears. It moves on by as many edits as leave the list (sent or parked), so numbers run on
   *  across Sends, closing Mark up, other pages and a reload. */
  first: number;
  /** 🌈 NOTELINES: when the last edits left the list (sent or parked); a coordinator line after it means they were read. */
  sentAt?: string;
  /** ✏️ MARKBOX Part 2 A: the whole view with every waiting edit on it (in this tab only, not kept in the browser). */
  view?: { sig: string; picture: Pic | null; missing: string[] } | null;
};

const KEY = "polio.markup.kept.v1";
const empty: State = { edits: [], pics: {}, focus: null, zoom: false, failed: "", first: 1 };

function load(): State {
  try {
    const raw = typeof window === "undefined" ? null : window.localStorage.getItem(KEY);
    if (!raw) return empty;
    const j = JSON.parse(raw) as Partial<State>;
    return { ...empty, ...j, first: typeof j.first === "number" && j.first >= 1 ? Math.floor(j.first) : 1, edits: Array.isArray(j.edits) ? j.edits : [], pics: j.pics && typeof j.pics === "object" ? j.pics : {} };
  } catch { return empty; }
}

export const useKept = create<State>(() => empty);

let loaded = false;
/** Read what this browser kept, once (on the client only, so the server's first paint and the client's agree). */
export function loadKept() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  useKept.setState(load());
  /* ♊ NEONFIX: what another tab wrote is read, not written straight back (`hydrating`); a write of this tab's still
     waiting is dropped with it, as the list now is what the browser holds. */
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    hydrating = true;
    try { useKept.setState(load()); } finally { hydrating = false; }
    if (writeTimer) { clearTimeout(writeTimer); writeTimer = null; }
  });
  /* ♊ NEONFIX: a waiting write is made at once when the page is left or hidden, so the wait loses nothing. */
  window.addEventListener("pagehide", flushKept);
  window.addEventListener("beforeunload", flushKept);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushKept(); });
}

/** ♊ NEONFIX: how long the list waits after its last change before it is written to the browser. */
export const KEPT_WRITE_MS = 250;
let writeTimer: ReturnType<typeof setTimeout> | null = null;
let hydrating = false;

/* A browser too full for the pictures keeps the edits and their chips without them. */
function writeKept() {
  writeTimer = null;
  if (!loaded || typeof window === "undefined") return;
  const s = useKept.getState();
  const out = { edits: s.edits, pics: s.pics, focus: s.focus, zoom: s.zoom, failed: s.failed, first: s.first, ...(s.sentAt ? { sentAt: s.sentAt } : {}) };
  try { window.localStorage.setItem(KEY, JSON.stringify(out)); }
  catch {
    try { window.localStorage.setItem(KEY, JSON.stringify({ ...out, pics: Object.fromEntries(Object.entries(s.pics).map(([k, p]) => [k, { ...p, picture: null, missing: [...p.missing, "this browser was too full to keep the edit's picture"] }])) })); }
    catch { /* nothing more to try: the edits stay in this tab */ }
  }
}

/** ♊ NEONFIX: writes a waiting change now (leaving the page, hiding the tab); nothing to do when none waits. */
export function flushKept() {
  if (!writeTimer) return;
  clearTimeout(writeTimer);
  writeKept();
}

/* ♊ NEONFIX: written a moment after the last change, not on every one: every picture (base64) is made into text for
   each write, which stalled typing a note when it ran per key. Same key, same format. */
useKept.subscribe(() => {
  if (!loaded || hydrating || typeof window === "undefined") return;
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(writeKept, KEPT_WRITE_MS);
});

export const setEdits = (f: (all: Edit[]) => Edit[]) => useKept.setState((s) => {
  /* 🧮 EDITBATCH: an edit that builds on another sits under it, so the list is always in the order to do it. */
  const edits = arranged(f(s.edits), s.edits);
  const ids = new Set(edits.map((e) => e.id));
  const pics = Object.fromEntries(Object.entries(s.pics).filter(([k]) => ids.has(Number(k))));
  return { edits, pics };
});
export const setPics = (id: number, p: Pics) => useKept.setState((s) => (s.edits.some((e) => e.id === id) ? { pics: { ...s.pics, [id]: p } } : {}));
export const setFocus = (focus: Box | null) => useKept.setState({ focus });
export const setZoom = (zoom: boolean) => useKept.setState({ zoom });
export const removeKept = (id: number) => setEdits((all) => all.filter((e) => e.id !== id).map((e) => (e.after.includes(id) ? { ...e, after: e.after.filter((a) => a !== id) } : e)));
const sameEdit = (a: Edit, b: Edit) => a === b || (a.id === b.id && JSON.stringify(a) === JSON.stringify(b));
/**
 * After a send went through: what went (`sent`, the list as it was when the send began) waits no more. An edit made or
 * changed while it was on its way was not in it, so it stays and its number runs on. With no list, everything goes.
 */
export const clearKept = (sent?: readonly Edit[]) => useKept.setState((s) => {
  const gone = new Set((sent ? s.edits.filter((e) => sent.some((x) => sameEdit(x, e))) : s.edits).map((e) => e.id));
  const edits = s.edits.filter((e) => !gone.has(e.id)).map((e) => (e.after.some((a) => gone.has(a)) ? { ...e, after: e.after.filter((a) => !gone.has(a)) } : e));
  const pics = Object.fromEntries(Object.entries(s.pics).filter(([k]) => edits.some((e) => e.id === Number(k))));
  return { edits, pics, failed: "", first: s.first + gone.size, view: null, ...(gone.size ? { sentAt: new Date().toISOString() } : {}) };
});
/** 🌈 NOTELINES: the coordinator wrote at `at`; if that is after the last send, what was sent is read and the numbers start at 1 again. */
export const readUpTo = (at: string | undefined) => useKept.setState((s) => (readRestarts(s.sentAt, at, s.first) ? { first: 1, sentAt: undefined } : {}));
export const setViewPic = (v: NonNullable<State["view"]>) => useKept.setState({ view: v });
/** An edit's number as J sees it: its place in the waiting list, counted on from the edits that went before. */
export const shownN = (index: number, first = useKept.getState().first) => first + index;
export const nextIdOf = (edits: readonly Edit[]) => Math.max(0, ...edits.map((e) => e.id)) + 1;

/** The box two boxes share, or null. */
export function overlapOf(a: Box, b: Box): Box | null {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y), r = Math.min(a.x + a.w, b.x + b.w), btm = Math.min(a.y + a.h, b.y + b.h);
  return r - x > 1 && btm - y > 1 ? { x, y, w: r - x, h: btm - y } : null;
}

/** 🖼 PROMPTPICS2: the pictures pasted into note lines go as rows after everything else, each naming its mark. */
export function withNoteShots<T extends object>(press: T, edits: readonly Edit[], first = useKept.getState().first): T {
  const p = press as { edits?: { n: number }[]; summary?: string; order?: number[] };
  const shots = edits.flatMap((e, i) => (e.shots ?? []).map((picture) => ({ picture, mark: first + i })));
  if (!shots.length || !p.edits) return press;
  const top = Math.max(0, ...p.edits.map((r) => r.n));
  const rows = shots.map((s, i) => ({ n: top + i + 1, kind: "area", words: `Picture J added to his note on mark ${s.mark}`, targets: [], after: [], picture: s.picture }));
  const summary = [p.summary ?? "", ...rows.map((r) => `${r.n}. ${r.words}.`)].filter(Boolean).join("\n");
  return { ...press, edits: [...p.edits, ...rows], summary, order: [...(p.order ?? []), ...rows.map((r) => r.n)] };
}

/**
 * The press the message box sends: J's words and the kept edits as one mark-up (format 3), each edit with the picture
 * made when it was drawn. `target` is the coordinator's chat id.
 */
export function pressOf(edits: readonly Edit[], pics: Record<number, Pics>, words: string, target: string, view?: Record<string, unknown>, ask?: "new-chat" | "new-coordinator") {
  const rows = pressEdits(edits, undefined, useKept.getState().first).map((r, i) => ({ ...r, ...(pics[edits[i]!.id]?.picture ? { picture: pics[edits[i]!.id]!.picture } : {}) }));
  const missing = new Set<string>();
  for (const e of edits) { const p = pics[e.id]; if (!p) missing.add("an edit's picture was not made before it was sent"); for (const m of p?.missing ?? []) missing.add(m); }
  /* ✏️ MARKBOX Part 2 A: the whole view with every edit on it, made as they were drawn. */
  const view0 = useKept.getState().view;
  const whole = view0?.picture && edits.filter((e) => !e.board).length ? view0.picture : null;
  if (whole) for (const m of view0!.missing) missing.add(m);
  else missing.add("sent from the message box: each edit has its own picture, there is no picture of the whole view");
  return { kind: "markup", format: 3, target, note: words.trim() || undefined, summary: summaryOf([...edits], useKept.getState().first), order: doOrder(edits).map((i) => i + 1), edits: rows, picture: whole, missing: [...missing], ...(view ? { view } : {}), ...(ask ? { ask } : {}) };
}

/**
 * ✍️ WORDS (J, 18 Nov 2026: "lets hope it takes up everything properly as i will start reading from here"): what the
 * Agents panel shows J he sent with his edits: his words, then every edit's whole line with its note, then the order.
 * Nothing is cut; it is the same summary the chat reads.
 */
export const sentWords = (edits: readonly Edit[], words: string, first = useKept.getState().first) => `${words.trim() ? `${words.trim()}
` : ""}${summaryOf([...edits], first)}`;

/**
 * A Helper older than renames refuses a press with one (it takes moves, swaps, strokes and areas): the same press
 * with each rename carried as an area over the part, its words saying the change.
 */
/* 🖍️ MARKUP4: a Helper older than looks, removes, reshapes and edge lines refuses them the same way: they go as areas
   over their part too, their words whole ("Make 'B' look like 'A': …", "Remove 'X' (row 2 of 5 in 'Y')"). */
const NEWER = new Set(["rename", "look", "remove", "reshape", "edge"]);
export function withoutRenames<T extends { edits: Record<string, unknown>[] }>(press: T): T {
  return { ...press, edits: press.edits.map((r) => (NEWER.has(r.kind as string) ? { n: r.n, kind: "area", words: r.words, targets: r.targets, box: r.box, ...(r.pageBox ? { pageBox: r.pageBox } : {}), after: r.after, ...(r.note ? { note: r.note } : {}), ...(r.picture ? { picture: r.picture } : {}) } : r)) };
}
/** The refusal of an older Helper: "is a move, swap, stroke or area" (before renames) or "…, area, rename or place" (before MARKUP4). */
export const refusedRename = (error: string) => /is a move, swap, stroke(,| or) area/.test(error) && !/look, remove/.test(error);
