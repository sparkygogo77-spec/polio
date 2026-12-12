"use client";
/**
 * 💬 QHUB6 (J, 29 Nov 19:11, to SPIDER: "for all of these movements give me an estimate on image cost but when i click
 * iterations the options should be 3 6 or 9"): a press on Iterations opens three choices, 3, 6 or 9 takes, each with
 * its estimated cost (`iterCost`: a fixed ≈40k tokens a take), and Off. The choice rides every Send as one plain line.
 *
 * 📎 NOTEAT (J, 7 Dec 21:17: "If I am typing in a note or a prompt that isnt the most recent one or any prompt im typing
 * in … the iterations button should add an iterations icon with a count i choose … to that prompt like the images do
 * inline"): the pick goes to the box J typed in last. The coordinator's own line keeps the store (its Send adds the
 * line, as before); any other box gets the `[iterations N]` chip in its words, and the store is left alone.
 *
 * 🎛 CPANELBAR (J, 8 Dec 17:44: "one button that cycles its number from its icon image to the amount of iterations …
 * make it a smooth nice gold … it should be square and the icon goes away once pressed the first time unless you cycle
 * all the wayback around"; 17:45: "it should send with whatever prompt the chip is in line with!"): `IterSquare`, the
 * grid's Iterations key. Each press goes icon → 3 → 6 → 9 → icon, no menu; the count is the chip in the box J typed in
 * last (the coordinator's line through the store, as before), so it goes with that prompt and leaves with it. Six looks
 * for J's round (`polio.iterlook`).
 *
 * 🪭 KEYFAN (J, 11 Dec 23:52: "make iterations open a gemini icon and 2 keys of fable and opus and clicking opus extends
 * keys of low med high, same for fable"): a press also slides out who makes them (`keyfan/KeyFan`). On the square the
 * first press is 3 takes with the choices out; while they are out, each press goes on to 6, 9, off. Shut, a press on a
 * count only opens them, so changing who makes the takes never changes how many.
 */
import * as React from "react";
import { useIterations, type Iterations } from "@/features/markup/store";
import { ITER_STEPS, iterCost } from "../askRow";
import { setIterations, tokensIn } from "./inlineTokens";
import { changeBox, isCoordinatorBox, lastPromptBox, watchPromptFocus } from "./mention/focus";
import { KeyFan } from "../keyfan/KeyFan";
import { CELL_COLOUR, ITER_LOOK_KEY, isIterLook, nextIter, type IterLook } from "./cpanelBits";

/** The Iterations count in a box's words (0 when it has no chip). */
const countIn = (el: HTMLTextAreaElement) => { const t = tokensIn(el.value).find((x) => x.kind === "iterations"); return t && t.kind === "iterations" ? t.n : 0; };

export function IterPick({ tone, ink, edge, glyph = false, buttonStyle, children }: { tone: string; ink: string; edge: string; glyph?: boolean; buttonStyle?: React.CSSProperties; children?: React.ReactNode }) {
  const stored = useIterations((s) => s.n);
  const [open, setOpen] = React.useState(false);
  /* 📎 NOTEAT: the box a pick goes to, read when the menu opens (another box than the coordinator's line, or null). */
  const [other, setOther] = React.useState<HTMLTextAreaElement | null>(null);
  React.useEffect(() => { watchPromptFocus(); }, []);
  const iter = (other ? countIn(other) : stored) as Iterations;
  const box = React.useRef<HTMLSpanElement>(null);
  const key = React.useRef<HTMLButtonElement>(null), menu = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { const t = e.target as Element; if (!box.current?.contains(t) && !t.closest?.("[data-keyfan]")) setOpen(false); };
    window.addEventListener("pointerdown", off);
    return () => window.removeEventListener("pointerdown", off);
  }, [open]);
  const pick = (n: Iterations) => {
    setOpen(false);
    if (other?.isConnected) { changeBox(other, (text, caret) => setIterations(text, caret, n)); return; }
    useIterations.setState((s) => ({ n, at: s.at + 1 }));
  };
  const toggle = () => {
    if (!open) { const box = lastPromptBox(); setOther(box && !isCoordinatorBox(box) ? box : null); }
    setOpen((o) => !o);
  };
  return (
    <span ref={box} data-void-iter-pick={open ? "open" : "shut"} style={{ position: "relative", display: "inline-flex", ...(glyph ? { alignSelf: "flex-end" } : {}) }}>
      <button ref={key} type="button" data-void-iter={iter} aria-pressed={iter > 0} aria-expanded={open}
        title={iter ? `Iterations: ${iter} takes, ${iterCost(iter)} estimated. Press to change.` : "Iterations: off. Press to pick 3, 6 or 9 takes, from close to bold"}
        onClick={toggle} data-void-iter-to={other ? "typed-box" : "coordinator"}
        data-void-iter-glyph-key={glyph ? "" : undefined}
        style={buttonStyle ?? { height: 26, padding: "0 9px", borderRadius: 7, fontSize: 11.5, fontWeight: 800, color: iter ? "#04121c" : ink, textShadow: iter ? "none" : edge, background: iter ? tone : "transparent", border: `1px solid ${iter ? tone : "rgba(255,255,255,.22)"}`, cursor: "pointer" }}>
        {children ?? <>Iterations{iter ? ` · ${iter} · ${iterCost(iter)}` : ""}</>}
      </button>
      {open ? (
        <span ref={menu} role="menu" data-void-iter-menu="" style={{ position: "absolute", bottom: "calc(100% + 4px)", ...(glyph ? { right: 0 } : { left: 0 }), zIndex: 30, display: "flex", gap: 4, padding: 4, borderRadius: 8, background: "rgba(8,6,16,.97)", border: `1px solid ${tone}`, whiteSpace: "nowrap" }}>
          {ITER_STEPS.filter((n) => n > 0).map((n) => (
            <button key={n} type="button" role="menuitemradio" aria-checked={iter === n} data-void-iter-step={n} title={`${n} takes from close to bold: ${iterCost(n)} estimated (≈40k a take)`} onClick={() => pick(n)}
              style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", minWidth: 58, padding: "3px 8px", borderRadius: 6, fontSize: 13, fontWeight: 900, lineHeight: 1.15, color: iter === n ? "#04121c" : "#fff", background: iter === n ? tone : "rgba(255,255,255,.08)", border: `1px solid ${iter === n ? tone : "rgba(255,255,255,.22)"}`, cursor: "pointer" }}>
              {n}<span data-void-iter-cost="" style={{ fontSize: 10, fontWeight: 700, opacity: 0.8 }}>{iterCost(n)}</span>
            </button>
          ))}
          <button type="button" role="menuitemradio" aria-checked={iter === 0} data-void-iter-step={0} onClick={() => pick(0)}
            style={{ padding: "3px 8px", borderRadius: 6, fontSize: 11.5, fontWeight: 800, color: "#fff", background: "transparent", border: "1px solid rgba(255,255,255,.22)", cursor: "pointer" }}>Off</button>
        </span>
      ) : null}
      {open ? <KeyFan kind="iterations" anchor={key} avoid={menu} onShut={() => setOpen(false)} /> : null}
    </span>
  );
}

/** The look J picked for the Iterations square (i1 until he picks). */
export const readIterLook = (): IterLook => { try { const v = localStorage.getItem(ITER_LOOK_KEY); return isIterLook(v) ? v : "i1"; } catch { return "i1"; } };

/** The Iterations key's own glyph: a sphere, a cone and a cube in one. */
export function IterGlyphMark({ size }: { size: number }) {
  return (
    <svg aria-hidden data-iter-glyph="" width={size} height={size * 0.7} viewBox="0 0 20 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <circle cx="4.5" cy="9" r="3.6" />
      <path d="M10 1.6 L13.6 12.4 L6.4 12.4 Z" />
      <path d="M13.2 5.6 h4.6 v6.8 h-4.6 z" />
    </svg>
  );
}

const GOLD = CELL_COLOUR.iterations;
/** The square's look by J's pick: `n` 0 shows the icon. */
export function iterSquareStyle(look: IterLook, size: number, n: number): React.CSSProperties {
  const base: React.CSSProperties = { width: size, height: size, boxSizing: "border-box", padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 4, cursor: "pointer", fontWeight: 900, fontSize: Math.round(size * 0.72), lineHeight: 1, fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif" };
  switch (look) {
    case "i2": return { ...base, color: "#2a1a00", background: "linear-gradient(160deg, #fff1b0 0%, #ffd25a 38%, #d99a12 100%)", border: "1px solid #fff3c4", boxShadow: "inset 0 -1px 0 rgba(0,0,0,.3), 0 0 5px #ffc83d88" };
    case "i3": return { ...base, color: GOLD, background: "rgba(255,200,61,.08)", border: `1.5px solid ${GOLD}`, boxShadow: `0 0 7px ${GOLD}, inset 0 0 5px ${GOLD}66`, textShadow: `0 0 4px ${GOLD}` };
    case "i4": return { ...base, borderRadius: "50%", color: "#2a1a00", background: "radial-gradient(circle at 35% 30%, #fff6cf, #ffc83d 55%, #b37800)", border: "1px solid #ffe28a", boxShadow: "0 0 6px #ffc83d99" };
    case "i5": return { ...base, color: n ? "#1d1200" : GOLD, background: n ? GOLD : "#0b0903", border: `1px solid ${GOLD}`, boxShadow: n ? `0 0 6px ${GOLD}` : "none" };
    case "i6": return { ...base, color: "#2a1a00", background: "linear-gradient(180deg, #ffe08a, #ffbf2e)", border: "1px solid #ffe9a8", boxShadow: "0 0 4px #ffc83d77", flexDirection: "column", gap: 1 };
    default: return { ...base, color: "#2a1a00", background: GOLD, border: "1px solid #ffe08a", boxShadow: "0 0 5px #ffc83d88" };
  }
}

/**
 * 🎛 CPANELBAR: the grid's Iterations key. One square, gold; a press cycles icon → 3 → 6 → 9 → icon on the box J typed
 * in last (another prompt or note: its chip; the coordinator's line: the store, whose chip the line keeps).
 */
export function IterSquare({ size }: { size: number }) {
  const stored = useIterations((s) => s.n);
  const [look, setLook] = React.useState<IterLook>("i1");
  const [shown, setShown] = React.useState<number>(0);
  const [out, setOut] = React.useState(false);
  const key = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    watchPromptFocus(); setLook(readIterLook());
    const read = () => { const box = lastPromptBox(); setShown(box && !isCoordinatorBox(box) ? countIn(box) : useIterations.getState().n); };
    const onLook = () => setLook(readIterLook());
    read();
    document.addEventListener("input", read); document.addEventListener("focusin", read); window.addEventListener("polio-iterlook", onLook);
    return () => { document.removeEventListener("input", read); document.removeEventListener("focusin", read); window.removeEventListener("polio-iterlook", onLook); };
  }, []);
  React.useEffect(() => { const box = lastPromptBox(); if (!box || isCoordinatorBox(box)) setShown(stored); }, [stored]);
  const press = () => {
    /* 🪭 KEYFAN: shut with a count on, a press only slides the choices out. */
    if (!out && shown) { setOut(true); return; }
    setOut(nextIter(shown) > 0);
    const box = lastPromptBox();
    if (box && !isCoordinatorBox(box) && box.isConnected) {
      const n = nextIter(countIn(box)) as Iterations;
      changeBox(box, (text, caret) => setIterations(text, caret, n));
      setShown(n);
      return;
    }
    const n = nextIter(useIterations.getState().n) as Iterations;
    useIterations.setState((s) => ({ n, at: s.at + 1 }));
    setShown(n);
  };
  const said = shown ? `Iterations: ${shown} takes (${iterCost(shown as Iterations)} estimated) on the prompt you typed in last. ${out ? `Press for ${nextIter(shown) || "off"}, or pick who makes them.` : "Press to pick who makes them."}` : "Iterations: press for 3 takes on the prompt you typed in last and pick who makes them; press again for 6, 9, then off";
  return (
    <>
    <button ref={key} type="button" data-void-iter={shown} data-iter-square={look} aria-pressed={shown > 0} aria-expanded={out} aria-label={said} title={said}
      onPointerDown={(e) => e.preventDefault()} onClick={press} style={iterSquareStyle(look, size, shown)}>
      {shown ? (
        look === "i6"
          ? <span data-iter-n={shown} style={{ display: "grid", gridTemplateColumns: "repeat(3, 2px)", gap: 1 }}>{Array.from({ length: shown }, (_, i) => <i key={i} style={{ width: 2, height: 2, borderRadius: 1, background: "#2a1a00" }} />)}</span>
          : <span data-iter-n={shown} style={{ fontSize: Math.round(size * 0.68) }}>{shown}</span>
      ) : <IterGlyphMark size={size - 3} />}
    </button>
    {out ? <KeyFan kind="iterations" anchor={key} onShut={() => setOut(false)} /> : null}
    </>
  );
}
