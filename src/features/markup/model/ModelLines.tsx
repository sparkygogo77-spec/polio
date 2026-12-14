"use client";
/**
 * ✏️ MARKBOX (J, 28 Nov 2026: "remove the other weords from the prompt boxes in this mark up for modeller box or put
 * these prompt lines as colored matched IN the coordinator terminal"; "put the console on the area under the model
 * box"): every mark on a model as one line of the prompt, the red cube where a board mark has its number, the line in
 * its mark's colour, and in it only J's own words (spaces and delete work; no key reaches the model or the board).
 * The part names and the angle stay in the send as data, never as text in the line.
 *
 * Shown in the coordinator's terminal (agents/panel/MessageVoid, under the board marks' lines) and, when no
 * coordinator box is on screen, under the model box (Mark3dPanel).
 */
import * as React from "react";
import { ModelCube } from "./ModelCube";
import { KeepInput } from "./KeepInput";
import { ownWords, sentence } from "./correction";
import type { Mark3d } from "./session";
import { markPictures } from "./markPictures";
import { liveSessions, linesVersion, subscribeLines } from "./lines";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";

/** Keys typed in a mark's line stay in it: never the 3D view's, the board's or Mark up's. */
export const keepKeys = {
  onKeyDown: (e: React.KeyboardEvent) => e.stopPropagation(),
  onKeyUp: (e: React.KeyboardEvent) => e.stopPropagation(),
  onKeyPress: (e: React.KeyboardEvent) => e.stopPropagation(),
};

export function useLiveSessions(): Mark3d[] {
  React.useSyncExternalStore(subscribeLines, linesVersion, () => 0);
  return liveSessions();
}

export function MarkLine({ session, n, many, onEnter }: { session: Mark3d; n: number; many?: boolean; onEnter?: () => void }) {
  const c = session.get(n);
  if (!c) return null;
  const ink = session.inkOf(c.n);
  const on = session.current === c.n;
  const model = session.model?.name?.replace(/\.(glb|gltf|blend)$/i, "") ?? "model";
  const mp = markPictures(session, c);
  return (
    <li data-model-line={c.n} data-model-line-ink={ink} data-model-line-model={model} title={`${model}: ${sentence(c)}`}
      style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
      <button type="button" data-model-line-cube={c.n} aria-label={`Mark ${c.n} on ${model}: show it`} onClick={() => session.select(c.n)}
        style={{ flex: "none", display: "inline-flex", padding: 1, borderRadius: 4, background: "transparent", border: 0, boxShadow: on ? `0 0 0 1.5px ${ink}` : undefined }}>
        <ModelCube size={16} />
      </button>
      {many ? <span style={{ flex: "none", fontSize: 10.5, color: "#9aa6b8", maxWidth: 90, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{model}</span> : null}
      <KeepInput who={c.n} read={() => ownWords(c)} take={(w) => session.setWords(c.n, w)} data-model-line-input={c.n} aria-label={`What to change at mark ${c.n} on ${model}`} placeholder="what to change here" maxLength={500}
        onFocus={() => session.current !== c.n && session.select(c.n)}
        {...keepKeys} {...mp.field}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter" && onEnter) { e.preventDefault(); onEnter(); } }}
        style={{ flex: "1 1 auto", minWidth: 0, height: 24, padding: "0 4px", border: 0, borderBottom: `1px solid ${ink}88`, background: "transparent", color: ink, caretColor: ink, font: `12px ${mono}`, outline: "none" }} />
      {c.stretch || c.colour || c.joined ? (
        <span data-model-line-extra="" title={sentence(c)} style={{ flex: "none", display: "inline-flex", alignItems: "center", gap: 3, fontSize: 10, color: "#9aa6b8", fontFamily: mono }}>
          {c.joined ? <span>{c.joined.closed ? "◯" : "⌒"}{c.strokes.length}</span> : null}
          {c.stretch ? <span>⤡</span> : null}
          {c.colour ? <span style={{ width: 9, height: 9, borderRadius: 2, background: c.colour, border: "1px solid rgba(255,255,255,.4)" }} /> : null}
        </span>
      ) : null}
      {mp.row}
      <button type="button" data-model-line-remove={c.n} aria-label={`Drop mark ${c.n}`} title="Drop this mark" onClick={() => session.remove(c.n)}
        style={{ flex: "none", width: 18, height: 18, borderRadius: 4, color: "#9aa6b8", fontWeight: 900, lineHeight: "16px", background: "transparent", border: 0 }}>×</button>
    </li>
  );
}

/**
 * Every model's marks, one line each. `sessions` narrows it to one model (the box under that model).
 * 📍 MARKTIME (J, 1 Dec 2026: "timestamped onto the timeline … instead of a line above the console"): `stillOnly`
 * leaves out models that move: their marks are pins on the play bar's timeline (MarkPins) instead.
 */
export function ModelLines({ sessions, style, stillOnly }: { sessions?: Mark3d[]; style?: React.CSSProperties; stillOnly?: boolean }) {
  const all = useLiveSessions();
  const list = (sessions ?? all).filter((s) => s.corrections.length && !(stillOnly && s.pins().length));
  if (!list.length) return null;
  const many = list.length > 1;
  return (
    /* `data-markup-pass`: Mark up's layer cuts a hole here, so the lines take presses while J marks. */
    <ol data-markup-pass="" data-model-lines={list.reduce((k, s) => k + s.corrections.length, 0)} aria-label="Your marks on models, one line each"
      style={{ listStyle: "none", margin: 0, padding: "2px 0", display: "flex", flexDirection: "column", gap: 4, fontFamily: mono, fontSize: 12.5, lineHeight: 1.4, ...style }}>
      {list.flatMap((s, i) => s.corrections.map((c) => <MarkLine key={`${i}:${c.n}`} session={s} n={c.n} many={many} />))}
    </ol>
  );
}
