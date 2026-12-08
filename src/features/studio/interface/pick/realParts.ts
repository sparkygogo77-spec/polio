"use client";
/**
 * 🖍️ PICKMARK 2: THE PARTS OF A PICKED PIECE ARE THE REAL THING, NOT BOXES OVER A PICTURE (J, 26 Nov 2026: "I should
 * be able to edit the actual interface by dragging every component around in a way that the builder immediately
 * registers the changes … and im not dragging a bunch of invisible boxes around over a picture").
 *
 * A picked piece keeps a copy of itself that is still real elements (`reflow.ts`), and each named part on the board
 * knows which element it is (`data-flow-n`). Here the copy is dressed as the board stands:
 *   · a part J dragged: its element moves by as much (and what is inside it with it);
 *   · a part J deleted: its element is gone from the piece;
 *   · a part whose words J changed (`data-text`, double-click it): the words, marked "edited" until they are sent;
 *   · a part J coloured with the site's own colour tools (`colour`): its element takes the colours.
 * The dressed copy is written out as the piece's picture (as a stretch does), so it is saved with the board and is
 * there after a reload. Resizing a part was real already (`board/stretchPlan.ts`).
 *
 * A piece is touched only when what it should wear changed (`data-dress`), and a part J deleted before this existed
 * is not taken out of his picture (`data-real`: the parts that were there when the piece was first seen here).
 */
import { useStudio, type StudioNode } from "@/features/studio/board/store";
import type { Picture } from "@/features/studio/pictures/pictures";
import { useKept } from "@/features/markup/kept";
import { flowNow, keepFlow, openFlow, type Dress, type Flow } from "./reflow";
import { stagePartLook, type PartLook } from "@/features/agents/panel/partLook";
import { wordsCss, wordsLook, type Words } from "@/features/agents/panel/wordsLook";
import { FAMILY } from "@/features/studio/shelf/parts/theme";

type Part = StudioNode & { hooks?: Record<string, string> | null; flow?: Picture; picture?: Picture; own?: Picture };

/** How far a part may stand from its element before it is taken as moved (the pick's own check allows 2.5). */
const SLACK = 3;
const HEX = /^(#[0-9a-f]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\)|oklch\([^)]+\)|oklab\([^)]+\))$/i;

/** A part's own colours (the site's six roles, `look/lookparts/colour.ts`) as the element's CSS. A role that only names another role has no colour here. */
export function colourCss(colour: Record<string, string> | null | undefined): Record<string, string> {
  const c = colour ?? {};
  const pick = (...keys: string[]) => keys.map((k) => c[k]).find((v) => typeof v === "string" && HEX.test(v.trim()));
  const out: Record<string, string> = {};
  const bg = pick("bg", "surface"), ink = pick("text", "muted"), edge = pick("accent", "highlight");
  if (bg) { out["background-color"] = bg; out["background-image"] = "none"; }
  if (ink) { out.color = ink; out["-webkit-text-fill-color"] = ink; }
  if (edge) { out["border-color"] = edge; out["outline-color"] = edge; }
  return out;
}

/**
 * 🖥 CPANEL7 (J, 7 Dec: "i need my hue settings right click menu on interfaces to properly work … insta updatable for
 * anything really"): a part that is a live C-Panel part (it carries `data-part-look`) is recoloured on its WORDS, never
 * as a box behind them: the colour J gave it (its words' colour, else its fill's) and its font go to the live part by
 * name (`setPartLook`), at once, kept after a reload (`wordsLook.ts` says what the colour and font mean).
 */
/*
 * 🎨 HUEFONT (J, 7 Dec 06:00: "...which it only should once i confirm changes after seeing it in the interface"): the
 * look is STAGED for the live part (`stagePartLook`), shown at once on the board's copy (`dressPick`), and reaches the
 * live part only on Confirm (the bar `fontboard/ConfirmBar.tsx` shows while anything waits).
 */
const wornLook = new Map<string, string>();
const has = (l: Words) => Object.keys(l).length > 0;
/** The board's words look of a part, family names read as their stacks. */
export const boardWords = (s: Part): Words => wordsLook(s as { colour?: unknown; font?: unknown; text?: unknown }, FAMILY);
/** Stage every named part's look for the live part it is a copy of; one a hand took the look off waits to go back to its own. */
export function applyPartLooks(secs: readonly Part[], flow: Flow): void {
  const by = new Map<string, Words>();
  for (const s of secs) {
    const n = s.hooks?.["data-flow-n"];
    const name = n == null ? null : flow.look(n);
    if (!name) continue;
    const l = boardWords(s);
    if (has(l) || !by.has(name)) by.set(name, l);
  }
  for (const [name, l] of by) {
    const sig = JSON.stringify(l);
    if (has(l)) {
      if (wornLook.get(name) !== sig) { wornLook.set(name, sig); stagePartLook(name, l as PartLook); }
    } else if (wornLook.has(name)) { wornLook.delete(name); stagePartLook(name, null); }
  }
}

const busy = new Set<string>();
let again = false;

async function dressPick(shot: Part, secs: Part[]): Promise<void> {
  const pic = shot.flow;
  if (!pic || busy.has(shot.id)) { if (pic) again = true; return; }
  const flow = flowNow(pic) ?? (await openFlow(pic));
  if (!flow) return;
  const byN = new Map(secs.filter((s) => s.hooks?.["data-flow-n"] != null).map((s) => [s.hooks!["data-flow-n"]!, s]));
  applyPartLooks(secs, flow);
  /* The parts that were here when the piece was first seen: only those can be missed. */
  const known = shot.hooks?.["data-real"] != null ? shot.hooks["data-real"].split(" ").filter(Boolean) : null;
  flow.size(shot.w, shot.h);
  flow.undress();
  const at = flow.boxes();
  const moved = new Map<string, { dx: number; dy: number }>();
  for (const [n, s] of byN) {
    const b = at.get(n);
    if (!b) continue;
    const dx = Math.round(s.x - shot.x - b.x), dy = Math.round(s.y - shot.y - b.y);
    if (Math.abs(dx) > SLACK || Math.abs(dy) > SLACK) moved.set(n, { dx, dy });
  }
  const by = new Map<string, Dress>();
  /*
   * 🧲 DRAGIMG (J, 28 Nov: "it gives me a new box and everything doesnt move its a still picture"): a part that left
   * its place and has its own pixels (`ownPictures.ts`) draws them itself, wherever it went (past the piece's edge
   * too, where the piece's picture cannot reach); the piece leaves its element out and shows its own ground there.
   * One worded anew or coloured stays drawn by the piece, which shows those.
   */
  const carried = new Set<string>();
  for (const n of moved.keys()) {
    const s = byN.get(n);
    if (s?.own && s.hooks?.["data-text"] == null && !Object.keys(colourCss(s.colour as Record<string, string> | null)).length) carried.add(n);
  }
  const inside = flow.inside();
  for (const n of at.keys()) {
    const s = byN.get(n);
    if (!s) { if (known?.includes(n)) by.set(n, { gone: true }); continue; }
    if (carried.has(n)) { by.set(n, { gone: true }); continue; }
    const d: Dress = {};
    /* What holds it moved it already: only the rest is its own. */
    const own = moved.get(n);
    let px = 0, py = 0;
    for (const up of inside.get(n) ?? []) { const m = moved.get(up); if (m && !carried.has(up)) { px += m.dx; py += m.dy; } }
    const dx = (own?.dx ?? 0) - px, dy = (own?.dy ?? 0) - py;
    if (own || px || py) { if (dx || dy) { d.dx = dx; d.dy = dy; } }
    const text = s.hooks?.["data-text"];
    if (text != null && flow.words(n) != null) { d.text = text; d.edited = s.hooks?.["data-text-sent"] !== text; }
    let css = colourCss(s.colour as Record<string, string> | null);
    const live = !!flow.look(n);
    /* A live C-Panel part wears its colour on its words only: no fill behind them. */
    if (live) css = Object.fromEntries(Object.entries(css).filter(([k]) => k === "color" || k === "-webkit-text-fill-color"));
    if (Object.keys(css).length) d.css = css;
    /* 🎨 HUEFONT: colour, font, weight, size and align shown on the copy at once, inner runs and all (J: "it doesnt match on the interface"). */
    const w = boardWords(s);
    if (!live) { if (css.color) w.color = css.color; else delete w.color; }
    const wc = wordsCss(w);
    if (Object.keys(wc).length) d.words = wc;
    if (w.scale) d.scale = w.scale;
    if (Object.keys(d).length) by.set(n, d);
  }
  /* Which parts draw their own picture now, and which go back to the piece drawing them. */
  const wear = new Map<string, Picture | undefined>();
  for (const [n, s] of byN) {
    if (!s.own) continue;
    const want = carried.has(n) ? s.own : undefined;
    if ((s.picture?.id ?? null) !== (want?.id ?? null)) wear.set(s.id, want);
  }
  /* A part draws a picture as a picture part; back in its place it is the piece's named box again. */
  const worn2 = (m: StudioNode): StudioNode => (wear.has(m.id) ? ({ ...m, picture: wear.get(m.id), featureId: wear.get(m.id) ? "picture" : "box" } as StudioNode) : m);
  const sig = JSON.stringify([...by].sort(([a], [b]) => (a < b ? -1 : 1)));
  const worn = shot.hooks?.["data-dress"] ?? "[]";
  if (sig === worn && known) {
    flow.dress(by);
    if (wear.size) useStudio.setState({ nodes: useStudio.getState().nodes.map(worn2) });
    return;
  }
  busy.add(shot.id);
  try {
    flow.dress(by);
    const hooks = { ...(shot.hooks ?? {}), "data-dress": sig, ...(known ? {} : { "data-real": [...byN.keys()].join(" ") }) };
    if (sig === worn) {
      useStudio.setState({ nodes: useStudio.getState().nodes.map((m) => (m.id === shot.id ? ({ ...m, hooks } as StudioNode) : worn2(m))) });
      return;
    }
    const kept = await keepFlow(pic, flow, shot.w, shot.h, shot.label);
    const next = { ...kept, seeThrough: true } as Picture;
    /* Part of the change J made: no step of its own in the history. */
    useStudio.setState({ nodes: useStudio.getState().nodes.map((m) => (m.id === shot.id ? ({ ...m, picture: next, flow: next, hooks } as StudioNode) : worn2(m))) });
  } catch { /* storage refused: the board keeps the picture it had */ }
  finally { busy.delete(shot.id); }
}

/** Every picked piece on the board dressed as its parts stand. */
export async function dressAll(): Promise<void> {
  if (typeof document === "undefined" || document.querySelector("[data-stretching]")) { again = true; return; }
  again = false;
  const nodes = useStudio.getState().nodes as readonly Part[];
  for (const shot of nodes) {
    const key = shot.hooks?.["data-pick-key"];
    if (!key || !shot.flow) continue;
    await dressPick(shot, nodes.filter((m) => m.hooks?.["data-in"] === key));
  }
  if (again) soon();
}

let timer = 0;
let down = false;
const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(() => { if (down) soon(); else void dressAll(); }, 260); };

let watchers = 0;
let stop: (() => void) | null = null;
/** Watch the board while the Builder is open: a part moved, deleted, worded or coloured is real a moment after. */
export function watchRealParts(): () => void {
  if (++watchers === 1) {
    const un = useStudio.subscribe((s, old) => {
      if (s.nodes === old.nodes) return;
      /* The live parts take a new look the moment it changes (also mid-drag), before the piece is written out. */
      const all = s.nodes as readonly Part[];
      for (const shot of all) {
        const key = shot.hooks?.["data-pick-key"];
        const flow = key && shot.flow ? flowNow(shot.flow) : null;
        if (flow) applyPartLooks(all.filter((m) => m.hooks?.["data-in"] === key), flow);
      }
      soon();
    });
    const hyd = useStudio.persist.hasHydrated() ? (soon(), () => {}) : useStudio.persist.onFinishHydration(soon);
    /* Not while a hand is on the board: the piece is written out once the part is let go. */
    const press = () => { down = true; }, lift = () => { down = false; };
    window.addEventListener("pointerdown", press, true); window.addEventListener("pointerup", lift, true); window.addEventListener("pointercancel", lift, true);
    /* Words J changed are "edited" until a send takes his waiting lines (`kept.ts`: the running number moves on). */
    const sent = useKept.subscribe((k, was) => {
      if (k.first <= was.first) return;
      const st = useStudio.getState();
      const nodes = st.nodes as readonly Part[];
      if (!nodes.some((n) => n.hooks?.["data-text"] != null && n.hooks["data-text-sent"] !== n.hooks["data-text"])) return;
      useStudio.setState({ nodes: nodes.map((n) => (n.hooks?.["data-text"] != null && n.hooks["data-text-sent"] !== n.hooks["data-text"] ? ({ ...n, hooks: { ...n.hooks, "data-text-sent": n.hooks["data-text"]! } } as StudioNode) : n)) });
    });
    stop = () => { un(); hyd(); sent(); window.clearTimeout(timer); window.removeEventListener("pointerdown", press, true); window.removeEventListener("pointerup", lift, true); window.removeEventListener("pointercancel", lift, true); };
  }
  return () => { if (--watchers === 0) { stop?.(); stop = null; } };
}

/** The words a part shows now, when it is a run of words (what its editor opens with); null when it is not. */
export async function partWords(id: string): Promise<{ words: string; was: string } | null> {
  const nodes = useStudio.getState().nodes as readonly Part[];
  const s = nodes.find((n) => n.id === id);
  const n = s?.hooks?.["data-flow-n"], key = s?.hooks?.["data-in"];
  const shot = key ? nodes.find((m) => m.hooks?.["data-pick-key"] === key) : null;
  if (!s || n == null || !shot?.flow) return null;
  const flow = flowNow(shot.flow) ?? (await openFlow(shot.flow));
  const now = flow?.words(n);
  if (now == null) return null;
  return { words: s.hooks?.["data-text"] ?? now, was: s.hooks?.["data-text-was"] ?? now };
}

/** J's new words for a part (one undo step); the same words as the code's put it back as it was. */
export function setPartWords(id: string, words: string, was: string): void {
  const st = useStudio.getState();
  const s = (st.nodes as readonly Part[]).find((n) => n.id === id);
  if (!s) return;
  const hooks: Record<string, string> = { ...(s.hooks ?? {}) };
  const said = words.replace(/\s+/g, " ").trim();
  if (!said || said === was) { delete hooks["data-text"]; delete hooks["data-text-was"]; delete hooks["data-text-sent"]; }
  else { hooks["data-text"] = said; hooks["data-text-was"] = was; }
  st.updateNode(id, { hooks } as Partial<StudioNode>);
}
