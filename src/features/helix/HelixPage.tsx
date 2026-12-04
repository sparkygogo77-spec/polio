"use client";
import * as React from "react";
import { useSettingValue } from "@/core/settings/useSetting";
import { useWorkspaceOwner } from "@/core/shell/workspacePages";
import type { RouteProps } from "@/core/types";
import { chatOf, readDoc, safeUrl } from "@/features/research/format";
import { useResearchDoc, useResearchList } from "@/features/research/live";
import { SAMPLE_REPORT } from "@/features/research/sample";
import { neighbours, orderSources, splitSide, type OrderMode, type Rung, type Side } from "./order";
import { createHelix, type HelixScene } from "./scene";

const SAMPLE = readDoc(SAMPLE_REPORT)!;
const CARD: React.CSSProperties = { border: "1px solid var(--border)", borderRadius: 10, background: "color-mix(in srgb, var(--bg) 80%, transparent)", color: "var(--fg)" };
const BUTTON: React.CSSProperties = { ...CARD, padding: "4px 10px", fontSize: 12, cursor: "pointer" };

export function HelixPage({ params }: RouteProps) {
  const list = useResearchList();
  const [picked, setPicked] = React.useState("");
  const id = picked || params.id || SAMPLE.id;
  const { doc: found, reached } = useResearchDoc(id);
  const doc = found?.id === id ? found : reached ? SAMPLE : null;
  useWorkspaceOwner(chatOf(found), found?.title);

  const [mode, setMode] = React.useState<OrderMode>("support");
  const [open, setOpen] = React.useState<{ id: string; side: Side } | null>(null);
  const [tip, setTip] = React.useState<{ id: string; x: number; y: number } | null>(null);
  const screens = useSettingValue<boolean>("helix.screens") !== false;

  const rungs = React.useMemo(() => (doc ? orderSources(doc, mode) : []), [doc, mode]);
  const order = rungs.map((r) => r.source.id).join("|");
  const byId = (x: string | null) => rungs.find((r) => r.source.id === x);
  const current = byId(open?.id ?? null);
  const near = neighbours(rungs, open?.id ?? "");
  const step = (to: string | null) => { if (to) setOpen((o) => (o ? { ...o, id: to } : o)); };

  const host = React.useRef<HTMLDivElement>(null);
  const root = React.useRef<HTMLDivElement>(null);
  const scene = React.useRef<HelixScene | null>(null);
  React.useEffect(() => {
    const made = createHelix(host.current!, {
      hover: (hit, x, y) => setTip(hit ? { id: hit, x, y } : null),
      /* Empty space closes; a rung opens, keeping the half the helix already has. */
      pick: (hit, x, width) => { setTip(null); setOpen((o) => (hit ? { id: hit, side: splitSide(o?.side ?? null, x, width) } : null)); },
    });
    scene.current = made;
    return () => { scene.current = null; made.dispose(); };
  }, []);
  /* Keyed on the order itself: the report is re-read every few seconds and must not reset the view. */
  React.useEffect(() => { scene.current?.setRungs(order ? order.split("|") : []); }, [order]);
  React.useEffect(() => { scene.current?.select(open?.id ?? null); }, [open?.id, order]);
  React.useEffect(() => { scene.current?.setScreens(screens); }, [screens]);

  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!open || !root.current?.offsetParent) return;
      if ((e.target as HTMLElement).closest?.("input, textarea, select, [contenteditable]")) return;
      if (e.key === "Escape") setOpen(null);
      else if (e.key === "ArrowLeft") step(near.prev);
      else if (e.key === "ArrowRight") step(near.next);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const hovered = byId(tip?.id ?? null);
  const arrow = (rung: Rung | undefined, way: "prev" | "next") => (
    <button
      type="button"
      data-helix-step={way}
      disabled={!rung}
      onClick={() => step(rung?.source.id ?? null)}
      style={{ ...CARD, position: "absolute", left: "50%", transform: "translateX(-50%)", [way === "prev" ? "top" : "bottom"]: way === "prev" ? 52 : 12, width: "min(280px, 80%)", padding: "6px 10px", textAlign: "center", cursor: rung ? "pointer" : "default", opacity: rung ? 1 : 0.45 }}
    >
      <div style={{ fontSize: 11, color: "var(--fg-muted)" }}>{way === "prev" ? "▲ Previous" : "▼ Next"}</div>
      <div style={{ fontSize: 12, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{rung?.source.title ?? "End of the helix"}</div>
    </button>
  );

  return (
    <div ref={root} data-helix={doc?.id ?? ""} data-split={open?.side ?? ""} style={{ display: "flex", flexDirection: open?.side === "right" ? "row-reverse" : "row", height: "calc(100dvh - 110px)", minHeight: 420 }}>
      <div data-helix-stage style={{ position: "relative", flex: "1 1 0", minWidth: 0, overflow: "hidden" }}>
        <div ref={host} style={{ position: "absolute", inset: 0 }} />
        <div style={{ position: "absolute", top: 8, left: 8, right: 8, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <select aria-label="Report" value={id} onChange={(e) => { setPicked(e.target.value); setOpen(null); }} style={{ ...BUTTON, maxWidth: 260 }}>
            {!list.some((r) => r.id === id) && <option value={id}>{doc?.title ?? id}</option>}
            {list.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
          </select>
          {(["support", "date"] as const).map((m) => (
            <button key={m} type="button" data-helix-order={m} aria-pressed={mode === m} onClick={() => setMode(m)} style={{ ...BUTTON, borderColor: mode === m ? "#38d9ff" : "var(--border)", boxShadow: mode === m ? "0 0 8px #38d9ff66" : "none" }}>
              {m === "support" ? "Most support" : "Oldest first"}
            </button>
          ))}
          {mode === "date" && rungs.length > 0 && !rungs.some((r) => r.source.date) && <span style={{ fontSize: 12, color: "var(--fg-muted)" }}>No dates in this report</span>}
        </div>
        {!doc && <p style={{ position: "absolute", top: "50%", width: "100%", textAlign: "center", color: "var(--fg-muted)" }}>Reading the report…</p>}
        {hovered && tip && (
          <div data-helix-tip style={{ ...CARD, position: "absolute", left: tip.x + 14, top: tip.y + 14, maxWidth: 240, padding: "5px 9px", fontSize: 12, pointerEvents: "none" }}>
            <div>{hovered.source.title}</div>
            <div style={{ color: "var(--fg-muted)" }}>{hovered.source.publisher}</div>
          </div>
        )}
        {current && <>{arrow(byId(near.prev), "prev")}{arrow(byId(near.next), "next")}</>}
      </div>
      {current && (
        <aside data-helix-source={current.source.id} style={{ ...CARD, flex: "1 1 0", minWidth: 0, margin: 8, padding: "16px 20px", overflow: "auto" }}>
          <button type="button" onClick={() => setOpen(null)} aria-label="Close source" style={{ ...BUTTON, float: "right" }}>✕</button>
          <h2 style={{ fontSize: 20, fontWeight: 700, margin: "0 0 4px" }}>{current.source.title}</h2>
          <p style={{ fontSize: 13, color: "var(--fg-muted)", margin: 0 }}>{[current.source.publisher, current.source.date].filter(Boolean).join(" · ")}</p>
          <p style={{ fontSize: 12, wordBreak: "break-all", userSelect: "all" }}>{safeUrl(current.source.url)}</p>
          <h3 style={{ fontSize: 13, fontWeight: 700, marginTop: 18 }}>Supports {current.uses} {current.uses === 1 ? "claim" : "claims"}</h3>
          <ul style={{ paddingLeft: 18, listStyle: "disc", fontSize: 14, lineHeight: 1.5 }}>
            {current.claims.map((c, i) => <li key={i} style={{ marginBottom: 8 }}>{c}</li>)}
          </ul>
        </aside>
      )}
    </div>
  );
}
