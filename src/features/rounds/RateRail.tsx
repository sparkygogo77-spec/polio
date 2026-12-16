"use client";
/**
 * ⭐ RATEPLUS (J, 12 Dec 2026, on the row of ten pips: "this ends up covering my tweak button, maybe only expand on hover?
 * make the 1-10 a vertical thing instead"): the rating stands up the right side of the picture, in its own pixels, 10 at the
 * top. Pointing at it (or pressing its face, for touch) opens the sheet to its left: scales, reasons, parts, tags, words. The
 * sheet stays between the same top and bottom as the rail, so no button of the rows above or below is ever under it.
 * 🧠 SIMFABLE (J, 16 Dec: "theres no reason the 1-10 vertical panel should run further below the 1 option at the bottom"):
 * the rail is as tall as its face and ten buttons (PIP_H each), never more; with less room the buttons shrink. The space
 * it is given below that is left to the picture (no box, no presses caught there).
 */
import * as React from "react";
import { SCORES, SCORE_FACE, scoreColour } from "@/features/verdict/verdictRules";
import { useVerdictLog, useVerdicts } from "@/features/verdict/verdictStore";
import { setDraft, useDrafts } from "@/features/verdict/drafts";
import { SendRound } from "@/features/verdict/SendRound";
import type { RoundSend } from "@/features/verdict/roundSend";
import { VerdictButtons } from "@/features/verdict/VerdictButtons";
import { hasRates, type Kind } from "./rateRules";
import { ratesOf, useRates, type RoundAbout } from "./rates";
import { RateScales } from "./RateScales";
import "@/features/verdict/autoSave";
import { KindChip } from "./KindChip";

export const RAIL_W = 40, SHEET_W = 262;
/** One button's height, and the whole rail's: face 22 + ten buttons + gaps 2 + padding 4 + border 1. */
export const PIP_H = 26, RAIL_H = 22 + 10 * PIP_H + 10 * 2 + 8 + 2;
const UP = [...SCORES].reverse();

export function RateRail({ question, option, label, desc, fresh, meshes, kind, about, see, disabled, onOpen, send, style, side = "right" }: {
  question: string; option: string; label: string; desc?: string; fresh?: string; meshes?: readonly string[]; kind: Kind; about?: RoundAbout;
  /** Ways to look at it before he rates it (first person, third person, play). */ see?: React.ReactNode;
  /** 🎚 RATESEND: the round's Send, at the foot of the sheet. */ send?: RoundSend; disabled?: boolean; onOpen?: (open: boolean) => void; style?: React.CSSProperties;
  /** ⭐ RATEPANEL (J, note 27: "when i open a option to the left a thin verical panel of 1-10 opens"): the side the rail stands on; its sheet opens toward the picture. */ side?: "left" | "right";
}) {
  const went = useVerdicts((s) => s.all[question]?.[option]), draft = useDrafts((s) => s.all[question]?.[option]), mine = draft?.score ? draft : went;
  const more = useRates((s) => hasRates(ratesOf(s.all, question, option)));
  const away = useVerdictLog((s) => s.outbox.some((o) => o.question === question && o.option === option)), waiting = away;
  const [over, setOver] = React.useState<number | null>(null);
  const [open, setOpen] = React.useState(false);
  const root = React.useRef<HTMLDivElement>(null), shut = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const told = React.useRef(onOpen); told.current = onOpen;
  React.useEffect(() => { told.current?.(open); }, [open]);
  React.useEffect(() => () => { if (shut.current) clearTimeout(shut.current); told.current?.(false); }, []);
  const stay = () => { if (shut.current) clearTimeout(shut.current); shut.current = null; };
  const enter = () => { stay(); setOpen(true); };
  /* Words being typed keep it open; else it folds a moment after the pointer is gone. */
  const leave = () => { stay(); shut.current = setTimeout(() => { const a = document.activeElement as HTMLElement | null; if (a && root.current?.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName)) return; setOpen(false); setOver(null); }, 220); };
  const rate = (n: number) => { if (!disabled) setDraft(question, option, { score: n, at: Date.now() }); };
  const at = over ?? mine?.score ?? null, face = at ? SCORE_FACE[at]! : null;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <div ref={root} data-rate-rail={option} data-rate-rail-for={question} data-rate-score={mine?.score ?? ""} data-open={open ? "1" : "0"} data-markup-pass="" onPointerEnter={(e) => { if (e.pointerType !== "touch") enter(); }} onPointerLeave={(e) => { if (e.pointerType !== "touch") leave(); }}
      onFocus={enter} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null) && !e.currentTarget.matches(":hover")) leave(); }}
      onPointerDown={stop} onPointerUp={stop} onWheel={stop} onDoubleClick={stop} onClick={stop} onKeyDown={(e) => { if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); (document.activeElement as HTMLElement | null)?.blur(); } }}
      style={{ position: "absolute", width: RAIL_W, cursor: "default", ...style, pointerEvents: "none" }}>
      <div role="group" data-rate-rail-box="" aria-label={`Rate ${option.toUpperCase()} from 1 to 10`} style={{ position: "absolute", top: 0, left: 0, right: 0, height: "100%", maxHeight: RAIL_H, pointerEvents: "auto", display: "flex", flexDirection: "column", gap: 2, padding: 4, boxSizing: "border-box", borderRadius: 9, background: "rgba(10,8,26,.94)", border: `1px solid ${mine?.score ? scoreColour(mine.score) : "rgba(190,200,255,.24)"}` }} onPointerLeave={() => setOver(null)}>
        <button type="button" data-rate-rail-face="" aria-expanded={open} title={`Rate ${option.toUpperCase()}: the number, and why`} onPointerDown={(e) => { if (e.pointerType === "touch") { e.preventDefault(); setOpen((v) => !v); } }}
          style={{ position: "relative", flex: "none", height: 22, padding: 0, border: 0, background: "transparent", color: "#fff", fontSize: 16, lineHeight: "22px", cursor: "pointer" }}>{face ? face.face : "⭐"}{waiting || more ? <i aria-hidden title={waiting ? "Sent: it arrives when the Helper is back" : "It has your reasons too"} style={{ position: "absolute", right: 1, top: 1, width: 6, height: 6, borderRadius: 3, background: waiting ? "#ff6b6b" : "#8fd0ff" }} /> : null}</button>
        {UP.map((n) => {
          const lit = at != null && n <= at, c = scoreColour(at ?? n);
          return <button key={n} type="button" data-rate-pip={n} aria-pressed={mine?.score === n} aria-label={`${n} out of 10: ${SCORE_FACE[n]!.word}`} title={`${n}/10 ${SCORE_FACE[n]!.face} ${SCORE_FACE[n]!.word}`} disabled={disabled} onPointerEnter={() => setOver(n)} onClick={() => rate(n)}
            style={{ flex: `0 1 ${PIP_H}px`, minHeight: 0, padding: 0, borderRadius: 5, fontSize: 11, lineHeight: 1, fontWeight: 900, cursor: "pointer", color: lit ? "#04121c" : "rgba(255,255,255,.6)", background: lit ? c : "rgba(255,255,255,.07)", border: `1px solid ${mine?.score === n ? "#fff" : lit ? c : "rgba(255,255,255,.16)"}` }}>{n}</button>;
        })}
      </div>
      {open ? (
        <div data-rate-sheet={option} role="dialog" aria-label={`Why, for ${option.toUpperCase()}`} style={{ position: "absolute", ...(side === "left" ? { left: RAIL_W, paddingLeft: 6 } : { right: RAIL_W, paddingRight: 6 }), top: 0, maxHeight: "100%", width: SHEET_W, boxSizing: "border-box", display: "flex", pointerEvents: "auto" }}>
          <div className="flex min-w-0 flex-1 flex-col" style={{ gap: 8, padding: "8px 10px", borderRadius: 10, overflowY: "auto", background: "rgba(10,8,26,.97)", border: "1px solid rgba(190,200,255,.28)", boxShadow: "0 0 14px rgba(120,140,255,.25)", color: "#f6f1ff", font: "600 11.5px Inter, system-ui, sans-serif" }}>
            <div className="flex items-center" style={{ gap: 6 }}>
              <b style={{ fontSize: 14 }}>{option.toUpperCase()}</b><b className="min-w-0 flex-1 truncate" data-rate-rail-word="" style={{ fontSize: 12.5, color: at ? scoreColour(at) : "#a9b6c8" }}>{at ? `${at}/10 ${face!.word}` : "Rate it"}</b><KindChip kind={kind} small />
            </div>
            {see}
            <RateScales question={question} option={option} label={label} desc={desc} fresh={fresh} meshes={meshes} kind={kind} about={about} />
            <VerdictButtons key={`${question}:${option}`} bare question={question} option={option} disabled={disabled} size="tiny" subject={`${label} ${desc ?? ""}`} />
            {send ? <SendRound {...send} style={{ position: "sticky", bottom: -8, padding: "6px 0", background: "rgba(10,8,26,.97)" }} /> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
