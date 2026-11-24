"use client";
/**
 * 🏷️ KINDS: finished work kept and sorted by kind (J, 22 Nov: "our work should be kept and documented and
 * categoried seperately"). On "What it made": a row of kinds, each with its icon and how many there are; pressing
 * one shows only that kind (again for all). Under it every finished thing, grouped by kind: its icon, its name, the
 * chat that made it, and the ways to run or install it when it has any.
 */
import * as React from "react";
import { KindIcon } from "./KindIcon";
import { Ways } from "./Ways";
import { KIND_WORDS, countKinds, madeBy, type KindOrNone, type Made } from "./kinds";

type Feed = Parameters<typeof madeBy>[0];

function Thing({ t }: { t: Made }) {
  return (
    <li data-kinds-thing={t.id} data-kind={t.kind} data-kinds-from={t.from} style={{ display: "grid", gridTemplateColumns: "18px minmax(0, 1fr)", columnGap: 8, padding: "5px 12px" }}>
      <KindIcon kind={t.kind} />
      <span style={{ minWidth: 0 }}>
        <span data-kinds-name="" style={{ fontSize: 12, overflowWrap: "anywhere" }}>{t.name}</span>
        <span style={{ marginLeft: 8, fontSize: 10.5, opacity: 0.7, whiteSpace: "nowrap" }}>{t.badge}{t.from === "file" ? " · file" : ""}</span>
        <Ways ways={t.ways} />
      </span>
    </li>
  );
}

export function KindsShelf({ feed, coord, accent = "#9fe3ff" }: { feed: Feed; coord: { id: string } | null; accent?: string }) {
  const things = React.useMemo(() => madeBy(feed, coord), [feed, coord]);
  const counts = React.useMemo(() => countKinds(things), [things]);
  const [only, setOnly] = React.useState<KindOrNone | null>(null);
  if (!things.length) return null;
  const shown = counts.filter((c) => !only || c.kind === only);
  return (
    <section data-kinds-shelf={things.length} aria-label="Finished work by kind" style={{ borderBottom: "1px solid rgba(255,255,255,.14)", paddingBottom: 6 }}>
      <div role="toolbar" aria-label="Show one kind" style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "8px 12px 4px" }}>
        {counts.map((c) => {
          const on = only === c.kind;
          return (
            <button key={c.kind} type="button" data-kinds-filter={c.kind} data-count={c.count} aria-pressed={on} title={KIND_WORDS[c.kind].says} onClick={() => setOnly(on ? null : c.kind)}
              style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "2px 8px", borderRadius: 999, fontSize: 11.5, border: `1px solid ${on ? accent : "rgba(255,255,255,.28)"}`, background: on ? "rgba(255,255,255,.12)" : "transparent", color: on ? "#fff" : "inherit" }}>
              <KindIcon kind={c.kind} size={13} /> {c.count === 1 ? KIND_WORDS[c.kind].one : KIND_WORDS[c.kind].many} <b>{c.count}</b>
            </button>
          );
        })}
      </div>
      {shown.map((c) => (
        <div key={c.kind} data-kinds-group={c.kind} data-count={c.count}>
          <div style={{ padding: "4px 12px 0", fontSize: 10.5, letterSpacing: ".08em", textTransform: "uppercase", color: accent }}>{KIND_WORDS[c.kind].many} · {c.count}</div>
          <ol style={{ margin: 0, padding: 0, listStyle: "none" }}>{things.filter((t) => t.kind === c.kind).map((t) => <Thing key={t.id} t={t} />)}</ol>
        </div>
      ))}
    </section>
  );
}
