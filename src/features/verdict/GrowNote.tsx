"use client";
/**
 * 🗂 SHELF (J, 1 Dec 2026 21:51, on a round note: "this textbox I'm using should be able to float and expand a little
 * over its surrounding menu so I can see the whole prompt").
 *
 * A one-line note that grows as J types: once his words outgrow the line it lifts off and floats over the menu around
 * it (wider, and as tall as the words, up to half the screen), so the whole prompt shows. Esc or a press anywhere
 * else puts it back to one line, his words kept; Esc on the one line closes it. Enter sends (Shift + Enter: new line).
 */
import * as React from "react";

const LINE = 24;

export interface GrowNoteProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  font?: number;
  /** Esc on the one line (not grown): the caller closes its line. */
  onEscape?: () => void;
  "aria-label"?: string;
  "data-verdict-words"?: string;
  /** 🖼 PROMPTPICS: paste and drop of pictures (usePromptPictures().field). */
  pictures?: Pick<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "onPaste" | "onDragOver" | "onDrop">;
}

export const GrowNote = React.forwardRef<HTMLTextAreaElement, GrowNoteProps>(function GrowNote({ value, onChange, placeholder, font = 11.5, onEscape, pictures, ...rest }, outer) {
  const slot = React.useRef<HTMLSpanElement>(null);
  const area = React.useRef<HTMLTextAreaElement>(null);
  React.useImperativeHandle(outer, () => area.current!, []);
  /* Where it floats: the line's own corner, wider and taller; null while it sits on its line. */
  type Box = { left: number; top: number; width: number; height: number };
  const [float, setFloatState] = React.useState<Box | null>(null);
  const floatRef = React.useRef<Box | null>(null);
  /* Only a real change re-renders (a fresh object each measure looped React). */
  const setFloat = React.useCallback((b: Box | null) => {
    const o = floatRef.current;
    if (b === o || (b && o && Math.abs(b.left - o.left) < 1 && Math.abs(b.top - o.top) < 1 && Math.abs(b.width - o.width) < 1 && Math.abs(b.height - o.height) < 1)) return;
    floatRef.current = b; setFloatState(b);
  }, []);

  const measure = React.useCallback((force = false) => {
    const s = slot.current, a = area.current;
    if (!s || !a) return;
    /* No words yet: stays on its line (a long placeholder in a narrow cell must not lift it). */
    if (document.activeElement !== a || !a.value) { setFloat(null); return; }
    const r = s.getBoundingClientRect();
    /* It keeps its right edge (Send and × stay free) and grows left and up (the tags under it stay free). */
    const width = Math.max(r.width, Math.min(460, r.right - 8));
    if (!floatRef.current && !force) {
      /* Still on its line: lift it only once the words no longer fit there. */
      if (a.scrollHeight <= a.clientHeight + 2 && a.scrollWidth <= a.clientWidth + 2) return;
    }
    /* As tall as the words at the floating width, at most half the screen. */
    const probe = a.style.height, wide = a.style.width;
    a.style.width = `${width}px`; a.style.height = "auto";
    const need = a.scrollHeight;
    a.style.height = probe; a.style.width = wide;
    const height = Math.max(LINE, Math.min(need + 2, Math.round(window.innerHeight * 0.5)));
    const top = Math.max(8, r.bottom - height);
    setFloat({ left: r.right - width, top, width, height });
  }, [setFloat]);

  React.useLayoutEffect(() => { measure(); }, [value, measure]);
  /* A panel that is moved or scaled with a transform makes "fixed" start from its corner, not the screen's: put it back. */
  React.useLayoutEffect(() => {
    const a = area.current;
    if (!float || !a) return;
    const r = a.getBoundingClientRect();
    const dx = float.left - r.left, dy = float.top - r.top;
    if (Math.abs(dx) > 1) a.style.left = `${float.left + dx}px`;
    if (Math.abs(dy) > 1) a.style.top = `${float.top + dy}px`;
  }, [float]);
  React.useEffect(() => {
    if (!float) return;
    const again = () => measure(true);
    window.addEventListener("resize", again);
    window.addEventListener("scroll", again, true);
    return () => { window.removeEventListener("resize", again); window.removeEventListener("scroll", again, true); };
  }, [float, measure]);

  return (
    <span ref={slot} data-grow-note={float ? "grown" : "line"} className="relative min-w-0 flex-1" style={{ height: LINE, display: "block" }}>
      <textarea
        ref={area}
        {...rest}
        {...pictures}
        rows={1}
        cols={1}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setFloat(null)}
        onFocus={() => measure()}
        onKeyDown={(e) => {
          if (e.key === "Escape") { e.stopPropagation(); if (float) { setFloat(null); area.current?.blur(); } else onEscape?.(); return; }
          if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); area.current?.form?.requestSubmit(); }
        }}
        className="rounded-md"
        style={{
          display: "block", resize: "none", boxSizing: "border-box", padding: "3px 7px", fontSize: font, lineHeight: 1.35, color: "#fff",
          fontFamily: "inherit", whiteSpace: "pre-wrap", overflowWrap: "anywhere",
          ...(float
            ? { position: "fixed", left: float.left, top: float.top, width: float.width, height: float.height, zIndex: 2147483000, overflowY: "auto", background: "rgba(8,6,18,.97)", border: "1px solid rgba(165,180,255,.7)", boxShadow: "0 10px 30px rgba(0,0,0,.6), 0 0 14px rgba(165,180,255,.25)" }
            : { position: "relative", width: "100%", height: LINE, overflow: "hidden", background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.25)" }),
        }}
      />
    </span>
  );
});
