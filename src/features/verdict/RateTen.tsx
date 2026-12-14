"use client";
/**
 * ⭐ RATE10 (J, 11 Dec 2026: "give me a new way to rate instead of pick bad or try again, let me give it a 1/10 rating
 * each in a fun and interactive way each option"). Ten pips in a row: pointing at one lights every pip up to it in its
 * colour (red through amber to green, gold for 10) and the face beside them changes with the word for that score; a
 * press rates the option (the round's Send sends it; the face pops; 8 and up throws sparks, 3 and down shudders). With the
 * row focused, the keys 1 to 9 and 0 (for 10) rate too, and the arrow keys move along it.
 */
import * as React from "react";
import { SCORES, SCORE_FACE, scoreColour, scoreOfKey } from "./verdictRules";

const CSS = `
@keyframes rate10-pop { 0% { transform: scale(1) } 35% { transform: scale(1.55) rotate(-8deg) } 70% { transform: scale(.92) rotate(4deg) } 100% { transform: scale(1) } }
@keyframes rate10-shudder { 0%,100% { transform: translateX(0) } 20% { transform: translateX(-3px) rotate(-6deg) } 40% { transform: translateX(3px) rotate(6deg) } 60% { transform: translateX(-2px) } 80% { transform: translateX(2px) } }
@keyframes rate10-spark { 0% { opacity: 1; transform: translate(-50%, -50%) scale(.6) } 100% { opacity: 0; transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.1) } }
[data-rate-pip] { transition: transform .12s ease, background .12s ease, box-shadow .12s ease; }
[data-rate-pip]:hover, [data-rate-pip]:focus-visible { transform: translateY(-2px) scale(1.18); }
[data-rate-pip]:active { transform: scale(.9); }
@media (prefers-reduced-motion: reduce) { [data-rate-face], [data-rate-spark] { animation: none !important } }
`;

const SPARKS = [[-18, -14], [16, -16], [22, 4], [-22, 6], [0, -22], [10, 16], [-10, 16]] as const;

export function RateTen({ score, onRate, disabled, size = "small", label }: { score?: number; onRate: (n: number) => void; disabled?: boolean; size?: "small" | "tiny"; /** What is being rated, for the buttons' names. */ label: string }) {
  const [hover, setHover] = React.useState<number | null>(null);
  const [burst, setBurst] = React.useState<{ n: number; id: number } | null>(null);
  const shown = hover ?? score ?? null;
  const pip = size === "tiny" ? 11 : 13, gap = size === "tiny" ? 2 : 3, font = size === "tiny" ? 10.5 : 11.5;
  const rate = (n: number) => {
    if (disabled) return;
    setBurst({ n, id: Date.now() });
    onRate(n);
  };
  React.useEffect(() => { if (!burst) return; const t = setTimeout(() => setBurst(null), 650); return () => clearTimeout(t); }, [burst]);
  const onKey = (e: React.KeyboardEvent) => {
    const n = scoreOfKey(e.key);
    if (n) { e.preventDefault(); e.stopPropagation(); rate(n); return; }
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault(); e.stopPropagation();
      const cur = Number((document.activeElement as HTMLElement | null)?.dataset?.ratePip) || score || 0;
      const next = Math.max(1, Math.min(10, cur + (e.key === "ArrowRight" ? 1 : -1)));
      (e.currentTarget.querySelector(`[data-rate-pip="${next}"]`) as HTMLElement | null)?.focus();
      setHover(next);
    }
  };
  const face = shown ? SCORE_FACE[shown] : null;
  const anim = burst ? (burst.n <= 3 ? "rate10-shudder .45s ease" : "rate10-pop .5s ease") : undefined;
  return (
    <span data-rate10="" data-rate-score={score ?? ""} role="group" aria-label={`Rate ${label} from 1 to 10`} className="inline-flex min-w-0 max-w-full flex-wrap items-center" style={{ gap: "2px 6px" }}
      onKeyDown={onKey} onPointerLeave={() => setHover(null)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHover(null); }}>
      <style>{CSS}</style>
      <span className="inline-flex shrink-0 items-center" style={{ gap }}>
        {SCORES.map((n) => {
          const lit = shown != null && n <= shown;
          const c = scoreColour(shown ?? n);
          return (
            <button key={n} type="button" data-rate-pip={n} aria-pressed={score === n} disabled={disabled}
              aria-label={`${n} out of 10: ${SCORE_FACE[n]!.word}`} title={`${n}/10 ${SCORE_FACE[n]!.face} ${SCORE_FACE[n]!.word}`}
              onPointerEnter={() => setHover(n)} onFocus={() => setHover(n)} onClick={() => rate(n)}
              style={{
                width: pip, height: pip + 5, padding: 0, borderRadius: 4, cursor: disabled ? "default" : "pointer",
                background: lit ? c : "rgba(255,255,255,.08)", border: `1px solid ${lit ? c : "rgba(255,255,255,.22)"}`,
                boxShadow: score === n ? `0 0 0 1px #fff, 0 0 8px ${c}` : lit ? `0 0 6px ${c}66` : "none",
                fontSize: 8, lineHeight: 1, fontWeight: 900, color: lit ? "#04121c" : "rgba(255,255,255,.45)",
              }}>
              {n === 10 ? "10" : n}
            </button>
          );
        })}
      </span>
      <span data-rate-said="" className="relative inline-flex items-center" style={{ gap: 4, /* one fixed width: the words changing under the pointer must never move the pips */ width: size === "tiny" ? 104 : 116, flex: "none", overflow: "visible", fontSize: font, fontWeight: 900, whiteSpace: "nowrap", color: shown ? scoreColour(shown) : "rgba(255,255,255,.55)" }}>
        <span key={burst?.id ?? 0} data-rate-face="" aria-hidden style={{ display: "inline-block", fontSize: font + 3, animation: anim }}>{face ? face.face : "⭐"}</span>
        <span aria-live="polite">{shown ? `${shown}/10 ${face!.word}` : "Rate 1-10"}</span>
        {burst && burst.n >= 8 ? SPARKS.map(([dx, dy], i) => (
          <span key={`${burst.id}:${i}`} data-rate-spark="" aria-hidden className="pointer-events-none absolute"
            style={{ left: 8, top: "50%", fontSize: 10, ["--dx" as string]: `${dx}px`, ["--dy" as string]: `${dy}px`, animation: "rate10-spark .6s ease-out forwards" } as React.CSSProperties}>
            {burst.n >= 10 ? "🔥" : "✨"}
          </span>
        )) : null}
      </span>
    </span>
  );
}
