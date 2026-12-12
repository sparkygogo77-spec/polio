"use client";
/**
 * 🪭 KEYFAN (J, 11 Dec 2026 23:52: "when i click research it should slide out its options to its emmediate neighboring
 * icons depending on orientation, 1st option which in this case should be gemini neon research OR claude which on click
 * should extend another two options form there of the model and effort as icon keys, do this for every sub option …
 * make iterations open a gemini icon and 2 keys of fable and opus and clicking opus extends keys of low med high, same
 * for fable, gemini is always neon"): the choices of a C-Panel key, as keys that slide out over its neighbours.
 *
 *   Research    Gemini · Claude → Fable · Opus → low · medium · high
 *   Iterations  Gemini · Fable · Opus → low · medium · high
 *
 * The last press sets it in the box J typed in last and folds the keys away. Where they land: `place.ts`; what a
 * choice writes: `plan.ts`. They float over the page (nothing moves), and leave on Escape, on typing or a press elsewhere.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { useIterations, type Iterations } from "@/features/markup/store";
import { ModelIcon, type ModelKind } from "../icons";
import { tokensIn } from "../panel/inlineTokens";
import { changeBox, isCoordinatorBox, targetBox } from "../panel/mention/focus";
import { GeminiGlyph } from "../panel/mention/TokenChip";
import { hits, place, type Box } from "./place";
import { makerIn, plan, type FanKind, type Maker } from "./plan";

const GAP = 2;
const MODELS = ["Fable", "Opus"] as const;
const EFFORTS = ["low", "medium", "high"] as const;
const FIRST: Record<FanKind, readonly string[]> = { research: ["gemini", "claude"], iterations: ["gemini", ...MODELS] };
const KEY_COLOUR: Record<string, string> = { gemini: "#5b8cff", claude: "#ff8a5c", Fable: "#c4a8ff", Opus: "#ffb03a", low: "#3dffae", medium: "#ffd84a", high: "#ff5fa2" };

/** The model chip a choice here put in each box, so taking the key off takes only that one back. */
const placed = new WeakMap<HTMLTextAreaElement, string>();

/** Sets Research or Iterations in the box J typed in last to who makes it; null takes it off. */
export function setMaker(kind: FanKind, maker: Maker | null) {
  const box = targetBox();
  if (!box) return;
  const caret = box.selectionStart ?? box.value.length;
  for (const s of plan(box.value, caret, kind, maker, { ours: placed.get(box) ?? null })) changeBox(box, () => s);
  const now = makerIn(box.value, kind);
  if (now?.by === "claude" && maker?.by === "claude") {
    const chip = tokensIn(box.value).find((t) => t.kind === "model" && t.model === now.model && t.effort === now.effort);
    if (chip) placed.set(box, chip.raw);
  }
  /* The coordinator's line keeps its count in the store as well: the chip is in the words already, so this only tells it. */
  if (kind === "iterations" && isCoordinatorBox(box)) {
    const t = tokensIn(box.value).find((x) => x.kind === "iterations");
    const n = (t && t.kind === "iterations" ? t.n : 0) as Iterations;
    if (useIterations.getState().n !== n) useIterations.setState((s) => ({ n, at: s.at + 1 }));
  }
}

const boxOf = (el: Element): Box => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };

function ClaudeGlyph({ size }: { size: number }) {
  return (
    <svg aria-hidden data-claude-glyph="" width={size} height={size} viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      {[0, 45, 90, 135].map((a) => <path key={a} d="M6 1v10" transform={`rotate(${a} 6 6)`} />)}
    </svg>
  );
}

function Face({ id, size }: { id: string; size: number }) {
  const g = Math.round(size * 0.72);
  if (id === "gemini") return <span style={{ display: "inline-flex", filter: "drop-shadow(0 0 3px #5b8cff)" }}><GeminiGlyph w={g} h={g} /></span>;
  if (id === "claude") return <ClaudeGlyph size={Math.round(size * 0.62)} />;
  if (id === "Fable" || id === "Opus") return <ModelIcon kind={id.toLowerCase() as ModelKind} size={g} />;
  return <>{id[0]!.toUpperCase()}</>;
}

const WHAT: Record<FanKind, string> = { research: "research", iterations: "the iterations" };
function says(kind: FanKind, id: string, model: string) {
  if (id === "gemini") return `Gemini (Neon) makes ${WHAT[kind]}`;
  if (id === "claude") return `Claude makes ${WHAT[kind]}: press for the model, then the effort`;
  if (id === "Fable" || id === "Opus") return `${id} makes ${WHAT[kind]}: press for the effort`;
  return `${model} · ${id} makes ${WHAT[kind]}`;
}

/** The keys out of `anchor`; `onShut` folds them away. `avoid` is anything else this key has open. */
export function KeyFan({ kind, anchor, onShut, avoid }: { kind: FanKind; anchor: React.RefObject<HTMLElement | null>; onShut: () => void; avoid?: React.RefObject<HTMLElement | null> }) {
  /* The way in so far: [], ["claude"], ["claude", "Opus"] or ["Opus"]. */
  const [path, setPath] = React.useState<readonly string[]>([]);
  const [rows, setRows] = React.useState<{ id: string; at: Box; from: Box; depth: number }[]>([]);
  const shut = React.useRef(onShut); shut.current = onShut;

  React.useLayoutEffect(() => {
    const lay = () => {
      const el = anchor.current;
      if (!el?.isConnected) { shut.current(); return; }
      const main = boxOf(el);
      const size = Math.max(22, Math.round(Math.min(main.w, main.h)));
      const keys = [...(el.closest("[data-line-grid]")?.querySelectorAll("[data-line-cell]") ?? el.closest("[data-void-keys]")?.querySelectorAll("button") ?? [])].map(boxOf).filter((b) => b.w > 0 && !hits(b, main));
      const taken: Box[] = [main, ...(avoid?.current ? [boxOf(avoid.current)] : [])];
      const out: { id: string; at: Box; from: Box; depth: number }[] = [];
      let from = main;
      const levels: (readonly string[])[] = [FIRST[kind]];
      for (const p of path) levels.push(p === "claude" ? MODELS : EFFORTS);
      levels.forEach((ids, depth) => {
        const at = place(from, ids.length, { size, gap: GAP, screen: { x: 2, y: 2, w: window.innerWidth - 4, h: window.innerHeight - 4 }, taken, keys });
        const start = from;
        ids.forEach((id, i) => { if (at[i]) { out.push({ id, at: at[i]!, from: start, depth }); taken.push(at[i]!); } });
        const next = out.find((r) => r.depth === depth && r.id === path[depth]);
        if (next) from = next.at;
      });
      setRows(out);
    };
    lay();
    window.addEventListener("resize", lay); window.addEventListener("scroll", lay, true);
    return () => { window.removeEventListener("resize", lay); window.removeEventListener("scroll", lay, true); };
  }, [path, kind, anchor, avoid]);

  React.useEffect(() => {
    const off = (e: PointerEvent) => { const t = e.target as Element | null; if (!t?.closest?.("[data-keyfan]") && !anchor.current?.contains(t) && !avoid?.current?.contains(t)) shut.current(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" || (e.target as Element | null)?.matches?.("textarea, input")) shut.current(); };
    document.addEventListener("pointerdown", off, true); window.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("pointerdown", off, true); window.removeEventListener("keydown", key, true); };
  }, [anchor, avoid]);

  const model = path.find((p) => (MODELS as readonly string[]).includes(p)) ?? "";
  const press = (id: string, depth: number) => {
    if (id === "gemini") { setMaker(kind, { by: "gemini" }); onShut(); return; }
    if ((EFFORTS as readonly string[]).includes(id)) { setMaker(kind, { by: "claude", model, effort: id }); onShut(); return; }
    setPath((p) => (p[depth] === id ? p.slice(0, depth) : [...p.slice(0, depth), id]));
  };
  if (typeof document === "undefined") return null;
  const box = targetBox(), now = box ? makerIn(box.value, kind) : null;
  const chosen = (id: string) => (now?.by === "gemini" ? id === "gemini" : now?.by === "claude" ? id === "claude" || id === now.model || (id === now.effort && model === now.model) : false);
  return createPortal(
    <div data-keyfan={kind} role="menu" aria-label={kind === "research" ? "Who does the research" : "Who makes the iterations"}>
      <style>{`@keyframes polio-keyfan{from{transform:translate(var(--fx),var(--fy)) scale(.6);opacity:0}to{transform:none;opacity:1}}
[data-keyfan-key]{animation:polio-keyfan .16s cubic-bezier(.2,.9,.3,1.15) both}
[data-keyfan-key]:hover{filter:brightness(1.3)}[data-keyfan-key]:active{transform:scale(.92)!important}
@media (prefers-reduced-motion:reduce){[data-keyfan-key]{animation:none}}`}</style>
      {rows.map(({ id, at, from, depth }, i) => {
        const open = path[depth] === id, lit = open || chosen(id), c = KEY_COLOUR[id]!;
        const leaf = id === "gemini" || (EFFORTS as readonly string[]).includes(id);
        const words = says(kind, id, model);
        return (
          <button key={`${depth}-${id}-${depth ? path[depth - 1] : ""}`} type="button" role={leaf ? "menuitemradio" : "menuitem"} data-keyfan-key={id} data-keyfan-depth={depth}
            aria-checked={leaf ? chosen(id) : undefined} aria-expanded={leaf ? undefined : open} aria-label={words} title={words}
            onPointerDown={(e) => e.preventDefault()} onClick={() => press(id, depth)}
            style={{
              position: "fixed", left: at.x, top: at.y, width: at.w, height: at.h, zIndex: 2147483000 - depth, boxSizing: "border-box", padding: 0,
              display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 4, cursor: "pointer", lineHeight: 1,
              fontWeight: 900, fontSize: Math.round(at.h * 0.62), fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
              color: c, background: lit ? `linear-gradient(${c}55, ${c}55), #07060f` : "#07060f", border: `1px solid ${c}`, boxShadow: lit ? `0 0 7px ${c}` : "none",
              animationDelay: `${(i - rows.findIndex((r) => r.depth === depth)) * 25}ms`,
              ["--fx" as string]: `${from.x + from.w / 2 - at.x - at.w / 2}px`, ["--fy" as string]: `${from.y + from.h / 2 - at.y - at.h / 2}px`,
            }}>
            <Face id={id} size={at.h} />
          </button>
        );
      })}
    </div>,
    document.body,
  );
}
