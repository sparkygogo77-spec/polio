import * as React from "react";
import { insertAt, lineOfTag, numberPics, picTags, picToken, removeToken } from "../panel/inlineTokens";
import { asNote } from "../panel/notePress";
import { pressFor, readPicture, picSrc, type LinePic } from "./park";
import { LinePicture } from "../panel/LinePicture";
import { Chip } from "../panel/chips/Chip";
import { HELPER_ORIGIN } from "../context";
import { draftOf } from "./draftShape";

/**
 * 🖼 PROMPTPICS (J, 6 Dec 2026: "i should beable to input images in EVERY prompt box in the builder like in the cpanel
 * terminal line"): the C-Panel terminal line's pictures, for any other box. A picture pasted or dropped on the box goes
 * in at the caret as `[pic N]` (the send names it `[picture N]`, as the terminal line does), a small thumbnail row sits
 * under the box with a cross on each, and the send carries the pictures the way the terminal line does (`pressFor`).
 * Nothing about the box's size or look changes: `field` is three handlers, `row` is nothing until a picture is in.
 */

/** The most pictures one box carries: the Helper's own limit (`helper/server/ext.ts#PICS_MAX`; `tests/pics-limit.mjs` holds them equal). */
export const PICS_MAX = 32;

/** The press a box sends, with the pictures on it: no pictures, the body as it is; with some, the terminal line's press. */
export function pressWithPictures<T extends { kind?: string; target: string; text: string }>(body: T, pics: readonly LinePic[]): Record<string, unknown> {
  if (!pics.length) return body;
  const made = pressFor([{ id: "box", at: new Date().toISOString(), text: body.text, target: body.target, targetName: body.target, edits: [], pics: {}, pictures: [...pics] }], typeof window === "undefined" ? undefined : { w: window.innerWidth, h: window.innerHeight, page: window.location.pathname }).press;
  return body.kind === "note" ? asNote(made) : made;
}

/**
 * A press that already has its own marks (Mark up's strokes) takes the pictures as more rows after them, numbered on
 * from the marks, the way `pressFor` does for the terminal line; the note names each `[pic N]` as `[picture n]`.
 */
export function attachPictures(body: Record<string, unknown>, pics: readonly LinePic[]): Record<string, unknown> {
  if (!pics.length) return body;
  const edits = Array.isArray(body.edits) ? (body.edits as Record<string, unknown>[]) : [];
  const note = typeof body.note === "string" ? body.note : "";
  const inText = picTags(note);
  const number = new Map<number, number>();
  const rows = pics.map((p, i) => {
    const n = edits.length + i + 1;
    const placed = typeof p.tag === "number" && inText.has(p.tag);
    if (placed) number.set(p.tag!, n);
    return { n, kind: "area", words: `Picture J added to his words${placed ? `, set in his words where they say [picture ${n}]` : ""}`, targets: [], after: [], picture: { mime: p.mime, data: p.data } };
  });
  const summary = [typeof body.summary === "string" ? body.summary : "", ...rows.map((r) => `${r.n}. Picture J added.`)].filter(Boolean).join("\n");
  const order = Array.isArray(body.order) ? (body.order as number[]) : [];
  return { ...body, note: numberPics(note, number), edits: [...edits, ...rows], summary, order: [...order, ...rows.map((r) => r.n)] };
}

export interface PromptPictures {
  upload: (files: File[]) => Promise<void>;
  reading: boolean;
  pics: LinePic[];
  count: number;
  /** Spread on the box's textarea (or the element that holds it): paste and drop. */
  field: {
    onPaste: (e: React.ClipboardEvent<HTMLElement>) => void;
    onDragOver: (e: React.DragEvent<HTMLElement>) => void;
    onDrop: (e: React.DragEvent<HTMLElement>) => void;
  };
  /** The thumbnails, each with a cross; null with none. */
  row: React.ReactNode;
  /** The press for this box's words with its pictures. */
  /** For a press that carries its own marks already (Mark up): the same pictures as more rows. */
  attach: (body: Record<string, unknown>) => Record<string, unknown>;
  press: <T extends { kind?: string; target: string; text: string }>(body: T) => Record<string, unknown>;
  clear: () => void;
}

/**
 * 🖼 PROMPTPICS2 (J, 7 Dec: "prompts shouldnt delete on reload! they should save until sent or deleted"): a box's state
 * kept in this browser under its key; emptied (sent or deleted) it is forgotten. No key: this visit only.
 */
export const DRAFT_PREFIX = "polio.draft.";
export function useDraft<T = string>(key: string | null, empty: T = "" as T): [T, (next: T | ((was: T) => T)) => void] {
  const blank = React.useRef(empty).current;
  const read = (k: string | null): T => {
    if (!k || typeof window === "undefined") return blank;
    /* 🖱 RIGHTCRASH: only a draft of the box's own kind comes back (a number kept for a words box took the Builder down). */
    try { const v = localStorage.getItem(DRAFT_PREFIX + k); return v === null ? blank : draftOf(JSON.parse(v), blank); } catch { return blank; }
  };
  const [held, setHeld] = React.useState<{ key: string | null; v: T }>({ key: null, v: blank });
  const keyRef = React.useRef(key); keyRef.current = key;
  React.useLayoutEffect(() => { setHeld({ key, v: read(key) }); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = React.useCallback((next: T | ((was: T) => T)) => {
    const k = keyRef.current;
    setHeld((was) => {
      const v = draftOf(typeof next === "function" ? (next as (w: T) => T)(was.key === k ? was.v : read(k)) : next, blank);
      if (k) try {
        if (v === "" || v === null || (Array.isArray(v) && !v.length)) localStorage.removeItem(DRAFT_PREFIX + k);
        else localStorage.setItem(DRAFT_PREFIX + k, JSON.stringify(v));
      } catch { /* too full: kept for this visit */ }
      return { key: k, v };
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return [held.key === key ? held.v : blank, set];
}

/**
 * 🖼 PROMPTPICS3: paste and drop handlers for a box whose pictures live somewhere else than a draft (a 3D mark keeps its
 * own): `add` gets the image files and the text field they landed on.
 */
export function picturesField(add: (files: File[], el: HTMLTextAreaElement | HTMLInputElement | null) => void | Promise<void>): PromptPictures["field"] {
  const target = (e: { target: EventTarget }) => (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement ? e.target : null);
  return {
    onPaste: (e) => { const files = [...e.clipboardData.files]; if (files.some((f) => f.type.startsWith("image/"))) { e.preventDefault(); void add(files, target(e)); } },
    onDragOver: (e) => { if ([...e.dataTransfer.types].includes("Files")) e.preventDefault(); },
    onDrop: (e) => { const files = [...e.dataTransfer.files]; if (files.some((f) => f.type.startsWith("image/"))) { e.preventDefault(); e.stopPropagation(); void add(files, target(e)); } },
  };
}

/** 🖼 PROMPTPICS3: the small previews (bigger on hover), each with a cross, for pictures held anywhere. */
export function PictureRow({ pics, onDrop, attrs }: { pics: readonly { tag: number; mime: string; data: string }[]; onDrop: (tag: number) => void; attrs?: Record<string, string> }) {
  if (!pics.length) return null;
  return (
    <span data-prompt-pics={pics.length} {...attrs} className="flex flex-wrap items-center gap-1">
      {pics.map((p, i) => (
        <span key={p.tag} data-prompt-pic={p.tag} title={`Picture ${i + 1} (${picToken(p.tag)}): it goes with the words`} style={{ position: "relative", display: "inline-block", lineHeight: 0 }}>
          <Chip kind="pic" tall><LinePicture src={picSrc(p)} n={i + 1} edge="transparent" onDelete={() => onDrop(p.tag)} /><span>{i + 1}</span></Chip>
        </span>
      ))}
    </span>
  );
}

/** 🖼 PROMPTPICS3: the pictures alone, the way a Helper door takes them ({mime, data} in base64). */
export const picturesBody = (pics: readonly LinePic[]) => pics.map((p) => ({ mime: p.mime, data: p.data }));

/**
 * 🖼 PROMPTPICS3: a line whose words go their own way (a question's answer, a line copied to a chat) sends its pictures
 * after them, as a note press with the same words to `target` (the chat). "" when sent or there are none; else what
 * went wrong (the words already went, so the pictures stay on the line to send again).
 */
export async function sendPicturesAfter(pp: Pick<PromptPictures, "count" | "press" | "clear">, target: string, text: string): Promise<string> {
  if (!pp.count) return "";
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(pp.press({ kind: "note", target, text })), cache: "no-store" });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (r.ok && j?.ok) { pp.clear(); return ""; }
    return `Your words went; the pictures did not (${j?.error ?? `the Helper answered ${r.status}`}).`;
  } catch {
    return "Your words went; the pictures did not: the Helper on your PC is not answering.";
  }
}

export function usePromptPictures(text: string, setText: (v: string) => void, key: string | null = null): PromptPictures {
  const [pics, setPics] = useDraft<LinePic[]>(key ? `${key}:pics` : null, []);
  const next = React.useRef(0);
  const live = React.useRef({ text, pics });
  live.current = { text, pics };
  /* A picture is read in its own time: by then the box may be gone, or be holding another draft. */
  const keyRef = React.useRef(key); keyRef.current = key;
  const aliveRef = React.useRef(true);
  React.useLayoutEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; }; }, []);

  const [reading, setReading] = React.useState(0);
  const add = async (files: File[], el: HTMLTextAreaElement | HTMLInputElement | null) => {
    setReading(n => n + 1);
    try { await insert(files, el); } finally { if (aliveRef.current) setReading(n => n - 1); }
  };
  const insert = async (files: File[], el: HTMLTextAreaElement | HTMLInputElement | null) => {
    const startKey = keyRef.current;
    const got: LinePic[] = [];
    next.current = Math.max(next.current, ...live.current.pics.map((p) => p.tag ?? 0));
    for (const f of files) {
      if (!f.type.startsWith("image/")) continue;
      const p = await readPicture(f);
      if (!aliveRef.current || startKey !== keyRef.current) return;
      if (p && live.current.pics.length + got.length < PICS_MAX) got.push({ ...p, tag: ++next.current, line: 0 });
    }
    if (!got.length) return;
    let at = { text: live.current.text, caret: typeof el?.selectionStart === "number" ? el.selectionStart : live.current.text.length };
    for (const p of got) at = insertAt(at.text, at.caret, picToken(p.tag!));
    for (const p of got) p.line = lineOfTag(at.text, p.tag!) ?? 0;
    setPics((was) => [...was, ...got]);
    setText(at.text);
    if (el) requestAnimationFrame(() => { if (!el.isConnected) return; try { el.setSelectionRange(at.caret, at.caret); } catch { /* not a text field */ } });
  };

  const target = (e: { target: EventTarget }) => (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement ? e.target : null);
  const field: PromptPictures["field"] = {
    onPaste: (e) => { const files = [...e.clipboardData.files]; if (files.some((f) => f.type.startsWith("image/"))) { e.preventDefault(); void add(files, target(e)); } },
    onDragOver: (e) => { if ([...e.dataTransfer.types].includes("Files")) e.preventDefault(); },
    onDrop: (e) => { const files = [...e.dataTransfer.files]; if (files.some((f) => f.type.startsWith("image/"))) { e.preventDefault(); e.stopPropagation(); void add(files, target(e)); } },
  };

  const drop = (tag: number) => {
    setPics((was) => was.filter((p) => p.tag !== tag));
    setText(removeToken(live.current.text, picToken(tag)));
  };
  const row = pics.length ? (
    <span data-prompt-pics={pics.length} className="flex flex-wrap items-center gap-1" style={{ marginTop: 3 }}>
      {pics.map((p, i) => (
        <span key={p.tag} data-prompt-pic={p.tag} title={`Picture ${i + 1} (${picToken(p.tag!)}): it goes with the words`} style={{ position: "relative", display: "inline-block", lineHeight: 0 }}>
          <Chip kind="pic" tall><LinePicture src={picSrc(p)} n={i + 1} edge="transparent" onDelete={() => drop(p.tag!)} /><span>{i + 1}</span></Chip>
        </span>
      ))}
    </span>
  ) : null;

  return { upload: files => add(files, null), reading: reading > 0, pics, count: pics.length, field, row, press: (body) => pressWithPictures(body, live.current.pics), attach: (body) => attachPictures(body, live.current.pics), clear: () => setPics([]) };
}
