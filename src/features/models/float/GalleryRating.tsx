"use client";

import * as React from "react";
import { Box, Crosshair, GripHorizontal, RotateCcw, Trash2, X } from "lucide-react";
import { useLive } from "@/features/agents/feed";
import { RateScales } from "@/features/rounds/RateScales";
import { RateTen } from "@/features/verdict/RateTen";
import { SendRound } from "@/features/verdict/SendRound";
import { setDraft, useDrafts } from "@/features/verdict/drafts";
import { useVerdicts } from "@/features/verdict/verdictStore";
import { pickGallery, placeGallery, restoreGallery, scrapGallery, useShow, type GalleryHit } from "../light/gallery";
import { useLab } from "../light/store";
import type { ModelStage } from "../viewer";
import { galleryPosition, galleryTarget, savedOffset, saveOffset, type Offset } from "./galleryRules";

type Selection = {
  hit: GalleryHit;
  stage: ModelStage;
  at: Offset;
  placing: boolean;
  scrapped: boolean;
  status: string;
};

/** A placement click belongs to the gallery, even when its destination is occupied. */
export function useGalleryRating(enabled: boolean, box: { w: number; h: number }) {
  const block = useShow((s) => s.block), lava = useShow((s) => s.lava), origin = useShow((s) => s.at);
  const lit = useLab((s) => s.on);
  const [selection, setSelection] = React.useState<Selection | null>(null);
  const active = enabled && lit && !!block;
  React.useEffect(() => { setSelection(null); }, [active, block, lava, origin]);
  React.useEffect(() => {
    if (!selection) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault(); e.stopImmediatePropagation();
      setSelection((s) => s?.placing ? { ...s, placing: false, status: "" } : null);
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [!!selection]);

  function press(st: ModelStage, x: number, y: number) {
    if (!active || st.flyer?.on || document.pointerLockElement) return false;
    if (selection?.placing && selection.stage === st) {
      const placed = placeGallery(st, selection.hit, x, y);
      setSelection({ ...selection, status: placed ? "Placed. Click again to add another." : "Try an empty face or a clear patch of ground." });
      return true;
    }
    const hit = pickGallery(st, x, y);
    if (!hit) { setSelection(null); return false; }
    const r = st.renderer.domElement.getBoundingClientRect();
    setSelection({ hit, stage: st, at: { x: x - r.left, y: y - r.top }, placing: false, scrapped: false, status: "" });
    return true;
  }
  const card = active && selection
    ? <GalleryRating selection={selection} set={setSelection} box={box} />
    : null;
  return { press, card };
}

const button: React.CSSProperties = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4, padding: "5px 8px",
  border: "1px solid #ffffff30", background: "#ffffff0d", borderRadius: 7, cursor: "pointer", fontSize: 12,
};

function GalleryRating({ selection, set, box }: {
  selection: Selection;
  set: (selection: Selection | null) => void;
  box: { w: number; h: number };
}) {
  const { at, hit, stage, placing, scrapped, status } = selection;
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  const target = React.useMemo(() => galleryTarget(rounds ?? [], hit.model), [rounds, hit.model]);
  const { question, option } = target;
  const draft = useDrafts((s) => s.all[question]?.[option]);
  const sent = useVerdicts((s) => s.all[question]?.[option]);
  const panel = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState({ w: 324, h: 220 });
  const [offset, setOffset] = React.useState(savedOffset);
  const pos = galleryPosition(at, offset, box, size);
  const drag = React.useRef<{ id: number; x: number; y: number } | null>(null);
  React.useLayoutEffect(() => {
    const el = panel.current!;
    const measure = () => setSize({ w: el.offsetWidth, h: el.offsetHeight });
    const observer = new ResizeObserver(measure);
    measure(); observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const p = galleryPosition(at, { x: e.clientX - d.x - at.x, y: e.clientY - d.y - at.y }, box, size);
    const next = { x: p.x - at.x, y: p.y - at.y };
    setOffset(next);
    if (e.type === "pointerup") { saveOffset(next); drag.current = null; }
  };
  const scrap = () => {
    const ok = scrapped ? restoreGallery(stage, hit) : scrapGallery(stage, hit);
    set({ ...selection, placing: false, scrapped: ok ? !scrapped : scrapped,
      status: !ok ? "That cell changed. Select the block again." : scrapped ? "Block restored." : "Block removed from the gallery." });
  };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <div ref={panel} data-gallery-rating={hit.model} data-verdict-for={question} data-verdict={option}
      role="dialog" aria-label={"Rate " + hit.label} title="" onPointerDown={stop} onPointerUp={stop}
      onWheel={stop} onClick={stop} onDoubleClick={stop} onKeyDown={stop} onKeyUp={stop}
      style={{ position: "absolute", left: pos.x, top: pos.y, zIndex: 14, width: 324, maxWidth: "calc(100% - 12px)",
        maxHeight: "calc(100% - 12px)", boxSizing: "border-box", overflow: "auto", overscrollBehavior: "contain",
        cursor: "default", padding: 10, background: "#0e1526fa", border: "1px solid #7093b1", borderRadius: 12,
        boxShadow: "0 8px 26px #0008", font: "550 12px/1.4 Inter, system-ui, sans-serif", color: "#f1f6ff" }}>
      <header className="flex items-center gap-1">
        <div data-gallery-drag="" title="Drag to save the position relative to your click"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { id: e.pointerId, x: e.clientX - pos.x, y: e.clientY - pos.y };
          }}
          onPointerMove={move} onPointerUp={move} onLostPointerCapture={() => { drag.current = null; }}
          style={{ flex: 1, cursor: "move", touchAction: "none", userSelect: "none", minWidth: 0 }}>
          <div className="flex items-center gap-1.5"><GripHorizontal size={16} color="#9bb8d5" /><b>{hit.label}</b></div>
          <small style={{ color: "#9cb4d2" }}>{hit.placed ? "Placed copy" : "Gallery"} · {hit.block.replaceAll("_", " ")} {hit.take} · Option {option}</small>
        </div>
        <button type="button" aria-label="Reset position" title="Reset position" style={button}
          onClick={() => { setOffset(null); saveOffset(null); }}><RotateCcw size={13} /></button>
        <button type="button" aria-label="Close block rating" style={button} onClick={() => set(null)}><X size={14} /></button>
      </header>
      <div className="my-2 flex flex-wrap items-center gap-1.5">
        <button type="button" data-gallery-adjacent="" style={{ ...button, color: "#9ae9ff" }}
          title="Add a copy against the selected face" onClick={() => set({ ...selection, placing: false,
            status: placeGallery(stage, hit) ? "Placed beside the selected block." : "No space there. Choose a spot instead." })}>
          <Box size={13} />Place beside
        </button>
        <button type="button" data-gallery-place="" aria-pressed={placing}
          style={{ ...button, background: placing ? "#12677a" : button.background }}
          onClick={() => set({ ...selection, placing: !placing, status: "" })}>
          <Crosshair size={13} />{placing ? "Done" : "Pick spot"}
        </button>
        <button type="button" data-gallery-scrap="" onClick={scrap} style={{ ...button, color: scrapped ? "#8cf8c9" : "#ffb3aa" }}>
          {scrapped ? <RotateCcw size={13} /> : <Trash2 size={13} />}{scrapped ? "Undo scrap" : "Scrap"}
        </button>
      </div>
      {(status || placing) && <div role="status" style={{ marginBottom: 6, color: "#a6dfff" }}>{status || "Click a face or the ground to place copies. Esc stops."}</div>}
      <div key={question + "/" + option} className="flex flex-col gap-2" style={{ borderTop: "1px solid #ffffff25", paddingTop: 9 }}>
        <RateTen label={hit.label} score={draft?.score ?? sent?.score}
          onRate={(n) => setDraft(question, option, { score: n, at: Date.now() })} />
        <textarea data-verdict-words="" aria-label={"Feedback on " + hit.label} rows={2}
          style={{ padding: 7, background: "#080f1d", border: "1px solid #3f5370", borderRadius: 7, resize: "vertical", color: "inherit", font: "inherit" }}
          value={draft?.words ?? sent?.words ?? ""} placeholder="What should stay or change?"
          onChange={(e) => setDraft(question, option, { words: e.currentTarget.value })} />
        <details>
          <summary style={{ color: "#b6ceee", cursor: "pointer" }}>Concept, execution and detail</summary>
          <RateScales question={question} option={option} label={hit.label} kind="texture" />
        </details>
        <SendRound id={target.id} title={target.title} />
      </div>
    </div>
  );
}
