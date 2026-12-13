"use client";
/**
 * 🏷 CHIPSNEXT: the one chip every place draws (prompt box, notes, chat pane, rounds, every prompt box's picture row): a symbol
 * and a word in the look J chose (`look.ts`, `chips.css`). A right press on any of them opens the looks (`ChipMenu.tsx`,
 * opened by `studio/interface/pick/ChipLayer.tsx`).
 */
import * as React from "react";
import { create } from "zustand";
import { restoreSmall, saveSmall } from "@/core/keepSmall";
import { useInk } from "@/features/markup/noteInks";
import { ModelIcon, type ModelKind } from "../../icons";
import { CHIP_PREFS, cleanChipPrefs, drawnAs, inkOf, lookOf, type ChipKind, type ChipLook, type ChipPrefs } from "./look";
import type { SentChip } from "./sentChips";
import { ChipGlyph } from "./glyphs";
import "./chips.css";

const KEY = "polio.chips.look.v1";
const useLooks = create<{ prefs: ChipPrefs }>(() => ({ prefs: CHIP_PREFS }));
const take = (text: string | null) => { if (!text) return; try { useLooks.setState({ prefs: cleanChipPrefs(JSON.parse(text)) }); } catch { /* the looks in use stay */ } };
let loaded = false;
/** Read once, after the first paint (the server draws the standing look). */
export function loadChipLooks() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try { take(window.localStorage.getItem(KEY)); } catch { /* the standing look */ }
  restoreSmall(KEY, take);
  window.addEventListener("storage", (e) => { if (e.key === KEY) take(e.newValue); });
}
export function setChipPrefs(next: ChipPrefs) {
  useLooks.setState({ prefs: next });
  saveSmall(KEY, JSON.stringify(next));
}
export const useChipPrefs = () => useLooks((s) => s.prefs);

export interface ChipProps {
  kind: ChipKind;
  /** The word, or what stands in its place (a picture). */
  children?: React.ReactNode;
  /** The symbol, when it is not the kind's own. */
  glyph?: React.ReactNode;
  /** Its own colour (a note's). */
  ink?: string;
  /** A picture behind it, whole, between the symbol and the word. */
  art?: string;
  /** Drawn over its own letters in a prompt box. */
  over?: boolean;
  /** As tall as the picture in it. */
  tall?: boolean;
  title?: string;
  /** Another look than the one chosen (the menu draws all nine). */
  look?: ChipLook;
  attrs?: Record<string, string | undefined>;
}

/**
 * A chip over its letters, when the line breaks inside them ("[model Opus" / "medium]"): an inline in two pieces gives a box
 * of no width, so the chip goes whole on the wider piece. Read after every draw of the line (each key press is one).
 */
function useOverLetters(me: React.RefObject<HTMLSpanElement | null>, over: boolean | undefined) {
  React.useLayoutEffect(() => {
    const el = me.current, letters = over ? el?.parentElement : null;
    if (!el || !letters) return;
    const pieces = [...letters.getClientRects()].filter((r) => r.width > 0);
    const s = el.style;
    if (pieces.length < 2) { if (s.width) { s.left = s.top = s.right = s.bottom = s.width = s.height = ""; } return; }
    const at = pieces.reduce((a, b) => (b.width > a.width ? b : a)), first = pieces[0]!;
    s.right = s.bottom = "auto";
    s.left = `${at.left - first.left + 1}px`; s.top = `${at.top - first.top}px`; s.width = `${at.width - 2}px`; s.height = `${at.height}px`;
  });
}

export function Chip({ kind, children, glyph, ink, art, over, tall, title, look, attrs }: ChipProps) {
  React.useEffect(loadChipLooks, []);
  const prefs = useChipPrefs();
  const me = React.useRef<HTMLSpanElement>(null);
  useOverLetters(me, over);
  return (
    <span {...attrs} ref={me} className="pchip" data-chip-kind={kind} data-look={drawnAs(look ?? lookOf(prefs, kind), kind)} data-chip-over={over ? "" : undefined} data-chip-art={art ? "" : undefined} data-chip-tall={tall ? "" : undefined} title={title}
      style={{ ["--c" as string]: ink ?? inkOf(prefs, kind), ...(art ? { backgroundImage: `url("${art}")`, backgroundSize: "contain" } : {}) }}>
      <i aria-hidden>{glyph ?? <ChipGlyph kind={kind} />}</i>
      {children === undefined || children === null ? null : <b>{typeof children === "string" || typeof children === "number" ? <span>{children}</span> : children}</b>}
    </span>
  );
}

/** The symbol of a chip whose kind has several: the model's own mark, Gemini's two jobs. */
export const glyphOf = (c: Pick<SentChip, "kind" | "model" | "effort" | "job">) =>
  c.kind === "model" && c.model ? <ModelIcon kind={c.model.toLowerCase() as ModelKind} effort={c.effort} size={13} /> : c.kind === "gem" && c.job === "create" ? <ChipGlyph kind="gem" create /> : undefined;

/** A chip in words that were sent: hover says what it stood for. */
export function WordChip({ chip }: { chip: SentChip }) {
  const noteInk = useInk();
  /* A note's chip wears that note's own colour, as it does in the prompt and the notes. */
  const ink = chip.kind === "note" ? noteInk(Number(chip.word.slice(1)) - 1) : undefined;
  return <Chip kind={chip.kind} glyph={glyphOf(chip)} ink={ink} title={chip.whole} attrs={{ "data-sent-chip": chip.kind }}>{chip.word}</Chip>;
}
