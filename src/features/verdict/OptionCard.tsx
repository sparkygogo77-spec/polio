"use client";
/**
 * 👍 VERDICT 3 (J, 1 Dec 2026: "my questions need to all be the same size even if they don't have an image"). One card
 * size for every option J is shown (Questions, rounds, Feed, the question stack): the picture box is always
 * OPTION_ASPECT, and an option with no picture gets a plain panel of the same size (its label big, its line under it)
 * instead of shrinking. A list of options is laid out with `sameSizeGrid`, so every card in it is as tall as the tallest.
 */
import * as React from "react";

/** Width ÷ height of every option's picture box. */
export const OPTION_RATIO = 16 / 10;
export const OPTION_ASPECT = "16 / 10";

/**
 * A text option's row (Questions): every row is at least this tall, with its label and its line held to two lines each
 * (the whole words on hover), so the rows are one size; only the row J is typing a verdict on grows.
 */
export const OPTION_ROW_H = 84;
export const clamp2: React.CSSProperties = { overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" };

/** A grid whose cards are all one size: equal columns, and every row as tall as the tallest card. */
export function sameSizeGrid(minWidth: number, gap = 10): React.CSSProperties {
  return { display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${minWidth}px, 1fr))`, gridAutoRows: "1fr", gap };
}

/**
 * The plain panel an option with no picture shows in its picture's place: the same box (`w`×`h`, or the full width at
 * OPTION_ASPECT), its key, its label big, its line under it.
 */
export function PlainOption({ optionKey, label, desc, w, h, style, attrs }: { optionKey?: string; label: string; desc?: string; w?: number; h?: number; style?: React.CSSProperties; attrs?: Record<string, string> }) {
  const big = w ? Math.max(12, Math.min(22, Math.round(w / 12))) : 17;
  return (
    <span {...attrs} data-option-plain={optionKey ?? ""} className="flex flex-col items-center justify-center text-center"
      style={{ boxSizing: "border-box", width: w ?? "100%", height: h, ...(h ? null : { aspectRatio: OPTION_ASPECT }), padding: "8px 12px", gap: 6, overflow: "hidden",
        background: "linear-gradient(160deg, rgba(120,110,255,.16), rgba(0,0,0,.5))", border: "1px solid rgba(255,255,255,.12)", color: "#fff", ...style }}>
      <span style={{ fontSize: big, lineHeight: 1.2, fontWeight: 800, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" }}>
        {optionKey ? <b style={{ marginRight: 6, opacity: 0.75 }}>{optionKey.toUpperCase()}</b> : null}{label}
      </span>
      {desc ? <span style={{ fontSize: Math.max(11, big - 6), lineHeight: 1.3, color: "rgba(255,255,255,.72)", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" }}>{desc}</span> : null}
    </span>
  );
}
