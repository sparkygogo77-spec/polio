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
 */
import * as React from "react";
import { useIterations, type Iterations } from "@/features/markup/store";
import { ITER_STEPS, iterCost } from "../askRow";
import { setIterations, tokensIn } from "./inlineTokens";
import { changeBox, isCoordinatorBox, lastPromptBox, watchPromptFocus } from "./mention/focus";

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
  React.useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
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
      <button type="button" data-void-iter={iter} aria-pressed={iter > 0} aria-expanded={open}
        title={iter ? `Iterations: ${iter} takes, ${iterCost(iter)} estimated. Press to change.` : "Iterations: off. Press to pick 3, 6 or 9 takes, from close to bold"}
        onClick={toggle} data-void-iter-to={other ? "typed-box" : "coordinator"}
        data-void-iter-glyph-key={glyph ? "" : undefined}
        style={buttonStyle ?? { height: 26, padding: "0 9px", borderRadius: 7, fontSize: 11.5, fontWeight: 800, color: iter ? "#04121c" : ink, textShadow: iter ? "none" : edge, background: iter ? tone : "transparent", border: `1px solid ${iter ? tone : "rgba(255,255,255,.22)"}`, cursor: "pointer" }}>
        {children ?? <>Iterations{iter ? ` · ${iter} · ${iterCost(iter)}` : ""}</>}
      </button>
      {open ? (
        <span role="menu" data-void-iter-menu="" style={{ position: "absolute", bottom: "calc(100% + 4px)", ...(glyph ? { right: 0 } : { left: 0 }), zIndex: 30, display: "flex", gap: 4, padding: 4, borderRadius: 8, background: "rgba(8,6,16,.97)", border: `1px solid ${tone}`, whiteSpace: "nowrap" }}>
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
    </span>
  );
}
