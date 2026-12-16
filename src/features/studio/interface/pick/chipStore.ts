"use client";
/**
 * 🎯 CROSSCHIP (J, 11 Dec 2026 20:11: "i want my imported crosshair interfaces to show 1 to 1 in a smaller image preview that
 * shows the thumnail … hovering it as a preview chip should highlight where it exists in the builder"; 22:40: "let me resize
 * it, make sure its not bad quality and make sure we have optimized storage systems").
 *
 * What a part's chip (`[ui 3 Coord tasks]`) has behind it, kept in this browser:
 *   - its picture: one WebP at twice the part's size (sharp when it is opened or stretched), in the picture shelf
 *     (IndexedDB), never in localStorage; the prompt's small thumbnail is the same file, so nothing is stored twice;
 *   - where the part is in the Builder (a path to find it by), so a hover lights it up where it stands now;
 *   - the parts inside it and their places, so the picture editor can pick one up and move it;
 *   - what was moved in the editor, in words, for the chat that reads the prompt.
 * The newest KEEP chips are kept; an older one's picture is deleted with it.
 */
import { create } from "zustand";
import { readPicture, type LinePic } from "@/features/agents/park/park";
import { tokensIn } from "@/features/agents/panel/inlineTokens";
import { keepRef } from "@/features/agents/panel/mention/refs";
import { dropBlob, getBlob, putBlob } from "@/features/pasteup/store";
import type { PartBox } from "@/features/drawpad/sketch";
import { patchSpec, sourceOf, specText } from "@/features/pasteup/vector/patchSpec";

export interface ChipMeta {
  token: string;
  name: string;
  /** The code file and line that draws it ("" when none is known). */
  where: string;
  /** J's thumb or "remove it", said with the part. */
  said: string;
  /** A path to the part (or to what holds the area) on the page. */
  path: string;
  /** An area's place inside the element at `path`; absent when the chip is that whole element. */
  area?: { x: number; y: number; w: number; h: number };
  /** The part's own size on screen. */
  w: number; h: number;
  /** The parts in it, in the part's own screen pixels. */
  parts: PartBox[];
  /** What J moved, resized or removed on the picture. */
  moved: string;
  /** 🧩 UIEDITOR: the parts as they were when the chip was made (each with its id), for the patch spec. */
  before?: PartBox[];
  at: number;
}

const KEY = "polio.uichip.v1";
export const KEEP = 60;
const blobKey = (token: string) => `uichip:${token}`;

type State = { metas: Record<string, ChipMeta>; urls: Record<string, string>; pics: Record<string, LinePic>; failed: Record<string, true> };
const readMetas = (): Record<string, ChipMeta> => {
  if (typeof window === "undefined") return {};
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown; return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, ChipMeta>) : {}; } catch { return {}; }
};
export const useChips = create<State>(() => ({ metas: readMetas(), urls: {}, pics: {}, failed: {} }));

export const chipMeta = (token: string): ChipMeta | undefined => useChips.getState().metas[token];

/** The words the chat reads for the chip. */
export const chipWords = (m: Pick<ChipMeta, "name" | "token" | "where" | "said" | "moved"> & Partial<Pick<ChipMeta, "before" | "parts" | "w" | "h">>): string => [m.token.replace(/\u00a0/g, " ").endsWith(` ${m.name}]`) ? "" : `in full "${m.name}"`, m.where ? `drawn in ${m.where}` : "", m.said, m.moved, chipSpec(m)].filter(Boolean).join("; ");

/** 🧩 UIEDITOR: what J rearranged in the chip, as a patch spec (empty when nothing moved or the chip is older than ids). */
export function chipSpec(m: Partial<Pick<ChipMeta, "name" | "before" | "parts" | "w" | "h">>): string {
  type Idd = PartBox & { id?: string };
  const was = (m.before ?? []) as Idd[], now = (m.parts ?? []) as Idd[];
  if (!was.length || !was.every((p) => p.id)) return "";
  const spec = (p: Idd) => ({ id: p.id!, name: p.name, source: sourceOf(p.where, true), ...(p.where ? { where: p.where } : {}), x: p.x, y: p.y, w: p.w, h: p.h });
  return specText(patchSpec(`"${m.name ?? "the part"}"`, was.map(spec), now.filter((p) => p.id).map(spec), m.w && m.h ? { size: [Math.round(m.w), Math.round(m.h)] } : {}));
}

/** The newest `keep` chips, and the tokens of those that fall off. */
export function newest(metas: Record<string, ChipMeta>, keep = KEEP): { metas: Record<string, ChipMeta>; gone: string[] } {
  const all = Object.values(metas).sort((a, b) => b.at - a.at);
  return { metas: Object.fromEntries(all.slice(0, keep).map((m) => [m.token, m])), gone: all.slice(keep).map((m) => m.token) };
}

export function keepMeta(m: ChipMeta) {
  const { metas, gone } = newest({ ...useChips.getState().metas, [m.token]: m });
  useChips.setState({ metas });
  for (const t of gone) {
    const url = useChips.getState().urls[t];
    if (url) URL.revokeObjectURL(url);
    void dropBlob(blobKey(t));
  }
  if (gone.length) useChips.setState((s) => ({ urls: without(s.urls, gone), pics: without(s.pics, gone) }));
  try { localStorage.setItem(KEY, JSON.stringify(metas)); } catch { /* this visit only */ }
  keepRef(m.token, chipWords(m));
}
const without = <T,>(o: Record<string, T>, keys: readonly string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

/** Puts the chip's picture in: the thumbnail, the hover and the prompt's copy all follow it. */
export async function setChipPicture(token: string, blob: Blob, store = true): Promise<void> {
  if (store) await putBlob(blobKey(token), blob);
  const url = URL.createObjectURL(blob);
  const old = useChips.getState().urls[token];
  useChips.setState((s) => ({ urls: { ...s.urls, [token]: url }, failed: without(s.failed, [token]) as Record<string, true> }));
  if (old) window.setTimeout(() => URL.revokeObjectURL(old), 2000);
  const pic = await readPicture(blob);
  if (pic && useChips.getState().urls[token] === url) useChips.setState((s) => ({ pics: { ...s.pics, [token]: { ...pic, name: chipMeta(token)?.name ?? "a part" } } }));
}

export const chipBlob = (token: string) => getBlob(blobKey(token));

const loading = new Set<string>();
/** Brings a kept chip's picture back after a reload (once; a chip with no picture says so). */
export function wantPicture(token: string) {
  const s = useChips.getState();
  if (s.urls[token] || s.failed[token] || loading.has(token) || !s.metas[token]) return;
  loading.add(token);
  void chipBlob(token).then((b) => (b?.size ? setChipPicture(token, b, false) : undefined)).finally(() => loading.delete(token));
}
export const pictureFailed = (token: string) => useChips.setState((s) => ({ failed: { ...s.failed, [token]: true } }));

/** For a send: the pictures of the part chips in these words, in order, each once, on the line its chip is on. */
export function chipPicsIn(text: string): LinePic[] {
  const { pics } = useChips.getState();
  const out: LinePic[] = [];
  const had = new Set<string>();
  for (const t of tokensIn(text)) {
    const p = t.kind === "ui" && !had.has(t.raw) ? pics[t.raw] : undefined;
    if (!p) continue;
    had.add(t.raw);
    out.push({ ...p, line: text.slice(0, t.at).split("\n").length - 1 });
  }
  return out;
}
