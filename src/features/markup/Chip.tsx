"use client";
/**
 * 💭 BUBBLE: ONE EDIT AS ONE SMALL CHIP (J, 2026-11-17: "the boxes are so big even before I ever add a note so it
 * should be minimized as one edit and it should be represented in the chat by the exact thing that i moved like the
 * logo for builds here and maybe the icon should have a little ring around the movement and in the chat itll be a
 * blue cross arrows across vertically and horizontally under the image"; "color coded like the rest of the site";
 * "blue move arrows is good").
 *
 * Colour by kind: blue is a move or swap, green a change (rename), red a remove (🧲 SHIFT's next lane: a red minus
 * disc under the ring). Strokes and areas stay neutral. J's picks (brief "J's chip picks", 17 Nov): one layout, the
 * part's picture in a ring of its colour with the mark underneath.
 *
 * `BoardChip` is the board's: no bigger than 28 px, its number in the ring (it ties the chip to its list row) and
 * the mark at its foot. `BoxChip` is the message box's: see its own note.
 */
import * as React from "react";
import type { Edit } from "./edits";
import { nameOf } from "./edits";

export const CHIP = { blue: "#3aa0ff", green: "#3ddc84", red: "#ff4d6d", neutral: "#c9c6d6" } as const;
export type ChipKind = "move" | "change" | "remove" | "mark";
export const chipKind = (e: Pick<Edit, "kind">): ChipKind => (e.kind === "move" || e.kind === "swap" ? "move" : e.kind === "rename" || e.kind === "look" || e.kind === "reshape" || e.kind === "edge" ? "change" : e.kind === "remove" ? "remove" : "mark");
export const chipColour = (k: ChipKind) => (k === "move" ? CHIP.blue : k === "change" ? CHIP.green : k === "remove" ? CHIP.red : CHIP.neutral);

/** The small mark under a chip: ✥ for a move, ⇄ a swap, a pen a change, ✕ a remove, the drawn shape for a mark. */
export function ChipMark({ edit, size = 10 }: { edit: Edit; size?: number }) {
  const c = chipColour(chipKind(edit));
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: c, strokeWidth: 2.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  /* 🏮 MODELBOARD 2 (J: "give it the cube which is what well use to refer and source to files in the builder"): a line from a model is a cube, Blender orange for a .blend. */
  if (edit.model) return <svg data-chip-mark="model" data-ext={edit.model} {...p} stroke={edit.model === "blend" ? "#ff9238" : "#3fb6ff"}><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M3 7l9 5 9-5M12 12v10" /></svg>;
  if (edit.kind === "move") return <svg data-chip-mark="move" {...p}><path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3" /></svg>;
  if (edit.kind === "swap") return <svg data-chip-mark="swap" {...p}><path d="M3 8h16l-4-4M21 16H5l4 4" /></svg>;
  if (edit.kind === "rename") return <svg data-chip-mark="rename" {...p}><path d="M4 20l4-1 11-11-3-3L5 16z" /></svg>;
  /* 🖍️ MARKUP4: ⧉ a look copied, ✕ a remove, ▤ a reshape, a magnifier for a line on an edge. */
  if (edit.kind === "look") return <svg data-chip-mark="look" {...p}><rect x="3" y="3" width="11" height="11" rx="2" /><rect x="10" y="10" width="11" height="11" rx="2" /></svg>;
  if (edit.kind === "remove") return <svg data-chip-mark="remove" {...p}><path d="M5 5l14 14M19 5L5 19" /></svg>;
  if (edit.kind === "reshape") return <svg data-chip-mark="reshape" {...p}><path d="M4 5h16M4 12h16M4 19h16" /></svg>;
  if (edit.kind === "edge") return <svg data-chip-mark="edge" {...p}><circle cx="10" cy="10" r="6" /><path d="M15 15l6 6" /></svg>;
  if (edit.kind === "create") return <svg data-chip-mark="create" {...p}><rect x="3" y="5" width="18" height="14" rx="1.5" fill={edit.fill} fillOpacity={0.55} /><path d="M12 9v6M9 12h6" /></svg>;
  if (edit.kind === "area") return <svg data-chip-mark="area" {...p} strokeDasharray="3 2.4"><rect x="3" y="5" width="18" height="14" rx="1.5" /></svg>;
  if (edit.shape === "circle") return <svg data-chip-mark="circle" {...p}><ellipse cx="12" cy="12" rx="9" ry="7" /></svg>;
  if (edit.shape === "arrow") return <svg data-chip-mark="arrow" {...p}><path d="M4 20L20 4M11 4h9v9" /></svg>;
  return <svg data-chip-mark="line" {...p}><path d="M3 17c5-8 10 2 18-8" /></svg>;
}

/** What a chip names, for its picture's stand-in and its title. */
export function chipName(e: Edit): string {
  if (e.kind === "create") return "new item";
  if (e.kind !== "stroke" && e.kind !== "area") return nameOf(e.target);
  const els = e.kind === "area" ? e.elements : e.elements.length ? e.elements : e.near;
  return els[0] ? nameOf(els[0]) : e.kind;
}

/** The part's picture in its ring (a letter on the dark when there is no picture: a Builder panel part, say). */
function Face({ edit, src, size }: { edit: Edit; src: string | null | undefined; size: number }) {
  const c = chipColour(chipKind(edit));
  const letter = chipName(edit).replace(/[^\p{L}\p{N}]/gu, "").slice(0, 1).toUpperCase() || "•";
  return (
    <span data-chip-face={src ? "picture" : "letter"} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: size, height: size, borderRadius: "50%", flex: "none", boxShadow: `0 0 0 1.5px ${c}`, background: src ? `#000 url("${src.replace(/["\\\n]/g, encodeURIComponent)}") center/cover no-repeat` : "#16121f", color: c, font: `800 ${Math.round(size * 0.5)}px ui-monospace, monospace` }}>
      {src ? null : letter}
    </span>
  );
}

/**
 * The board's chip: at most 28 px, its number in a ring of its colour, its mark at the foot. It takes no presses
 * (a stroke, a move or a click on what is under it goes through); what it is shows while J points at its row in
 * the list, where its × and "+ note" are.
 */
export function BoardChip({ n, edit, words, open = false, style }: { n: number; edit: Edit; words: string; open?: boolean; style?: React.CSSProperties }) {
  const c = chipColour(chipKind(edit));
  return (
    <div data-markup-tag={n} data-markup-kind={edit.kind} data-chip-kind={chipKind(edit)} data-chip-open={open ? "" : undefined} className="absolute" title={words}
      style={{ width: 28, height: 28, pointerEvents: "none", ...style }}>
      <span data-chip-ring="" style={{ position: "absolute", left: 3, top: 1, width: 22, height: 22, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(10,6,18,.92)", boxShadow: `0 0 0 ${open ? 3 : 2}px ${c}, 0 1px 4px rgba(0,0,0,.6)`, color: "#fff", textShadow: "0 0 2px #000, 0 0 1px #000", font: "800 11.5px ui-monospace, monospace" }}>{n}</span>
      <span style={{ position: "absolute", right: 0, bottom: 0, width: 12, height: 12, borderRadius: 3, background: "rgba(10,6,18,.92)", display: "flex", alignItems: "center", justifyContent: "center" }}><ChipMark edit={edit} size={10} /></span>
      {/* What it is, only while its row is pointed at: the chip stays small until J asks. */}
      <div data-markup-card="" style={{ display: open ? "flex" : "none", position: "absolute", left: 30, top: 0, zIndex: 2, gap: 6, width: 230, fontSize: 11.5, color: "#fff", background: "rgba(10,6,18,.95)", border: `1px solid ${c}`, borderRadius: 7, padding: "3px 7px", fontFamily: "ui-monospace, monospace" }}>
        <b style={{ color: c }}>{n}</b>
        <span data-markup-words="" style={{ overflowWrap: "anywhere" }}>{words}</span>
      </div>
    </div>
  );
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** J's pick for a move (17 Nov: "instead of adding text can you make it like side replies?"): where it lands, as a side bubble with a tail. */
function SideBubble({ words, colour }: { words: string; colour: string }) {
  return (
    <span data-chip-side="" style={{ position: "relative", marginLeft: 7, alignSelf: "center", padding: "2px 7px", borderRadius: 9, border: `1px solid ${colour}`, background: "rgba(58,160,255,.10)", color: "#dcebff", font: "600 10.5px ui-monospace, monospace", whiteSpace: "nowrap", maxWidth: 170, overflow: "hidden", textOverflow: "ellipsis" }}>
      <span aria-hidden style={{ position: "absolute", left: -4.5, top: "50%", width: 7, height: 7, marginTop: -3.5, transform: "rotate(45deg)", borderLeft: `1px solid ${colour}`, borderBottom: `1px solid ${colour}`, background: "#06101c" }} />
      {words}
    </span>
  );
}

/**
 * The message box's chip, as J picked (17 Nov; brief "J's chip picks"): one layout for every colour, the part's
 * picture in a ring of its colour with the mark underneath. Blue (move): ✥ under it, no number, and where it lands as
 * a side bubble beside it. Green (rename): the old words struck through, an arrow, the new words in green, under
 * the ring. Red (remove, 🧲 SHIFT's next lane): a red minus disc under it. × drops the edit.
 */
export function BoxChip({ n, edit, picture, words, onRemove, onOpen }: { n: number; edit: Edit; picture?: string | null; words: string; onRemove?: () => void; onOpen?: () => void }) {
  const c = chipColour(chipKind(edit));
  const moving = edit.kind === "move" || edit.kind === "swap";
  const lands = edit.kind === "move" ? edit.landing.words : edit.kind === "swap" ? `swap with "${nameOf(edit.other)}"` : "";
  return (
    <span data-box-chip={n} data-chip-kind={chipKind(edit)} data-markup-kind={edit.kind} title={`${n}. ${words}`}
      style={{ position: "relative", display: "inline-flex", alignItems: "flex-start", cursor: onOpen ? "pointer" : "default" }}
      onClick={onOpen}>
      <span style={{ position: "relative", display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 1, padding: "3px 3px 1px", borderRadius: 7, background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.08)" }}>
        <Face edit={edit} src={picture} size={22} />
        <ChipMark edit={edit} size={10} />
        {edit.kind === "rename" ? (
          <span data-chip-swap="" style={{ font: "600 9.5px ui-monospace, monospace", whiteSpace: "nowrap", maxWidth: 150, overflow: "hidden", textOverflow: "ellipsis" }}>
            <s style={{ color: "#9c97ab" }}>{clip(edit.from, 16)}</s> <span style={{ color: "#9c97ab" }}>→</span> <span style={{ color: c }}>{clip(edit.to, 18)}</span>
          </span>
        ) : null}
        {moving ? null : <b aria-hidden data-chip-number="" style={{ position: "absolute", left: -3, top: -4, minWidth: 12, height: 12, padding: "0 2px", borderRadius: 6, background: c, color: "#04121c", font: "800 8.5px/12px ui-monospace, monospace", textAlign: "center" }}>{n}</b>}
      </span>
      {moving ? <SideBubble words={lands} colour={c} /> : null}
      {onRemove ? (
        <button type="button" data-box-chip-remove={n} aria-label={`Drop edit ${n}`} onClick={(e) => { e.stopPropagation(); onRemove(); }}
          style={{ position: "absolute", right: -4, top: -4, width: 12, height: 12, borderRadius: 6, background: "#2a2233", color: "#ffb0c4", font: "900 9px/12px ui-monospace, monospace", textAlign: "center", border: "none", padding: 0 }}>×</button>
      ) : null}
    </span>
  );
}

/**
 * 🖍️ PICKMARK 3 (J, 26 Nov, his pick "blue 2" in the round bubble-chips-1: "arrows round the ring"): a move's chip is
 * the moved part's own small picture in a thin blue ring, with four small blue arrowheads at the ring's sides. With
 * no picture of the part yet (a change made on the board), the ring is dark inside.
 */
export function MoveChip({ src, size = 22 }: { src: string | null; size?: number }) {
  const id = React.useId();
  return (
    <svg data-move-chip="" data-move-icon="" data-move-chip-picture={src ? "1" : "0"} viewBox="0 0 22 22" width={size} height={size} aria-hidden style={{ display: "block", overflow: "visible" }}>
      <defs><clipPath id={id}><circle cx="11" cy="11" r="5.6" /></clipPath></defs>
      <circle cx="11" cy="11" r="6.4" fill="#05070c" stroke={CHIP.blue} strokeWidth="1.5" data-move-chip-ring="" />
      {src ? <image href={src} x="5.4" y="5.4" width="11.2" height="11.2" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} /> : null}
      <g fill={CHIP.blue} data-move-chip-arrows="4">
        <path d="M11 0.4 L13.6 3.4 H8.4 Z" />
        <path d="M21.6 11 L18.6 13.6 V8.4 Z" />
        <path d="M11 21.6 L8.4 18.6 H13.6 Z" />
        <path d="M0.4 11 L3.4 8.4 V13.6 Z" />
      </g>
    </svg>
  );
}
