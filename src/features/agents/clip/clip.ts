"use client";
/**
 * 📎 CLIP: WHATEVER J CLICKS ON THE BOARD, AS ITS EXACT PICTURE, READY FOR HIS PROMPT (J, 20 Nov 2026: "when i click
 * an image like this I want the correlated exact image to show up just above my coordinator terminal at the bottom
 * with a check mark option to include it in my prompt in the one click, whatever i click or select should popup here
 * so long as there is space but it can cover a chat if theres that many").
 *
 * Every part picked on the board (a click, a shift-click, a lasso: one pick per part) becomes a pick: its name and
 * size as the board's own chip prints them, and a picture of exactly that part as it is drawn (`shootBoard`, the
 * board's real pixels). `ClipStrip` shows them above the coordinator's message box; a ticked pick rides with the
 * next message as the same attachment a pasted picture makes (🅿️ PARK). Kept while the page is open only: a pick is
 * of the board as it was.
 */
import { create } from "zustand";
import type { Pic } from "@/features/markup/kept";
import { boardFrame, toPage } from "@/features/markup/register";
import { useStudio } from "@/features/studio/board/store";
import { partName } from "@/features/studio/partNames";
import { shootBoard } from "../shot";

/** A pasted picture, or a pick: a pick says what it is of, so the chat is told. */
export type NamedPic = Pic & { name?: string };

export interface ClipPick {
  /** The part's id on the board: picking it again brings it to the front and draws it again. */
  id: string;
  name: string;
  /** Its size in the page's own units. */
  w: number;
  h: number;
  pic: Pic | null;
  state: "drawing" | "ready" | "failed";
  ticked: boolean;
  /** What the picture could not draw (`shootBoard`'s own words). */
  missing: string[];
}

export const CLIP = {
  /** How many thumbnails the strip shows before "+N". */
  shown: 8,
  /** How many picks are held at all; the oldest unticked ones go first. */
  kept: 24,
  /** The long side of a pick's picture: a small part is never blown up. */
  side: 800,
} as const;

type State = { picks: ClipPick[] };
export const useClip = create<State>(() => ({ picks: [] }));

export const titleOf = (p: Pick<ClipPick, "name" | "w" | "h">) => `${p.name} ${p.w}×${p.h}`;
const patch = (id: string, with_: Partial<ClipPick>) => useClip.setState((s) => ({ picks: s.picks.map((p) => (p.id === id ? { ...p, ...with_ } : p)) }));

export const tickClip = (id: string) => useClip.setState((s) => ({ picks: s.picks.map((p) => (p.id === id && p.pic ? { ...p, ticked: !p.ticked } : p)) }));
export const dropClip = (id: string) => useClip.setState((s) => ({ picks: s.picks.filter((p) => p.id !== id) }));
export const clearClip = () => useClip.setState({ picks: [] });
/** Every pick but `id` let go (the others went into a prompt line that was folded). */
export const keepOnlyClip = (ids: readonly string[]) => useClip.setState((s) => ({ picks: s.picks.filter((p) => ids.includes(p.id)) }));
/** After a send or a park: the ticked pictures went with it. */
export const untickClip = () => useClip.setState((s) => (s.picks.some((p) => p.ticked) ? { picks: s.picks.map((p) => (p.ticked ? { ...p, ticked: false } : p)) } : s));
/** The ticked picks as attachments, in the strip's order. */
export const tickedOf = (picks: readonly ClipPick[]): NamedPic[] => picks.filter((p) => p.ticked && p.pic).map((p) => ({ ...p.pic!, name: titleOf(p) }));

const elOf = (id: string) => document.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(id)}"], [data-shape-id="${CSS.escape(id)}"]`);

/* One picture at a time: a copy of a big part is heavy, and a lasso asks for many at once. */
let chain: Promise<void> = Promise.resolve();
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

async function draw(id: string) {
  if (!useClip.getState().picks.some((p) => p.id === id && p.state === "drawing")) return;
  /* A beat, so the part is on the page as picked before it is measured. */
  await wait(60);
  const el = elOf(id);
  const f = boardFrame();
  const r = el?.getBoundingClientRect();
  const page = r && f ? toPage({ x: r.left, y: r.top, w: r.width, h: r.height }, f) : undefined;
  if (!page || page.w < 1 || page.h < 1) { patch(id, { state: "failed", missing: ["the part is not drawn on the board"] }); return; }
  try {
    const shot = await shootBoard({ x: Math.round(page.x), y: Math.round(page.y), w: Math.max(1, Math.round(page.w)), h: Math.max(1, Math.round(page.h)) }, CLIP.side);
    patch(id, { state: "ready", pic: { mime: shot.mime, data: shot.data }, missing: shot.missing });
  } catch {
    patch(id, { state: "failed", missing: ["the part could not be drawn"] });
  }
}

/** The parts just picked, newest first in the strip, each drawn in turn. */
/* 🖍️ PICKMARK 2 (J, 26 Nov: "it should be checked for it on one press, no menu"): a pick is ticked into the next
   message as it is made; a press on its chip takes it off again. So the ticked picks are the pictures J chose to keep. */
export function addClips(ids: readonly string[]) {
  /* A whole piece landing on the board picks all its parts at once: that is not a click of J's. */
  if (ids.length > 4) return;
  const st = useStudio.getState();
  const fresh: ClipPick[] = [];
  for (const id of ids) {
    const el = elOf(id);
    if (!el) continue;
    const n = st.nodes.find((x) => x.id === id);
    const r = el.getBoundingClientRect();
    const box = toPage({ x: r.left, y: r.top, w: r.width, h: r.height }) ?? { w: r.width, h: r.height };
    const was = useClip.getState().picks.find((p) => p.id === id);
    fresh.push({ id, name: n ? partName(n, st.nodes) : "Drawing", w: Math.round(n?.w ?? box.w), h: Math.round(n?.h ?? box.h), pic: was?.pic ?? null, state: "drawing", ticked: true, missing: [] });
  }
  if (!fresh.length) return;
  const got = new Set(fresh.map((p) => p.id));
  useClip.setState((s) => {
    /* 🖍️ PICKMARK (J, 26 Nov: "this little image box should only be for the latest click of mine, so i dont have to
       let go of all of them"): the newest pick takes the place of the ones before it. Only a pick J ticked to go
       with his next message stays, as that was his own press. */
    const latest = fresh[fresh.length - 1]!;
    const all = [latest, ...fresh.slice(0, -1).filter((p) => p.ticked), ...s.picks.filter((p) => !got.has(p.id) && p.ticked)];
    /* Past what is kept, the oldest unticked picks go. */
    let over = all.length - CLIP.kept;
    for (let i = all.length - 1; i >= 0 && over > 0; i--) if (!all[i]!.ticked && !got.has(all[i]!.id)) { all.splice(i, 1); over--; }
    return { picks: all };
  });
  for (const p of useClip.getState().picks.filter((x) => got.has(x.id))) chain = chain.then(() => draw(p.id));
}

let watchers = 0;
let stop: (() => void) | null = null;
/** Watch the board's selection while a strip is on screen: every part newly picked becomes a pick. */
export function watchClip(): () => void {
  if (++watchers === 1) {
    stop = useStudio.subscribe((s, old) => {
      if (s.selection === old.selection) return;
      const added = s.selection.filter((id) => !old.selection.includes(id));
      if (added.length) addClips(added);
      /* 🖍️ PICKMARK: a click on one part of several already picked (a card just landed has all its parts picked) is J's latest click too. */
      else if (s.selection.length === 1 && old.selection.length > 1) addClips(s.selection);
    });
  }
  return () => { if (--watchers === 0) { stop?.(); stop = null; } };
}
