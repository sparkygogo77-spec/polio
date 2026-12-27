"use client";
/**
 * ✍️ MARK UP: J DRAWS ON THE BUILDER, AND EVERY STROKE SAYS WHAT IT TOUCHED (J, 2026-11-11, 6:08 pm: "id love to
 * be able to mark for you whats missing with something that you automatically register my drawn lines instead of
 * having to look and decide where they are"; 6:05 pm: "where is my snapshot to edit button").
 *
 * 🧲 SHIFT (J, 2026-11-16): "the more I can actively swap around the more changes i can make at once so being able
 * to drag and drop all the things im drawing over is important", and "select and reduce to a small area".
 *
 * Mark up freezes the view (a layer over everything takes every press; the page's animations pause). Four tools:
 * Line / circle and Arrow draw strokes (each registered as it ends, `register.ts`); ▭ Area boxes part of the
 * screen (moved by its middle, resized by its corners; Send's picture is then the areas only, and an area lists
 * only what is inside it); ✥ Move picks up any part, a board part or a Builder panel part, and drops a see-through
 * copy of it where it should go (before, after or inside another part, or right on one to swap the two). Every
 * stroke, area and move is one numbered edit in the list above the bar, with an optional note, an order J can
 * drag, and "after #n" marks. Send saves all of it as one press for the coordinator through the Helper, in the
 * form written up in handovers/open/markup3-format.md. Snapshot saves the whole view's picture and the map of
 * every element on screen. Nothing on the board moves or changes: moves are proposals the chat makes.
 *
 * 💭 BUBBLE (J, 2026-11-17): each edit is one small chip on the board (its number in a ring of its colour: blue a
 * move, green a change; `Chip.tsx`), the edits are kept in this browser through a close or a Helper that is off
 * (`kept.ts`) and wait as chips in the coordinator's message box, ⌖ Focus darkens all but a box (and can zoom to
 * it; pictures are then of the box only), and Aa Rename types new words over a part's words without changing the
 * page ("Change 'X' to 'Y'"). The overlap with the Builder's own tools: handovers/open/markup-clip-overlap.md.
 */
import { rememberRemoved } from "./RemovedMarks";
import { shownInterval } from "@/core/lib/atRest";
import * as React from "react";
import { createPortal } from "react-dom";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { shootBoard, type Crop } from "@/features/agents/shot";
import { wordsElement } from "@/features/studio/WordsInPlace";
import { BoardChip, CHIP, chipColour, chipKind } from "./Chip";
import { areaHolding, boxOfEdit, doOrder, isPartEdit, lineWords, nextOf, pressEdits, RESHAPES, reshapeWords, rowWords, summaryOf, toggleAfter, without, type AreaEdit, type CreateEdit, type Edit, type EdgeAction, type Reshape, type StrokeEdit } from "./edits";
import { edgeAt, edgeLines, lookOf, type EdgeFind, type Side } from "./looks";
import { keepSent, unansweredWords } from "./pending";
import { clearKept, shownN, loadKept, nextIdOf, overlapOf, refusedRename, sentWords, setEdits as keepEdits, setFocus, setPics, setViewPic, setZoom, sigOf, useKept, withNoteShots, withoutRenames, type Pic, type Pics } from "./kept";
import { noteShotField } from "./NotePrompt";
import { PartMenu, type PartAct } from "./PartMenu";
import { onCopy } from "@/features/editbatch/onCopy";
import { GRIP_TITLE, INDENT, useRowDrag } from "@/features/editbatch/useRowDrag";
import { boardParents, boxOfEl, copyOf, landingAt, holderOf, landingFrom, partOf, pickAt, refOf, scaleOf, type Over } from "./moves";
import { boardFrame, boxOf, describe, elementMap, isClosed, LAYER, register, subjectOf, toPage, type Box, type Pt, type Registered, type Shape } from "./register";
import { nameOf } from "./edits";
import { takeBack } from "./undo";
import { siteName } from "@/features/pasteup/store";
import { closeMarkup, markSent, useMarkup, withIterations } from "./store";
import { holdOutside, unfreeze } from "./freeze";
import { useModelBrush } from "./ModelBrush";
import { geometry, type Brush } from "./drawTools";
import { landOnModels, undoOnModel } from "@/features/models/float/store";
import { smoothInk } from "./smoothInk";
import { canvasesIn } from "./canvasShots";
import { layerPaints, rowsWithPictures, rowWords as pasteRowWords } from "@/features/pasteup/compose";
import { markTarget } from "./markTarget";
import { openDraw } from "@/features/drawpad/DrawButton";
import { bigEnough, clampTo, createAt, CREATE_FILL, dragBox, hueHex, NEUTRALS, shiftCreate, sizeCreate, SPECTRUM } from "./create";

type Tool = "auto" | "arrow" | "area" | "create" | "move" | "focus" | "rename" | "edges";
const TOOLS_BY_ID: Tool[] = ["auto", "arrow", "area", "create", "move", "focus", "rename", "edges"];
type Paint = (g: CanvasRenderingContext2D, map: (p: Pt) => Pt, k: number) => void;

/* 🖍️ MARKUP4 Part 0 (J, 24 Nov, markup-ink: "White with a dark edge"): strokes, arrows and numbers are white, each
   drawn over a dark edge so they read on light and dark parts alike. */
export const INK = "#ffffff";
export const INK_EDGE = "rgba(4,6,12,.9)";
const BLUE = "#3aa0ff";
const AMBER = "#ffc23a";
const LIVE_BUILDER = "https://polio-two.vercel.app";
const PAD = 28;
/* 🧰 MBAR: the tool row's own colours when it has no panel to take them from (the panel gives --mk-inner / --mk-outer). */
const SOFT = "#c9c6d6";
const LINE = "rgba(255,255,255,.22)";

/**
 * 🧰 MBAR (J, 2026-11-17): where the tool row lives: the slot right above the coordinator's message box
 * (`MessageVoid`), when that box is on screen and nothing covers it. `hole` is the box's whole form: the layer is cut
 * away there, so the row's buttons and the message box take presses while everything else stays frozen.
 */
type Home = { slot: HTMLElement; hole: Box; holes: Box[]; tint: string; folded: boolean; typing: boolean };
/**
 * ✍️ WORDS (J, 18 Nov 2026, 7:47 pm: "put the mark up settings on the bottom of the add button in as little buttons
 * and words as you can ... since it is closed I want it to keep the most recently used tools"): the tool row lives in
 * the board's Add bar (the shelf, `[data-markup-dock]` at its foot), so no panel, terminal or chat can hide it. The
 * coordinator's message box keeps only the note: the layer is cut away over the dock and over the box's typing row
 * and Send row; the lines, chips and status line round them take marks like the rest of the screen.
 */
const PRESSED = ["[data-void-type]", "[data-void-keys]", "[data-note-prompt]"];
const rectOf = (e: Element): Box | null => { const r = e.getBoundingClientRect(); return r.width < 1 || r.height < 1 ? null : { x: Math.floor(r.left), y: Math.floor(r.top), w: Math.ceil(r.width), h: Math.ceil(r.height) }; };
const onScreen = (r: DOMRect) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.left < window.innerWidth && r.top < window.innerHeight;
/** Nothing but the layer over an element at its middle (or at `at`, the typing box, which stays in view). */
const uncovered = (el: Element, at?: Element | null) => {
  const r = (at ?? el).getBoundingClientRect();
  if (!onScreen(r)) return false;
  const top = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).find((e) => !e.closest("[data-markup-layer]"));
  return !!top && el.contains(top);
};
/** The coordinator's message box on screen: its line and keys take presses through the layer (pushed onto `holes`). */
function typingHoles(holes: Box[]): boolean {
  for (const form of document.querySelectorAll<HTMLElement>("[data-void-input]")) {
    const type = form.querySelector("[data-void-text-input]");
    if (!type || !uncovered(form, type)) continue;
    for (const q of PRESSED) { const e = form.querySelector(q); const r = e ? rectOf(e) : null; if (r) holes.push(r); }
    return true;
  }
  return false;
}
/** 🖍️ MARKUP4 Part 0: a message box's own Send key on screen (the docked panel's, or the whole-screen manager's). */
export const BOX_SEND = "[data-void-input] [data-void-send='say'], [data-void-input] [data-manager-term-send='say']";
function boxSendOnScreen(): Element | null {
  return [...document.querySelectorAll(BOX_SEND)].find((e) => { const r = e.getBoundingClientRect(); return onScreen(r) && uncovered(e); }) ?? null;
}
/** 🧱 SANDFIX2: the clip path cuts its holes with even-odd, so two holes that overlap (a bar and a panel line over it) filled each other
 *  back in and the press fell on the layer. The holes are cut as one shape: split into rectangles that share no pixel. */
function disjoint(boxes: Box[]): Box[] {
  const ys = [...new Set(boxes.flatMap((b) => [b.y, b.y + b.h]))].sort((p, q) => p - q);
  const out: Box[] = [];
  for (let i = 0; i + 1 < ys.length; i++) {
    const y0 = ys[i]!, y1 = ys[i + 1]!;
    const spans = boxes.filter((b) => b.y <= y0 && b.y + b.h >= y1 && b.w > 0).map((b) => [b.x, b.x + b.w] as const).sort((p, q) => p[0] - q[0]);
    let cur: [number, number] | null = null;
    for (const [l, r] of spans) {
      if (cur && l <= cur[1]) cur[1] = Math.max(cur[1], r);
      else { if (cur) out.push({ x: cur[0], y: y0, w: cur[1] - cur[0], h: y1 - y0 }); cur = [l, r]; }
    }
    if (cur) out.push({ x: cur[0], y: y0, w: cur[1] - cur[0], h: y1 - y0 });
  }
  return out;
}
/** ✏️ MARKUP3 (J, 8 Dec 16:08: "i cannot mark onto this console which is what i want to do"): in a console only its
 *  keys, boxes and sliders take presses through the layer; the rest of it takes ink like any other part of the page. */
export const PASS_KEYS = "button, a[href], input, textarea, select, label, [role=button], [role=slider], [role=radio], [role=menuitem], [contenteditable=true], [data-markup-press]";
/** ✏️ MARKSNAP (J, 8 Dec 17:37: "I cant delete things on the sandbox or that open from a always on menu like the markup console
 *  to edit with my markup button"): while Mark up of the Builder holds a part tool (✥ Move with its ✕ Remove, Edges, Rename),
 *  the consoles over the sandbox are parts like any other: no key in them takes the press, so they can be picked, moved and removed. */
let partPick = false;
export const pickingParts = () => partPick;
function passHoles(holes: Box[]) {
  /* 🧮 EDITBATCH: the ⠿ of the notes over the line, whatever tool is in hand: on Home that list is the only one, and a press there drew a mark. */
  for (const g of document.querySelectorAll<HTMLElement>("[data-note-grip]")) { const r = uncovered(g) ? rectOf(g) : null; if (r) holes.push(r); }
  if (partPick) return;
  for (const el of document.querySelectorAll<HTMLElement>("[data-markup-pass]")) {
    if (!uncovered(el)) continue;
    if (el.dataset.markupPass === "whole") { const r = rectOf(el); if (r) holes.push(r); continue; }
    for (const k of el.querySelectorAll<HTMLElement>(PASS_KEYS)) { const r = rectOf(k); if (r && r.w > 0 && r.h > 0) holes.push(r); }
  }
}
function findHome(): Home | null {
  /* ✏️ MARKCREATE: the coordinator's line (Mark up pressed on its +) comes first, wherever it is in the page. */
  const docks = [...document.querySelectorAll<HTMLElement>("[data-markup-dock]")];
  const dock = [...docks.filter((d) => d.dataset.markupDock === "line"), ...docks.filter((d) => d.dataset.markupDock !== "line")].find((d) => uncovered(d));
  if (!dock) return null;
  const hole = rectOf(dock)!;
  const holes = [hole];
  /* 🏮 MODELBOARD 2: a model's slim bar and its Mark up panel take presses through the layer (Send, ×, Rec, Play). */
  passHoles(holes);
  const typing = typingHoles(holes);
  return { slot: dock, hole, holes, tint: SOFT, folded: dock.dataset.markupDock === "folded" || dock.dataset.markupDock === "line", typing };
}
/** The tools J used last, newest first, kept in this browser: the folded Add bar shows these. */
const RECENT_KEY = "polio.markup.recent.v1";
const ALL_TOOLS: Tool[] = ["auto", "arrow", "area", "create", "move", "edges", "rename", "focus"];
function readRecent(): Tool[] {
  try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "null"); if (Array.isArray(v)) { const ok = v.filter((t): t is Tool => ALL_TOOLS.includes(t as Tool)); if (ok.length) return ok.slice(0, 4); } } catch { /* the default */ }
  return ["auto", "area", "move", "arrow"];
}
function keepRecent(t: Tool): Tool[] {
  const next = [t, ...readRecent().filter((x) => x !== t)].slice(0, 4);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* kept for this page only */ }
  return next;
}
/** 🧹 PANEL3: the bundling tip by Send (one Send is one turn of the coordinator's, so marks sent together are read together). */
export const BUNDLE_WORDS = "Mark everything first, then send once: one turn reads it all.";
const TOOL_ICON: Record<Tool, string> = { auto: "✎", arrow: "→", area: "▭", create: "⊞", move: "✥", edges: "🔍", rename: "Aa", focus: "⌖" };
const TOOL_WORDS: Record<Tool, string> = { auto: "✎ Draw", arrow: "→", area: "▭ Area", create: "⊞ Create", move: "✥ Move", edges: "🔍 Edges", rename: "Aa Rename", focus: "⌖ Focus" };
const TOOL_TITLE: Record<Tool, string> = {
  auto: "Draw: a line over things, or a loop round them",
  arrow: "Arrow: draw an arrow, its head names what it points at",
  area: "Area: box a small area; Send's picture is the area only, and it lists only what is inside it",
  create: "Create: drag out a space for a new item, then draw inside it; drag its top bar to move it, its corner to size it, and pick its colour on the spectrum",
  move: "Move and swap: drag any part to where it should go; drop it right on another part to swap them. Point at a part for Remove and Reshape; switch to Copy look to drag one part's look onto another",
  edges: "Edges close-up: point near any part's edge for a magnified look and a list of every line on it; click to hold it, then pick a line to remove or soften",
  rename: "Rename: click (or double-click with any tool) on words and type new ones; the page is not changed",
  focus: "Focus: box the part of the screen you are working on; the rest goes dark, and pictures are of the box only",
};
/** ✍️ WORDS: a ✍️ Mark up button (the top bar's, or the Agents panel's) under the layer at a point. */
export const MARKUP_BUTTONS = "[data-markup-button],[data-manager-markup]";
const underAt = (x: number, y: number): Element | null => document.elementsFromPoint(x, y).find((el) => !el.closest(LAYER)) ?? null;
function markupButtonAt(x: number, y: number): Element | null { return underAt(x, y)?.closest(MARKUP_BUTTONS) ?? null; }
/** ✍️ WORDS (J, 18 Nov 2026, 7:25 pm: "markup is unusable once I close the terminal"): the panel's "Terminal" line under the layer at a point. */
const TERMINAL_LINE = "[data-terminal-line], [data-shelf-add], [data-shelf-fold]";
/* ✍️ WORDS (J, 18 Nov 2026, 7:03 pm: "still cant draw over the coordinator panel"): boxes a pixel apart are the same
   place, so a row that settles by a pixel never sets the home again and again (React's "Maximum update depth", which
   dropped the whole layer mid-stroke). */
const near = (a: Box, b: Box) => Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1 && Math.abs(a.w - b.w) <= 1 && Math.abs(a.h - b.h) <= 1;
const sameHome = (a: Home | null, b: Home | null) => a === b || (!!a && !!b && a.slot === b.slot && a.tint === b.tint && a.folded === b.folded && a.typing === b.typing && near(a.hole, b.hole) && a.holes.length === b.holes.length && a.holes.every((h, i) => near(h, b.holes[i]!)));

/** A short name for what a stroke registered, for J to see at once. */
export function strokeWords(s: Pick<StrokeEdit, "elements" | "near" | "shape">): string {
  /* 🪟 FLOAT: a stroke on a board of its own (the coordinator panel's floating twin) says which board it was on. */
  const own = s.elements.find((e) => e.board)?.board;
  return own ? `[${own === "coordinator-twin" ? "floating coordinator panel" : own}] ${wordsOfStroke(s)}` : wordsOfStroke(s);
}

function wordsOfStroke(s: Pick<StrokeEdit, "elements" | "near" | "shape">): string {
  const names = s.elements.map((e) => e.name || e.text || e.attr || e.tag).filter(Boolean);
  if (names.length && s.shape === "circle" && s.elements.every((e) => e.how === "under")) return `on ${names[0]!.slice(0, 28)}${s.near.length ? `, near ${s.near.map((e) => e.name || e.text || e.attr || e.tag).slice(0, 2).join(", ")}` : ""}`;
  if (!names.length) return s.near.length ? `empty board, near ${s.near.map((e) => e.name || e.nodeId).slice(0, 2).join(", ")}` : "nothing named here";
  const first = names.slice(0, 3).map((n) => (n!.length > 28 ? `${n!.slice(0, 27)}…` : n)).join(", ");
  return names.length > 3 ? `${first} +${names.length - 3}` : first;
}

/** Post a press; a Helper older than renames is sent the same press with them as areas (`withoutRenames`). */
export async function postPress(body: Record<string, unknown> & { edits?: Record<string, unknown>[] }, went?: (at?: string) => void): Promise<string> {
  const r = await post(body, went);
  return r && refusedRename(r) && body.edits ? post(withoutRenames(body as typeof body & { edits: Record<string, unknown>[] }), went) : r;
}

/** 🌱 GROW: the `at` the Helper gave the last press that went through. */
async function post(body: Record<string, unknown>, went?: (at?: string) => void): Promise<string> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 20_000);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    /* Our own time limit can also end it halfway through the answer: that is a slow Helper, not a refusal. */
    const j = (await r.json().catch((e) => { if (stop.signal.aborted) throw e; return null; })) as { ok?: boolean; error?: string; at?: string } | null;
    /* 🌱 GROW: the press's own time, so its edits' ghosts can find their group in marks-status.json. */
    if (r.ok && j?.ok) { went?.(typeof j.at === "string" ? j.at : undefined); return ""; }
    return r.status === 403 ? "Not saved: the Helper on your PC is older than this Builder. It takes mark-ups once it is updated." : `Not saved: ${j?.error ?? `the Helper answered ${r.status}`}.`;
  } catch {
    return unansweredWords(stop.signal.aborted, window.location.origin === LIVE_BUILDER);
  } finally { clearTimeout(timer); }
}

/** The stroke's box with room round it, and never thinner than a readable strip: a flat line keeps what is above and below it. */
const pad = (b: Box, by = PAD, min = { w: 220, h: 140 }): Box => {
  const w = Math.max(b.w + 2 * by, min.w), h = Math.max(b.h + 2 * by, min.h);
  return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h };
};

/** Where each stroke's tag goes: right of the stroke, moved down past any tag already placed, on screen. */
export function tagPlaces(boxes: Box[], view: { w: number; h: number }, heights: readonly number[] = [], top = 8): { left: number; top: number }[] {
  const placed: Box[] = [];
  return boxes.map((b, i) => {
    const size = { w: 236, h: (heights[i] || 30) + 6 };
    const left = Math.min(view.w - size.w - 6, Math.max(6, b.x + b.w + 6));
    let y = Math.min(view.h - size.h - 70, Math.max(top, b.y));
    for (let i = 0; i < 40 && placed.some((p) => left < p.x + p.w && left + size.w > p.x && y < p.y + p.h && y + size.h > p.y); i++) y += 18;
    placed.push({ x: left, y, w: size.w, h: size.h });
    return { left, top: y };
  });
}
/** 💭 BUBBLE: where each edit's 28 px chip sits: at the top right corner of what it is about, moved along past any chip already there, on screen. */
export function chipPlaces(boxes: Box[], view: { w: number; h: number }, size = 28): { left: number; top: number }[] {
  const placed: Box[] = [];
  return boxes.map((b) => {
    let left = Math.min(view.w - size - 4, Math.max(4, b.x + b.w - size / 2)), top = Math.min(view.h - size - 70, Math.max(4, b.y - size / 2));
    for (let i = 0; i < 60 && placed.some((p) => left < p.x + p.w && left + size > p.x && top < p.y + p.h && top + size > p.y); i++) {
      left += size + 2;
      if (left > view.w - size - 4) { left = Math.max(4, b.x); top = Math.min(view.h - size - 70, top + size + 2); }
    }
    placed.push({ x: left, y: top, w: size, h: size });
    return { left, top };
  });
}
const union = (bs: Box[]): Box => boxOf(bs.flatMap((b) => [[b.x, b.y], [b.x + b.w, b.y + b.h]] as Pt[]));
const midIn = (e: Box, a: Box) => { const cx = e.x + e.w / 2, cy = e.y + e.h / 2; return cx >= a.x && cx <= a.x + a.w && cy >= a.y && cy <= a.y + a.h; };
const ringOf = (b: Box): Pt[] => [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h], [b.x, b.y]];
const centre = (b: Box): Pt => [b.x + b.w / 2, b.y + b.h / 2];

function drawStroke(g: CanvasRenderingContext2D, s: Pick<StrokeEdit, "points" | "shape">, map: (p: Pt) => Pt, width: number) {
  const pts = s.points.map(map);
  if (pts.length < 2) return;
  g.save();
  g.lineCap = "round"; g.lineJoin = "round";
  /* The dark edge first, a little wider, then the white line over it. */
  for (const [colour, w] of [[INK_EDGE, width + 3], [INK, width]] as const) {
    g.strokeStyle = colour; g.lineWidth = w;
    g.beginPath(); g.moveTo(...pts[0]!); for (const p of pts.slice(1)) g.lineTo(...p);
    if (s.shape === "circle") g.closePath();
    g.stroke();
    if (s.shape === "arrow") arrowHead(g, pts, width * 4);
  }
  g.restore();
}

function arrowHead(g: CanvasRenderingContext2D, pts: Pt[], size: number) {
  const tip = pts[pts.length - 1]!;
  const from = [...pts].reverse().find((p) => Math.hypot(p[0] - tip[0], p[1] - tip[1]) > size) ?? pts[0]!;
  const a = Math.atan2(tip[1] - from[1], tip[0] - from[0]);
  g.beginPath();
  g.moveTo(tip[0] - size * Math.cos(a - 0.45), tip[1] - size * Math.sin(a - 0.45));
  g.lineTo(...tip);
  g.lineTo(tip[0] - size * Math.cos(a + 0.45), tip[1] - size * Math.sin(a + 0.45));
  g.stroke();
}

function rect(g: CanvasRenderingContext2D, b: Box, map: (p: Pt) => Pt, color: string, width: number, dash: number[] = []) {
  const [x0, y0] = map([b.x, b.y]), [x1, y1] = map([b.x + b.w, b.y + b.h]);
  g.save(); g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.strokeRect(x0, y0, x1 - x0, y1 - y0); g.restore();
}
function label(g: CanvasRenderingContext2D, text: string, at: Pt, color: string) {
  g.save(); g.font = "bold 13px ui-monospace, monospace";
  const w = g.measureText(text).width + 8;
  g.fillStyle = color; g.fillRect(at[0], at[1] - 16, w, 18); g.fillStyle = "#04121c"; g.fillText(text, at[0] + 4, at[1] - 3); g.restore();
}

/** One edit drawn on a picture: a stroke as drawn, an area as its box, a move as where it was, where it goes, and an arrow between. */
function paintEdit(e: Edit, n: number): Paint {
  return (g, map, k) => {
    const w = Math.max(2, 3 * k);
    if (e.kind === "stroke") drawStroke(g, e, map, w);
    else if (e.kind === "create") paintCreate(g, e, map, w, n);
    else if (e.kind === "area") { rect(g, e.box, map, AMBER, w, [8, 5]); const [x, y] = map([e.box.x, e.box.y]); label(g, `#${n}`, [x + 3, y + 21], AMBER); }
    else if (e.kind === "rename") { rect(g, e.box, map, CHIP.green, w); label(g, `#${n} → ${e.to.slice(0, 40)}`, map([e.box.x, e.box.y]), CHIP.green); }
    /* 🖍️ MARKUP4: a look as A (dashed) to B (solid) with an arrow; a remove greyed and crossed; a reshape and an edge line boxed. */
    else if (e.kind === "look") {
      rect(g, e.from, map, CHIP.green, w, [6, 4]); rect(g, e.box, map, CHIP.green, w);
      const a = map(centre(e.from)), b = map(centre(e.box));
      g.save(); g.strokeStyle = CHIP.green; g.lineWidth = w; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); arrowHead(g, [a, b], w * 4); g.restore();
      label(g, `#${n} look like`, map([e.box.x, e.box.y]), CHIP.green);
    } else if (e.kind === "remove") {
      const [x0, y0] = map([e.box.x, e.box.y]), [x1, y1] = map([e.box.x + e.box.w, e.box.y + e.box.h]);
      g.save(); g.fillStyle = "rgba(60,60,70,.55)"; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      g.strokeStyle = CHIP.red; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.moveTo(x1, y0); g.lineTo(x0, y1); g.stroke(); g.restore();
      rect(g, e.box, map, CHIP.red, w); label(g, `#${n} remove`, [x0, y0], CHIP.red);
    } else if (e.kind === "reshape") { rect(g, e.box, map, CHIP.green, w, [6, 4]); label(g, `#${n} ${e.shape}`, map([e.box.x, e.box.y]), CHIP.green); }
    else if (e.kind === "edge") { rect(g, e.box, map, "rgba(255,255,255,.6)", Math.max(1, w / 2), [4, 4]); rect(g, e.line.box, map, AMBER, w); label(g, `#${n} ${e.action} ${e.line.kind}`, map([e.line.box.x, e.line.box.y]), AMBER); }
    else {
      rect(g, e.from, map, e.kind === "swap" ? BLUE : "rgba(255,255,255,.85)", w, [6, 4]);
      rect(g, e.drop, map, BLUE, w);
      const a = map(centre(e.from)), b = map(centre(e.drop));
      g.save(); g.strokeStyle = BLUE; g.lineWidth = w; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); arrowHead(g, [a, b], w * 4);
      if (e.kind === "swap") arrowHead(g, [b, a], w * 4);
      g.restore();
      label(g, `#${n}`, map([e.drop.x, e.drop.y]), BLUE);
    }
  };
}

/*
 * 🧰 MBAR (J's send of 17 Nov, 5:19 pm: edits on the Builder's own bars sent a picture with no screen under them):
 * `shootBoard` draws the board only, so what is off the board is drawn here as it is laid out: every named thing of
 * the Builder's own bars and panels in the picture's area, as an outline with its name. Read once for a run of pictures.
 */
let appMap: { at: number; els: Registered[] } | null = null;
function appParts(area: Box): Registered[] {
  if (!appMap || Date.now() - appMap.at > 1500) appMap = { at: Date.now(), els: elementMap(2500).filter((e) => !e.nodeId) };
  return appMap.els.filter((e) => e.box.x < area.x + area.w && e.box.x + e.box.w > area.x && e.box.y < area.y + area.h && e.box.y + e.box.h > area.y);
}
function drawAppParts(g: CanvasRenderingContext2D, area: Box, map: (p: Pt) => Pt, k: number) {
  const els = appParts(area).sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h);
  g.save();
  g.fillStyle = "#0b0814"; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  const size = Math.max(9, Math.min(12, 11 * k));
  g.font = `${size}px ui-monospace, monospace`; g.textBaseline = "middle";
  for (const e of els) {
    const [x, y] = map([e.box.x, e.box.y]), w = e.box.w * k, h = e.box.h * k;
    const leaf = e.tag === "button" || e.tag === "a" || e.tag === "input" || e.tag === "img" || e.tag === "textarea" || e.tag === "select" || !!e.role;
    g.strokeStyle = leaf ? "rgba(127,211,255,.75)" : "rgba(127,211,255,.22)"; g.lineWidth = 1;
    g.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, w, h);
    /* A name only where it fits in its own box, so a bar of buttons reads as that bar. */
    const name = (e.text || e.name || "").replace(/\s+/g, " ").trim();
    if (!leaf || !name || h < size || w < 14) continue;
    let words = name;
    while (words.length > 1 && g.measureText(words).width > w - 4) words = words.slice(0, -1);
    if (words.length < Math.min(name.length, 2)) continue;
    g.fillStyle = "#cfeaff"; g.fillText(words === name ? words : `${words.slice(0, -1)}…`, x + 3, y + h / 2);
  }
  g.restore();
}

const toPic = (c: HTMLCanvasElement): Pic => { const url = c.toDataURL("image/webp", 0.85); return { mime: url.slice(5, url.indexOf(";")), data: url.slice(url.indexOf(",") + 1) }; };

/**
 * The picture of an area of the screen with these edits drawn on it: the board under it as it is drawn
 * (`shootBoard`), or, where the area is off the board, the boxes of what was registered, named.
 */
async function pictureOf(area: Box, paint: Paint[], named: Registered[], missing: Set<string>, side = 640): Promise<Pic | null> {
  const f = boardFrame();
  const page = f ? toPage(area, f) : undefined;
  let base: HTMLImageElement | null = null, k = 1, crop: Crop | null = null;
  if (f && page) {
    try {
      const shot = await shootBoard({ x: Math.round(page.x), y: Math.round(page.y), w: Math.max(1, Math.round(page.w)), h: Math.max(1, Math.round(page.h)) }, side);
      for (const m of shot.missing) missing.add(m);
      base = new Image(); base.src = `data:${shot.mime};base64,${shot.data}`; await base.decode();
      crop = shot.crop; k = shot.scale;
    } catch { missing.add("the board under an edit could not be drawn"); base = null; }
  }
  /* Screen pixels to the picture's pixels. */
  const scale = base && f && crop ? f.scale : 1;
  const sx = base && crop ? k / scale : Math.min(1, side / Math.max(area.w, area.h));
  const ox = base && f && crop ? f.rect.left + crop.x * scale : area.x, oy = base && f && crop ? f.rect.top + crop.y * scale : area.y;
  const map = (p: Pt): Pt => [(p[0] - ox) * sx, (p[1] - oy) * sx];
  const c = document.createElement("canvas");
  c.width = base ? base.naturalWidth : Math.max(1, Math.round(area.w * sx)); c.height = base ? base.naturalHeight : Math.max(1, Math.round(area.h * sx));
  const g = c.getContext("2d");
  if (!g) return null;
  /* Off the board (all of the area, or the part of it the board does not reach): the Builder's own parts as named outlines, the board's picture over them. */
  const fr = f?.rect;
  const allBoard = !!base && !!fr && area.x >= fr.left && area.y >= fr.top && area.x + area.w <= fr.right && area.y + area.h <= fr.bottom;
  if (!allBoard) {
    missing.add(base ? "the Builder's own bars and panels round the board: drawn as named outlines, not as pixels" : "an edit off the board: its picture is the Builder's own parts as named outlines, not the screen");
    drawAppParts(g, area, map, sx);
    if (!base) {
      g.font = "11px ui-monospace, monospace";
      for (const e of named) {
        const [x, y] = map([e.box.x, e.box.y]);
        g.strokeStyle = "#7fd3ff"; g.lineWidth = 1.5; g.strokeRect(x, y, e.box.w * sx, e.box.h * sx);
      }
    }
  }
  if (base) g.drawImage(base, 0, 0);
  /* ✏️ MARKBOX Part 2 A: the 3D views under the edit (a model, a WebGL canvas on the page), drawn where they are on screen. */
  try {
    for (const v of await canvasesIn(area)) {
      const img = new Image(); img.src = v.url; await img.decode();
      const [x, y] = map([v.rect.left, v.rect.top]);
      g.drawImage(img, x, y, v.rect.width * sx, v.rect.height * sx);
    }
  } catch { missing.add("a 3D view under the edit could not be drawn"); }
  for (const p of paint) p(g, map, sx);
  return toPic(c);
}

/** ✏️ MARKCREATE: a new item's space on a picture: its colour, see-through, its edge, what J drew in it, and its number. */
function paintCreate(g: CanvasRenderingContext2D, e: CreateEdit, map: (p: Pt) => Pt, w: number, n: number) {
  const [x0, y0] = map([e.box.x, e.box.y]), [x1, y1] = map([e.box.x + e.box.w, e.box.y + e.box.h]);
  g.save(); g.globalAlpha = 0.72; g.fillStyle = e.fill; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.globalAlpha = 1;
  g.strokeStyle = e.fill; g.lineWidth = w; g.strokeRect(x0, y0, x1 - x0, y1 - y0);
  g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
  g.lineCap = "round"; g.lineJoin = "round";
  for (const s of e.ink) {
    if (s.length < 2) continue;
    for (const [c, k] of [[INK_EDGE, 2] as const, [INK, 1] as const]) {
      g.strokeStyle = c; g.lineWidth = w * k; g.beginPath();
      s.forEach((p, i) => { const [x, y] = map(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.stroke();
    }
  }
  g.restore();
  label(g, `#${n} new item`, [x0, y0], e.fill);
}

/** What an edit names, for a picture drawn off the board. */
const namedIn = (e: Edit): Registered[] => e.kind === "look" ? [e.target, e.source] : e.kind === "move" || isPartEdit(e) ? [e.target] : e.kind === "swap" ? [e.target, e.other] : e.kind === "area" || e.kind === "create" ? e.elements : [...e.elements, ...e.near];
/** The boxes an edit covers on screen. */
const boxesOf = (e: Edit): Box[] => (e.kind === "move" || e.kind === "swap" ? [e.from, e.drop] : e.kind === "look" ? [e.from, e.box] : e.kind === "edge" ? [e.box, e.line.box] : [boxOfEdit(e)]);

/** 💭 BUBBLE: a small picture of the part an edit is about, for its chip (the board under it; none off the board). */
async function thumbOf(e: Edit): Promise<string | null> {
  const b = e.kind === "move" || e.kind === "swap" ? e.from : boxOfEdit(e);
  const page = toPage(b);
  if (!page || page.w < 2 || page.h < 2) return null;
  try {
    const s = await shootBoard({ x: Math.round(page.x), y: Math.round(page.y), w: Math.max(1, Math.round(page.w)), h: Math.max(1, Math.round(page.h)) }, 64);
    return `data:${s.mime};base64,${s.data}`;
  } catch { return null; }
}

/**
 * 💭 BUBBLE: an edit's pictures, made as soon as it is drawn so the message box can send it with the layer closed:
 * the edit drawn on its part of the screen (inside Focus: of the focus box only), and its chip's picture.
 */
async function picsOf(e: Edit, edits: readonly Edit[], focus: Box | null): Promise<Omit<Pics, "sig">> {
  const missing = new Set<string>();
  if (e.kind === "stroke" && areaHolding(e, edits)) return { picture: null, chip: await thumbOf(e), missing: [] };
  const held = e.kind === "area" ? edits.map((s, j) => [s, j] as const).filter(([s]) => s.kind === "stroke" && areaHolding(s, edits)?.id === e.id) : [];
  let box = e.kind === "area" ? e.box : pad(union(boxesOf(e)));
  if (focus) box = overlapOf(box, focus) ?? focus;
  const n = shownN(edits.indexOf(e));
  const picture = await pictureOf(box, [paintEdit(e, n), ...held.map(([s, j]) => paintEdit(s, shownN(j)))], namedIn(e), missing, 520);
  return { picture, chip: await thumbOf(e), missing: [...missing] };
}

/** 💭 BUBBLE: the words J double-clicks: a board part's own words element (as the Builder's words in place finds it), else the smallest thing under the pointer with words of its own. */
function wordsAt(x: number, y: number): HTMLElement | null {
  const hits = document.elementsFromPoint(x, y).filter((e) => !e.closest(LAYER));
  const part = hits.find((e) => e.closest("[data-node-id]"))?.closest("[data-node-id]");
  const own = part ? wordsElement(part.getAttribute("data-node-id") ?? "") : null;
  if (own) return own;
  /* A part's drawing takes no presses itself: the deepest element in it with words of its own, under the point. */
  if (part) {
    let best: HTMLElement | null = null;
    for (const e of part.querySelectorAll<HTMLElement>("*")) {
      if (e.closest("[data-node-id]") !== part || ![...e.childNodes].some((c) => c.nodeType === 3 && (c.textContent ?? "").trim())) continue;
      const r = e.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) best = e;
    }
    if (best) return best;
  }
  for (const e of hits) if ([...e.childNodes].some((c) => c.nodeType === 3 && (c.textContent ?? "").trim())) return e as HTMLElement;
  return null;
}

/** 💭 BUBBLE: Focus's zoom: how much, and where to, so the box fills most of the view above the bar. */
export function zoomFor(f: Box, view: { w: number; h: number }): { k: number; tx: number; ty: number } {
  const room = { w: view.w * 0.92, h: (view.h - 110) * 0.92 };
  const k = Math.min(4, room.w / Math.max(1, f.w), room.h / Math.max(1, f.h));
  if (k <= 1.05) return { k: 1, tx: 0, ty: 0 };
  return { k, tx: view.w / 2 - (f.x + f.w / 2) * k, ty: (view.h - 110) / 2 - (f.y + f.h / 2) * k };
}

/** Pause what moves on the page while J draws; play it again after. */
function freeze(): () => void {
  const paused = (document.getAnimations?.() ?? []).filter((a) => a.playState === "running");
  for (const a of paused) { try { a.pause(); } catch { /* gone already */ } }
  return () => { for (const a of paused) { try { a.play(); } catch { /* gone already */ } } };
}

/**
 * 🖍️ MARKUP4: 🔍's lens: a copy of the part, four times as big, round the pointer (the board is not touched). `lit`,
 * a line's box on screen, is lit in the lens as on the page.
 */
function Lens({ el, at, lit, size, k = 4, style }: { el: Element; at: Pt; lit: Box | null; size: number; k?: number; style?: React.CSSProperties }) {
  const host = React.useRef<HTMLDivElement | null>(null);
  React.useLayoutEffect(() => {
    if (!host.current) return;
    const c = copyOf(el);
    c.style.transformOrigin = "0 0";
    c.style.transform = `scale(${scaleOf(el)})`;
    host.current.replaceChildren(c);
  }, [el]);
  const r = el.getBoundingClientRect();
  return (
    <div data-markup-lens="" className="pointer-events-none absolute overflow-hidden" style={{ width: size, height: size, borderRadius: "50%", background: "#05030a", boxShadow: "0 0 0 2px #fff, 0 0 0 4px rgba(0,0,0,.85)", ...style }}>
      <div style={{ position: "absolute", left: 0, top: 0, transformOrigin: "0 0", transform: `translate(${size / 2 - (at[0] - r.left) * k}px, ${size / 2 - (at[1] - r.top) * k}px) scale(${k})` }}>
        <div ref={host} style={{ position: "relative", width: r.width, height: r.height }} />
        {lit ? <div data-markup-lens-lit="" style={{ position: "absolute", left: lit.x - r.left, top: lit.y - r.top, width: lit.w, height: lit.h, outline: `${2 / k}px solid ${AMBER}`, background: "rgba(255,194,58,.3)" }} /> : null}
      </div>
    </div>
  );
}

/** 🖍️ MARKUP4 Part 0: one stroke as J sees it: a dark edge under a white line (and its arrow head, both). */
function InkPath({ d, arrow, brush }: { brush?:Brush|null; d: string; arrow: boolean }) {
  return (
    <>
      <path data-markup-ink-edge="" d={d} fill="none" stroke={INK_EDGE} strokeWidth={brush?brush.width+2:8} strokeLinecap="round" strokeLinejoin="round" markerEnd={arrow ? "url(#markup-head-edge)" : undefined} />
      <path data-markup-ink-line="" d={d} fill="none" stroke={brush?.color??INK} strokeWidth={brush?.width??4.5} strokeLinecap="round" strokeLinejoin="round" markerEnd={arrow ? "url(#markup-head)" : undefined} />
    </>
  );
}

/** A see-through copy of a part, drawn in the layer at a box. */
function Copy({ el, box, opacity = 0.6, ...rest }: { el: Element; box: Box; opacity?: number } & React.HTMLAttributes<HTMLDivElement>) {
  const host = React.useRef<HTMLDivElement | null>(null);
  React.useLayoutEffect(() => {
    if (!host.current) return;
    const c = copyOf(el);
    c.style.transform = `scale(${scaleOf(el)})`;
    host.current.replaceChildren(c);
  }, [el]);
  return <div ref={host} {...rest} className="absolute overflow-hidden" style={{ left: box.x, top: box.y, width: box.w, height: box.h, opacity, outline: `2px solid ${BLUE}`, borderRadius: 3, ...rest.style }} />;
}

export function MarkupLayer() {
  const on = useMarkup((s) => s.on);
  const [here, setHere] = React.useState(false);
  React.useEffect(() => { loadKept(); setHere(true); }, []);
  /* 🧊 FREEZE: however Mark up ends, the page moves again. */
  React.useEffect(() => { if (!on) unfreeze(); }, [on]);
  React.useEffect(() => () => unfreeze(), []);
  if (!here || !on) return null;
  return createPortal(<Layer />, document.body);
}

type NewEdit = Edit extends infer E ? (E extends Edit ? Omit<E, "id" | "note" | "after"> & { id?: number } : never) : never;
type Drag = { id?: number; el: Element; grab: Pt; start: Pt; at: Pt; size: { w: number; h: number }; over: Over | null };
type AreaGrip = { id: number; kind: "draw" | "move" | "corner"; ax: number; ay: number; dx: number; dy: number; from: Box };
/** Where a box goes as it is drawn, moved by its middle, or sized by a corner (an area and Focus alike). */
function gripBox(g: AreaGrip, x: number, y: number): Box {
  const b = g.kind === "move"
    ? { ...g.from, x: Math.max(0, Math.min(window.innerWidth - g.from.w, x - g.dx)), y: Math.max(0, Math.min(window.innerHeight - g.from.h, y - g.dy)) }
    : { x: Math.min(g.ax, x), y: Math.min(g.ay, y), w: Math.abs(x - g.ax), h: Math.abs(y - g.ay) };
  return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) };
}

function Layer() {
  const guides=useModelBrush();
  const guideRef=React.useRef(guides);guideRef.current=guides;
  /* 🧱 SANDFIX2: in the sandbox's own Mark up (marks on the models) the Builder's tool row and list stay away. */
  const mode = useMarkup((s) => s.mode);
  /* 💭 BUBBLE: the edits live in `kept.ts`, so they outlast this layer, the page and a Helper that is off. */
  const edits = useKept((s) => s.edits);
  const pics = useKept((s) => s.pics);
  const focus = useKept((s) => s.focus);
  const zoom = useKept((s) => s.zoom);
  const failed = useKept((s) => s.failed);
  /* 🖍️ MARKUP4 Part 6: numbers run on from the edits already sent (`kept.ts` first). */
  const first = useKept((s) => s.first);
  const setEdits = keepEdits;
  const [renaming, setRenaming] = React.useState<{ el: HTMLElement; box: Box; from: string; font: React.CSSProperties } | null>(null);
  const [drawing, setDrawing] = React.useState<Pt[] | null>(null);
  /* The edit whose row J points at in the list: its chip on the board says what it is. */
  const [pointed, setPointed] = React.useState<number | null>(null);
  const [tool, setToolNow] = React.useState<Tool>("auto");
  const [recent, setRecent] = React.useState<Tool[]>(() => readRecent());
  const setTool = (t: Tool) => { guides.close();setToolNow(t); setRecent(keepRecent(t)); };
  React.useEffect(() => { partPick = mode === "builder" && (tool === "move" || tool === "edges" || tool === "rename"); return () => { partPick = false; }; }, [tool, mode]);
  /* 🕹 CONSOLE3 (One Draw): a console key that marks names Mark up's tool (`console:mark-tool`); Mark up takes it up. */
  React.useEffect(() => {
    const take = (e: Event) => { const t = (e as CustomEvent<string>).detail; if (TOOLS_BY_ID.includes(t as Tool)) setTool(t as Tool); };
    window.addEventListener("console:mark-tool", take);
    return () => window.removeEventListener("console:mark-tool", take);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- setTool only sets state
  /* Folded Add bar: "⋯" shows every tool and the edit list without opening the shelf (the board keeps its size). */
  const [more, setMore] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [editing, setEditing] = React.useState<number | null>(null);
  const [drag, setDrag] = React.useState<Drag | null>(null);
  const newId = () => nextIdOf(useKept.getState().edits);
  const pointer = React.useRef<number | null>(null);
  /* The parts each move or swap picked up, by edit id: the copies are drawn from them. */
  const parts = React.useRef(new Map<number, { el: Element; other?: Element }>());
  const editsRef = React.useRef(edits);
  editsRef.current = edits;
  const layer = React.useRef<HTMLDivElement | null>(null);
  const list = React.useRef<HTMLDivElement | null>(null);
  /* 🖍️ MARKUP4: ✥'s switch (Move, or Copy look); the part under the pointer, with its tag (✕ Remove, Reshape); a look
     being dragged from part A to part B; and 🔍 Edges' find (held by a click) with the line J points at in its list. */
  const [moveMode, setMoveMode] = React.useState<"move" | "look">("move");
  const [hover, setHover] = React.useState<{ el: Element; box: Box; name: string } | null>(null);
  const [shapes, setShapes] = React.useState(false);
  const holdTag = React.useRef(false);
  /* 🎯 CROSSCHIP (J, 11 Dec 20:11: deleting through Mark up "is a better way i want but doesnt always work that way"): the tag moved on
     to whatever part the pointer crossed on its way to ✕ Remove. A press on a part now holds it there (again: the part around it). */
  const [held, setHeld] = React.useState(false);
  const heldRef = React.useRef(held); heldRef.current = held;
  const hoverRef = React.useRef(hover); hoverRef.current = hover;
  /* The right press's list, the crosshair's own (`PartMenu`), on any part with any tool. */
  const [menu, setMenu] = React.useState<{ x: number; y: number; el: Element } | null>(null);
  const menuRef = React.useRef(menu); menuRef.current = menu;
  const act = React.useRef<(what: PartAct) => void>(() => {});
  /* The mark being written about in the row's box: the one asked for, else the newest. */
  const [about, setAbout] = React.useState<number | null>(null);
  const promptBox = React.useRef<HTMLInputElement>(null);
  const [lookDrag, setLookDrag] = React.useState<{ el: Element; at: Pt; grab: Pt; size: { w: number; h: number }; over: Element | null } | null>(null);
  const [edge, setEdge] = React.useState<(EdgeFind & { at: Pt; pinned: boolean; name: string }) | null>(null);
  const [litLine, setLitLine] = React.useState<number | null>(null);
  /* ✏️ MARKCREATE: the colour a new space starts with (the spectrum's last pick), the space being drawn in, and the one the spectrum recolours. */
  const [fill, setFill] = React.useState(CREATE_FILL);
  const inkInto = React.useRef<number | null>(null);
  const [picked, setPicked] = React.useState<number | null>(null);
  const looking = React.useRef(0);
  /* ♊ NEONFIX: every drag's window listeners (a part, an area, a new space, Focus, a look, a row) are taken off by
     one function kept here, so a layer closed mid-drag (Escape) takes them off too and no late pointerup acts on it. */
  const dragOffs = React.useRef(new Set<() => void>());
  const dragListen = (mv: (ev: PointerEvent) => void, up: (ev: PointerEvent) => void): (() => void) => {
    const off = () => {
      window.removeEventListener("pointermove", mv, true); window.removeEventListener("pointerup", up, true); window.removeEventListener("pointercancel", up, true);
      dragOffs.current.delete(off);
    };
    window.addEventListener("pointermove", mv, true); window.addEventListener("pointerup", up, true); window.addEventListener("pointercancel", up, true);
    dragOffs.current.add(off);
    return off;
  };
  React.useEffect(() => { const offs = dragOffs.current; return () => { for (const off of [...offs]) off(); }; }, []);

  React.useEffect(() => freeze(), []);


  /* 💭 BUBBLE: each edit's pictures, made a moment after it settles (and again when it changes), one at a time. */
  const busyDrawing = !!drag || !!drawing;
  React.useEffect(() => {
    if (busyDrawing) return;
    let stop = false;
    const t = setTimeout(async () => {
      for (const e of edits) {
        if (stop) return;
        if (e.kind === "area" && (e.box.w < 8 || e.box.h < 8)) continue;
        /* 🖍️ PICKMARK: a board line has no picture of its own, and Save changes' line keeps the one it was given. */
        if (e.board) continue;
        const sig = `${sigOf(e)}|${edits.indexOf(e)}|${JSON.stringify(focus)}`;
        if (useKept.getState().pics[e.id]?.sig === sig) continue;
        const p = await picsOf(e, edits, focusRef.current);
        if (!stop) setPics(e.id, { ...p, sig });
      }
      /* ✏️ MARKBOX Part 2 A: one picture of the whole view with every edit on it, sent once with them. */
      const shown = edits.filter((e) => !e.board);
      if (stop || !shown.length) return;
      const viewSig = shown.map((e) => `${sigOf(e)}|${edits.indexOf(e)}`).join(";");
      if (useKept.getState().view?.sig === viewSig) return;
      const missing = new Set<string>();
      const whole = await pictureOf({ x: 0, y: 0, w: window.innerWidth, h: window.innerHeight }, shown.map((e) => paintEdit(e, shownN(edits.indexOf(e)))), [], missing, 1200);
      if (!stop) setViewPic({ sig: viewSig, picture: whole, missing: [...missing] });
    }, 250);
    return () => { stop = true; clearTimeout(t); };
  }, [edits, focus, busyDrawing]);

  /* 💭 BUBBLE: Focus's zoom: the page under the layer is scaled so the focus box fills the view (the layer is not). */
  const view = { w: window.innerWidth, h: window.innerHeight };
  const z = focus && zoom ? zoomFor(focus, view) : { k: 1, tx: 0, ty: 0 };
  React.useEffect(() => {
    if (z.k === 1) return;
    const root = layer.current;
    const els = [...document.body.children].filter((e): e is HTMLElement => e instanceof HTMLElement && e !== root && !e.contains(root) && e.tagName !== "SCRIPT");
    const was = els.map((e) => [e.style.transform, e.style.transformOrigin] as const);
    for (const e of els) { e.style.transformOrigin = "0 0"; e.style.transform = `translate(${z.tx}px, ${z.ty}px) scale(${z.k})`; }
    return () => els.forEach((e, i) => { e.style.transform = was[i]![0]; e.style.transformOrigin = was[i]![1]; });
  }, [z.k, z.tx, z.ty]);
  /* 🧰 MBAR: the row's home, looked for again a few times a second (the panel opens, is sized, or is covered). Zoomed,
     the panel is scaled with the page, so the row floats in the layer instead. */
  const [home, setHome] = React.useState<Home | null>(null);
  /* 🪟 BEZEL part 2 (J, 23 Nov): with the coordinator's box on screen, a note is typed there, not on the board. A key
     typed while marking (not in a field) starts the newest mark's note: the panel opens its box and the key lands in
     that mark's line. */
  /* 🪟 BEZEL item 13 (J, 23 Nov: "disable the floating notes bar whenever the coordinator is on to avoid duplicate
     textboxes"): a coordinator's message box on screen is where notes go, even when the row floats (the shelf covered or
     the page zoomed); the floating row then has no note box and no list of its own. */
  const [coordOn, setCoordOn] = React.useState(false);
  /* With the row floating, the panel's line still takes presses (J types there): its holes, without a dock. */
  const [free, setFree] = React.useState<Box[]>([]);
  const docked = !!home || coordOn;
  /* 🖍️ MARKUP4 Part 0 (J, 24 Nov, markup-send: "One Send: the message box"): while a message box's Send is on screen it
     is the only Send (it carries the marks with the words); the row keeps its own only when no box's Send shows. */
  const [boxSend, setBoxSend] = React.useState(false);
  React.useEffect(() => {
    if (!docked) return;
    const key = (e: KeyboardEvent) => {
      if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.closest("input, textarea, select, [contenteditable='true']"))) return;
      /* 🎯 CROSSCHIP (J, 22:40: "im trying to prompt … theres no box anywhere"): the key lands in the row's box (it was asked of a line the panel no longer draws). */
      const box = promptBox.current;
      if (!box) return;
      e.preventDefault(); e.stopPropagation();
      box.focus(); box.setRangeText(e.key, box.value.length, box.value.length, "end");
      box.dispatchEvent(new Event("input", { bubbles: true }));
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [docked]);
  const zoomed = z.k !== 1;
  const look = React.useCallback(() => {
    const next = zoomed ? null : findHome(); setHome((was) => (sameHome(was, next) ? was : next));
    const own: Box[] = []; if (!next && !zoomed) { typingHoles(own); passHoles(own); }
    setFree((was) => (was.length === own.length && was.every((h, i) => h.x === own[i]!.x && h.y === own[i]!.y && h.w === own[i]!.w && h.h === own[i]!.h) ? was : own));
    setCoordOn([...document.querySelectorAll("[data-void-input]")].some((f) => { const r = f.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight; }));
    setBoxSend(!!boxSendOnScreen());
    /* The part in hand can slide (the panes rise as the notes grow): its outline goes with it. */
    if (!holdTag.current) setHover((h) => { if (!h) return h; if (!h.el.isConnected) return null; const b = boxOfEl(h.el); return near(b, h.box) ? h : { ...h, box: b }; });
  }, [zoomed]);
  React.useLayoutEffect(() => {
    look();
    const t = shownInterval(look, 150);
    return () => clearInterval(t);
  }, [look]);
  /* The hole follows the form as the row and the list grow in it (once a frame after any commit, never in a loop), and as the panel is sized. */
  const lookSoon = React.useRef(0);
  React.useLayoutEffect(() => {
    if (lookSoon.current) return;
    lookSoon.current = requestAnimationFrame(() => { lookSoon.current = 0; look(); });
  });
  React.useEffect(() => () => cancelAnimationFrame(lookSoon.current), []);
  const homeSlot = home?.slot ?? null;
  React.useEffect(() => {
    const form = homeSlot?.closest("[data-void-input]");
    if (!form || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => look());
    ro.observe(form);
    return () => ro.disconnect();
  }, [homeSlot, look]);
  /* The focus box on screen: where it was drawn, or, zoomed, where the zoom put it. */
  const focusOnScreen = focus ? (z.k === 1 ? focus : { x: focus.x * z.k + z.tx, y: focus.y * z.k + z.ty, w: focus.w * z.k, h: focus.h * z.k }) : null;
  /* Pictures are of the focus box as it is on screen when the edit is drawn. */
  const focusRef = React.useRef(focusOnScreen);
  focusRef.current = focusOnScreen;
  /* Escape leaves; the board's own keys never see what is typed here. */
  React.useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape" && menuRef.current) { e.preventDefault(); e.stopPropagation(); setMenu(null); return; }
      if ((e.target as HTMLElement)?.closest?.("input,textarea")) return;
      if (e.key === "Escape") { e.preventDefault(); if (heldRef.current) { setHeld(false); setHover(null); } else closeMarkup(); return; }
      /* Delete takes out the part in hand: the one held, pointed at with ✥, or under the list. */
      const el = menuRef.current?.el ?? hoverRef.current?.el;
      if ((e.key === "Delete" || e.key === "Backspace") && el) { e.preventDefault(); e.stopPropagation(); setMenu(null); removeNow.current(el); }
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, []);
  /* For the checks: the strokes as registered and the edits (`tests/markup.mjs`, `tests/markup-moves.mjs`). */
  React.useEffect(() => {
    const w = window as unknown as { __markup?: unknown };
    w.__markup = {
      strokes: () => edits.filter((e): e is StrokeEdit => e.kind === "stroke").map(({ shape, points, note: n, elements, near }) => ({ shape, points, note: n, elements, near })),
      edits: () => edits,
      parents: boardParents,
      press: () => ({ summary: summaryOf(edits, first), order: doOrder(edits).map((i) => i + 1), edits: pressEdits(edits, (b) => toPage(b), first) }),
      /* 🖍️ MARKUP4 (`tests/markup4.mjs`): what 🔍 Edges finds at a point, the lines on one side of a part, a part's look. */
      edgesAt: (x: number, y: number) => { const f = edgeAt(x, y, (el) => !!el.closest(LAYER)); return f ? { tag: f.el.tagName.toLowerCase(), side: f.side, box: f.box, lines: f.lines } : null; },
      edgesOf: (sel: string, side: Side) => { const el = document.querySelector(sel); return el ? edgeLines(el, side) : null; },
      lookOf: (sel: string) => { const el = document.querySelector(sel); if (!el) return null; const cs = getComputedStyle(el); return lookOf((p) => cs.getPropertyValue(p)); },
    };
    return () => { delete w.__markup; };
  }, [edits]);

  const add = (e: NewEdit): number => {
    const id = e.id ?? newId();
    setEdits((all) => [...all, { note: "", after: [], ...e, id } as unknown as Edit]);
    undoList.current.push(`e:${id}`);
    setSaid("");
    return id;
  };
  const patch = (id: number, f: (e: Edit) => Edit) => setEdits((all) => all.map((x) => (x.id === id ? f(x) : x)));
  const remove = (id: number) => { setEdits((all) => without(all, id)); parts.current.delete(id); setEditing(null); };
  /* 🔦 LABFIX (J, 16 Dec: "i cant draw as easily"): one undo for every mark, on the board or on a model (Ctrl+Z, or ↶) */
  const undoList = React.useRef<string[]>([]);
  const undoLast = () => {
    const step = takeBack(undoList.current, editsRef.current, undoOnModel);
    if (step?.does === "remove") remove(step.id);
    else if (step?.does === "ink") patch(step.id, (c) => (c.kind === "create" ? { ...c, ink: c.ink.slice(0, -1) } : c));
  };
  const undoRef = React.useRef(undoLast); undoRef.current = undoLast;
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.shiftKey&&!guideRef.current.brush) || e.altKey || e.code !== "KeyZ") return;
      const t = e.target as HTMLElement | null; if (t?.closest?.("input, textarea, select, [contenteditable='true']")) return;
      e.preventDefault(); e.stopPropagation(); if(guideRef.current.brush) guideRef.current.travel(e.shiftKey); else undoRef.current();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);

  /* ---------------------------------------------------------------- a part picked up and dropped */
  const lastHeld = React.useRef<{ el: Element; from: Element } | null>(null);
  const startDrag = (e: React.PointerEvent, el: Element, id?: number) => {
    if (!heldRef.current) lastHeld.current = null;
    const ed = id === undefined ? undefined : editsRef.current.find((x) => x.id === id);
    const at = ed && (ed.kind === "move" || ed.kind === "swap") ? ed.kind === "move" ? ed.drop : ed.from : boxOfEl(el);
    const from = id === undefined ? boxOfEl(el) : at;
    const d: Drag = { id, el, start: [e.clientX, e.clientY], at: [e.clientX, e.clientY], grab: [e.clientX - at.x, e.clientY - at.y], size: { w: from.w, h: from.h }, over: null };
    setDrag(d);
    let last = d;
    /* 🧮 EDITBATCH: let go on the copy of a part already moved, it lands beside that part's new place. */
    const myRef = refOf(partOf(el));
    const copyAt = (ev: PointerEvent) => onCopy(editsRef.current, ev.clientX, ev.clientY, { id, ref: myRef }, el);
    const mv = (ev: PointerEvent) => { last = { ...last, at: [ev.clientX, ev.clientY], over: copyAt(ev)?.over ?? landingAt(ev.clientX, ev.clientY, el) }; setDrag(last); };
    const up = (ev: PointerEvent) => {
      off();
      setDrag(null);
      const copy = copyAt(ev), over = copy?.over ?? landingAt(ev.clientX, ev.clientY, el);
      if (Math.hypot(ev.clientX - last.start[0], ev.clientY - last.start[1]) < 4 || !over) {
        if (Math.hypot(ev.clientX - last.start[0], ev.clientY - last.start[1]) >= 4) { if (!over) setSaid("Not moved: drop it on a part, or before or after one."); return; }
        /* A press without a drag holds the part; on the part already held, the one around it. */
        if (id === undefined) { const was = lastHeld.current; const up = was?.el === el || was?.from === el ? holderOf(was.el) : null; const next = up && up !== document.body ? up : el; lastHeld.current = { el: next, from: el }; setHover({ el: next, box: boxOfEl(next), name: nameOf(describe(next, "near")) }); setHeld(true); }
        return;
      }
      drop(el, over, [ev.clientX - last.grab[0], ev.clientY - last.grab[1]], id, copy?.by);
    };
    const off = dragListen(mv, up);
  };
  const drop = (el: Element, over: Over, at: Pt, id?: number, by?: number) => {
    const old = id === undefined ? undefined : editsRef.current.find((x) => x.id === id);
    const target = old && (old.kind === "move" || old.kind === "swap") ? old.target : partOf(el);
    const from = old && (old.kind === "move" || old.kind === "swap") ? old.from : boxOfEl(el);
    const keep = old || by !== undefined ? { id: old?.id ?? newId(), note: old?.note ?? "", after: [...new Set([...(old?.after ?? []), ...(by !== undefined ? [by] : [])])] } : null;
    const next: Edit = over.relation === "swap"
      ? { kind: "swap", target, other: over.part, from, drop: boxOfEl(over.el), ...(keep ?? { id: newId(), note: "", after: [] }) }
      : { kind: "move", target, from, drop: { x: Math.round(at[0]), y: Math.round(at[1]), w: from.w, h: from.h }, landing: landingFrom(over), ...(keep ?? { id: newId(), note: "", after: [] }) };
    parts.current.set(next.id, { el, ...(next.kind === "swap" ? { other: over.el } : {}) });
    if (old) patch(old.id, () => next);
    else { setEdits((all) => [...all, next]); undoList.current.push(`e:${next.id}`); setSaid(""); }
  };

  /* ---------------------------------------------------------------- an area */
  const gripArea = (e: React.PointerEvent, g: AreaGrip) => {
    e.preventDefault(); e.stopPropagation();
    const mv = (ev: PointerEvent) => {
      const b = gripBox(g, ev.clientX, ev.clientY);
      patch(g.id, (a) => (a.kind === "area" ? { ...a, box: b } : a));
    };
    const up = () => {
      off();
      const a = editsRef.current.find((x): x is AreaEdit => x.id === g.id && x.kind === "area");
      if (!a) return;
      if (a.box.w < 8 || a.box.h < 8) { if (g.kind === "draw") remove(a.id); return; }
      const r = register(ringOf(a.box), "circle");
      patch(a.id, (x) => (x.kind === "area" ? { ...x, elements: r.elements.map((el) => ({ ...el, how: "in-area" as const })) } : x));
    };
    const off = dragListen(mv, up);
  };

  /** 🎯 CROSSCHIP: the area leaves Mark up's list, becomes a chip in the prompt and opens in the picture editor; with no prompt line open it stays as it was. */
  const rearrange = async (a: AreaEdit) => {
    const { areaChip } = await import("@/features/studio/interface/pick/toPrompt");
    const c = await areaChip(a.box);
    if (!c) return;
    const ready = await c.ready;
    remove(a.id);
    closeMarkup();
    if (ready) { const { openChip } = await import("@/features/studio/pastepic/store"); await openChip(c.token); }
  };

  /* ---------------------------------------------------------------- ✏️ MARKCREATE: a new item's space: drag it out, move it by its bar, size it by its corner */
  const gripCreate = (e: React.PointerEvent, how: "draw" | "move" | "corner", id?: number) => {
    e.preventDefault(); e.stopPropagation();
    const start: Pt = [e.clientX, e.clientY];
    const was = id === undefined ? undefined : editsRef.current.find((x): x is CreateEdit => x.id === id && x.kind === "create");
    const made = how === "draw" ? add({ kind: "create", box: dragBox(start, start), fill, ink: [], elements: [] }) : id!;
    setPicked(made);
    const mv = (ev: PointerEvent) => {
      const at: Pt = [ev.clientX, ev.clientY];
      patch(made, (c) => c.kind !== "create" ? c : how === "draw" ? { ...c, box: dragBox(start, at) } : how === "move" && was ? shiftCreate(was, Math.round(at[0] - start[0]), Math.round(at[1] - start[1])) : was ? sizeCreate(was, [was.box.x + was.box.w + at[0] - start[0], was.box.y + was.box.h + at[1] - start[1]]) : c);
    };
    const up = () => {
      off();
      const c = editsRef.current.find((x): x is CreateEdit => x.id === made && x.kind === "create");
      if (!c) return;
      if (!bigEnough(c.box)) { if (how === "draw") { remove(c.id); setPicked(null); } return; }
      const r = register(ringOf(c.box), "circle");
      patch(c.id, (x) => (x.kind === "create" ? { ...x, elements: r.elements.map((el) => ({ ...el, how: "in-area" as const })) } : x));
    };
    const off = dragListen(mv, up);
  };
  /* The spectrum's pick: the space J picked (or the newest) takes it, and the next space starts with it. */
  const recolour = (c: string) => {
    setFill(c);
    const all = editsRef.current, id = picked ?? [...all].reverse().find((x) => x.kind === "create")?.id;
    if (id !== undefined) patch(id, (x) => (x.kind === "create" ? { ...x, fill: c } : x));
  };

  /* ---------------------------------------------------------------- 💭 BUBBLE: Focus, the same hand as an area (draw, move by its middle, size by its corners) */
  const gripFocus = (e: React.PointerEvent, g: Omit<AreaGrip, "id">) => {
    e.preventDefault(); e.stopPropagation();
    const mv = (ev: PointerEvent) => setFocus(gripBox({ ...g, id: 0 }, ev.clientX, ev.clientY));
    const up = () => {
      off();
      const f = useKept.getState().focus;
      if (f && (f.w < 16 || f.h < 16)) setFocus(null);
    };
    const off = dragListen(mv, up);
  };

  /* ---------------------------------------------------------------- 💭 BUBBLE: Rename, new words typed over a part's words; the page is not changed */
  const openRename = (x: number, y: number) => {
    const el = wordsAt(x, y);
    if (!el) { setSaid("No words here to rename: double-click on words."); return; }
    const r = el.getBoundingClientRect(), st = getComputedStyle(el), k = scaleOf(el);
    const px = (v: string) => (v.endsWith("px") ? `${parseFloat(v) * k}px` : v);
    setRenaming({
      el, from: (el.innerText || el.textContent || "").trim(),
      box: { x: Math.round(r.left), y: Math.round(r.top), w: Math.max(60, Math.round(r.width)), h: Math.max(22, Math.round(r.height)) },
      font: { fontFamily: st.fontFamily, fontSize: px(st.fontSize), fontWeight: st.fontWeight as React.CSSProperties["fontWeight"], fontStyle: st.fontStyle, lineHeight: px(st.lineHeight), letterSpacing: px(st.letterSpacing), textAlign: st.textAlign as React.CSSProperties["textAlign"], textTransform: st.textTransform as React.CSSProperties["textTransform"], color: st.color },
    });
  };
  const doneRename = (to: string | null) => {
    const r = renaming;
    setRenaming(null);
    if (!r || to === null) return;
    const words = to.replace(/\s+\n/g, "\n").trim();
    if (!words || words === r.from) return;
    add({ kind: "rename", target: partOf(subjectOf(r.el) ?? r.el, "renamed"), from: r.from, to: words, box: r.box });
  };

  /* ---------------------------------------------------------------- 🖍️ MARKUP4: copy a look, remove, reshape, an edge's lines */
  const noteFor = (id: number) => { if (!docked) { setEditing(id); return; } setAbout(id); window.setTimeout(() => promptBox.current?.focus(), 0); };
  /* Docked, what is typed before the first mark goes on that mark; a new mark is the one written about. */
  const newest = edits.length ? Math.max(...edits.map((e) => e.id)) : null;
  React.useEffect(() => {
    setAbout(null);
    if (newest === null || !docked || !note.trim()) return;
    patch(newest, (e) => (e.note ? e : { ...e, note }));
    setNote("");
  }, [newest]); // eslint-disable-line react-hooks/exhaustive-deps
  const aboutEdit = edits.find((e) => e.id === about) ?? edits.find((e) => e.id === newest);
  /* Any right press while marking, on the C-Panel's own keys too (the layer is cut open over those). */
  React.useEffect(() => {
    if (mode !== "builder") return;
    const open = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (t?.closest("[data-part-menu], [data-markup-ui], input, textarea")) return;
      e.preventDefault(); e.stopPropagation();
      const el = pickAt(e.clientX, e.clientY) ?? underAt(e.clientX, e.clientY);
      if (!el || el === document.body || el === document.documentElement) { setMenu(null); return; }
      setHover(null); setHeld(false);
      setMenu({ x: e.clientX, y: e.clientY, el });
    };
    window.addEventListener("contextmenu", open, true);
    return () => window.removeEventListener("contextmenu", open, true);
  }, [mode]);
  const findEdge = (x: number, y: number) => {
    const f = edgeAt(x, y, (el) => !!el.closest(LAYER));
    return f ? { ...f, at: [x, y] as Pt, pinned: false, name: nameOf(describe(f.el, "edge-of")) } : null;
  };
  /* What is under the pointer, read at most once a frame: the part for its tag (✥), or the nearest edge with lines (🔍). */
  const pointAt = (x: number, y: number) => {
    if (looking.current) cancelAnimationFrame(looking.current);
    looking.current = requestAnimationFrame(() => {
      looking.current = 0;
      if (tool === "move" && !drag && !lookDrag && !holdTag.current && !heldRef.current && !menuRef.current) {
        const el = pickAt(x, y);
        setHover((h) => (h?.el === el ? h : el ? { el, box: boxOfEl(el), name: nameOf(describe(el, "near")) } : null));
      }
      if (tool === "edges") setEdge((was) => { if (was?.pinned) return was; const f = findEdge(x, y); if (f && was && f.el === was.el && f.side === was.side) return { ...was, at: f.at }; return f ?? was; });
    });
  };
  React.useEffect(() => { setHover(null); setHeld(false); setShapes(false); holdTag.current = false; if (tool !== "edges") setEdge(null); }, [tool, moveMode]);
  React.useEffect(() => () => cancelAnimationFrame(looking.current), []);
  const copyLook = (a: Element, b: Element) => {
    const cs = getComputedStyle(a);
    add({ kind: "look", target: partOf(b, "restyled"), source: partOf(a, "look-source"), from: boxOfEl(a), box: boxOfEl(b), look: lookOf((p) => cs.getPropertyValue(p)) });
  };
  const startLook = (e: React.PointerEvent, el: Element) => {
    const from = boxOfEl(el);
    const onto = (x: number, y: number) => { const o = pickAt(x, y); return o && o !== el ? o : null; };
    let last = { el, at: [e.clientX, e.clientY] as Pt, grab: [e.clientX - from.x, e.clientY - from.y] as Pt, size: { w: from.w, h: from.h }, over: null as Element | null };
    const start = last.at;
    setLookDrag(last); setHover(null);
    const mv = (ev: PointerEvent) => { last = { ...last, at: [ev.clientX, ev.clientY], over: onto(ev.clientX, ev.clientY) }; setLookDrag(last); };
    const up = (ev: PointerEvent) => {
      off();
      setLookDrag(null);
      if (Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) < 4) return;
      const over = onto(ev.clientX, ev.clientY);
      if (!over) { setSaid("No look copied: drop it on the part that should look like it."); return; }
      copyLook(el, over);
    };
    const off = dragListen(mv, up);
  };
  const doneTag = () => { setHover(null); setHeld(false); setShapes(false); holdTag.current = false; };
  const removePart = (el: Element) => {
    const box = boxOfEl(el);
    /* Pressed twice on one part: one mark. */
    if (!editsRef.current.some((x) => x.kind === "remove" && x.box.x === box.x && x.box.y === box.y && x.box.w === box.w && x.box.h === box.h)) rememberRemoved(add({ kind: "remove", target: partOf(el, "removed"), box }), el);
    doneTag();
  };
  const removeNow = React.useRef(removePart); removeNow.current = removePart;
  act.current = (what) => {
    const el = menu?.el;
    if (!el) return;
    if (what === "bigger") { const up = holderOf(el) ?? el.parentElement; if (up && up !== document.body) setMenu({ ...menu, el: up }); return; }
    setMenu(null);
    if (what === "stop") closeMarkup();
    else if (what === "other") { closeMarkup(); void import("@/features/studio/interface/pick/PickMode").then((m) => m.usePick.getState().set(true)); }
    else if (what === "remove") removePart(el);
    else if (what === "note") noteFor(add({ kind: "reshape", target: partOf(el, "reshaped"), box: boxOfEl(el), shape: "note" }));
    else if (what === "chip") void import("@/features/studio/interface/pick/toPrompt").then((m) => m.partToPrompt(el));
    else if (what === "board") { closeMarkup(); void import("@/features/studio/interface/pick/dissect").then((m) => m.takePart(el)).catch(() => undefined); }
    else void (async () => {
      const c = await (await import("@/features/studio/interface/pick/toPrompt")).partChip(el);
      if (!c) return;
      const ready = await c.ready;
      closeMarkup();
      if (ready) await (await import("@/features/studio/pastepic/store")).openChip(c.token);
    })();
  };
  const reshapePart = (el: Element, shape: Reshape) => { const id = add({ kind: "reshape", target: partOf(el, "reshaped"), box: boxOfEl(el), shape }); doneTag(); if (shape === "note") noteFor(id); };
  const edgeEdit = (f: EdgeFind, i: number, action: EdgeAction) => { const id = add({ kind: "edge", target: partOf(f.el, "edge-of"), box: f.box, line: f.lines[i]!, action }); if (action === "note") noteFor(id); };

  /* ---------------------------------------------------------------- strokes */
  const down = (e: React.PointerEvent) => {
    if (e.button !== 0 || busy) return;
    e.preventDefault();
    if (menu) { setMenu(null); return; }
    /* ✍️ WORDS (J, 18 Nov 2026: Mark up's buttons "are then inaccessible" while marking): a press on a ✍️ Mark up
       button under the layer leaves Mark up, as the button says. With ✥ Move it is a part like any other, to drag. */
    if (tool !== "move" && markupButtonAt(e.clientX, e.clientY)) { closeMarkup(); return; }
    /* The Terminal line opens and shuts the terminal while marking; Mark up stays on and the pen keeps drawing. */
    const line = tool !== "move" ? underAt(e.clientX, e.clientY)?.closest<HTMLElement>(TERMINAL_LINE) : null;
    if (line) { line.click(); return; }
    /* 🎯 MARKVIEW: a model mark's red way back, its added views' dots and Add view are pressed while marking too. */
    const dot = tool !== "move" ? underAt(e.clientX, e.clientY)?.closest<HTMLElement>("[data-float-back], [data-float-view], [data-float-addview]") : null;
    if (dot) { dot.click(); return; }
    setEditing(null);
    if(guides.brush){
      e.currentTarget.setPointerCapture(e.pointerId);
      pointer.current=e.pointerId;
      setDrawing([[e.clientX,e.clientY]]);
      return;
    }
    if (tool === "rename") { openRename(e.clientX, e.clientY); return; }
    if (tool === "focus") {
      if (zoom) setZoom(false);
      gripFocus(e, { kind: "draw", ax: e.clientX, ay: e.clientY, dx: 0, dy: 0, from: { x: e.clientX, y: e.clientY, w: 0, h: 0 } });
      return;
    }
    if (tool === "move") {
      const el = pickAt(e.clientX, e.clientY);
      if (el) { setHover(null); setHeld(false); if (moveMode === "look") startLook(e, el); else startDrag(e, el); }
      return;
    }
    /* 🔍 A click holds what the lens shows (its list can then be pointed at); a click elsewhere looks again there. */
    if (tool === "edges") {
      const f = findEdge(e.clientX, e.clientY);
      setEdge((was) => (was?.pinned ? f : f ? { ...f, pinned: true } : was ? { ...was, pinned: true } : null));
      return;
    }
    /* ✏️ MARKCREATE: on a space, the pen draws inside it; anywhere else, a new space is dragged out. */
    if (tool === "create") {
      const c = createAt(editsRef.current, [e.clientX, e.clientY]);
      if (!c) { gripCreate(e, "draw"); return; }
      setPicked(c.id); inkInto.current = c.id;
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      pointer.current = e.pointerId;
      setDrawing([[e.clientX, e.clientY]]);
      return;
    }
    if (tool === "area") {
      const id = add({ kind: "area", box: { x: e.clientX, y: e.clientY, w: 0, h: 0 }, elements: [] });
      gripArea(e, { id, kind: "draw", ax: e.clientX, ay: e.clientY, dx: 0, dy: 0, from: { x: e.clientX, y: e.clientY, w: 0, h: 0 } });
      return;
    }
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    pointer.current = e.pointerId;
    setDrawing([[e.clientX, e.clientY]]);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing && (tool === "move" || tool === "edges")) pointAt(e.clientX, e.clientY);
    if (pointer.current !== e.pointerId || !drawing) return;
    const events = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? [];
    const more: Pt[] = (events.length ? events : [e]).map((x) => [x.clientX, x.clientY]);
    setDrawing((d) => (d ? [...d, ...more] : d));
  };
  const up = (e: React.PointerEvent) => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    /* 🔦 LABFIX (J, 16 Dec: "i cant draw as easily cmon"): the stroke made steady before it lands */
    if(guides.brush&&drawing){
      setDrawing(null);
      const points=geometry(guides.brush.tool,[...drawing,[e.clientX,e.clientY]]);
      if(e.type!=="pointercancel"&&(guides.brush.tool==="Eraser"||Math.hypot(boxOf(points).w,boxOf(points).h)>2))guides.draw(points);
      return;
    }
    const pts = drawing ? smoothInk(drawing) : null;
    setDrawing(null);
    const into = inkInto.current;
    inkInto.current = null;
    if (into !== null) {
      if (!pts || pts.length < 2) return;
      patch(into, (c) => (c.kind === "create" ? { ...c, ink: [...c.ink, pts.map((p) => clampTo(c.box, p))] } : c));
      undoList.current.push(`i:${into}`);
      return;
    }
    if (!pts || pts.length < 2 || Math.hypot(boxOf(pts).w, boxOf(pts).h) < 4) return;
    const shape: Shape = tool === "arrow" ? "arrow" : isClosed(pts) ? "circle" : "line";
    /* 🪐 FLOATMODEL: over a floating model, the stroke lands on its surface as a MARK3D correction that turns with it.
       ✏️ MARKBOX (J, 28 Nov: "it should be here in the terminal but it needs the icon where the number is"): that mark is
       its own line in the terminal (red cube, its colour), so it is no longer kept a second time as a numbered board mark. */
    const onModel = landOnModels(pts, shape === "arrow" ? "arrow" : "draw");
    if (onModel) { undoList.current.push(`m:${onModel}`); return; }
    const r = register(pts, shape);
    /* The note no longer opens by itself (J did not like note boxes): "+ note" is a click away. */
    add({ kind: "stroke", shape, points: pts, ...r });
  };

  /* ---------------------------------------------------------------- the list: drag a row to change the order */
  const rowDrag = useRowDrag(list);

  /* 🧰 MBAR: above the message box, the words typed in the box are the note; floating, the row has its own. */
  const wordsNow = () => withIterations((home?.typing ? useMarkup.getState().words : note).trim());
  const send = async () => {
    if (!edits.length || busy) return;
    setBusy(true); setSaid("Saving…");
    const missing = new Set<string>();
    /* A stroke inside an area lists only what is inside the area, and is drawn on the area's picture, not its own. */
    const out = edits.map((e) => { const a = areaHolding(e, edits); return a && e.kind === "stroke" ? { ...e, elements: e.elements.filter((x) => midIn(x.box, a.box)) } : e; });
    const rows = pressEdits(out, (b) => toPage(b), first);
    for (const [i, e] of out.entries()) {
      if (e.kind === "stroke" && areaHolding(e, out)) continue;
      const held = e.kind === "area" ? out.map((s, j) => [s, j] as const).filter(([s]) => s.kind === "stroke" && areaHolding(s, out)?.id === e.id) : [];
      let box = e.kind === "area" ? e.box : pad(union(boxesOf(e)));
      /* 💭 BUBBLE: inside Focus, every picture is of the focus box only. */
      if (focusOnScreen) box = overlapOf(box, focusOnScreen) ?? focusOnScreen;
      rows[i]!.picture = await pictureOf(box, [paintEdit(e, shownN(i, first)), ...held.map(([s, j]) => paintEdit(s, shownN(j, first)))], namedIn(e), missing, 520);
    }
    const areas = out.filter((e): e is AreaEdit => e.kind === "area");
    const whole = focusOnScreen ?? (areas.length ? union(areas.map((a) => a.box)) : pad(union(out.flatMap(boxesOf))));
    /* With areas, the whole picture is the areas and what is drawn in them: a move has its own picture. */
    const drawn = areas.length ? out.map((e, i) => [e, i] as const).filter(([e]) => e.kind === "area" || (e.kind === "stroke" && areaHolding(e, out))) : out.map((e, i) => [e, i] as const);
    const all = await pictureOf(whole, drawn.map(([e, i]) => paintEdit(e, shownN(i, first))), drawn.flatMap(([e]) => namedIn(e)), missing, 1100);
    /* 🪟 WORKSPACE4: marks all on one chat's page in the workspace go to that chat (the coordinator passes them on). */
    const to = markTarget(out);
    let sentAt: string | undefined; // this send's own, never another's
    const r = await postPress(withNoteShots({ kind: "markup", format: 3, target: to.target, note: wordsNow() || undefined, summary: summaryOf(out, first), order: doOrder(out).map((i) => i + 1), edits: rows, picture: all, missing: [...missing], view: viewOf() }, out, first), (at) => { sentAt = at; });
    setBusy(false);
    /* 💭 BUBBLE: a send that fails keeps every edit (here and in this browser) for Send again. */
    if (r) { setSaid(`${r} Your edits are kept: press Send again when it's ready.`); useKept.setState({ failed: r }); return; }
    setSaid(`Sent ${edits.length} ${edits.length === 1 ? "edit" : "edits"} ${to.target === "coordinator" ? "to the coordinator: it reads them on its next turn." : `for ${to.target}: the coordinator passes them on.`}`);
    /* 🌱 GROW: what went stays on the board as ghosts until it is built. */
    keepSent(out, sentAt, (bx) => toPage(bx));
    const said = sentWords(out, wordsNow(), first);
    clearKept(edits); setNote((n) => (n === note ? "" : n)); markSent(said);
    /* A mark made while this was on its way is still here, and keeps its part. */
    const left = new Set(useKept.getState().edits.map((e) => e.id));
    for (const id of [...parts.current.keys()]) if (!left.has(id)) parts.current.delete(id);
  };

  const snapshot = async () => {
    if (busy) return;
    setBusy(true); setSaid("Taking the snapshot…");
    const missing = new Set<string>(["the Builder's own bars and panels are named in the map, not drawn: the picture is the board"]);
    const view: Box = { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
    const f = boardFrame();
    const area = f ? { x: Math.max(0, f.rect.left), y: Math.max(0, f.rect.top), w: Math.min(view.w, f.rect.right) - Math.max(0, f.rect.left), h: Math.min(view.h, f.rect.bottom) - Math.max(0, f.rect.top) } : view;
    /* 🧩 PASTEUP: the pasted pictures that are shown are drawn on it (under the edits) and listed beside it. */
    const pasted = await rowsWithPictures();
    const paints = [...(await layerPaints()), ...edits.map((e, i) => paintEdit(e, shownN(i, first)))];
    const picture = area.w > 0 && area.h > 0 ? await pictureOf(area, paints, [], missing, 1400) : null;
    const said = [wordsNow(), pasted.length ? `Pasted pictures on the view:\n${pasteRowWords(pasted)}` : ""].filter(Boolean).join("\n\n");
    const r = await post({ kind: "snapshot", target: "coordinator", note: said || undefined, picture, ...(pasted.length ? { layers: pasted } : {}), map: elementMap(), missing: [...missing], view: viewOf() });
    setBusy(false);
    setSaid(r || "Snapshot saved: the coordinator can publish it for your comments.");
  };

  const tagBox = (e: Edit) => (e.kind === "move" || e.kind === "swap" ? e.drop : boxOfEdit(e));
  const places = chipPlaces(edits.map(tagBox), view);
  const live = drawing && drawing.length > 1 ? drawing : null;
  const pathOf = (pts: Pt[], closed = false) => `M${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L")}${closed ? "Z" : ""}`;
  const btn: React.CSSProperties = { height: 22, minWidth: 20, padding: "0 4px", borderRadius: 6, fontSize: 10.5, fontWeight: 700, color: "#f6f1ff", background: "transparent", border: `1px solid ${LINE}`, whiteSpace: "nowrap", flex: "none", cursor: "pointer" };
  const lit: React.CSSProperties = { background: `var(--mk-inner, ${SOFT})`, borderColor: `var(--mk-inner, ${SOFT})`, color: "#04121c" };
  const toolBtn = (t: Tool, text: string, title: string) => (
    <button type="button" data-markup-tool={t} aria-pressed={tool === t} aria-label={title.split(":")[0]} style={{ ...btn, ...(tool === t ? lit : {}) }} title={title} onClick={() => setTool(t)}>{text}</button>
  );
  const nOf = (id: number) => shownN(edits.findIndex((e) => e.id === id), first);
  /* 🧰 MBAR: the list and the row go into the slot above the message box; with no box on screen they float under the top bar. */
  const place = (ui: React.ReactNode) => mode === "model" ? null : home
    ? createPortal(<div data-markup-ui="dock" style={{ position: "relative", display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>{ui}</div>, home.slot)
    : <div data-markup-ui="floating" className="absolute left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5" style={{ top: "calc(var(--topbar-h, 48px) + 44px)", maxWidth: "calc(100% - 16px)", cursor: "default" }}>{ui}</div>;
  /* 🧮 EDITBATCH: docked, the list opens above the tool row and over everything: inside the Add strip the control console
     covered its lower rows, so their grips could not be pressed. Over the layer it needs no hole either. */
  const overAll = (ui: React.ReactNode) => !home ? ui
    : createPortal(<div data-markup-ui="list" data-markup-slot="" style={{ position: "fixed", zIndex: 91, width: 460, maxWidth: "calc(100vw - 16px)", left: Math.max(8, Math.min(home.hole.x + home.hole.w, view.w - 8) - 460), bottom: view.h - home.hole.y + 6 }}>{ui}</div>, document.body);
  const strokesNow = edits.filter((e): e is StrokeEdit => e.kind === "stroke");
  const shown = rowDrag.rows.map((r) => r.edit);

  /* 🕹 CONSOLE3 (J, 28 Nov 2026: "it doesnt go over whatever im drawing on apparently the strokes are there just
     invisible"): the layer cuts holes for the panel's line and keys, and the cut hid any stroke drawn across them. The
     ink is drawn once more above the layer, uncut and taking no presses, so a stroke always shows on top. */
  const cut = !!home || free.length > 0;
  return (
    <>
    <div ref={layer} data-markup-layer="" className="fixed inset-0" data-markup-hole={home ? `${home.hole.x},${home.hole.y},${home.hole.w},${home.hole.h}` : undefined} data-markup-holes={home ? home.holes.length : undefined}
      style={{ zIndex: 90, cursor: tool === "move" ? "grab" : "crosshair", touchAction: "none", clipPath: home || free.length ? `path(evenodd, "M0 0H${view.w}V${view.h}H0Z${disjoint(home?.holes ?? free).map((h) => ` M${h.x} ${h.y}h${h.w}v${h.h}h${-h.w}Z`).join("")}")` : undefined }} onKeyDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}
      /* 🧊 FREEZE: a hover popup under the layer does not hear Mark up's presses as presses outside it. */
      onPointerDown={holdOutside} onMouseDown={holdOutside} onFocus={holdOutside}>
      <svg data-markup-ink={strokesNow.length} className="absolute inset-0 h-full w-full" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onDoubleClick={(e) => { if (tool === "auto" || tool === "arrow" || tool === "move") openRename(e.clientX, e.clientY); }}
        style={{ background: "rgba(255,255,255,.015)", outline: `3px solid ${home?.tint ?? SOFT}`, outlineOffset: -3 }}>
        <defs>
          <marker id="markup-head" viewBox="-2 -2 14 14" refX="8" refY="5" markerWidth="18" markerHeight="18" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0,0L10,5L0,10" fill="none" stroke={INK} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" /></marker>
          <marker id="markup-head-edge" viewBox="-2 -2 14 14" refX="8" refY="5" markerWidth="18" markerHeight="18" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0,0L10,5L0,10" fill="none" stroke={INK_EDGE} strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" /></marker>
        </defs>
        {edits.map((s) => s.kind !== "stroke" ? null : (
          <g key={s.id} data-markup-stroke={nOf(s.id)} data-markup-shape={s.shape} data-markup-count={s.elements.length}>
            {s.elements.map((e, j) => <rect key={j} x={e.box.x} y={e.box.y} width={e.box.w} height={e.box.h} fill="none" stroke="#7fd3ff" strokeOpacity={0.55} strokeDasharray="4 3" />)}
            <InkPath d={pathOf(s.points, s.shape === "circle")} arrow={s.shape === "arrow"} />
          </g>
        ))}
        {/* Where a moved part came from: a faint outline. */}
        {edits.map((e) => e.kind === "move" || e.kind === "swap" ? <rect key={`f${e.id}`} data-markup-from={nOf(e.id)} x={e.from.x} y={e.from.y} width={e.from.w} height={e.from.h} fill="rgba(58,160,255,.06)" stroke={BLUE} strokeOpacity={0.5} strokeDasharray="5 4" /> : null)}
        {/* 🪟 BEZEL part 2: a note that points at the next mark: a thin dotted link between the two badges. */}
        {edits.map((e, i) => {
          const to = nextOf(e, edits), j = to === undefined ? -1 : edits.findIndex((x) => x.id === to);
          if (j < 0 || !places[i] || !places[j]) return null;
          return <line key={`l${e.id}`} data-markup-link={`${shownN(i, first)}→${shownN(j, first)}`} x1={places[i]!.left + 14} y1={places[i]!.top + 12} x2={places[j]!.left + 14} y2={places[j]!.top + 12} stroke={INK} strokeOpacity={0.8} strokeWidth={1.5} strokeDasharray="2 4" strokeLinecap="round" pointerEvents="none" />;
        })}
        {live ? <InkPath brush={guides.brush} d={pathOf(guides.brush?geometry(guides.brush.tool,live):smoothInk(live))} arrow={guides.brush?guides.brush.tool==="Arrow":tool === "arrow"} /> : null}
      </svg>
      {/* Areas: a box J can slide by its middle and size by its corners, with the ▭ Area tool. */}
      {edits.map((a) => a.kind !== "area" ? null : (
        <div key={a.id} data-markup-area={nOf(a.id)} data-markup-area-count={a.elements.length} className="absolute" style={{ left: a.box.x, top: a.box.y, width: a.box.w, height: a.box.h, outline: `2px dashed ${AMBER}`, background: "rgba(255,194,58,.06)", pointerEvents: tool === "area" ? "auto" : "none", cursor: "move" }}
          onPointerDown={(e) => gripArea(e, { id: a.id, kind: "move", ax: 0, ay: 0, dx: e.clientX - a.box.x, dy: e.clientY - a.box.y, from: a.box })}>
          {tool === "area" ? ([["nw", a.box.x + a.box.w, a.box.y + a.box.h, 0, 0], ["ne", a.box.x, a.box.y + a.box.h, 1, 0], ["sw", a.box.x + a.box.w, a.box.y, 0, 1], ["se", a.box.x, a.box.y, 1, 1]] as const).map(([k, ax, ay, fx, fy]) => (
            <div key={k} data-markup-corner={k} className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-[2px] border border-white" style={{ left: `${fx * 100}%`, top: `${fy * 100}%`, background: AMBER, cursor: k === "nw" || k === "se" ? "nwse-resize" : "nesw-resize" }}
              onPointerDown={(e) => gripArea(e, { id: a.id, kind: "corner", ax, ay, dx: 0, dy: 0, from: a.box })} />
          )) : null}
          {/* 🎯 CROSSCHIP (J, 16 Nov: "select and reduce to a small area for changes that arent limited to strokes just re arrangement"):
              the area's own parts, there to drag, in the one picture editor; it is a chip in the prompt. */}
          {a.box.w >= 24 && a.box.h >= 24 ? (
            <button type="button" data-markup-rearrange={nOf(a.id)} title="Move what is in this area: it opens over the workspace, its parts there to drag, size, remove and draw on" className="pointer-events-auto absolute"
              style={{ ...btn, right: 0, ...(a.box.y > 30 ? { bottom: "calc(100% + 5px)" } : { top: "calc(100% + 5px)" }), color: "#04121c", background: AMBER, borderColor: AMBER }}
              onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); }} onClick={(e) => { e.stopPropagation(); void rearrange(a); }}>✥ Move what's in it</button>
          ) : null}
        </div>
      ))}
      {/* ✏️ MARKCREATE: each new item's space: its colour, the ink inside it, a bar to move it and a corner to size it (with ⊞ Create). */}
      {edits.map((c) => c.kind !== "create" ? null : (
        <div key={`n${c.id}`} data-markup-create={nOf(c.id)} data-markup-create-fill={c.fill} data-markup-create-ink={c.ink.length} data-markup-create-picked={picked === c.id ? "" : undefined} className="pointer-events-none absolute"
          style={{ left: c.box.x, top: c.box.y, width: c.box.w, height: c.box.h, background: `${c.fill}b8`, outline: `2px solid ${c.fill}`, boxShadow: picked === c.id && tool === "create" ? "0 0 0 1px #fff, 0 0 10px rgba(255,255,255,.35)" : undefined, overflow: "hidden" }}>
          <svg className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
            <g transform={`translate(${-c.box.x} ${-c.box.y})`}>
              {c.ink.map((s, k) => <InkPath key={k} d={pathOf(s)} arrow={false} />)}
              {live && inkInto.current === c.id ? <InkPath d={pathOf(live.map((p) => clampTo(c.box, p)))} arrow={false} /> : null}
            </g>
          </svg>
          {tool === "create" ? (
            <>
              <div data-markup-create-grip={nOf(c.id)} title="Drag to move this space" className="pointer-events-auto absolute inset-x-0 top-0 flex items-center justify-center" style={{ height: 12, cursor: "move", background: "rgba(0,0,0,.35)", color: "#fff", fontSize: 9, lineHeight: "12px" }}
                onPointerDown={(e) => gripCreate(e, "move", c.id)}>⠿</div>
              <div data-markup-create-corner={nOf(c.id)} title="Drag to size this space" className="pointer-events-auto absolute size-3 rounded-[2px] border border-white" style={{ right: -1, bottom: -1, background: c.fill, cursor: "nwse-resize" }}
                onPointerDown={(e) => gripCreate(e, "corner", c.id)} />
            </>
          ) : null}
        </div>
      ))}
      {/* Moves: the see-through copy where J left it (a swap: both copies trade places). Drag a copy again to change your mind. */}
      {edits.map((e) => {
        if ((e.kind !== "move" && e.kind !== "swap") || drag?.id === e.id) return null;
        const p = parts.current.get(e.id);
        if (!p) return null;
        return (
          <React.Fragment key={`c${e.id}`}>
            <Copy el={p.el} box={e.kind === "swap" ? { ...e.drop, w: e.from.w, h: e.from.h } : e.drop} data-markup-copy={nOf(e.id)} style={{ pointerEvents: tool === "move" ? "auto" : "none", cursor: "grab" }}
              onPointerDown={(ev) => { if (ev.button !== 0) return; ev.preventDefault(); ev.stopPropagation(); startDrag(ev, p.el, e.id); }} />
            {e.kind === "swap" && p.other ? <Copy el={p.other} box={{ ...e.from, w: e.drop.w, h: e.drop.h }} data-markup-copy-other={nOf(e.id)} style={{ pointerEvents: "none" }} /> : null}
          </React.Fragment>
        );
      })}
      {/* The part being dragged, and where it would land. */}
      {drag ? (
        <>
          {drag.over ? <div data-markup-landing-line={drag.over.relation} className="pointer-events-none absolute" style={{ left: drag.over.line.x, top: drag.over.line.y, width: drag.over.line.w, height: drag.over.line.h, ...(drag.over.relation === "before" || drag.over.relation === "after" ? { background: BLUE } : { outline: `2px ${drag.over.relation === "inside" ? "dashed" : "solid"} ${BLUE}`, background: "rgba(58,160,255,.08)" }) }} /> : null}
          {drag.over?.mark ? <div data-markup-landing-mark={drag.over.spot?.relation} className="pointer-events-none absolute" style={{ left: drag.over.mark.x, top: drag.over.mark.y, width: drag.over.mark.w, height: drag.over.mark.h, background: BLUE }} /> : null}
          <Copy el={drag.el} box={{ x: drag.at[0] - drag.grab[0], y: drag.at[1] - drag.grab[1], ...drag.size }} opacity={0.5} data-markup-ghost="" style={{ pointerEvents: "none" }} />
          <span data-markup-landing="" className="pointer-events-none absolute" style={{ left: drag.at[0] + 14, top: drag.at[1] + 14, fontSize: 12, fontWeight: 700, color: "#04121c", background: drag.over ? BLUE : "#aab", borderRadius: 4, padding: "1px 6px", fontFamily: "ui-monospace, monospace", whiteSpace: "nowrap" }}>{drag.over?.words ?? "no place here"}</span>
        </>
      ) : null}
      {/* 💭 BUBBLE: a rename's new words, where the old ones are (the page itself is not changed). */}
      {edits.map((e) => e.kind !== "rename" ? null : (
        <div key={`r${e.id}`} data-markup-renamed={nOf(e.id)} className="pointer-events-none absolute overflow-hidden" title={`Change '${e.from}' to '${e.to}'`}
          style={{ left: e.box.x, top: e.box.y, minWidth: e.box.w, minHeight: e.box.h, outline: `2px solid ${CHIP.green}`, background: "rgba(8,24,14,.9)", color: "#dfffe9", font: "700 13px ui-monospace, monospace", padding: "1px 4px", whiteSpace: "pre-wrap" }}>{e.to}</div>
      ))}
      {renaming ? (
        <textarea data-markup-rename-input="" autoFocus defaultValue={renaming.from} aria-label={`New words for '${renaming.from.slice(0, 40)}'`}
          onFocus={(ev) => ev.currentTarget.select()}
          onKeyDown={(ev) => { ev.stopPropagation(); if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); doneRename(ev.currentTarget.value); } if (ev.key === "Escape") { ev.preventDefault(); doneRename(null); } }}
          onBlur={(ev) => doneRename(ev.currentTarget.value)}
          className="absolute" style={{ ...renaming.font, left: renaming.box.x - 3, top: renaming.box.y - 3, width: renaming.box.w + 6, height: renaming.box.h + 6, padding: 2, resize: "none", overflow: "hidden", background: "rgba(8,14,10,.92)", outline: `2px solid ${CHIP.green}`, border: "none", borderRadius: 3, zIndex: 3 }} />
      ) : null}
      {/* 💭 BUBBLE: Focus: everything but the box goes dark; ⌖ Focus moves it by its middle and sizes it by its corners. */}
      {focusOnScreen ? (
        <div data-markup-focus={`${focus!.x},${focus!.y},${focus!.w},${focus!.h}`} data-markup-zoomed={z.k === 1 ? "" : z.k.toFixed(2)} className="absolute"
          style={{ left: focusOnScreen.x, top: focusOnScreen.y, width: focusOnScreen.w, height: focusOnScreen.h, boxShadow: "0 0 0 200vmax rgba(0,0,0,.62)", outline: "1.5px dashed rgba(255,255,255,.8)", pointerEvents: tool === "focus" && z.k === 1 ? "auto" : "none", cursor: "move" }}
          onPointerDown={(e) => gripFocus(e, { kind: "move", ax: 0, ay: 0, dx: e.clientX - focus!.x, dy: e.clientY - focus!.y, from: focus! })}>
          {tool === "focus" && z.k === 1 ? ([["nw", focus!.x + focus!.w, focus!.y + focus!.h, 0, 0], ["ne", focus!.x, focus!.y + focus!.h, 1, 0], ["sw", focus!.x + focus!.w, focus!.y, 0, 1], ["se", focus!.x, focus!.y, 1, 1]] as const).map(([k, ax, ay, fx, fy]) => (
            <div key={k} data-markup-focus-corner={k} className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-[2px] border border-white" style={{ left: `${fx * 100}%`, top: `${fy * 100}%`, background: "#fff", cursor: k === "nw" || k === "se" ? "nwse-resize" : "nesw-resize" }}
              onPointerDown={(e) => gripFocus(e, { kind: "corner", ax, ay, dx: 0, dy: 0, from: focus! })} />
          )) : null}
        </div>
      ) : null}
      {/* 🖍️ MARKUP4: a part to remove is greyed and crossed by RemovedMarks, on the part itself; a reshape and a copied look, outlined here. */}
      {edits.map((e) => e.kind !== "look" && e.kind !== "reshape" ? null : (
        <div key={`o${e.id}`} data-markup-outlined={e.kind} className="pointer-events-none absolute" style={{ left: e.box.x, top: e.box.y, width: e.box.w, height: e.box.h, outline: `2px ${e.kind === "look" ? "solid" : "dashed"} ${CHIP.green}`, background: "rgba(61,220,132,.06)" }} />
      ))}
      {/* ✥ pointed at a part: its outline, and its tag with ✕ Remove and Reshape (a short pick plus "+ note"). */}
      {tool === "move" && hover && !drag && !lookDrag ? (
        <>
          <div data-markup-hover="" className="pointer-events-none absolute" style={{ left: hover.box.x, top: hover.box.y, width: hover.box.w, height: hover.box.h, outline: `${held ? "2px solid" : "1.5px dashed"} ${moveMode === "look" ? CHIP.green : "rgba(255,255,255,.8)"}` }} />
          {moveMode === "move" ? (
            <div data-markup-part-tag={hover.name} data-held={held ? "1" : "0"} className="absolute flex items-center" style={{ left: Math.max(4, Math.min(view.w - 250, hover.box.x)), top: Math.max(4, hover.box.y - 26), gap: 3, padding: "2px 4px", borderRadius: 6, background: "rgba(10,6,18,.95)", border: `1px solid ${LINE}`, color: "#f6f1ff", font: "700 10.5px ui-monospace, monospace", cursor: "default", zIndex: 4 }}
              onPointerEnter={() => { holdTag.current = true; }} onPointerLeave={() => { holdTag.current = false; setShapes(false); }} onPointerDown={(e) => e.stopPropagation()}>
              <span style={{ maxWidth: 110, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: SOFT }}>{hover.name}</span>
              <button type="button" data-markup-remove="" title="Remove this part (Delete): greyed and crossed out here; the board is not changed. Press a part to hold it" style={{ ...btn, color: CHIP.red, borderColor: CHIP.red }} onClick={() => removePart(hover.el)}>✕ Remove</button>
              <span style={{ position: "relative" }}>
                <button type="button" data-markup-reshape="" aria-expanded={shapes} title="Reshape: list, table, cards, one row, smaller, bigger" style={{ ...btn, ...(shapes ? lit : {}) }} onClick={() => setShapes((s) => !s)}>Reshape ▾</button>
                {shapes ? (
                  <span data-markup-shapes="" className="absolute flex flex-col" style={{ left: 0, top: "calc(100% + 3px)", gap: 2, padding: 3, borderRadius: 6, background: "rgba(10,6,18,.97)", border: `1px solid ${LINE}`, minWidth: 96 }}>
                    {RESHAPES.map((s) => <button key={s} type="button" data-markup-shape-pick={s} style={{ ...btn, textAlign: "left" }} onClick={() => reshapePart(hover.el, s)}>{s === "note" ? "+ note" : reshapeWords(s)}</button>)}
                  </span>
                ) : null}
              </span>
            </div>
          ) : null}
        </>
      ) : null}
      {menu ? (() => { const b = boxOfEl(menu.el); return (
        <>
          <div data-markup-menu-part="" className="pointer-events-none absolute" style={{ left: b.x, top: b.y, width: b.w, height: b.h, outline: "2px solid #7c5cff", background: "rgba(124,92,255,.10)" }} />
          {createPortal(<PartMenu at={menu} name={nameOf(describe(menu.el, "near"))} tool="markup" run={(w) => act.current(w)} />, document.body)}
        </>
      ); })() : null}
      {/* ⧉ Copy look: A's see-through copy follows the pointer; the part it would restyle is outlined in green. */}
      {lookDrag ? (
        <>
          {lookDrag.over ? (() => { const b = boxOfEl(lookDrag.over); return <div data-markup-look-onto="" className="pointer-events-none absolute" style={{ left: b.x, top: b.y, width: b.w, height: b.h, outline: `2px solid ${CHIP.green}`, background: "rgba(61,220,132,.08)" }} />; })() : null}
          <Copy el={lookDrag.el} box={{ x: lookDrag.at[0] - lookDrag.grab[0], y: lookDrag.at[1] - lookDrag.grab[1], ...lookDrag.size }} opacity={0.45} data-markup-look-ghost="" style={{ pointerEvents: "none", outlineColor: CHIP.green }} />
          <span className="pointer-events-none absolute" style={{ left: lookDrag.at[0] + 14, top: lookDrag.at[1] + 14, fontSize: 12, fontWeight: 700, color: "#04121c", background: lookDrag.over ? CHIP.green : "#aab", borderRadius: 4, padding: "1px 6px", fontFamily: "ui-monospace, monospace", whiteSpace: "nowrap" }}>{lookDrag.over ? `make "${nameOf(describe(lookDrag.over, "near")).slice(0, 30)}" look like this` : "drop on a part"}</span>
        </>
      ) : null}
      {/* 🔍 Edges: the edge lit on the page, the lens beside the pointer, and every line on that edge, named. */}
      {tool === "edges" && edge ? (() => {
        const size = 168, gap = 22;
        const lx = edge.at[0] + gap + size + 8 + 300 < view.w ? edge.at[0] + gap : Math.max(4, edge.at[0] - gap - size - 308);
        const ly = Math.max(4, Math.min(view.h - size - 80, edge.at[1] - size / 2));
        const line = litLine !== null ? edge.lines[litLine] : null;
        return (
          <>
            <div data-markup-edge-box={edge.side} className="pointer-events-none absolute" style={{ left: edge.box.x, top: edge.box.y, width: edge.box.w, height: edge.box.h, outline: "1px dashed rgba(255,255,255,.7)" }} />
            {line ? <div data-markup-edge-lit={line.kind} className="pointer-events-none absolute" style={{ left: line.box.x - 1, top: line.box.y - 1, width: line.box.w + 2, height: line.box.h + 2, outline: `2px solid ${AMBER}`, background: "rgba(255,194,58,.22)" }} /> : null}
            <Lens el={edge.el} at={edge.at} lit={line?.box ?? null} size={size} style={{ left: lx, top: ly }} />
            <div data-markup-edges={edge.lines.length} className="absolute flex flex-col" style={{ left: lx + size + 8, top: ly, width: 300, maxHeight: Math.min(320, view.h - ly - 8), overflowY: "auto", gap: 2, padding: "5px 6px", borderRadius: 8, background: "rgba(10,6,18,.96)", border: `1px solid ${LINE}`, color: "#f6f1ff", font: "11px ui-monospace, monospace", cursor: "default", zIndex: 4 }}
              onPointerDown={(e) => e.stopPropagation()} onPointerLeave={() => setLitLine(null)}>
              <span data-markup-edges-head="" style={{ color: SOFT, fontSize: 10.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={`${edge.name}, ${edge.side} edge`}>
                <b style={{ color: "#fff" }}>{edge.name.slice(0, 26)}</b> · {edge.side} edge · {edge.pinned ? "held: click elsewhere to look again" : "click to hold"}
              </span>
              {edge.lines.map((l, i) => (
                <span key={i} data-markup-edge-line={l.kind} className="flex items-center" style={{ gap: 3, padding: "1px 2px", borderRadius: 4, background: litLine === i ? "rgba(255,194,58,.16)" : "transparent" }} onPointerEnter={() => setLitLine(i)}>
                  <button type="button" data-markup-edge-remove={i} title={`Remove it: ${l.css}`} style={{ flex: "1 1 auto", minWidth: 0, textAlign: "left", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#fff" }} onClick={() => edgeEdit(edge, i, "remove")}>{lineWords(l)}</button>
                  <button type="button" data-markup-edge-soften={i} title="Soften it" style={btn} onClick={() => edgeEdit(edge, i, "soften")}>Soften</button>
                  <button type="button" data-markup-edge-note={i} title="A note about it" style={btn} onClick={() => edgeEdit(edge, i, "note")}>+ note</button>
                </span>
              ))}
            </div>
          </>
        );
      })() : null}
      {/* 💭 BUBBLE: each edit is one small chip (28 px): its number in a ring of its colour; hover says what it is. */}
      {edits.map((s, i) => {
        const { left, top } = places[i]!;
        return (
          <BoardChip key={s.id} n={shownN(i, first)} edit={s} words={s.kind === "stroke" ? strokeWords(s) : rowWords(s)} open={pointed === s.id} style={{ left, top }} />
        );
      })}
      {/* 🧰 MBAR: the edit list and, under it, the tool row: above the coordinator's message box (floating under the top bar only when that box is not on screen). */}
      {place(<>
        {/* 🧹 PANEL3 (J's 23:53 mark 2): docked, the edits queue as symbols on the panel's terminal line, so the list opens only from ⋯. */}
        {edits.length && (home ? more : !coordOn) ? overAll(
          <div ref={list} data-markup-list={edits.length} className="flex flex-col gap-0.5 overflow-y-auto rounded-lg" style={{ maxHeight: 220, maxWidth: "100%", background: "rgba(10,6,18,.94)", border: `1px solid ${LINE}`, padding: "4px 6px", color: "#fff", fontFamily: "ui-monospace, monospace", fontSize: 11.5, scrollbarWidth: "thin" }}>
            {rowDrag.rows.map(({ edit: e, depth }, k) => {
              const n = shownN(k, first), earlier = shown.slice(0, k);
              /* 🧮 EDITBATCH: where a row sits says what it waits for, so the "after" keys show only on the row pointed at. */
              const chips = pointed !== e.id ? [] : [...earlier.slice(-4), ...earlier.slice(0, -4).filter((x) => e.after.includes(x.id))].sort((a, b) => shown.indexOf(a) - shown.indexOf(b));
              const later = e.after.filter((a) => !earlier.some((x) => x.id === a));
              return (
                <div key={e.id} data-markup-row={n} data-markup-row-id={e.id} data-edit-row={e.id} data-edit-depth={depth} className="flex items-center gap-1.5" onPointerEnter={() => setPointed(e.id)} onPointerLeave={() => setPointed((p) => (p === e.id ? null : p))} style={{ paddingLeft: depth * INDENT, opacity: rowDrag.dragging === e.id ? 0.55 : 1, height: 22, flexWrap: "nowrap", flexShrink: 0 /* one line always: a row that grew when pointed at moved its grip out from under the mouse */ }}>
                  <span data-markup-grip={n} title={GRIP_TITLE} style={{ cursor: "grab", color: "#a9b6c8", userSelect: "none", touchAction: "none", padding: "0 2px" }} onPointerDown={(ev) => rowDrag.grip(ev, e.id)}>⠿</span>
                  <b style={{ color: chipColour(chipKind(e)), width: 18, flex: "none", textAlign: "right" }}>{n}</b>
                  <span data-markup-row-words="" title={rowWords(e)} style={{ flex: "0 1 auto", minWidth: 40, maxWidth: 300, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{rowWords(e)}</span>
                  {editing === e.id && !home ? (
                    <input data-markup-edit-note={n} {...noteShotField(e.id)} autoFocus value={e.note} placeholder="A note (Enter)"
                      onChange={(ev) => { const v = ev.target.value; patch(e.id, (x) => ({ ...x, note: v })); }}
                      onKeyDown={(ev) => { ev.stopPropagation(); if (ev.key === "Enter" || ev.key === "Escape") { ev.preventDefault(); setEditing(null); } }}
                      onBlur={() => setEditing(null)}
                      style={{ width: home ? 150 : 200, background: "#000", color: "#fff", border: "1px solid rgba(255,255,255,.35)", borderRadius: 4, padding: "1px 5px", fontSize: 11.5 }} />
                  ) : (
                    <button type="button" data-markup-row-note={n} style={{ color: e.note ? "#fff" : "#a9b6c8", flex: "0 1 auto", minWidth: 0, maxWidth: home ? 130 : 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} onClick={() => (home ? noteFor(e.id) : setEditing(e.id))}>{e.note ? `“${e.note}”` : "+ note"}</button>
                  )}
                  <span className="ml-auto flex items-center gap-1" style={{ flex: "none", whiteSpace: "nowrap" }}>
                    {chips.length || later.length ? <span style={{ fontSize: 10.5, color: "#a9b6c8" }}>after</span> : null}
                    {chips.map((x) => {
                      const on = e.after.includes(x.id), m = shownN(shown.indexOf(x), first);
                      return <button key={x.id} type="button" data-markup-after={`${n}:${m}`} aria-pressed={on} title={on ? `Edit ${n} waits for edit ${m}: click to clear` : `Edit ${n} only makes sense once edit ${m} is done`}
                        style={{ fontSize: 10.5, padding: "0 5px", borderRadius: 9, border: `1px solid ${on ? AMBER : "rgba(255,255,255,.25)"}`, color: on ? "#04121c" : "#a9b6c8", background: on ? AMBER : "transparent" }}
                        onClick={() => setEdits((all) => toggleAfter(all, e.id, x.id))}>#{m}</button>;
                    })}
                    {later.map((a) => <button key={a} type="button" data-markup-after={`${n}:${nOf(a)}`} aria-pressed title="Waits for an edit listed below it: click to clear" style={{ fontSize: 10.5, padding: "0 5px", borderRadius: 9, color: "#04121c", background: AMBER }} onClick={() => setEdits((all) => toggleAfter(all, e.id, a))}>#{nOf(a)}</button>)}
                    <button type="button" data-markup-row-remove={n} aria-label={`Take back edit ${n}`} title="Take this edit back" style={{ color: SOFT, fontWeight: 900, padding: "0 3px" }} onClick={() => remove(e.id)}>×</button>
                  </span>
                </div>
              );
            })}
          </div>
        ) : null}
        {/* The row: the tools, Send, Snapshot, Done. Above the message box the words typed in the box are its note. */}
        <div data-markup-bar={home ? "dock" : "floating"} data-markup-folded={home?.folded ? "" : undefined} role="toolbar" aria-label="Mark up tools" className="flex items-center rounded-lg" style={{ gap: 2, maxWidth: "100%", color: "#f6f1ff", fontFamily: "ui-monospace, monospace", flexWrap: home?.folded ? "nowrap" : "wrap", ...(home ? {} : { background: "rgba(10,6,18,.94)", border: `1px solid ${LINE}`, padding: "5px 7px" }) }}>
          {/* ✍️ WORDS: in the Add bar, icons only (names on hover); folded, only the tools used last. */}
          {guides.controls}
          {(home?.folded && !more ? ALL_TOOLS.filter((t) => recent.includes(t) || t === tool || t === "create" || (home.slot.dataset.markupDock === "line" && t === "move")) : ALL_TOOLS).map((t) => <React.Fragment key={t}>{toolBtn(t, home ? TOOL_ICON[t] : TOOL_WORDS[t], TOOL_TITLE[t])}{t === "move" && tool === "move" ? (
            /* 🖍️ MARKUP4: ✥'s switch: Move (as before), or Copy look (press part A, drop it on part B). */
            <span data-markup-move-switch={moveMode} className="flex" style={{ gap: 1 }}>
              {(["move", "look"] as const).map((m) => <button key={m} type="button" data-markup-move-mode={m} aria-pressed={moveMode === m} title={m === "move" ? "Move: drag a part to where it should go" : "Copy look: press a part, drop it on another: that one should look like it"} style={{ ...btn, ...(moveMode === m ? lit : {}) }} onClick={() => setMoveMode(m)}>{m === "move" ? (home ? "⇢" : "Move") : (home ? "⧉" : "⧉ Copy look")}</button>)}
            </span>
          ) : null}{t === "create" && tool === "create" ? (
            /* ✏️ MARKCREATE (J, 8 Dec: "adding my move and other options including a color spectrum"): the space's colour. */
            <span data-markup-spectrum={fill} className="flex items-center" style={{ gap: 2 }}>
              <span role="slider" aria-label="Colour of the new item" aria-valuemin={0} aria-valuemax={360} aria-valuenow={0} tabIndex={0} data-markup-spectrum-bar="" title="Pick the new item's colour"
                style={{ width: home ? 84 : 120, height: 16, borderRadius: 4, background: SPECTRUM, border: `1px solid ${LINE}`, cursor: "crosshair", flex: "none" }}
                onPointerDown={(e) => { e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); recolour(hueHex((e.clientX - r.left) / Math.max(1, r.width))); }} />
              {NEUTRALS.map((c) => <button key={c} type="button" data-markup-swatch={c} aria-label={`Colour ${c}`} title={c} style={{ width: 14, height: 16, borderRadius: 3, background: c, border: `1px solid ${LINE}`, flex: "none" }} onClick={() => recolour(c)} />)}
              <span aria-hidden data-markup-fill-now="" style={{ width: 16, height: 16, borderRadius: 4, background: fill, boxShadow: "0 0 0 1px #fff inset", flex: "none" }} />
            </span>
          ) : null}</React.Fragment>)}
          {focus ? (
            <>
              <button type="button" data-markup-zoom="" aria-pressed={zoom} style={{ ...btn, ...(zoom ? lit : {}) }} title="Zoom the focus box to fill the view" onClick={() => setZoom(!zoom)}>Zoom</button>
              <button type="button" data-markup-focus-clear="" style={btn} title="Leave Focus: the whole screen again" aria-label="Leave Focus" onClick={() => { setZoom(false); setFocus(null); }}>{home ? "×" : "× Focus"}</button>
            </>
          ) : null}
          {/* 🧩 PANELCLICK (J, 11 Dec 08:57, on the top bar's Draw: "should we merge this setting with markup"): the drawing pad is one
              of Mark up's keys now, so the top bar has one button less. */}
          <button type="button" data-markup-drawpad="" style={btn} title="Draw on blank paper over your workspace: pen, colours, shapes and text; Done puts it in your prompt (your marks are kept)" aria-label="Drawing pad"
            onClick={() => { closeMarkup(); openDraw(); }}>{home ? "🖌" : "🖌 Pad"}</button>
          <button type="button" data-markup-undo="" disabled={!edits.length && !undoList.current.length} style={{ ...btn, opacity: edits.length || undoList.current.length ? 1 : 0.45 }} title="Undo: take the last stroke or edit back (Ctrl+Z)" aria-label="Undo" onClick={undoLast}>↶</button>
          {/* 🎯 CROSSCHIP (J, 11 Dec 22:40, marking with the C-Panel open: "theres no box anywhere"): the place to type, always in the row. Docked it is
              the note of the mark just drawn (its number beside it), or of the one asked for; the message box's Send takes them all. */}
          {docked ? (
            <label data-markup-prompt-for={aboutEdit ? nOf(aboutEdit.id) : ""} className="flex items-center" style={{ flex: "1 1 340px", minWidth: 260, maxWidth: 520, height: 22, margin: "0 3px", borderRadius: 6, background: "#000", border: "1px solid #9fe3ff", overflow: "hidden" }}>
              <b aria-hidden style={{ flex: "none", padding: "0 6px", fontSize: 11, color: "#9fe3ff" }}>{aboutEdit ? nOf(aboutEdit.id) : "✎"}</b>
              <input ref={promptBox} data-markup-prompt="" {...(aboutEdit ? noteShotField(aboutEdit.id) : {})} value={aboutEdit ? aboutEdit.note : note}
                aria-label={aboutEdit ? `What to change at mark ${nOf(aboutEdit.id)}` : "What to change: draw where after, or before"}
                placeholder={aboutEdit ? "What to change here" : "What to change (then mark where)"} title={BUNDLE_WORDS}
                onChange={(e) => { const v = e.target.value; if (aboutEdit) patch(aboutEdit.id, (x) => ({ ...x, note: v })); else setNote(v); }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Escape") { e.preventDefault(); e.currentTarget.blur(); return; }
                  if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  /* Enter: this one is said. Ctrl+Enter: send every mark. */
                  if (e.ctrlKey || e.metaKey) { const go = boxSendOnScreen(); if (go instanceof HTMLElement) go.click(); else void send(); } else e.currentTarget.blur();
                }}
                style={{ flex: "1 1 auto", minWidth: 0, height: "100%", padding: "0 7px 0 0", border: 0, outline: "none", background: "transparent", color: "#fff", fontSize: 11.5 }} />
            </label>
          ) : null}
          {docked ? null : <input data-markup-note="" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="What is wrong (optional)"
            style={{ width: 200, height: 22, background: "#000", color: "#fff", border: `1px solid ${LINE}`, borderRadius: 6, padding: "0 7px", fontSize: 11 }} />}
          {boxSend ? null : <button type="button" data-markup-send={edits.length} data-markup-again={failed ? "" : undefined} disabled={!edits.length || busy} title={home?.typing ? "Send every edit to the coordinator, with the words in its message box" : "Send every edit to the coordinator"} style={{ ...btn, marginLeft: home ? "auto" : undefined, color: "#04121c", background: edits.length ? "#fff" : "rgba(255,255,255,.4)" }} onClick={() => void send()}>{failed ? "Send again" : "Send"}{edits.length ? ` · ${edits.length}` : ""}</button>}
          {home ? <button type="button" data-markup-more="" aria-pressed={more} style={{ ...btn, ...(more ? lit : {}) }} title={more ? "Fewer: only the tools you used last" : "Every tool, and the list of edits"} aria-label="More tools" onClick={() => setMore((m) => !m)}>⋯</button> : null}
          {/* 🧹 PANEL3 (J, 19 Nov: bundling): one quiet line by Send. */}
          {edits.length && !said && !docked ? <span data-markup-bundle="" title={BUNDLE_WORDS} style={{ fontSize: 10.5, color: SOFT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0, flex: "0 1 auto", padding: "0 4px" }}>{BUNDLE_WORDS}</span> : null}
          {home?.folded && !more ? null : <button type="button" data-markup-snapshot="" disabled={busy} style={btn} title="Save the whole view and every element on it, for the coordinator to publish for your comments" aria-label="Snapshot" onClick={() => void snapshot()}>📸</button>}
          <button type="button" data-markup-close="" style={btn} title="Leave mark-up (Esc)" onClick={closeMarkup}>Done</button>
          {said ? <span data-markup-said="" role="status" title={said} style={{ fontSize: 10.5, color: SOFT, ...(home?.folded ? { maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } : { flexBasis: "100%" }) }}>{said}</span> : null}
        </div>
      </>)}
    </div>
    {cut ? (
      <svg data-markup-ink-over={strokesNow.length + (live ? 1 : 0)} aria-hidden className="pointer-events-none fixed inset-0 h-full w-full" style={{ zIndex: 91 }}>
        {strokesNow.map((s) => <InkPath key={s.id} d={pathOf(s.points, s.shape === "circle")} arrow={s.shape === "arrow"} />)}
        {live ? <InkPath brush={guides.brush} d={pathOf(guides.brush?geometry(guides.brush.tool,live):smoothInk(live))} arrow={guides.brush?guides.brush.tool==="Arrow":tool === "arrow"} /> : null}
      </svg>
    ) : null}
    </>
  );
}

function viewOf() {
  const site = siteName();
  return { w: window.innerWidth, h: window.innerHeight, page: window.location.pathname, ...(site ? { site } : {}) };
}
