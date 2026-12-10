"use client";
/**
 * 🏠 HOMEHUB (J, 10 Dec, on Home's creature card: "these buttons shouldnt be hidden the walk run death all these
 * animations are perfect this is what we should use for our animation map ... single camera shots for every preview,
 * make buttons icons/emojis the same as in our animations map, maybe we should have a mini animation map preview under
 * these cards that only pops up on hover for each like the buttons would (icon buttons over word here) the word can pop
 * up when you hover a button only").
 *
 * The card's moves, always shown under it: one icon key per clip, the animation map's icon for that motion. Hovering a
 * key plays that move on the card itself (the card's one fixed camera) and pops its word up; a press keeps it playing.
 */
import * as React from "react";
import { Square } from "lucide-react";
import { IconOf } from "@/features/animmap/icons";
import { clipIcon, clipNamesOf } from "./clipNames";
import { clipLabel, playableClips } from "./cardPlay";
import { playOnCard, stopCard, useCardPlay } from "./CardPlayer";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";

/** The clip names of `url`, read once the card is near the view. */
function useNames(url: string | null, box: React.RefObject<HTMLElement | null>): string[] | null {
  const [names, setNames] = React.useState<string[] | null>(null);
  React.useEffect(() => {
    if (!url || !box.current) return;
    let gone = false;
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      void clipNamesOf(url).then((n) => { if (!gone) setNames(n); });
    }, { rootMargin: "300px" });
    io.observe(box.current);
    return () => { gone = true; io.disconnect(); };
  }, [url, box]);
  return names;
}

export function MoveIcons({ card, url, tint }: { card: string; url: string | null; tint: string }) {
  const box = React.useRef<HTMLDivElement>(null);
  const play = useCardPlay((s) => (s.card === card ? s : null));
  /* The take playing on the card (a pressed take), else the card's own file. */
  const at = play?.url ?? url;
  const read = useNames(at, box);
  const clips = playableClips(play?.url && play.clips.length ? play.clips : read ?? []);
  const [word, setWord] = React.useState<string | null>(null);
  const pressed = play?.by === "press";
  if (!at) return null;
  return (
    <div ref={box} data-hub-card-clips={card} data-hub-moves={clips.length} style={{ position: "relative", display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap", minHeight: 28 }}>
      {clips.map((c) => {
        const on = play?.clip === c;
        return (
          <button key={c} type="button" data-hub-card-clip={c} data-icon={clipIcon(c)} aria-pressed={on} aria-label={clipLabel(c)}
            onPointerEnter={() => { setWord(c); if (!pressed) playOnCard(card, at, c, "hover"); }}
            onPointerLeave={() => setWord((w) => (w === c ? null : w))}
            onFocus={() => setWord(c)} onBlur={() => setWord((w) => (w === c ? null : w))}
            onClick={() => playOnCard(card, at, c, "press")}
            style={{ position: "relative", display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: 14, cursor: "pointer", border: `1px solid ${on ? tint : `${tint}44`}`, background: on ? `${tint}33` : "rgba(8,6,20,0.5)", transition: "transform 90ms ease, border-color 120ms ease" }}>
            <IconOf icon={clipIcon(c)} size={14} colour={on ? INK : DIM} />
            {word === c ? (
              <span data-hub-clip-word={c} style={{ position: "absolute", top: "100%", left: "50%", transform: "translate(-50%, 4px)", zIndex: 3, pointerEvents: "none", whiteSpace: "nowrap", padding: "2px 7px", borderRadius: 6, background: "rgba(4,3,12,0.94)", border: `1px solid ${tint}88`, color: INK, font: `600 11px ${SANS}` }}>{clipLabel(c)}</span>
            ) : null}
          </button>
        );
      })}
      {!clips.length && !read ? <span style={{ color: DIM, font: `500 11px ${SANS}` }}>reading its moves…</span> : null}
      {pressed ? (
        <button type="button" data-hub-card-stop={card} aria-label="Stop" title="Stop: back to the picture" onClick={stopCard}
          style={{ marginLeft: "auto", display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: 14, cursor: "pointer", border: `1px solid ${EDGE}`, background: "transparent", color: DIM }}><Square size={12} /></button>
      ) : null}
    </div>
  );
}
