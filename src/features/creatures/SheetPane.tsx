/**
 * 🦖 BEHAVE: the behaviour sheet a creature lives by, in the behaviour pane under its thoughts: one line folded (its
 * name and where it may go), its few researched lines and sources inside.
 */
import * as React from "react";
import { sheetOf } from "./behave";

const WHERE = { land: "keeps to land", water: "never leaves the water", shore: "lives at the water's edge" } as const;

export function SheetLines({ name }: { name: string }) {
  const s = sheetOf(name);
  if (!s) return null;
  return (
    <details data-behave-sheet={s.id} style={{ fontSize: 12, lineHeight: 1.45, margin: "6px 0" }}>
      <summary style={{ cursor: "pointer", opacity: 0.85 }}>Lives as a {s.label}: patrols, {WHERE[s.habitat]}</summary>
      <ul style={{ margin: "4px 0 4px 16px", padding: 0 }}>
        {s.lines.map((l) => <li key={l}>{l}</li>)}
      </ul>
      <div style={{ opacity: 0.6, fontSize: 11 }}>Sources: {s.sources.map((u, i) => (
        <span key={u}>{i ? " · " : ""}{/^https?:/.test(u) ? <a href={u.split(" ")[0]} target="_blank" rel="noreferrer">{u.replace(/^https?:\/\/(www\.)?/, "").split(/[/ ]/)[0]}</a> : u}</span>
      ))}</div>
    </details>
  );
}
