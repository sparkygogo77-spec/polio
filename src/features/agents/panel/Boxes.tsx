"use client";
/**
 * 🪐 SKY (J's Mark up, 18 Nov 2026, edit 13): "all of these should be clearly connected as 3 equal boxes that will
 * represent where question images / iterations of all types will show up instead of on the board; say they are all
 * big" (his words were cut there; GUESS: always three, side by side, as wide as the box).
 *
 * Three equal big boxes above the message box, always there. What fills them, in order: Mark up's kept edits (each
 * its chip, × drops it), then the open picture questions and rounds (their first picture; a press opens them). More
 * than three: the third says how many more wait. An empty box says what lands in it.
 */
import * as React from "react";
import { BoxChip } from "@/features/markup/Chip";
import { rowWords, type Edit } from "@/features/markup/edits";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
export const BOX_COUNT = 3;
export const BOX_H = 76;

/** A picture question or round, as a box shows it: its picture (an image URL, or "" for none) and its title. */
export interface BoxPicture { id: string; kind: "question" | "round"; title: string; src: string }

export type BoxItem = { kind: "edit"; edit: Edit; n: number; picture?: string | null } | { kind: "picture"; p: BoxPicture };

/** What the three boxes hold, in order: the kept edits first, then the pictures. */
export function boxItems(edits: Edit[], pics: Record<string, { chip?: string | null } | undefined>, pictures: BoxPicture[]): BoxItem[] {
  return [
    ...edits.map((edit, i) => ({ kind: "edit" as const, edit, n: i + 1, picture: pics[edit.id]?.chip ?? null })),
    ...pictures.map((p) => ({ kind: "picture" as const, p })),
  ];
}

export function Boxes({ items, colour, failed, onRemove, onOpenEdit, onOpenPicture }: {
  items: BoxItem[];
  colour: { inner: string; outer: string };
  failed?: boolean;
  onRemove: (id: Edit["id"]) => void;
  onOpenEdit: () => void;
  onOpenPicture?: (id: string) => void;
}) {
  const shown = items.slice(0, BOX_COUNT);
  const more = Math.max(0, items.length - BOX_COUNT);
  const edits = items.filter((x) => x.kind === "edit").length;
  return (
    <div data-void-boxes={items.length} data-void-chips={edits || undefined} data-void-chips-failed={failed && edits ? "" : undefined}
      style={{ display: "grid", gridTemplateColumns: `repeat(${BOX_COUNT}, minmax(0, 1fr))`, gap: 6 }}>
      {Array.from({ length: BOX_COUNT }, (_, i) => {
        const it = shown[i];
        const last = i === BOX_COUNT - 1 && more > 0;
        const frame: React.CSSProperties = { position: "relative", boxSizing: "border-box", height: BOX_H, minWidth: 0, borderRadius: 9, overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, padding: 5, fontFamily: mono };
        if (!it) {
          return (
            <div key={`empty:${i}`} data-void-box={i + 1} data-void-box-kind="empty" style={{ ...frame, border: `1px dashed ${colour.outer}66`, background: "rgba(0,0,0,.25)", color: "#8f899e", fontSize: 9.5, textAlign: "center", lineHeight: 1.3 }}>
              {i === 0 ? "Mark ups, question pictures and rounds land here" : ""}
            </div>
          );
        }
        if (it.kind === "edit") {
          return (
            <div key={it.edit.id} data-void-box={i + 1} data-void-box-kind="edit" style={{ ...frame, border: `1px solid ${colour.inner}`, background: "rgba(0,0,0,.55)", boxShadow: `0 0 8px ${colour.outer}55` }}>
              <BoxChip n={it.n} edit={it.edit} picture={it.picture} words={rowWords(it.edit)} onRemove={() => onRemove(it.edit.id)} onOpen={onOpenEdit} />
              <span style={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 9.5, color: "#c9c6d6" }}>{rowWords(it.edit)}</span>
              {last ? <More n={more} /> : null}
            </div>
          );
        }
        const p = it.p;
        return (
          <button key={p.id} type="button" data-void-box={i + 1} data-void-box-kind={p.kind} data-void-box-id={p.id} title={p.title} onClick={() => onOpenPicture?.(p.id)}
            style={{ ...frame, border: `1px solid ${p.kind === "round" ? "#9fe3ff" : "#ff8a8a"}`, background: "#000", color: "#fff", cursor: onOpenPicture ? "pointer" : "default" }}>
            {p.src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.src} alt="" loading="lazy" draggable={false} onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.85 }} />
            ) : null}
            <span style={{ position: "relative", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 9.5, fontWeight: 800, padding: "1px 4px", borderRadius: 4, background: "rgba(0,0,0,.6)", alignSelf: "stretch", textAlign: "center", marginTop: "auto" }}>
              {p.kind === "round" ? "Round · " : "Question · "}{p.title}
            </span>
            {last ? <More n={more} /> : null}
          </button>
        );
      })}
    </div>
  );
}

function More({ n }: { n: number }) {
  return <b data-void-box-more={n} style={{ position: "absolute", right: 4, top: 3, padding: "0 5px", borderRadius: 6, fontSize: 9.5, color: "#04121c", background: "#fff" }}>+{n}</b>;
}
