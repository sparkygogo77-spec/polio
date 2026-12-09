"use client";
/**
 * ❓ PANEQ2 job 1 (J, 8 Dec 20:47: "the cube in the cpanel is taking me to the top of the chat pane questions … and they
 * arent opening anything in the workspace the cube should open my questions"; 20:49: "i need an all in one button and
 * EVERY BUTTON AND PAGE THAT EXISTS NEEDS TO BE IN VIEW IN THE C PANEL OR MAPPED ONTO A BUTTON OPENED BY THE C PANEL").
 *
 * The cube opens this: one list beside the C-Panel with every question and round waiting (newest first, each with its
 * chat and its age; a press opens its full view in the workspace and its box in its pane), then every page of the
 * Builder (a press opens it, in the workspace when it opens there), then every button the command search knows (a press
 * runs it). A search line filters all three. Esc or × closes it.
 */
import * as React from "react";
import { X } from "lucide-react";
import { ageWords } from "./paneQuestionText";

export type AllAsk = { id: string; title: string; code: string; kind: "question" | "round"; at: number; tone: string; mine: boolean };
type PageItem = { path: string; title: string; workspace: boolean };
type ButtonItem = { id: string; label: string; group: string; run: () => void };

/* 🖱 RIGHTMENU3 (J, 9 Dec: "dont like this menu"): the list wears the right-click wheel's blue (its face, darker rim, deep blue glass),
   each section a blue strip, each row a key that lights blue under the hand, instead of the pink frame on black. */
const FACE = "oklch(0.66 0.155 205)", RIM = "oklch(0.44 0.14 205)", GLASS = "linear-gradient(170deg, oklch(0.24 0.06 222), oklch(0.15 0.035 240))";
const INK = "oklch(0.97 0.01 220)", DIM = "oklch(0.78 0.05 215)", HOVER = "oklch(0.66 0.155 205 / 0.28)";

/* The registry pulls every feature in: read it only when the list opens (no import cycle with the panel). */
async function loadMap(): Promise<{ pages: PageItem[]; buttons: ButtonItem[] }> {
  const [{ registry }, { getActions }, pages] = await Promise.all([import("@/core/registry"), import("@/core/actions"), import("@/core/shell/workspacePages")]);
  const seen = new Set<string>();
  const pageList: PageItem[] = [];
  for (const r of registry.routes) {
    const path = (r as { path: string }).path;
    if (!path || path.includes(":") || seen.has(path)) continue;
    seen.add(path);
    const def = r as unknown as { title?: string; workspace?: boolean };
    pageList.push({ path: path.replace(/\/\*$/, "") || "/", title: def.title || path, workspace: !!def.workspace });
  }
  for (const n of registry.nav) if (!seen.has(n.href) && !n.href.includes(":")) { seen.add(n.href); pageList.push({ path: n.href, title: n.label, workspace: pages.isWorkspacePath(n.href) }); }
  const buttons: ButtonItem[] = registry.commands.filter((c) => !c.when || c.when()).map((c) => ({ id: c.id, label: c.label, group: c.group ?? c.module.name, run: () => { void c.run(getActions()); } }));
  void pages;
  return { pages: pageList.sort((a, b) => a.title.localeCompare(b.title)), buttons };
}

async function openPath(p: PageItem) {
  const pages = await import("@/core/shell/workspacePages");
  if (p.workspace) { pages.openPage(p.path, p.title); return; }
  const { getActions } = await import("@/core/actions");
  getActions().navigate(p.path);
}

export function PaneQuestionAll({ asks, now, onAsk, onClose }: { asks: AllAsk[]; now: number; onAsk: (id: string) => void; onClose: () => void }) {
  const [map, setMap] = React.useState<{ pages: PageItem[]; buttons: ButtonItem[] } | null>(null);
  const [find, setFind] = React.useState("");
  React.useEffect(() => { let on = true; loadMap().then((m) => { if (on) setMap(m); }).catch(() => { if (on) setMap({ pages: [], buttons: [] }); }); return () => { on = false; }; }, []);
  React.useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const has = (w: string) => !find.trim() || w.toLowerCase().includes(find.trim().toLowerCase());
  const list = [...asks].sort((a, b) => Number(b.mine) - Number(a.mine) || b.at - a.at).filter((a) => has(`${a.code} ${a.title}`));
  const pages = (map?.pages ?? []).filter((p) => has(`${p.title} ${p.path}`));
  const buttons = (map?.buttons ?? []).filter((b) => has(`${b.label} ${b.group}`));
  const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "6px 8px", borderRadius: 8, border: 0, background: "transparent", color: INK, textAlign: "left", fontSize: 12, cursor: "pointer" };
  const lit = { onMouseEnter: (e: React.MouseEvent<HTMLButtonElement>) => { e.currentTarget.style.background = HOVER; }, onMouseLeave: (e: React.MouseEvent<HTMLButtonElement>) => { e.currentTarget.style.background = "transparent"; } };
  const head = (w: string, n: number) => <div data-all-head="" style={{ position: "sticky", top: 0, zIndex: 1, margin: "8px 0 3px", padding: "4px 8px", borderRadius: 8, fontSize: 11, fontWeight: 800, color: "#fff", background: FACE, border: `1.5px solid ${RIM}`, textShadow: "0 1px 2px oklch(0.25 0.08 205 / 0.75)", display: "flex", justifyContent: "space-between" }}>{w} <span>{n}</span></div>;
  return (
    <div data-all-in-one="" role="dialog" aria-label="Everything: questions, rounds, pages and buttons" onClick={(e) => e.stopPropagation()}
      className="fixed z-[90] flex flex-col" style={{ left: 12, top: "calc(var(--topbar-h, 48px) + 10px)", width: 380, maxHeight: "calc(100vh - var(--topbar-h, 48px) - 30px)", padding: "0 10px 10px", borderRadius: 14, background: GLASS, border: `3px solid ${RIM}`, outline: `1.5px solid ${FACE}`, outlineOffset: -4.5, overflow: "hidden", boxShadow: "0 0 12px oklch(0.7 0.16 205 / 0.4), 0 12px 40px rgba(0,0,0,.7)", color: INK }}>
      <div className="flex items-center gap-2" style={{ margin: "0 -10px", padding: "7px 10px", background: FACE, borderBottom: `2px solid ${RIM}` }}>
        <b style={{ fontSize: 14, color: "#fff", textShadow: "0 1px 2px oklch(0.25 0.08 205 / 0.75)" }}>Everything</b>
        <input data-all-in-one-find="" autoFocus value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="Find a question, page or button"
          style={{ flex: 1, minWidth: 0, height: 26, padding: "0 8px", borderRadius: 8, border: `1.5px solid ${RIM}`, background: "oklch(0.18 0.04 235)", color: "#fff", fontSize: 12 }} />
        <button type="button" data-all-in-one-close="" aria-label="Close" onClick={onClose} style={{ width: 26, height: 26, display: "grid", placeItems: "center", borderRadius: 8, border: `1.5px solid ${RIM}`, background: "oklch(0.18 0.04 235)", color: "#fff" }}><X size={14} /></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto" style={{ marginTop: 4 }}>
        {head("Questions & rounds", list.length)}
        {list.length ? list.map((a) => (
          <button key={a.id} type="button" data-all-ask={a.id} data-all-ask-kind={a.kind} onClick={() => onAsk(a.id)} style={row} {...lit}>
            <span aria-hidden style={{ width: 4, alignSelf: "stretch", borderRadius: 2, background: a.tone }} />
            <span className="min-w-0 flex-1"><b style={{ color: a.tone, fontSize: 11 }}>{a.code}</b> <span style={{ color: "#fff" }}>{a.title}</span></span>
            <span data-all-ask-age="" style={{ fontSize: 10.5, color: DIM, flexShrink: 0 }}>{ageWords(a.at, now)}</span>
          </button>
        )) : <div style={{ fontSize: 11.5, color: DIM, padding: "2px 8px" }}>Nothing waiting.</div>}
        {head("Pages", pages.length)}
        {map ? pages.map((p) => <button key={p.path} type="button" data-all-page={p.path} onClick={() => { void openPath(p); onClose(); }} style={row} {...lit}><span className="min-w-0 flex-1 truncate">{p.title}</span><span style={{ fontSize: 10.5, color: DIM }}>{p.workspace ? "workspace" : p.path}</span></button>) : <div style={{ fontSize: 11.5, color: DIM, padding: "2px 8px" }}>Loading…</div>}
        {head("Buttons", buttons.length)}
        {buttons.map((b) => <button key={b.id} type="button" data-all-button={b.id} onClick={() => { onClose(); window.setTimeout(b.run, 0); }} style={row} {...lit}><span className="min-w-0 flex-1 truncate">{b.label}</span><span style={{ fontSize: 10.5, color: DIM }}>{b.group}</span></button>)}
      </div>
    </div>
  );
}
