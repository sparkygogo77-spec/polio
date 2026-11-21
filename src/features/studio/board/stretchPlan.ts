"use client";
/**
 * WHAT A RESIZE TAKES WITH IT, DECIDED AS THE HAND GOES DOWN (📐 STRETCH,
 * J 20 Nov 2026). One of three ways, the truest the part allows:
 *
 *   flow     a picked panel piece that kept a copy of its own layout
 *            (`interface/pick/reflow.ts`): the copy is laid out again at the
 *            size under the hand, shown live over the picture, and every
 *            named part goes where its element went. The hand on an inner
 *            part's edge sizes that element, and the rest makes room.
 *   rules    a box that holds other parts (a site's section, a card, a
 *            row): each goes where the page's layout would put it
 *            (`stretch.ts`).
 *   picture  a picture has no layout: what is laid on it keeps its share,
 *            and the board says "picture: scales".
 *
 * Read by `pressRead.ts#resizeDrag`; `DesktopCanvas` asks `follow` on every
 * move of the hand and `done` on release.
 */
import type { Picture } from "../pictures/pictures";
import { flowNow, keepFlow, openFlow, type Flow } from "../interface/pick/reflow";
import { useStudio, type StudioNode } from "./store";
import type { StudioState } from "./store/state";
import { scaled, stretcher, type Box, type StretchPart } from "./stretch";
import { boardElements, drawnOnBoard, tidyToWords } from "../textFit";

type Part = StudioNode & { hooks?: Record<string, string> | null; flow?: Picture | null; maxw?: number | null };

export interface StretchPlan {
  how: "flow" | "rules" | "picture";
  /** The parts carried, and where each stood. */
  riders: string[];
  origin: Record<string, Box>;
  /** Every carried part's box (and the held part's own, where the layout decides it) with the held part at `to`. */
  follow(to: Box, handle: string): Record<string, Box>;
  /** The hand let go. */
  done(): void;
}

const boxOf = (n: Box): Box => ({ x: n.x, y: n.y, w: n.w, h: n.h });
const partEl = (id: string) => document.querySelector(`[data-node-id="${CSS.escape(id)}"]`) as HTMLElement | null;

/** A pick's parts: the picture part (`data-pick-key`) and the named parts laid on it (`data-in`). */
function pickOf(nodes: readonly Part[], n: Part): { shot: Part; secs: Part[] } | null {
  const key = n.hooks?.["data-pick-key"] ?? n.hooks?.["data-in"];
  if (!key) return null;
  const shot = n.hooks?.["data-pick-key"] ? n : nodes.find((m) => m.hooks?.["data-pick-key"] === key);
  if (!shot) return null;
  return { shot, secs: nodes.filter((m) => m.hooks?.["data-in"] === key && !m.locked) };
}

/** Open a selected pick's flow copy ahead of the drag, which cannot wait for a file. */
export function readyStretch(st: Pick<StudioState, "nodes" | "selection">): void {
  if (st.selection.length !== 1) return;
  const nodes = st.nodes as readonly Part[];
  const n = nodes.find((m) => m.id === st.selection[0]);
  const pick = n ? pickOf(nodes, n) : null;
  if (pick?.shot.flow) void openFlow(pick.shot.flow);
}

/** The picked piece the selection is exactly (its picture and every part laid on it), when it has a flow copy; else null. */
export function wholePick(st: Pick<StudioState, "nodes" | "selection">): StudioNode | null {
  const nodes = st.nodes as readonly Part[];
  const picked = new Set(st.selection);
  const shot = nodes.find((m) => picked.has(m.id) && m.hooks?.["data-pick-key"] && m.flow && !m.locked);
  if (!shot) return null;
  const mine = new Set([shot.id, ...nodes.filter((m) => m.hooks?.["data-in"] === shot.hooks!["data-pick-key"]).map((m) => m.id)]);
  return picked.size > 1 && picked.size === mine.size && [...picked].every((id) => mine.has(id)) ? shot : null;
}

function flowPlan(shot: Part, secs: Part[], n: Part): StretchPlan {
  const pic = shot.flow!;
  const numbered = secs.filter((s) => s.hooks?.["data-flow-n"] != null);
  const origin: Record<string, Box> = { [shot.id]: boxOf(shot) };
  for (const s of numbered) origin[s.id] = boxOf(s);
  const o = origin[shot.id]!;
  const inner = n.id === shot.id ? null : n.hooks?.["data-flow-n"] ?? null;
  let flow: Flow | null = null;
  /* How far each named part stands from its element (he may have moved one on purpose): kept through the stretch. */
  let off: Map<string, Box> | null = null;
  let last: Box = o;
  const start = (): boolean => {
    if (flow) return true;
    flow = flowNow(pic);
    if (!flow) { void openFlow(pic); return false; }
    const over = partEl(shot.id);
    flow.size(o.w, o.h);
    flow.show(over);
    flow.mark();
    over?.setAttribute("data-stretching", "");
    const at = flow.boxes();
    off = new Map(numbered.map((s) => {
      const b = at.get(s.hooks!["data-flow-n"]!), was = origin[s.id]!;
      return [s.id, b ? { x: was.x - (o.x + b.x), y: was.y - (o.y + b.y), w: was.w - b.w, h: was.h - b.h } : { x: 0, y: 0, w: 0, h: 0 }];
    }));
    return true;
  };
  return {
    how: "flow", riders: numbered.filter((s) => s.id !== n.id).map((s) => s.id).concat(inner !== null ? [shot.id] : []), origin,
    follow(to, handle) {
      const out: Record<string, Box> = {};
      if (!start() || !flow || !off) {
        /* The copy is still opening (a few ms): as a picture until it is. */
        if (inner === null) for (const s of numbered) out[s.id] = scaled(o, to, origin[s.id]!);
        return out;
      }
      let box: Box = o;
      if (inner === null) {
        flow.size(to.w, to.h);
        /* A part as tall as its contents, pulled by a side: its height is theirs at the new width (words wrap, it grows). */
        const tall = flow.hugs && (handle === "e" || handle === "w") ? Math.round(flow.natural()) : to.h;
        if (tall !== to.h) flow.size(to.w, tall);
        box = { ...to, h: tall };
        out[shot.id] = box;
      } else {
        const mine = off.get(n.id)!;
        flow.back(); flow.mark();
        flow.hold(inner, /[ew]/.test(handle) ? to.w - mine.w : null, /[ns]/.test(handle) ? to.h - mine.h : null);
        const tall = flow.hugs ? Math.round(flow.natural()) : o.h;
        flow.size(o.w, tall);
        box = { ...o, h: tall };
        out[shot.id] = box;
      }
      last = box;
      const at = flow.boxes();
      for (const s of numbered) {
        const b = at.get(s.hooks!["data-flow-n"]!), d = off.get(s.id)!;
        if (b) out[s.id] = { x: Math.round(box.x + b.x + d.x), y: Math.round(box.y + b.y + d.y), w: Math.max(1, Math.round(b.w + d.w)), h: Math.max(1, Math.round(b.h + d.h)) };
      }
      return out;
    },
    done() {
      const f = flow;
      if (!f) return;
      const over = partEl(shot.id);
      void (async () => {
        try {
          const kept = await keepFlow(pic, f, last.w, last.h, shot.label);
          const next = { ...kept, seeThrough: true } as Picture;
          /* The pick's picture is the copy as it stands now. Part of the resize's own step: no checkpoint of its own. */
          useStudio.setState({ nodes: useStudio.getState().nodes.map((m) => (m.id === shot.id ? ({ ...m, picture: next, flow: next } as StudioNode) : m)) });
          /* The live copy stays over the part until the new picture has drawn under it. */
          await new Promise((r) => setTimeout(r, 250));
        } catch { /* storage refused: the live copy is put away, and the picture is the old one, scaled */ }
        over?.removeAttribute("data-stretching");
        f.show(null);
      })();
    },
  };
}

const asStretch = (m: Part): StretchPart => ({
  id: m.id, x: m.x, y: m.y, w: m.w, h: m.h, selector: m.from?.selector ?? null, position: m.from?.position ?? null,
  layout: (m.layout ?? null) as StretchPart["layout"], pad: (m.pad ?? null) as StretchPart["pad"],
  edge: typeof m.edge === "number" ? m.edge : (m.edge as { width?: number } | null | undefined)?.width ?? null, maxw: m.maxw ?? null,
});

/**
 * What a resize of `n` takes with it, or null when it holds nothing.
 * `taken`: parts the resize carries already (a component's layers, a frame's states), left to those rules.
 */
export function stretchPlan(st: StudioState, n: StudioNode, taken: readonly string[]): StretchPlan | null {
  const nodes = st.nodes as readonly Part[];
  const me = n as Part;
  const pick = pickOf(nodes, me);
  if (pick?.shot.flow && (me.id === pick.shot.id || me.hooks?.["data-flow-n"] != null)) return flowPlan(pick.shot, pick.secs, me);
  const skip = new Set(taken);
  const o = boxOf(n);
  if (n.featureId === "picture" || me.picture) {
    /* A picture, and what is laid on it: a pick's named parts, a screen's sections. */
    const on = (pick && me.id === pick.shot.id ? pick.secs : nodes.filter((m) => m.pageId === n.pageId && m.id !== n.id && !m.locked && m.hooks?.["data-iface-section"] && m.x >= n.x - 1 && m.y >= n.y - 1 && m.x + m.w <= n.x + n.w + 1 && m.y + m.h <= n.y + n.h + 1))
      .filter((m) => !skip.has(m.id));
    const origin: Record<string, Box> = {};
    for (const m of on) origin[m.id] = boxOf(m);
    return {
      how: "picture", riders: on.map((m) => m.id), origin,
      follow: (to) => Object.fromEntries(on.map((m) => [m.id, scaled(o, to, origin[m.id]!)])),
      done: () => {},
    };
  }
  /* A part of a pick with no flow copy is a box over a picture: it holds nothing. */
  if (pick) return null;
  const same = (m: Part) => (m.state?.group ?? null) === (n.state?.group ?? null) && (m.state?.option ?? null) === (n.state?.option ?? null);
  const all = nodes.filter((m) => m.pageId === n.pageId && m.id !== n.id && !m.locked && !skip.has(m.id) && same(m)).map(asStretch);
  const go = stretcher(asStretch(me), all);
  const first = go(o);
  if (!first.size) return null;
  const origin: Record<string, Box> = {};
  for (const m of nodes) if (first.has(m.id)) origin[m.id] = boxOf(m);
  const ids = [n.id, ...first.keys()];
  return {
    how: "rules", riders: [...first.keys()], origin,
    follow: (to) => Object.fromEntries(go(to)),
    /*
     * Words in a narrower box wrap onto more lines: each box is read back as the board drew it, grown to its
     * words, and what is under it moved down (the board's own tidy, `textFit.ts`). Written quietly, so it is
     * part of the resize's one undo step.
     */
    done: () => {
      let byId: Map<string, StudioNode> | null = null;
      let onBoard: Map<string, Element> | null = null;
      void tidyToWords(ids, (id) => {
        byId ??= new Map(useStudio.getState().nodes.map((x) => [x.id, x]));
        onBoard ??= boardElements();
        const m = byId.get(id);
        return m ? drawnOnBoard(m as Parameters<typeof drawnOnBoard>[0], onBoard) : null;
      }, (f) => useStudio.getState().settleToWords(f));
    },
  };
}

/* A picked part's copy is opened as it is selected: the handles show only then, so the drag finds it open. */
if (typeof window !== "undefined") {
  setTimeout(() => {
    let was: readonly string[] | null = null;
    useStudio.subscribe((s) => { if (s.selection !== was) { was = s.selection; readyStretch(s); } });
  }, 0);
}
