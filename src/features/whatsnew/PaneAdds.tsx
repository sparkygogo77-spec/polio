"use client";
/**
 * ✨ NEWSHOVER (J, 8 Dec 2026, 01:53: "I want to visually see the whats new updates as work from the chat panes that on
 * hover expand on the workspace and highlights the changed part like it was temporarily put into the interface").
 *
 * Each chat pane lists the What's new lines its chat added (`paneAdds.ts`). Hovering a line:
 *   1. opens what shows its part (the line's `open` steps, else its `in` words), the way J would press them;
 *   2. outlines the part on the workspace, with a soft glow and the line's words beside it;
 *   3. when the part is not on this page, says where it is under the line instead.
 * Leaving the line closes what the hover opened (each press made is pressed again, newest first, while what it opened
 * still shows) and takes the outline away. Only one line walks at a time, across every pane.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { MERGES } from "./merges";
import { drawn, tipSpot, type Box } from "./show";
import { followIn, runSteps, undoSteps, until } from "./open";
import { addsFor, elsewhereWords, type PaneAdd } from "./addsOf";

const SANS = "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif";
const DIM = "#a59fb8";
const INK = "#ffd666";
const SHOWN = 4;
const INTENT_MS = 160;
const TIP_W = 240;
const TIP_H = 64;

/** The one walk going on now (a newer hover makes an older one stale). */
let walkId = 0;
/** What a walk pressed, oldest first, and the part it went to. */
interface Walk { pressed: HTMLElement[]; sel: string }
/** The finished walk whose presses are still open. */
let opened: Walk | null = null;

const PRESSABLE = "button, a[href], [role=button], [role=tab], [role=menuitem], summary, [data-agents-button]";

/** Press again, newest first, each press of `w` whose opening still shows. */
function closeWalk(w: Walk | null) {
  if (!w) return;
  for (const el of [...w.pressed].reverse()) {
    if (!el.isConnected || !drawn("*", { querySelector: () => el })) continue;
    const open = !!drawn(w.sel) || el.getAttribute("aria-expanded") === "true" || el.getAttribute("aria-pressed") === "true";
    if (open) el.click();
  }
}
/** Put back what the last walk opened. */
function putBack() {
  const w = opened;
  opened = null;
  closeWalk(w);
  undoSteps();
}

/** Open what shows `a`'s part, remembering every press; true when the part is drawn and this walk is still the one. */
async function walkTo(a: PaneAdd, id: number): Promise<boolean> {
  const sel = a.where;
  if (!sel) return false;
  if (drawn(sel)) return true;
  const w: Walk = { pressed: [], sel };
  const note = (e: Event) => {
    const t = e.target as HTMLElement | null;
    if (!t || t.closest("[data-pane-adds]")) return;
    const el = (t.closest(PRESSABLE) as HTMLElement | null) ?? t;
    if (!w.pressed.includes(el)) w.pressed.push(el);
  };
  window.addEventListener("click", note, true);
  let ok = false;
  try {
    if (a.open?.length) ok = (await runSteps(a.open)) && !!(await until(sel, 2000));
    if (!ok && id === walkId && a.in) ok = await followIn(a.in, sel);
  } finally { window.removeEventListener("click", note, true); }
  /* The pointer left while it walked: what it opened goes back at once. */
  if (id !== walkId) { closeWalk(w); undoSteps(); return false; }
  /* Not found: whatever opened on the way is shut again (every press made, newest first), and the line says where it is. */
  if (!ok) { for (const el of [...w.pressed].reverse()) if (el.isConnected && drawn("*", { querySelector: () => el })) el.click(); undoSteps(); return false; }
  opened = w;
  return true;
}

/** The outline and its words over the workspace, following the part as it moves. */
function Spot({ sel, words }: { sel: string; words: string }) {
  const [box, setBox] = React.useState<Box | null>(null);
  React.useEffect(() => {
    let scrolled = false;
    const look = () => {
      const el = drawn(sel);
      if (!el) { setBox(null); return; }
      const r = el.getBoundingClientRect();
      if (!scrolled) {
        scrolled = true;
        if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) { try { el.scrollIntoView({ block: "center", inline: "nearest" }); } catch { /* old browser */ } }
      }
      const b = { left: r.left, top: r.top, width: r.width, height: r.height };
      setBox((was) => (was && JSON.stringify(was) === JSON.stringify(b) ? was : b));
    };
    look();
    const t = window.setInterval(look, 120);
    window.addEventListener("scroll", look, true);
    return () => { window.clearInterval(t); window.removeEventListener("scroll", look, true); };
  }, [sel]);
  if (!box || typeof document === "undefined") return null;
  const tip = tipSpot(box, TIP_W, TIP_H, window.innerWidth, window.innerHeight);
  return createPortal(
    <>
      <style>{`@keyframes pa-in { from { opacity: 0; transform: scale(1.06); } to { opacity: 1; transform: none; } }
@keyframes pa-glow { 0%, 100% { box-shadow: 0 0 0 2px ${INK}, 0 0 14px 3px rgba(255,214,102,.5), 0 0 0 9999px rgba(0,0,0,.38); } 50% { box-shadow: 0 0 0 2px ${INK}, 0 0 26px 8px rgba(255,214,102,.38), 0 0 0 9999px rgba(0,0,0,.38); } }
@media (prefers-reduced-motion: reduce) { [data-pane-adds-spot] { animation: none !important; } }`}</style>
      <div data-pane-adds-spot={sel} aria-hidden className="pointer-events-none fixed z-[96] rounded-md"
        style={{ left: box.left - 4, top: box.top - 4, width: box.width + 8, height: box.height + 8, animation: "pa-in 200ms ease-out both, pa-glow 2.2s ease-in-out infinite", transition: "left 120ms, top 120ms, width 120ms, height 120ms" }} />
      <div data-pane-adds-tip="" role="tooltip" className="pointer-events-none fixed z-[98]"
        style={{ left: tip.left, top: tip.top, width: TIP_W, padding: "5px 8px", borderRadius: 6, background: "rgba(8,10,18,.96)", border: `1px solid ${INK}`, color: "#efeaff", font: `600 11px/1.3 ${SANS}`, animation: "pa-in 200ms ease-out both" }}>
        <b style={{ color: INK }}>✨ New</b> · {words}
      </div>
    </>,
    document.body,
  );
}

/** The pane's What's new lines; nothing when its chat added none. */
export function PaneAdds({ code }: { code?: string | null }) {
  const adds = React.useMemo(() => addsFor(MERGES, code), [code]);
  const [more, setMore] = React.useState(false);
  const [on, setOn] = React.useState<{ key: string; state: "going" | "shown" | "elsewhere" } | null>(null);
  const timer = React.useRef<number | null>(null);
  const mine = React.useRef<number | null>(null);

  const leave = React.useCallback(() => {
    if (timer.current) { window.clearTimeout(timer.current); timer.current = null; }
    if (mine.current !== null && mine.current === walkId) { walkId++; putBack(); }
    mine.current = null;
    setOn(null);
  }, []);
  React.useEffect(() => () => leave(), [leave]);

  const enter = (a: PaneAdd) => {
    leave();
    timer.current = window.setTimeout(async () => {
      timer.current = null;
      /* Another pane's line may still be open: it is put back before this one walks. */
      walkId++; putBack();
      const id = walkId;
      mine.current = id;
      setOn({ key: a.key, state: "going" });
      const ok = await walkTo(a, id);
      if (id !== walkId) return;
      setOn({ key: a.key, state: ok ? "shown" : "elsewhere" });
    }, INTENT_MS);
  };

  if (!adds.length) return null;
  const list = more ? adds : adds.slice(0, SHOWN);
  const hovered = on ? adds.find((a) => a.key === on.key) : undefined;
  return (
    <div data-pane-adds={code ?? ""} className="flex min-w-0 flex-col" style={{ gap: 1, marginTop: 3, font: `600 10.5px/1.3 ${SANS}` }} onClick={(e) => e.stopPropagation()}>
      <span style={{ color: INK, fontSize: 9.5, fontWeight: 700 }}>✨ Added · hover to see it</span>
      {list.map((a) => (
        <div key={a.key} data-pane-add={a.key} data-pane-add-state={on?.key === a.key ? on.state : "off"} tabIndex={0}
          onMouseEnter={() => enter(a)} onMouseLeave={leave} onFocus={() => enter(a)} onBlur={leave}
          className="min-w-0 rounded" style={{ padding: "1px 4px", margin: "0 -4px", cursor: "default", background: on?.key === a.key ? "rgba(255,214,102,.14)" : undefined, outline: "none" }}>
          <span className="block min-w-0 truncate" style={{ color: on?.key === a.key ? "#efeaff" : DIM }} title={a.words}>{a.words}</span>
          {on?.key === a.key && on.state === "elsewhere" ? <span data-pane-add-where="" className="block" style={{ color: DIM, fontSize: 10, fontWeight: 500 }}>{elsewhereWords(a)}</span> : null}
          {on?.key === a.key && on.state === "going" ? <span className="block" style={{ color: DIM, fontSize: 10, fontWeight: 500 }}>Opening it…</span> : null}
        </div>
      ))}
      {adds.length > SHOWN ? (
        <button type="button" data-pane-adds-more="" onClick={() => setMore((m) => !m)} className="self-start" style={{ color: DIM, fontSize: 10, background: "none", border: 0, padding: 0, cursor: "pointer" }}>
          {more ? "▴ fewer" : `+${adds.length - SHOWN} more`}
        </button>
      ) : null}
      {hovered?.where && on?.state === "shown" ? <Spot sel={hovered.where} words={hovered.explain ?? hovered.words} /> : null}
    </div>
  );
}
