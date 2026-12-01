"use client";
/**
 * 📡 FEEDIN 3 (J, 1 Dec 2026: "maybe i should be able to see the images you use as inspiration in my coordinator"): the
 * reference pictures chats work from (`handovers/open/<lane>/refs/`), as a strip of small pictures; a press shows one
 * whole. On the PC they come through the Helper (GET /lanes/refs, then the picture door); on the laptop from the
 * snapshot. Used on each creature tile in the Feed and in each coordinator column (its chats' lanes).
 */
import * as React from "react";
import { create } from "zustand";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { pictureUrl } from "@/features/agents/lanes";
import { snapFile } from "./source";

export type Refs = { lane: string; files: string[] }[];
export const useRefs = create<{ refs: Refs; readAt: number }>()(() => ({ refs: [], readAt: 0 }));

let asking: Promise<void> | null = null;
/** Ask the Helper for the lists (at most once a minute per page). Quiet when it is off: the strip just has nothing. */
export function readRefs(): Promise<void> {
  if (Date.now() - useRefs.getState().readAt < 60_000) return Promise.resolve();
  return (asking ??= (async () => {
    try {
      const r = await fetch(`${HELPER_ORIGIN}/lanes/refs`, { cache: "no-store" });
      const j = r.ok ? ((await r.json()) as { refs?: Refs }) : null;
      useRefs.setState({ refs: Array.isArray(j?.refs) ? j!.refs! : [], readAt: Date.now() });
    } catch { useRefs.setState({ readAt: Date.now() }); }
  })().finally(() => { asking = null; }));
}

const PIC_DOOR = `${HELPER_ORIGIN}/lanes/file`;

function Thumb({ path, snap, size, onOpen }: { path: string; snap: boolean; size: number; onOpen: (url: string) => void }) {
  const [url, setUrl] = React.useState(snap ? "" : pictureUrl(PIC_DOOR, path));
  const [gone, setGone] = React.useState(false);
  React.useEffect(() => { if (!snap) return; let live = true; void snapFile(path, "image/png").then((u) => { if (live) setUrl(u); }); return () => { live = false; }; }, [path, snap]);
  if (gone || !url) return null;
  const name = path.split("/").pop() ?? "";
  /* eslint-disable-next-line @next/next/no-img-element */
  return <img data-inspiration-pic={name} src={url} alt={name} title={name.replace(/\.\w+$/, "").replace(/[_-]+/g, " ")} loading="lazy" draggable={false} onError={() => setGone(true)}
    onClick={(e) => { e.stopPropagation(); onOpen(url); }} style={{ width: size, height: size, flex: "none", objectFit: "cover", borderRadius: 6, border: "1px solid rgba(190,200,255,0.2)", cursor: "zoom-in", background: "rgba(0,0,0,.35)" }} />;
}

/** The strip. Nothing at all when there are no pictures. */
export function Inspiration({ refs, snap = false, size = 44, label = "Inspiration" }: { refs: Refs; snap?: boolean; size?: number; label?: string }) {
  const [big, setBig] = React.useState<string | null>(null);
  const files = refs.flatMap((r) => r.files);
  if (!files.length) return null;
  return (
    <div data-inspiration={refs.map((r) => r.lane).join(" ")} onClick={(e) => e.stopPropagation()} style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
      <span style={{ color: "#a9b6c8", font: "700 10.5px Inter, system-ui, sans-serif", letterSpacing: ".06em", textTransform: "uppercase" }}>{label} · {files.length}</span>
      <div style={{ display: "flex", gap: 5, overflowX: "auto", paddingBottom: 2 }}>
        {files.map((f) => <Thumb key={f} path={f} snap={snap} size={size} onOpen={setBig} />)}
      </div>
      {big ? <div data-inspiration-big="" onClick={() => setBig(null)} style={{ position: "fixed", inset: 0, zIndex: 90, background: "rgba(0,0,0,.86)", display: "grid", placeItems: "center", padding: 16, cursor: "zoom-out" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={big} alt="" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
      </div> : null}
    </div>
  );
}

/** A coordinator column's strip: the pictures of the lanes its chats run (folder name = the chat's code, lower case). */
export function ColumnInspiration({ codes }: { codes: readonly string[] }) {
  const refs = useRefs((s) => s.refs);
  React.useEffect(() => { void readRefs(); }, []);
  const want = new Set(codes.map((c) => c.toLowerCase()).filter(Boolean));
  const mine = refs.filter((r) => want.has(r.lane.toLowerCase()));
  if (!mine.length) return null;
  return <div data-manager-inspiration="" style={{ padding: "8px 13px", borderTop: "1px solid rgba(190,200,255,0.12)" }}><Inspiration refs={mine} size={40} label="Inspiration these chats use" /></div>;
}
