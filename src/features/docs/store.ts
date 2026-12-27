"use client";
/**
 * 📄 DOCOPEN (J, 12 Dec 2026: "it should open it properly in the workspace in the doc or image editor we have which should be
 * typable and customizable the font of that interface as well for the documents, option to make it white on black or change the
 * colro of the bacckground and the font as an interface option"): the documents J opened, and how a document looks.
 *
 * What he types is his copy, kept in this browser; the file on the PC is never written. A document he changed is never
 * dropped from the list; one he only read keeps its name and is read again when opened.
 */
import { create } from "zustand";
import { restoreSmall, saveSmall } from "@/core/keepSmall";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { keptDocs, mergeDocs, type KeptDoc } from "./rules";

const KEY = "polio.docs", LOOK_KEY = "polio.docs.look";

/** `font`: a CSS stack, "" the plain typewriter letters. */
export interface DocLook { paper: string; ink: string; font: string; size: number }
export const PLAIN: DocLook = { paper: "#fbfaf6", ink: "#16141c", font: "", size: 13 };
export const MONO = "ui-monospace, Menlo, Consolas, monospace";
const HEX = /^#[0-9a-f]{6}$/i;

function readJson<T>(key: string): Partial<T> {
  if (typeof window === "undefined") return {};
  try { const v = JSON.parse(localStorage.getItem(key) ?? "{}") as unknown; return v && typeof v === "object" && !Array.isArray(v) ? (v as Partial<T>) : {}; } catch { return {}; }
}
function readLook(): DocLook {
  const v = readJson<DocLook>(LOOK_KEY);
  return {
    paper: typeof v.paper === "string" && HEX.test(v.paper) ? v.paper : PLAIN.paper, ink: typeof v.ink === "string" && HEX.test(v.ink) ? v.ink : PLAIN.ink,
    font: typeof v.font === "string" ? v.font : "", size: typeof v.size === "number" && v.size >= 10 && v.size <= 40 ? v.size : PLAIN.size,
  };
}
const readDocs = (): Record<string, KeptDoc> => Object.fromEntries(Object.entries(readJson<Record<string, KeptDoc>>(KEY)).filter(([, d]) => d && typeof d.file === "string" && typeof d.text === "string")) as Record<string, KeptDoc>;

/** `whole`: each document's words as the PC has them, this visit. */
export const useDocs = create<{ docs: Record<string, KeptDoc>; whole: Record<string, string>; look: DocLook }>(() => ({ docs: readDocs(), whole: {}, look: readLook() }));
/* The small store was full last time: the newer list is in the big one. */
restoreSmall(KEY, (text) => {
  try { const more = JSON.parse(text) as Record<string, KeptDoc>; useDocs.setState((s) => ({ docs: mergeDocs(s.docs, Object.fromEntries(Object.entries(more).filter(([, d]) => typeof d?.text === "string"))) })); } catch { /* not ours */ }
});

export function setDocLook(next: Partial<DocLook>) {
  const look = { ...useDocs.getState().look, ...next };
  useDocs.setState({ look });
  saveSmall(LOOK_KEY, JSON.stringify(look));
}
/* Typing is written once it rests, and at once when the page goes. */
let waiting: ReturnType<typeof setTimeout> | null = null;
/** What the browser holds, merged into this tab's list. */
function takeStored() {
  const was = useDocs.getState().docs, docs = keptDocs(mergeDocs(was, readDocs()));
  useDocs.setState({ docs });
  /* Put back to the file in another tab: the words here are the file's again. */
  for (const [id, d] of Object.entries(docs)) if (was[id]?.edited && !d.edited) fillIn(id);
}
/** A document that is not changed gets the file's words. */
function fillIn(id: string) {
  const put = (text: string | null) => useDocs.setState((s) => { const d = s.docs[id]; return text === null || !d || d.edited ? {} : { docs: { ...s.docs, [id]: { ...d, text } } }; });
  const { docs, whole } = useDocs.getState();
  if (whole[id] !== undefined) put(whole[id]); else if (docs[id]) void readWhole(docs[id]).then(put);
}
function write() {
  if (waiting) clearTimeout(waiting);
  waiting = null;
  /* Another tab may have saved since this one read the list: its edits are kept, not written over. */
  takeStored();
  /* A document only read keeps its name, not its words: they are read again. */
  saveSmall(KEY, JSON.stringify(Object.fromEntries(Object.entries(useDocs.getState().docs).map(([id, d]) => [id, d.edited ? d : { ...d, text: "" }]))));
}
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => { if (waiting) write(); });
  window.addEventListener("storage", (e) => { if (e.key === KEY && e.newValue) takeStored(); });
}
function keep(docs: Record<string, KeptDoc>) {
  useDocs.setState({ docs: keptDocs(docs) });
  if (waiting) clearTimeout(waiting);
  waiting = setTimeout(write, 300);
}

export interface DocRef { file: string; folder: string }
export const docId = (d: DocRef) => `${d.folder}|${d.file}`;

const READ_MS = 10_000;
const askedAt = new Map<string, number>();
/** The whole document from the PC; an older Helper, or none, leaves the first lines standing. Only a good read holds off the next one. */
export async function readWhole(d: DocRef): Promise<string | null> {
  const id = docId(d), was = useDocs.getState().whole[id], at = Date.now();
  if (at - (askedAt.get(id) ?? 0) < 5000) return was ?? null;
  askedAt.set(id, at);
  /* A slow read that fails late must not clear the stamp of a newer one. */
  const failed = () => { if (askedAt.get(id) === at) askedAt.delete(id); return was ?? null; };
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), READ_MS);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/doc?folder=${encodeURIComponent(d.folder)}&file=${encodeURIComponent(d.file)}`, { cache: "no-store", signal: stop.signal });
    const j = r.ok ? ((await r.json()) as { ok?: unknown; text?: unknown }) : null;
    if (j?.ok !== true || typeof j.text !== "string") return failed();
    const text = j.text;
    useDocs.setState((s) => ({ whole: { ...s.whole, [id]: text } }));
    return text;
  } catch { return failed(); } finally { clearTimeout(timer); }
}

/** Puts a document in the list (his copy stands if he changed it) and reads the rest of it. */
export function takeDoc(d: DocRef, firstLines = ""): string {
  /* The newest copy first, so opening an old one here does not make it the newest. */
  takeStored();
  const id = docId(d), s = useDocs.getState(), had = s.docs[id];
  keep({ ...s.docs, [id]: had?.edited ? { ...had, at: Date.now() } : { file: d.file, folder: d.folder, text: s.whole[id] ?? (firstLines || had?.text || ""), edited: false, at: Date.now(), ...(had?.back ? { back: had.back } : {}) } });
  void readWhole(d).then((text) => {
    const now = useDocs.getState().docs;
    if (text !== null && now[id] && !now[id].edited) keep({ ...now, [id]: { ...now[id], text } });
  });
  return id;
}
export function typeDoc(id: string, text: string) {
  const { docs } = useDocs.getState();
  if (docs[id]) keep({ ...docs, [id]: { ...docs[id], text, edited: true, at: Date.now() } });
}
/** His changes away: the document as the PC has it. With the file not read yet his words stay until it is, and nothing goes if it can't be. */
export function backToFile(id: string) {
  const { docs, whole } = useDocs.getState(), d = docs[id];
  if (!d) return;
  const text = whole[id];
  if (text === undefined) {
    void readWhole(d).then((read) => { if (read !== null && useDocs.getState().docs[id] === d) backToFile(id); });
    return;
  }
  keep({ ...docs, [id]: { ...d, text, edited: false, back: Date.now() } });
}
