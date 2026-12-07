"use client";
/**
 * ANY PART OF ANY INTERFACE ONTO THE BOARD, DISSECTED (🧬 DISSECT, J 18 Nov
 * 2026: "i should be able to take any interface since i have the code and
 * make it a part dissectable code associated reformat mappable draggable
 * board like my other sites").
 *
 * A picked element becomes what an Interface screen is on the board
 * (`toBoard.ts`): a picture part of it, and over it a named part for each of
 * its own parts, each tied to the file and line that draws it. The tie comes
 * from the code, never a guess at the words: `public/interface/hooks.json`
 * (every `data-*` the source writes, `scripts/interface-hooks.mjs`).
 *   - its own hook is in the code index: MEASURED, that file and line;
 *   - only a part around it has one: GUESSED, the outer part's file;
 *   - nothing has one: it says so, with no file.
 */
import { activeProject, kindOf, useBuilds } from "@/features/builds/store";
import { useStudio, type StudioNode } from "@/features/studio/board/store";
import { put, type Picture } from "@/features/studio/pictures/pictures";
import type { Box, FileRef, Sure } from "../board";
import { nextTop, screenParts, SCREEN_W } from "../toBoard";
import { useFocus } from "../focus/focus";
import { COVERED, flowSnapshot, snapshot } from "./snapshot";
import { coveredUnder } from "./covered";
import { ownPictures } from "./ownPictures";
import { openFlow } from "./reflow";

/* ---- the code index ---- */

type Hit = [string, number, string?];
interface HookIndex { noise: RegExp; attrs: Record<string, Hit[]> }
let index: Promise<HookIndex> | null = null;

export function loadHooks(): Promise<HookIndex> {
  index ??= fetch("/interface/hooks.json")
    .then((r) => (r.ok ? r.json() : { noise: "^$", attrs: {} }))
    .then((j: { noise?: string; attrs?: Record<string, Hit[]> }) => ({ noise: new RegExp(j.noise ?? "^$"), attrs: j.attrs ?? {} }))
    .catch(() => { index = null; return { noise: /^$/, attrs: {} }; });
  return index;
}

/** The attributes on `el` that name it (not state, theme or library plumbing). */
export function namingAttrs(el: Element, noise: RegExp): Attr[] {
  return [...el.attributes].filter((a) => a.name.startsWith("data-") && !noise.test(a.name) && !a.name.startsWith("data-dissect"));
}

export interface CodeTie { files: FileRef[]; sure: Sure; how: string }

/** Where `el`'s code is: its own hook, else the nearest part around it with one, else none. */
export function codeOf(el: Element, idx: HookIndex): CodeTie {
  const own = (e: Element): { files: FileRef[]; attr: string } | null => {
    for (const a of namingAttrs(e, idx.noise)) {
      const hits = idx.attrs[a.name];
      if (!hits?.length) continue;
      const exact = hits.filter((h) => h[2] && h[2] === a.value);
      const pick = (exact.length ? exact : hits).slice(0, 2);
      return { files: pick.map(([file, line]) => ({ file, line })), attr: a.name };
    }
    return null;
  };
  const mine = own(el);
  if (mine) return { files: mine.files, sure: "MEASURED", how: mine.attr };
  for (let p = el.parentElement; p; p = p.parentElement) {
    const up = own(p);
    if (up) return { files: up.files.slice(0, 1), sure: "GUESSED", how: `inside ${up.attr}` };
  }
  return { files: [], sure: "GUESSED", how: "none" };
}

const words = (s: string | null | undefined, n = 48) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/** The name J sees: what the part calls itself, else its hook in words. */
export function nameOf(el: Element, noise: RegExp): string {
  const said = words(el.getAttribute("aria-label")) || words(el.getAttribute("data-label")) || words(el.getAttribute("title"));
  const hook = namingAttrs(el, noise)[0];
  const hookWords = hook ? hook.name.replace(/^data-/, "").replace(/-/g, " ") : "";
  const hookValue = hook && hook.value && hook.value.length < 30 && !/^(true|false|\d+|)$/.test(hook.value) ? hook.value : "";
  if (said) return said;
  if (hookWords) return `${hookWords.charAt(0).toUpperCase()}${hookWords.slice(1)}${hookValue ? `: ${hookValue}` : ""}`;
  /* No name of its own: its first words, as J would call it. */
  return words((el as HTMLElement).innerText, 32) || el.tagName.toLowerCase();
}

/* ---- the part J points at ---- */

const visible = (el: Element) => {
  const r = el.getBoundingClientRect();
  if (r.width < 8 || r.height < 8) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== "hidden" && cs.display !== "none" && cs.opacity !== "0";
};

/**
 * 🖥 CPANEL7 (J, 6 Dec 23:35: "i dont like how many seperate boxes i can grab of the same thing"): a part that marks itself
 * `data-part-atomic` (one line of chat text) is ONE thing to grab: its marks and words inside it are not parts of their own.
 */
export const atomOf = (e: Element): Element => e.closest("[data-part-atomic]") ?? e;

/** The part under the pointer: the element itself when it names itself, else the nearest one around it that does. */
export function partAt(el: Element | null, idx: HookIndex): Element | null {
  for (let e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
    if (e.closest("[data-dissect-ui]")) return null;
    if (namingAttrs(e, idx.noise).length && visible(e)) return atomOf(e);
  }
  return el && el !== document.body && !el.closest("[data-dissect-ui]") ? el : null;
}

/** The next bigger part around `el` (one press of ↑ in pick mode). */
export function biggerPart(el: Element, idx: HookIndex): Element | null {
  return el.parentElement ? partAt(el.parentElement, idx) : null;
}

export interface Dissected {
  /** This pick, once: a second landing of the same pick is refused (`place`). */
  id?: string;
  name: string;
  w: number;
  h: number;
  code: CodeTie;
  /** `n`: which element of the flow copy it is (`data-dissect-n`), so its box can be read off the copy laid out again (📐 STRETCH). */
  sections: { name: string; box: Box; files: FileRef[]; sure: Sure; n?: string; chat?: string; question?: string; pic?: Picture }[];
}

/**
 * 🖍️ PICKMARK (J, 26 Nov: "I want to know that its going to go to the right place"): a part taken from a question
 * card (Questions & guides: `agents/inbox/InboxCard.tsx`, and the older `agents/Decisions.tsx`) keeps which chat asked and what the question was, so a change
 * to it on the board can say where it goes.
 */
const cardSaid = new WeakMap<Element, { chat?: string; question?: string }>();
const short = (v: string | null | undefined, n = 80) => { const t = (v ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
export function questionOf(e: Element): { chat?: string; question?: string } {
  const card = e.closest('[data-inbox-card="question"], [data-decision]');
  if (!card) return {};
  let said = cardSaid.get(card);
  if (!said) {
    /* The Questions & guides card names who asks in its first line; the older Decisions card says "asked by X". */
    const by = card.querySelector('[data-inbox-part="from"] b')?.textContent ?? /asked by\s+([^,·(]+)/i.exec(card.querySelector("[data-decision-asked-by]")?.textContent ?? "")?.[1];
    const chat = short(by, 30) || short(card.getAttribute("data-about"), 30);
    const question = short(card.querySelector("h3")?.textContent) || short(card.querySelector("[data-decision-head] .truncate")?.textContent);
    said = { ...(chat ? { chat } : {}), ...(question ? { question } : {}) };
    cardSaid.set(card, said);
  }
  return said;
}

const MAX_PARTS = 150;
const SAME_HOOK = 8;

/** The part and its own parts: each named, boxed inside it, tied to its code. */
export function dissect(el: Element, idx: HookIndex, els?: Element[]): Dissected {
  const r = el.getBoundingClientRect();
  const w = Math.round(r.width), h = Math.round(r.height);
  const box = (e: Element): Box => {
    const b = e.getBoundingClientRect();
    const x = Math.max(0, b.left - r.left), y = Math.max(0, b.top - r.top);
    return { x: Math.round(x), y: Math.round(y), w: Math.round(Math.min(b.right - r.left, w) - x), h: Math.round(Math.min(b.bottom - r.top, h) - y) };
  };
  const sections: Dissected["sections"] = [];
  const perHook = new Map<string, number>();
  const take = (e: Element) => {
    const b = box(e);
    if (b.w < 8 || b.h < 8) return;
    const tie = codeOf(e, idx);
    sections.push({ name: nameOf(e, idx.noise), box: b, files: tie.files, sure: tie.sure, n: String(sections.length), ...questionOf(e) });
    els?.push(e);
  };
  for (const e of el.querySelectorAll("*")) {
    if (sections.length >= MAX_PARTS) break;
    if (e.closest(`[data-dissect-ui], [${COVERED}]`)) continue;
    if (e.parentElement?.closest("[data-part-atomic]")) continue;
    const hooks = namingAttrs(e, idx.noise);
    if (!hooks.length || !visible(e)) continue;
    /* a list of forty rows: the first few place it */
    const lead = hooks[0]!;
    const n = (perHook.get(lead.name) ?? 0) + 1;
    perHook.set(lead.name, n);
    if (n > SAME_HOOK && !lead.value) continue;
    if (n > SAME_HOOK * 3) continue;
    take(e);
  }
  /* A part with no named parts inside still comes apart: its visible children, each tied to the code around them. */
  if (!sections.length && !el.hasAttribute("data-part-atomic")) for (const c of el.children) if (visible(c) && !c.hasAttribute(COVERED) && sections.length < MAX_PARTS) take(c);
  return { id: `pick${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, name: nameOf(el, idx.noise), w, h, code: codeOf(el, idx), sections };
}

/* ---- onto the board ---- */

export const PENDING_KEY = "builder.dissect.pending";
export const BUILD_KEY = "builder.dissect.build";
type Pending = { build: string; at: number; pick: Dissected; pic: Picture | null; flow?: Picture | null };

type Part = StudioNode & { hooks?: Record<string, string> | null; source?: unknown; picture?: Picture; own?: Picture };

const where = (f: FileRef | undefined) => (f ? `${f.file}${f.line ? `:${f.line}` : ""}` : "");

/** The picked part's board parts, laid under the lowest part on the open page. */
export function pickParts(pick: Dissected, pic: Picture | null, flow: Picture | null = null): Part[] {
  const s = useStudio.getState();
  const top = nextTop(s.nodes, s.activePageId);
  const wide = Math.min(pick.w, SCREEN_W);
  const parts = screenParts({ name: pick.name, w: pick.w, h: pick.h, sections: pick.sections }, pic, top, s.activePageId, wide) as Part[];
  const [shot, ...secs] = parts as [Part, ...Part[]];
  const first = pick.code.files[0];
  shot.prompt = first
    ? `Picked from the Builder. Code: ${pick.code.files.map(where).join(", ")} (${pick.code.sure === "MEASURED" ? "measured" : "guessed"})`
    : "Picked from the Builder. No known code file: nothing on it or around it carries a hook the code index knows.";
  shot.hooks = { ...(shot.hooks ?? {}), "data-iface-pick": pick.name, "data-sure": pick.code.sure, ...(first ? { "data-code": where(first) } : {}) };
  if (first) shot.source = { file: first.file, ...(first.line ? { line: first.line } : {}), hook: null, was: { box: {}, words: {} } } as unknown as Part["source"];
  /* Where each part started, against its picture: what J moves on the board can be read back as "what moved where" (`movesText`). */
  const key = `pk${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  shot.hooks["data-pick-key"] = key;
  /* The copy that lays itself out again: a stretch of the pick or of a part in it reads where things go off it (`reflow.ts`). */
  if (flow) (shot as Part & { flow?: Picture }).flow = flow;
  if (pick.id) shot.hooks["data-pick-id"] = pick.id;
  for (const p of secs) {
    if (!p.hooks?.["data-code"]) p.prompt = "No known code file: nothing on it or around it carries a hook the code index knows.";
    const sec = p.hooks?.["data-flow-n"] != null ? pick.sections.find((x) => x.n === p.hooks!["data-flow-n"]) : undefined;
    /* 🧲 DRAGIMG: the part's own pixels (`ownPictures.ts`). A piece with no flow copy is drawn by its parts; one with a
       flow copy draws them itself until a part leaves its place (`realParts.ts`). */
    if (sec?.pic) { p.own = sec.pic; if (!flow) { p.picture = sec.pic; p.featureId = "picture"; } }
    p.hooks = { ...(p.hooks ?? {}), "data-in": key, "data-was": `${p.x - shot.x},${p.y - shot.y},${p.w},${p.h}`, "data-name": p.label, ...(sec?.chat ? { "data-chat": sec.chat } : {}), ...(sec?.question ? { "data-question": sec.question } : {}) };
  }
  return parts;
}

/**
 * What J changed on the picked parts, in words a chat can make the real UI
 * match with: each part moved, resized or renamed against where it was
 * picked, with the file that draws it. Empty when nothing changed.
 */
export function movesText(nodes: readonly StudioNode[]): string {
  const all = nodes as readonly Part[];
  const pics = new Map(all.filter((n) => n.hooks?.["data-pick-key"]).map((n) => [n.hooks!["data-pick-key"]!, n]));
  const lines: string[] = [];
  for (const n of all) {
    const h = n.hooks;
    const pic = h?.["data-in"] ? pics.get(h["data-in"]) : undefined;
    if (!h?.["data-was"] || !pic) continue;
    const [x, y, w, hh] = h["data-was"].split(",").map(Number) as [number, number, number, number];
    const nx = n.x - pic.x, ny = n.y - pic.y;
    const said: string[] = [];
    if (Math.abs(nx - x) > 2 || Math.abs(ny - y) > 2) {
      const dx = nx - x, dy = ny - y;
      said.push(`moved ${[dx ? `${Math.abs(dx)} px ${dx > 0 ? "right" : "left"}` : "", dy ? `${Math.abs(dy)} px ${dy > 0 ? "down" : "up"}` : ""].filter(Boolean).join(" and ")} (from ${x},${y} to ${nx},${ny} in "${pic.label}")`);
    }
    if (Math.abs(n.w - w) > 2 || Math.abs(n.h - hh) > 2) said.push(`resized from ${w}×${hh} to ${n.w}×${n.h}`);
    if (h["data-name"] && n.label !== h["data-name"]) said.push(`renamed to "${n.label}"`);
    if (!said.length) continue;
    lines.push(`- "${h["data-name"] ?? n.label}" (${h["data-code"] ?? "no known code file"}): ${said.join("; ")}.`);
  }
  return lines.length ? ["Make the real interface match the board. Picked parts changed on the board (sizes are as laid on the board):", ...lines].join("\n") : "";
}

/** Whether this pick is on the open document already. */
const landed = (pick: Dissected) => !!pick.id && (useStudio.getState().nodes as readonly Part[]).some((n) => n.hooks?.["data-pick-id"] === pick.id);

/**
 * One pick lands one copy (🪞 TWIN, J 18 Nov: one pick of the flag key came in twice). A pick can reach the
 * board by two roads (straight away, or waiting in storage for its build to open, from the take itself and
 * from the top bar's landing on a build switch or a page load), so the landing itself refuses a pick that is
 * already there.
 */
function place(pick: Dissected, pic: Picture | null, flow: Picture | null = null): string[] {
  if (landed(pick)) return [];
  const ids = useStudio.getState().placeNodes(pickParts(pick, pic, flow));
  /* 🔍 FOCUS (J, 20 Nov): a picked piece opens on its own, zoomed to fit; a second joins the wheel. The board keeps them all, at their positions. */
  if (ids[0]) useFocus.getState().picked(ids[0]);
  return ids;
}

const onBuilder = () => /^\/builder(\/|$)/.test(window.location.pathname);

/** The Interface build picks go to: the open one, else the last one picks went to, else a new one. */
function targetBuild(): string {
  const open = activeProject();
  if (kindOf(open) === "interface" && open) return open.id;
  const b = useBuilds.getState();
  let last: string | null = null;
  try { last = localStorage.getItem(BUILD_KEY); } catch { /* none */ }
  if (last && kindOf(b.projects.find((p) => p.id === last)) === "interface") return last;
  return b.createKind("interface", "Picked from the Builder");
}

/** Lay a pick that waited for its build to open (a pick made away from the board, or before a build switch). */
export function landPending(): string[] {
  let p: Pending | null = null;
  try { p = JSON.parse(localStorage.getItem(PENDING_KEY) ?? "null") as Pending | null; } catch { /* none */ }
  if (!p || !onBuilder()) return [];
  const open = activeProject();
  if (!open || open.id !== p.build || kindOf(open) !== "interface") return [];
  try { localStorage.removeItem(PENDING_KEY); } catch { /* gone */ }
  return place(p.pick, p.pic, p.flow ?? null);
}

/**
 * Take `el`: its picture, its parts, its code; onto the open Interface
 * build's board, or the one picks went to last, or a new one.
 * Answers the ids laid, or none when it waits for a page change.
 */
let taking: Promise<{ ids: string[]; name: string; build: string; sections: number }> | null = null;

export function takePart(el: Element): Promise<{ ids: string[]; name: string; build: string; sections: number }> {
  /* One take at a time, whichever press or key started it. */
  if (taking) return taking.then((r) => ({ ...r, ids: [] }));
  taking = takeOnce(el).finally(() => { taking = null; });
  return taking;
}

/**
 * The pick's flow copy, kept only when it is true to the part: laid out at the part's own size, every inner
 * part must stand where it stands live (within 2 px). A copy that is not would stretch wrongly, and a pick
 * without one says so and scales as a picture.
 */
async function flowCopy(el: Element, pick: Dissected): Promise<Picture | null> {
  const shot = await flowSnapshot(el);
  if (!shot) return null;
  /* The file has no size of its own (it is laid out at whatever size it is drawn): the pick's size is said here. */
  const pic = { ...(await put(shot.blob, { alt: pick.name, name: pick.name })), w: shot.w, h: shot.h };
  const flow = await openFlow(pic);
  if (!flow) return null;
  const at = flow.boxes();
  const off = pick.sections.filter((s) => {
    const b = s.n != null ? at.get(s.n) : null;
    return !b || Math.abs(b.x - s.box.x) > 2.5 || Math.abs(b.y - s.box.y) > 2.5 || Math.abs(b.w - s.box.w) > 2.5 || Math.abs(b.h - s.box.h) > 2.5;
  });
  if (off.length) { console.info(`[stretch] "${pick.name}": the flow copy is ${off.length} of ${pick.sections.length} parts off (first: ${off[0]?.name}: live ${JSON.stringify(off[0]?.box)}, copy ${JSON.stringify(off[0]?.n != null ? at.get(off[0].n) : null)}); it scales as a picture.`); return null; }
  return { ...pic, seeThrough: true } as Picture;
}

async function takeOnce(el: Element): Promise<{ ids: string[]; name: string; build: string; sections: number }> {
  const idx = await loadHooks();
  /* 🎨 CHATLOOK (J, 29 Nov): what J cannot see in the piece (the chat panes under the coordinator's messages) is left
     out of every step below: the named parts, the picture, each part's own picture and the flow copy. Marked once,
     before any step hides parts of its own (`ownPictures` hides the parts to draw the piece's ground). */
  const covered = coveredUnder(el);
  covered.forEach((e) => e.setAttribute(COVERED, ""));
  try { return await takeMarked(el, idx); } finally { covered.forEach((e) => e.removeAttribute(COVERED)); }
}

async function takeMarked(el: Element, idx: HookIndex): Promise<{ ids: string[]; name: string; build: string; sections: number }> {
  const els: Element[] = [];
  const pick = dissect(el, idx, els);
  /* Each inner part numbered on the live page while the copies are made, so the copies carry the numbers. */
  els.forEach((e, i) => e.setAttribute("data-dissect-n", String(i)));
  let pic: Picture | null = null;
  let flow: Picture | null = null;
  try {
    flow = await flowCopy(el, pick);
  } catch { /* no flow copy: the pick is a picture, and scales */ }
  try {
    const shot = await snapshot(el);
    /* The picture is the part itself, its own corners and glow drawn in: on the board with no frame or floor of its own (as a
       cleared picture is drawn), so the copy looks as the part does, not as a framed photo of it (🪞 TWIN). */
    pic = { ...(await put(shot.blob, { alt: pick.name, name: pick.name })), seeThrough: true };
  } catch { /* the parts still come, over an empty frame */ }
  /* 🧲 DRAGIMG: each part's own pixels, and the piece without them (its own ground), so a part dragged takes its picture. */
  try {
    const own = await ownPictures(el, els, pick.name);
    if (own) {
      for (const sec of pick.sections) { const p = sec.n != null ? own.own.get(sec.n) : undefined; if (p) sec.pic = p; }
      if (!flow) pic = own.back;
    }
  } catch { /* the piece stays one picture, as before */ }
  els.forEach((e) => e.removeAttribute("data-dissect-n"));
  const build = targetBuild();
  try { localStorage.setItem(BUILD_KEY, build); } catch { /* fine */ }
  const open = activeProject();
  if (open?.id === build && onBuilder()) return { ids: place(pick, pic, flow), name: pick.name, build, sections: pick.sections.length };
  try { localStorage.setItem(PENDING_KEY, JSON.stringify({ build, at: Date.now(), pick, pic, flow } satisfies Pending)); } catch { /* storage full: nothing waits */ }
  if (open?.id !== build) await useBuilds.getState().open(build);
  if (!onBuilder()) { window.location.assign("/builder"); return { ids: [], name: pick.name, build, sections: pick.sections.length }; }
  return { ids: landPending(), name: pick.name, build, sections: pick.sections.length };
}
