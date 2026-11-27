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
import { flowNow, keepFlow, openFlow, type Dress } from "./reflow";

type Part = StudioNode & { hooks?: Record<string, string> | null; flow?: Picture; picture?: Picture };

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

const busy = new Set<string>();
let again = false;

async function dressPick(shot: Part, secs: Part[]): Promise<void> {
  const pic = shot.flow;
  if (!pic || busy.has(shot.id)) { if (pic) again = true; return; }
  const flow = flowNow(pic) ?? (await openFlow(pic));
  if (!flow) return;
  const byN = new Map(secs.filter((s) => s.hooks?.["data-flow-n"] != null).map((s) => [s.hooks!["data-flow-n"]!, s]));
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
  const inside = flow.inside();
  for (const n of at.keys()) {
    const s = byN.get(n);
    if (!s) { if (known?.includes(n)) by.set(n, { gone: true }); continue; }
    const d: Dress = {};
    /* What holds it moved it already: only the rest is its own. */
    const own = moved.get(n);
    let px = 0, py = 0;
    for (const up of inside.get(n) ?? []) { const m = moved.get(up); if (m) { px += m.dx; py += m.dy; } }
    const dx = (own?.dx ?? 0) - px, dy = (own?.dy ?? 0) - py;
    if (own || px || py) { if (dx || dy) { d.dx = dx; d.dy = dy; } }
    const text = s.hooks?.["data-text"];
    if (text != null && flow.words(n) != null) { d.text = text; d.edited = s.hooks?.["data-text-sent"] !== text; }
    const css = colourCss(s.colour as Record<string, string> | null);
    if (Object.keys(css).length) d.css = css;
    if (Object.keys(d).length) by.set(n, d);
  }
  const sig = JSON.stringify([...by].sort(([a], [b]) => (a < b ? -1 : 1)));
  const worn = shot.hooks?.["data-dress"] ?? "[]";
  if (sig === worn && known) { flow.dress(by); return; }
  busy.add(shot.id);
  try {
    flow.dress(by);
    const hooks = { ...(shot.hooks ?? {}), "data-dress": sig, ...(known ? {} : { "data-real": [...byN.keys()].join(" ") }) };
    if (sig === worn) {
      useStudio.setState({ nodes: useStudio.getState().nodes.map((m) => (m.id === shot.id ? ({ ...m, hooks } as StudioNode) : m)) });
      return;
    }
    const kept = await keepFlow(pic, flow, shot.w, shot.h, shot.label);
    const next = { ...kept, seeThrough: true } as Picture;
    /* Part of the change J made: no step of its own in the history. */
    useStudio.setState({ nodes: useStudio.getState().nodes.map((m) => (m.id === shot.id ? ({ ...m, picture: next, flow: next, hooks } as StudioNode) : m)) });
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
    const un = useStudio.subscribe((s, old) => { if (s.nodes !== old.nodes) soon(); });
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
