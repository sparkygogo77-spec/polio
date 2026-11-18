"use client";
/**
 * 🔆 ORB: the sun beside the Agents panel's message box. One orb per line of the box (each line is a new chat), each
 * growing with its line: 🌌 ORBART's eight Blender frames (look C, sun in purple fog, `public/orb/`), picked by size,
 * drawn bigger and brighter as the words and their weight grow. Under the box, the size read and its small curve.
 */
import * as React from "react";
import { costWords, curveOf, orbFrame, orbPx, orbStep, RATE_PER_MTOK, sizeRead, ventures, type SizeRead } from "./size";

const FOG = "#8a5cd6", SUN = "#ffd9a0", DIM = "#9aa6b8";

function OneOrb({ text, n, many, live }: { text: string; n: number; many: number; live: boolean }) {
  const read = sizeRead(text);
  const step = orbStep(read);
  const px = orbPx(step, many);
  const glow = 0.25 + step * 0.06;
  return (
    <span data-orb={n} data-orb-step={step} data-orb-px={px} title={`${read.words} words · ~${read.tokens} tokens est.`}
      style={{ position: "relative", flex: "0 0 auto", width: px, height: px, display: "grid", placeItems: "center", opacity: live ? 1 : 0.6, transition: "width .25s ease, height .25s ease, opacity .25s" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={orbFrame(step)} alt="" draggable={false}
        style={{ width: "140%", height: "140%", maxWidth: "none", objectFit: "contain", pointerEvents: "none", filter: `brightness(${0.8 + step * 0.06}) drop-shadow(0 0 ${2 + step}px rgba(255,190,120,${glow}))` }} />
      {many > 1 ? <span aria-hidden style={{ position: "absolute", right: -4, bottom: -3, fontSize: 9, fontWeight: 800, color: SUN, textShadow: "0 0 3px #000, 0 0 2px #000" }}>{n}</span> : null}
    </span>
  );
}

/** The column of orbs: one per venture; a single dim one while the box is empty. */
export function OrbColumn({ text }: { text: string }) {
  const list = ventures(text);
  return (
    <span data-orb-column={list.length} aria-label={list.length > 1 ? `${list.length} lines, ${list.length} new chats` : undefined}
      style={{ flex: "0 0 auto", width: 66, maxHeight: 140, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, overflow: "hidden" }}>
      {list.length ? list.map((v, i) => <OneOrb key={v.at} text={v.text} n={i + 1} many={list.length} live />) : <OneOrb text="" n={1} many={1} live={false} />}
    </span>
  );
}

/** A small curve: this chat's past prompts, smallest to biggest, and a dot where this one sits. */
function Curve({ past, now }: { past: number[]; now: number }) {
  const c = curveOf(past, now);
  const W = 84, H = 22, top = Math.log2(Math.max(now, c.past[c.past.length - 1] ?? 1, 2) + 1);
  const y = (n: number) => H - 2 - (Math.log2(n + 1) / top) * (H - 4);
  const pts = c.past.map((n, i) => `${c.past.length === 1 ? W / 2 : (i / (c.past.length - 1)) * W},${y(n).toFixed(1)}`).join(" ");
  return (
    <span data-orb-curve={c.past.length} data-orb-rank={c.rank.toFixed(2)} title={c.words} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
      <svg width={W} height={H} viewBox={`-3 0 ${W + 6} ${H}`} aria-hidden style={{ overflow: "visible" }}>
        {c.past.length > 1 ? <polyline points={pts} fill="none" stroke={FOG} strokeWidth={1.4} strokeLinejoin="round" /> : null}
        {c.past.length === 1 ? <circle cx={W / 2} cy={y(c.past[0]!)} r={1.6} fill={FOG} /> : null}
        <circle data-orb-dot="" cx={c.rank * W} cy={y(now)} r={3.2} fill={SUN} style={{ filter: `drop-shadow(0 0 3px ${SUN})` }} />
      </svg>
      <span>{c.words}</span>
    </span>
  );
}

/**
 * The size read under the box: words, characters, est. tokens and est. input cost of the line the caret is on (all
 * lines when there is one), and the curve against `past`, this chat's earlier prompts' token counts.
 */
export function SizeReadLine({ text, caretLine, past }: { text: string; caretLine: number; past: number[] }) {
  const list = ventures(text);
  if (!list.length) return null;
  const at = list.length > 1 ? [...list].reverse().find((v) => v.at <= caretLine) ?? list[0]! : list[0]!;
  const r: SizeRead = sizeRead(at.text);
  const n = list.indexOf(at) + 1;
  return (
    <span data-orb-read={n} data-orb-words={r.words} data-orb-chars={r.chars} data-orb-tokens={r.tokens}
      title={`Tokens are characters ÷ 4; cost at $${RATE_PER_MTOK} per million input tokens. Both are estimates.`}
      style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 10px", fontSize: 10.5, color: DIM, paddingLeft: 72 }}>
      {list.length > 1 ? <span style={{ color: SUN }}>line {n} of {list.length}</span> : null}
      <span>{r.words} words · {r.chars} chars · ~{r.tokens} tokens est. · ~{costWords(r.cost)} in</span>
      <Curve past={past} now={r.tokens} />
    </span>
  );
}
