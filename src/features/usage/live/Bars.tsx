"use client";
/**
 * 📊 USAGELINES (J, 12 Dec 2026: "the bars were meant to be sized from the left based on token count and listed by recency and
 * match the color of the chat and have the icon and information along the bar", "throw keys on teh bars for more information";
 * "i want my dropdown of changed files as a summary of everthing that happened, in order of along the line though so its clear
 * what are the steeper status'"): one chat's bar, and what it did in order. Used by the C-Panel's Usage page and "All time".
 */
import * as React from "react";
import { ChevronDown, ChevronUp, Gauge } from "lucide-react";
import { tok } from "../../agents/graph/tokenLay";
import type { FactStep } from "../usageFacts";
import { useInkMenu, useStatusInk } from "./StatusInk";
import { STATUS, STEEP, spanOf, summaryOf } from "./lineStatus";

const INK = "#f6f1ff", MUTED = "#c9c2dd", GREEN = "#4ee08a", RED = "#ff7b7b";
const keyLook: React.CSSProperties = { flex: "none", display: "grid", placeItems: "center", width: 24, height: 22, padding: 0, borderRadius: 6, background: "rgba(8,4,16,.6)", border: "1px solid rgba(255,255,255,.28)", color: INK, cursor: "pointer" };

export interface BarChat { id: string; label: string; emoji: string; colour: string; tokens: number; steps: FactStep[] | null }

/** `most`: the biggest chat's tokens, a full bar. `info`: short facts along the bar. `onCard`: opens the chat's whole card. */
export function TokenBar({ chat, most, info, title, press, onCard }: { chat: BarChat; most: number; info: React.ReactNode; title?: string; press?: string; onCard?: () => void }) {
  const [open, setOpen] = React.useState(false);
  const share = most > 0 ? Math.max(0.02, Math.min(1, chat.tokens / most)) : 0;
  const did = !!chat.steps?.length;
  return (
    <div data-usage-bar={chat.id} style={{ flex: "none", minWidth: 0, contentVisibility: open ? undefined : "auto", containIntrinsicSize: "auto 34px" }}>
      <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 5, minHeight: 34, padding: "0 5px 0 0", borderRadius: 9, overflow: "hidden", background: "rgba(8,4,16,.72)", border: `1px solid ${chat.colour}66` }}>
        <span aria-hidden data-usage-bar-fill={Math.round(share * 100)} style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${share * 100}%`, background: `linear-gradient(90deg, ${chat.colour}8c, ${chat.colour}5c)`, borderRight: `3px solid ${chat.colour}` }} />
        <button type="button" data-cpage-usage={press} title={title} onClick={onCard ?? (() => setOpen((o) => !o))} className="text-left" style={{ position: "relative", display: "flex", flex: "1 1 0", minWidth: 0, alignItems: "center", gap: 7, minHeight: 34, padding: "3px 0 3px 8px", background: "none", border: 0, color: INK, cursor: "pointer", textShadow: "0 1px 3px #000, 0 0 2px #000" }}>
          <span data-usage-bar-icon="" style={{ flex: "none", fontSize: 15 }}>{chat.emoji}</span>
          <span style={{ flex: "1 1 0", minWidth: 0 }}>
            <b style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12, lineHeight: "14px" }}>{chat.label}</b>
            <span data-usage-bar-info="" style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 10.5, lineHeight: "13px", color: MUTED }}>{info}</span>
          </span>
          <b data-usage-bar-tokens="" style={{ flex: "none", fontSize: 13 }}>{tok(chat.tokens)}</b>
        </button>
        {did ? <button type="button" data-usage-bar-did={open ? "open" : "shut"} aria-expanded={open} aria-label={`What ${chat.label} did`} title="What it did, in order: each stretch, its tokens and the files it changed" onClick={() => setOpen((o) => !o)} style={{ ...keyLook, position: "relative" }}>{open ? <ChevronUp style={{ width: 14, height: 14 }} /> : <ChevronDown style={{ width: 14, height: 14 }} />}</button> : null}
        {onCard ? <button type="button" data-usage-bar-card="" aria-label={`${chat.label}: its whole card`} title="Its whole card: memory, turns, what it did last" onClick={onCard} style={{ ...keyLook, position: "relative" }}><Gauge style={{ width: 13, height: 13 }} /></button> : null}
      </div>
      {open && did ? <WhatItDid steps={chat.steps!} /> : null}
    </div>
  );
}

/** What a chat did, in the order of its line: a stretch a row, its colour, its tokens and time, ▲ where the line is steep, the files it changed. */
export function WhatItDid({ steps, height = 260, onPoint }: { steps: FactStep[]; height?: number; /** The time a pointed-at stretch ended, or null. */ onPoint?: (at: number | null) => void }) {
  const box = React.useRef<HTMLDivElement>(null);
  const ink = useStatusInk(), menu = useInkMenu(box);
  const rows = React.useMemo(() => summaryOf(steps), [steps]);
  const most = Math.max(1, ...rows.map((r) => r.tokens));
  return (
    <div ref={box} data-usage-did={rows.length} style={{ maxHeight: height, overflowY: "auto", margin: "3px 0 4px", padding: "4px 6px", borderRadius: 8, background: "rgba(8,4,16,.72)", fontSize: 11.5, lineHeight: 1.35, color: INK }} onMouseLeave={() => onPoint?.(null)}>
      {rows.map((r) => {
        const c = ink(r.status), steep = r.steep >= STEEP;
        return (
          <div key={r.from} data-usage-did-row={r.status} data-status={r.status} data-steep={steep ? "1" : "0"} onMouseEnter={() => onPoint?.(r.to)} title={r.also.length ? `Also, in small parts: ${r.also.map((k) => STATUS[k].word.toLowerCase()).join(", ")}` : undefined}
            style={{ padding: "3px 0 3px 8px", borderLeft: `4px solid ${c}`, marginBottom: 3, background: `linear-gradient(90deg, ${c}26 ${(r.tokens / most) * 100}%, transparent 0)` }}>
            <div style={{ display: "flex", gap: 6, alignItems: "baseline" }}>
              <b style={{ color: c, whiteSpace: "nowrap" }}>{STATUS[r.status].word}</b>
              {!r.files.length && r.words.length ? <span style={{ flex: "1 1 0", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: MUTED }}>{r.words.join(", ")}</span> : <span style={{ flex: 1 }} />}
              {steep ? <span data-usage-did-steep="" title={`${r.steep.toFixed(1)} times the chat's own pace`} style={{ color: "#ff9a7d", fontWeight: 800, whiteSpace: "nowrap" }}>▲ {r.steep.toFixed(1)}×</span> : null}
              <span style={{ whiteSpace: "nowrap" }}><b>{tok(r.tokens)}</b> <span style={{ color: MUTED }}>{spanOf(r.ms)}</span></span>
            </div>
            {r.files.length ? (
              <div style={{ display: "flex", flexWrap: "wrap", columnGap: 9 }}>
                {r.files.map((f) => <span key={f.f} data-usage-did-file={f.f} style={{ minWidth: 0, overflowWrap: "anywhere" }}>{f.f} {f.add ? <b style={{ color: GREEN }}>+{f.add}</b> : null}{f.gone ? <b style={{ color: RED }}> −{f.gone}</b> : null}</span>)}
              </div>
            ) : null}
          </div>
        );
      })}
      {menu}
    </div>
  );
}
