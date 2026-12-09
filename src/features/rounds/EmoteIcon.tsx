"use client";
/**
 * 🗳 ROUNDTIDY: an animation option's universal emote (`clipEmote.ts`), drawn in one of four looks J picks from a round.
 * The look is kept in this browser (`polio.emote.look`); `?emote=e3` on the address shows one look (the round's pictures).
 */
import * as React from "react";
import { EMOTE_LOOKS, emoteLookOf, type Emote, type EmoteLook } from "./clipEmote";

const KEY = "polio.emote.look";
const subs = new Set<() => void>();
function readLook(): string {
  try { const q = new URLSearchParams(window.location.search).get("emote"); if (q && EMOTE_LOOKS.some((l) => l.id === q)) return q; return localStorage.getItem(KEY) ?? "e1"; } catch { return "e1"; }
}
/** Set the emote look (one of EMOTE_LOOKS' ids). */
export function setEmoteLook(id: string) { try { localStorage.setItem(KEY, id); } catch { /* this page only */ } subs.forEach((f) => f()); }
export function useEmoteLook(): EmoteLook {
  const id = React.useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, readLook, () => "e1");
  return emoteLookOf(id);
}

const EMOJI = "'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif";

/** The emote, `size` the height of the row's picture spot (the still it replaces was 35 px). */
export function EmoteIcon({ e, look, size = 40, k }: { e: Emote; look: EmoteLook; size?: number; k: string }) {
  const common = { "data-qbox-emote": e.id, "data-emote-look": look.id, "data-emote-key": k, title: e.word, "aria-hidden": true } as const;
  const glyph = (px: number): React.CSSProperties => ({ fontFamily: EMOJI, fontSize: px, lineHeight: 1 });
  if (look.id === "e2") {
    return (
      <span {...common} className="grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, border: `2.5px solid ${e.colour}`, background: `${e.colour}26`, boxShadow: `0 0 10px ${e.colour}88` }}>
        <span style={glyph(Math.round(size * 0.56))}>{e.emoji}</span>
      </span>
    );
  }
  if (look.id === "e3") {
    return (
      <span {...common} className="inline-flex shrink-0 items-center rounded-full" style={{ height: Math.round(size * 0.8), padding: "0 9px 0 5px", gap: 5, background: e.colour, color: "#0b0714", fontWeight: 900, fontSize: 11.5, fontFamily: "Inter, system-ui, sans-serif", minWidth: Math.round(size * 1.6) }}>
        <span style={glyph(Math.round(size * 0.5))}>{e.emoji}</span>{e.word}
      </span>
    );
  }
  if (look.id === "e4") {
    return (
      <span {...common} className="flex shrink-0 flex-col items-center" style={{ width: size, gap: 2 }}>
        <span style={glyph(Math.round(size * 0.78))}>{e.emoji}</span>
        <i style={{ display: "block", width: "80%", height: 3, borderRadius: 2, background: e.colour }} />
      </span>
    );
  }
  return (
    <span {...common} className="grid shrink-0 place-items-center rounded-lg" style={{ width: Math.round(size * 1.15), height: size, background: `linear-gradient(160deg, ${e.colour}, ${e.colour}aa)`, border: `1px solid ${e.colour}` }}>
      <span style={{ ...glyph(Math.round(size * 0.62)), filter: "drop-shadow(0 1px 1px rgba(0,0,0,.45))" }}>{e.emoji}</span>
    </span>
  );
}
