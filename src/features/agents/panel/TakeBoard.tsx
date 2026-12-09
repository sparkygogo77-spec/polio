"use client";
/**
 * 🧩 CPANELQ (J, 9 Dec: "when i click on a question it doesnt even keep the expanded view of the questions up which
 * doesnt even look good i d prefer it put my models in a 3d rotatable stationary view"): a question's model takes in
 * the workspace as a grid of still-standing models, each turning slowly and playing its own clip; a drag turns one by
 * hand. At most MAX_TURN views are drawn (one WebGL context each); the rest are named under the grid.
 */
import * as React from "react";
import { TurnTake } from "./TurnTake";
import { optionLabel } from "./paneQuestionText";

export const MAX_TURN = 8;
export type TurnOption = { key: string; label: string; desc: string; url: string; clip: string };

const SANS = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";

export function TakeBoard({ title, options, onBack }: { title: string; options: TurnOption[]; onBack: () => void }) {
  const host = React.useRef<HTMLDivElement>(null);
  const [w, setW] = React.useState(0);
  React.useEffect(() => {
    const el = host.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const drawn = options.slice(0, MAX_TURN), rest = options.slice(MAX_TURN);
  const across = Math.max(1, Math.min(drawn.length, w >= 1100 ? 4 : w >= 760 ? 3 : 2));
  const tile = Math.max(120, Math.floor((w - 12 * (across - 1)) / across));
  return (
    <div ref={host} data-take-board={options.length} className="flex min-h-0 flex-1 flex-col gap-2" style={{ fontFamily: SANS, color: "#f6f1ff", overflowY: "auto" }}>
      <div className="flex items-center gap-2">
        <button type="button" data-take-board-back="" onClick={onBack} style={{ height: 26, padding: "0 10px", borderRadius: 7, fontSize: 12, fontWeight: 800, color: "#f6f1ff", background: "rgba(12,10,24,.85)", border: "1px solid rgba(255,255,255,.3)", cursor: "pointer" }}>◂ Back to the board</button>
        <b className="min-w-0 flex-1 truncate" style={{ fontSize: 14 }} title={title}>{title}</b>
      </div>
      <div className="grid" style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))`, gap: 12 }}>
        {w ? drawn.map((o) => (
          <div key={o.key} data-take-board-option={o.key} className="flex min-w-0 flex-col gap-1 rounded-lg" style={{ padding: 6, background: "rgba(0,0,0,.4)", border: "1px solid rgba(255,255,255,.16)" }}>
            <TurnTake url={o.url} clip={o.clip} w={tile - 14} h={Math.round((tile - 14) * 0.75)} label={o.label} />
            <span className="flex items-start gap-2" style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.3 }}>
              <b aria-hidden className="grid shrink-0 place-items-center rounded" style={{ width: 20, height: 20, fontSize: 11.5, fontWeight: 900, color: "#04121c", background: "#fff" }}>{o.key.toUpperCase()}</b>
              <span className="min-w-0">{optionLabel(o.key, o.label)}</span>
            </span>
            {o.desc ? <span style={{ fontSize: 12, lineHeight: 1.4, color: "#d9d0ee" }}>{o.desc}</span> : null}
          </div>
        )) : null}
      </div>
      {rest.length ? <p className="m-0" style={{ fontSize: 12, color: "#d9d0ee" }}>Also: {rest.map((o) => `${o.key.toUpperCase()} ${optionLabel(o.key, o.label)}`).join(" · ")}</p> : null}
    </div>
  );
}
