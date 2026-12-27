"use client";
/**
 * 🖍️ PICKMARK: WHAT J CHANGES ON THE BOARD ITSELF IS A LINE, ONE TO ONE, AND SAVE CHANGES MAKES THEM ONE PICTURE
 * (J, 26 Nov 2026: "the edits moves deletes i make on the interface screen itself should be 1 to 1 and represented in
 * the terminal like a markup … then when im done i want a button somewhere in the top bar that saves the changes of
 * the etnire thing as a graphed image for the model to interpret seamlessly which should save to the chat like any
 * other single markup line with the image of the changes just one screenshot").
 *
 *   · A part brought onto the board by a pick (`interface/pick/dissect.ts`: it knows where it started, `data-was`)
 *     that J moves, resizes, renames or deletes gets ONE kept line (`kept.ts`, the same list Mark up's edits are in),
 *     rewritten as he goes on and gone again if he puts it back. Its words say what changed, in which picked piece,
 *     and for a question card which chat asked and which question (`data-chat`, `data-question`).
 *   · `saveBoardChanges()` (the top bar's Save changes): one picture of the board as it now is, each change outlined
 *     and numbered (blue: where it was, dashed, an arrow, where it is; red, crossed: deleted), and the lines folded
 *     into one line that carries that picture. The parts then start from where they are, so nothing is said twice.
 *
 * Where each part started is also kept in this browser, so a deleted part (which is no longer on the board to ask)
 * can still be named.
 */
import { create } from "zustand";
import { useStudio, type StudioNode } from "@/features/studio/board/store";
import { shootBoard, SHOT_MAX_SIDE } from "@/features/agents/shot";
import { carried, without, type Edit, type Part } from "./edits";
import type { Box } from "./geometry";
import { loadKept, nextIdOf, setEdits, setPics, useKept, type Pic } from "./kept";
import { boardFrame } from "./register";

type Node = StudioNode & { hooks?: Record<string, string> | null };
/** Where a picked part started: its box against its piece's picture, its name, and where a change to it goes. */
type Start = { key: string; name: string; was: [number, number, number, number]; chat?: string; question?: string; code?: string };

const KEY = "polio.pickmark.starts.v1";
let starts: Record<string, Start> | null = null;
function readStarts(): Record<string, Start> {
  if (starts) return starts;
  try { starts = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Record<string, Start>; } catch { starts = {}; }
  if (!starts || typeof starts !== "object") starts = {};
  return starts;
}
const writeStarts = () => { try { window.localStorage.setItem(KEY, JSON.stringify(starts ?? {})); } catch { /* kept in this tab */ } };

export type BoardChange = {
  id: string;
  kind: "move" | "resize" | "rename" | "remove";
  said: string;
  /** In the page's own units: where it was, and where it is (nothing for a deleted part). */
  was: Box;
  now: Box | null;
  start: Start;
  node: Node | null;
  pic: Node;
};

const cut = (s: string, n = 70) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const px = (dx: number, dy: number) => [dx ? `${Math.abs(dx)} px ${dx > 0 ? "right" : "left"}` : "", dy ? `${Math.abs(dy)} px ${dy > 0 ? "down" : "up"}` : ""].filter(Boolean).join(" and ");
const apart = (a: Box, b: Box) => a.x >= b.x + b.w || a.x + a.w <= b.x || a.y >= b.y + b.h || a.y + a.h <= b.y;

/** Every picked part that is not as it was picked, in the board's own order. Records where new parts start. */
export function boardChanges(nodes: readonly StudioNode[] = useStudio.getState().nodes): BoardChange[] {
  const all = nodes as readonly Node[];
  const byId = new Map(all.map((n) => [n.id, n]));
  const pics = new Map(all.filter((n) => n.hooks?.["data-pick-key"]).map((n) => [n.hooks!["data-pick-key"]!, n]));
  const st = readStarts();
  let wrote = false;
  for (const n of all) {
    const h = n.hooks;
    if (!h?.["data-in"] || !h["data-was"] || !pics.has(h["data-in"]) || st[n.id]) continue;
    const was = h["data-was"].split(",").map(Number);
    if (was.length !== 4 || was.some((v) => !Number.isFinite(v))) continue;
    st[n.id] = { key: h["data-in"], name: h["data-name"] ?? n.label ?? "part", was: was as Start["was"], ...(h["data-chat"] ? { chat: h["data-chat"] } : {}), ...(h["data-question"] ? { question: h["data-question"] } : {}), ...(h["data-code"] ? { code: h["data-code"] } : {}) };
    wrote = true;
  }
  /* A piece that is gone from the board takes its parts' starts with it: there is nothing left to change. */
  for (const id of Object.keys(st)) if (!pics.has(st[id]!.key)) { delete st[id]; wrote = true; }
  if (wrote) writeStarts();

  const out: BoardChange[] = [];
  for (const [id, s] of Object.entries(st)) {
    const pic = pics.get(s.key)!;
    const n = byId.get(id) ?? null;
    const [x, y, w, h] = s.was;
    const was: Box = { x: pic.x + x, y: pic.y + y, w, h };
    const who = `${s.chat ? `${s.chat}'s ` : ""}"${cut(s.name, 50)}"`;
    /* The piece's own name often is the question already ("Question: Build the part…"): then it is not said twice. */
    const tail = `${s.question && !pic.label.includes(s.question.slice(0, 24)) ? ` (question "${cut(s.question)}")` : ""}${s.code ? ` [${s.code}]` : ""}`;
    if (!n) { out.push({ id, kind: "remove", said: `Removed ${who} from "${pic.label}"${tail}`, was, now: null, start: s, node: null, pic }); continue; }
    const now: Box = { x: n.x, y: n.y, w: n.w, h: n.h };
    const dx = Math.round(n.x - was.x), dy = Math.round(n.y - was.y);
    const moved = Math.abs(dx) > 2 || Math.abs(dy) > 2;
    const sized = Math.abs(n.w - w) > 2 || Math.abs(n.h - h) > 2;
    const named = !!n.label && n.label !== s.name;
    /* 🖍️ PICKMARK 2: words changed in place (`data-text`), and colours given with the site's own tools (`colour`). */
    const h2 = n.hooks ?? {};
    const worded = h2["data-text"] != null && h2["data-text"] !== (h2["data-text-said"] ?? h2["data-text-was"]);
    const inks = Object.entries((n.colour ?? {}) as Record<string, string>).filter(([, v]) => !!v).map(([k, v]) => `${k} ${v}`).join(", ");
    const inked = inks !== (h2["data-colour-said"] ?? "");
    if (!moved && !sized && !named && !worded && !inked) continue;
    const did: string[] = [];
    if (moved) did.push(apart(now, { x: pic.x, y: pic.y, w: pic.w, h: pic.h }) ? `Moved ${who} out of "${pic.label}" (${px(dx, dy)})` : `Moved ${who} ${px(dx, dy)} in "${pic.label}"`);
    if (sized) did.push(`${did.length ? "resized" : `Resized ${who} in "${pic.label}"`} from ${Math.round(w)}×${Math.round(h)} to ${Math.round(n.w)}×${Math.round(n.h)}`);
    if (named) did.push(`${did.length ? "renamed" : `Renamed ${who} in "${pic.label}"`} to "${cut(n.label, 50)}"`);
    if (worded) did.push(`${did.length ? "words changed" : `Changed the words of ${who} in "${pic.label}"`} from "${cut(h2["data-text-said"] ?? h2["data-text-was"] ?? "", 80)}" to "${cut(h2["data-text"]!, 80)}"`);
    if (inked) did.push(`${did.length ? "colours" : `Recoloured ${who} in "${pic.label}":`} ${inks || "back to its own colours"}`);
    out.push({ id, kind: moved ? "move" : sized ? "resize" : "rename", said: `${did.join(", ")}${tail}`, was, now, start: s, node: n, pic });
  }
  const order = new Map(all.map((n, i) => [n.id, i]));
  return out.sort((a, b) => (order.get(a.id) ?? order.get(a.pic.id) ?? 0) - (order.get(b.id) ?? order.get(b.pic.id) ?? 0));
}

/** A box of the page as it stands on screen now (the units Mark up's edits are in). */
function onScreen(b: Box): Box {
  const f = boardFrame();
  return f ? { x: f.rect.left + b.x * f.scale, y: f.rect.top + b.y * f.scale, w: b.w * f.scale, h: b.h * f.scale } : b;
}

function editOf(c: BoardChange, id: number): Edit {
  const base = { id, note: "", after: [] as number[], said: c.said, board: "line" as const, boardOf: c.id };
  const target: Part = { how: c.kind === "remove" ? "removed" : c.kind === "rename" ? "renamed" : c.kind === "resize" ? "reshaped" : "moved", nodeId: c.id, name: c.start.name, tag: "div", box: onScreen(c.now ?? c.was), pageBox: c.now ?? c.was };
  if (c.kind === "remove") return { ...base, kind: "remove", target, box: onScreen(c.was) };
  if (c.kind === "rename") return { ...base, kind: "rename", target, from: c.start.name, to: c.node!.label, box: onScreen(c.now!) };
  if (c.kind === "resize") return { ...base, kind: "reshape", target, box: onScreen(c.now!), shape: c.now!.w * c.now!.h >= c.was.w * c.was.h ? "bigger" : "smaller" };
  return { ...base, kind: "move", target, from: onScreen(c.was), drop: onScreen(c.now!), landing: { relation: "inside", of: c.pic.id, ofName: c.pic.label, words: `where it now is in "${c.pic.label}"` } };
}

const NO_PICTURE = "a change made on the board: its picture comes with Save changes";

/** The kept lines made to say exactly what `boardChanges` finds: one per changed part, in place, no more. */
export function syncBoardLines(): number {
  if (typeof window === "undefined" || pausing) return 0;
  loadKept();
  const changes = boardChanges();
  const want = new Map(changes.map((c) => [c.id, c]));
  const have = useKept.getState().edits.filter((e) => e.board === "line");
  const same = have.length === changes.length && have.every((e) => want.get(e.boardOf ?? "")?.said === e.said);
  if (same) return changes.length;
  const fresh: number[] = [];
  setEdits((all) => {
    let next = all;
    for (const e of all) if (e.board === "line" && !want.has(e.boardOf ?? "")) next = without(next, e.id);
    next = next.map((e) => { const c = e.board === "line" ? want.get(e.boardOf ?? "") : undefined; return c && c.said !== e.said ? { ...editOf(c, e.id), after: e.after, ...carried([e]) } : e; });
    const got = new Set(next.filter((e) => e.board === "line").map((e) => e.boardOf));
    for (const c of changes) if (!got.has(c.id)) { const id = nextIdOf(next); fresh.push(id); next = [...next, editOf(c, id)]; }
    return next;
  });
  for (const id of fresh) setPics(id, { sig: "board", picture: null, chip: null, missing: [NO_PICTURE] });
  return changes.length;
}

let watchers = 0;
let stop: (() => void) | null = null;
let timer = 0;
let pausing = false;
/** Watch the board while the coordinator's line (or the Save changes key) is on screen. */
export function watchBoardEdits(): () => void {
  if (++watchers === 1) {
    const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(syncBoardLines, 220); };
    const un = useStudio.subscribe((s, old) => { if (s.nodes !== old.nodes) soon(); });
    const hyd = useStudio.persist.hasHydrated() ? (soon(), () => {}) : useStudio.persist.onFinishHydration(soon);
    stop = () => { un(); hyd(); window.clearTimeout(timer); };
  }
  return () => { if (--watchers === 0) { stop?.(); stop = null; } };
}

/* ---------------------------------------------------------------- Save changes: one picture, one line */

export const useBoardSave = create<{ busy: boolean; said: string }>(() => ({ busy: false, said: "" }));
export const boardLinesOf = (edits: readonly Edit[]) => edits.filter((e) => e.board === "line");

const BLUE = "#38b6ff", RED = "#ff4d5e";
const MARGIN = 28;
/** Past this (page units, the long side) the whole board would be too small to read in one picture: the changed pieces are shot instead. */
const WHOLE_MAX = SHOT_MAX_SIDE * 2.5;

const union = (boxes: readonly Box[]): Box => {
  const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
};

/** The shot with every change drawn on it: where it was (dashed), an arrow, where it is, its number; a deleted part red and crossed. */
async function graphed(shot: { data: string; mime: string; width: number; height: number }, crop: Box, changes: readonly BoardChange[]): Promise<Pic> {
  const img = new Image();
  await new Promise<void>((done, no) => { img.onload = () => done(); img.onerror = () => no(new Error("the board's picture could not be read")); img.src = `data:${shot.mime};base64,${shot.data}`; });
  const cv = document.createElement("canvas");
  cv.width = img.naturalWidth || shot.width; cv.height = img.naturalHeight || shot.height;
  const g = cv.getContext("2d");
  if (!g) throw new Error("no canvas");
  g.fillStyle = "#0b0714"; g.fillRect(0, 0, cv.width, cv.height);
  g.drawImage(img, 0, 0, cv.width, cv.height);
  const k = cv.width / crop.w;
  const at = (b: Box) => ({ x: (b.x - crop.x) * k, y: (b.y - crop.y) * k, w: Math.max(4, b.w * k), h: Math.max(4, b.h * k) });
  const lw = Math.max(2, Math.round(cv.width / 600));
  const r = Math.max(10, Math.round(cv.width / 110));
  const box = (b: Box, ink: string, dashed: boolean) => { g.save(); g.strokeStyle = ink; g.lineWidth = lw; g.setLineDash(dashed ? [lw * 3, lw * 2.5] : []); g.strokeRect(b.x, b.y, b.w, b.h); g.restore(); };
  const badge = (n: number, x: number, y: number, ink: string) => {
    const cx = Math.min(cv.width - r - 1, Math.max(r + 1, x)), cy = Math.min(cv.height - r - 1, Math.max(r + 1, y));
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = ink; g.fill(); g.lineWidth = Math.max(1, lw - 1); g.strokeStyle = "#fff"; g.stroke();
    g.fillStyle = "#05070c"; g.font = `800 ${Math.round(r * 1.2)}px ui-monospace, Menlo, Consolas, monospace`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), cx, cy + 1); g.restore();
  };
  const arrow = (a: { x: number; y: number }, b: { x: number; y: number }, ink: string) => {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < r) return;
    const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len, head = Math.min(len / 2, r * 1.3);
    g.save(); g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = lw; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x - ux * head * 0.8, b.y - uy * head * 0.8); g.stroke();
    g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - ux * head - uy * head * 0.5, b.y - uy * head + ux * head * 0.5); g.lineTo(b.x - ux * head + uy * head * 0.5, b.y - uy * head - ux * head * 0.5); g.closePath(); g.fill(); g.restore();
  };
  changes.forEach((c, i) => {
    const was = at(c.was);
    if (!c.now) {
      box(was, RED, false);
      g.save(); g.strokeStyle = RED; g.lineWidth = lw; g.beginPath(); g.moveTo(was.x, was.y); g.lineTo(was.x + was.w, was.y + was.h); g.moveTo(was.x + was.w, was.y); g.lineTo(was.x, was.y + was.h); g.stroke(); g.restore();
      badge(i + 1, was.x, was.y, RED);
      return;
    }
    const now = at(c.now);
    if (c.kind !== "rename") { box(was, BLUE, true); arrow({ x: was.x + was.w / 2, y: was.y + was.h / 2 }, { x: now.x + now.w / 2, y: now.y + now.h / 2 }, BLUE); }
    box(now, BLUE, false);
    badge(i + 1, now.x, now.y, BLUE);
  });
  const url = cv.toDataURL("image/jpeg", 0.86);
  return { mime: "image/jpeg", data: url.slice(url.indexOf(",") + 1) };
}

/**
 * Save changes: the board lines become ONE line with ONE picture of the board as it now is, each change outlined
 * and numbered as the line lists them. Answers how many changes went in (0: there were none).
 */
export async function saveBoardChanges(): Promise<number> {
  if (useBoardSave.getState().busy) return 0;
  syncBoardLines();
  const st = useStudio.getState();
  const changes = boardChanges().filter((c) => c.pic.pageId === st.activePageId);
  if (!changes.length) { useBoardSave.setState({ said: "Nothing changed on the board yet." }); return 0; }
  useBoardSave.setState({ busy: true, said: "" });
  pausing = true;
  try {
    const page = st.nodes.filter((n) => n.pageId === st.activePageId).map((n): Box => ({ x: n.x, y: n.y, w: n.w, h: n.h }));
    const whole = union([...page, ...changes.map((c) => c.was)]);
    const near = union(changes.flatMap((c) => [{ x: c.pic.x, y: c.pic.y, w: c.pic.w, h: c.pic.h }, c.was, ...(c.now ? [c.now] : [])]));
    const all = Math.max(whole.w, whole.h) <= WHOLE_MAX;
    const b = all ? whole : near;
    const crop = { x: Math.floor(b.x - MARGIN), y: Math.floor(b.y - MARGIN), w: Math.ceil(b.w + MARGIN * 2), h: Math.ceil(b.h + MARGIN * 2) };
    const missing: string[] = all ? [] : ["the rest of the board: it is too big for one readable picture, so this is the changed pieces"];
    let picture: Pic | null = null;
    try {
      const shot = await shootBoard(crop, SHOT_MAX_SIDE);
      missing.push(...shot.missing);
      try { picture = await graphed(shot, crop, changes); }
      catch { picture = { mime: shot.mime, data: shot.data }; missing.push("the outlines and numbers of the changes could not be drawn on the picture"); }
    } catch { missing.push("the board's picture could not be made; the changes are in the words"); }
    const said = [`Board changes, saved as one picture (${changes.length}; numbered on it):`, ...changes.map((c, i) => `  ${i + 1}. ${c.said}`)].join("\n");
    let id = 0;
    /* ♊ NEONFIX: only the lines of the changes in this picture (the open page's) are folded away; another page's
       unsaved lines stay, with their notes and order, for that page's own Save changes. */
    const folded = new Set(changes.map((c) => c.id));
    setEdits((every) => {
      let next = every;
      /* J's notes and pictures on them, in the order the changes are listed. */
      const mine = carried(changes.flatMap((c) => every.filter((e) => e.board === "line" && e.boardOf === c.id)));
      for (const e of every) if (e.board === "line" && folded.has(e.boardOf ?? "")) next = without(next, e.id);
      id = nextIdOf(next);
      return [...next, { id, kind: "area", ...mine, after: [], said, board: "saved", box: onScreen(crop), elements: [] }];
    });
    setPics(id, { sig: "board", picture, chip: null, missing });
    /* The parts start again from where they are: what is in the saved line is not said a second time. */
    const starts_ = readStarts();
    for (const c of changes) {
      if (!c.node) { delete starts_[c.id]; continue; }
      const was = [c.node.x - c.pic.x, c.node.y - c.pic.y, c.node.w, c.node.h] as Start["was"];
      starts_[c.id] = { ...c.start, was, name: c.node.label || c.start.name };
      st.updateNodeQuiet(c.id, { hooks: { ...(c.node.hooks ?? {}), "data-was": was.join(","), "data-name": c.node.label || c.start.name, ...(c.node.hooks?.["data-text"] != null ? { "data-text-said": c.node.hooks["data-text"] } : {}), "data-colour-said": Object.entries((c.node.colour ?? {}) as Record<string, string>).filter(([, v]) => !!v).map(([k, v]) => `${k} ${v}`).join(", ") } } as Partial<StudioNode>);
    }
    writeStarts();
    useBoardSave.setState({ said: `${changes.length} change${changes.length === 1 ? "" : "s"} saved as one picture in your line.` });
    return changes.length;
  } finally {
    pausing = false;
    useBoardSave.setState({ busy: false });
  }
}
