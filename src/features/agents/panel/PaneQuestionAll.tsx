"use client";
/**
 * ❓ PANEQ2 job 1 (J, 8 Dec 20:47: "the cube in the cpanel is taking me to the top of the chat pane questions … and they
 * arent opening anything in the workspace the cube should open my questions"; 20:49: "i need an all in one button and
 * EVERY BUTTON AND PAGE THAT EXISTS NEEDS TO BE IN VIEW IN THE C PANEL OR MAPPED ONTO A BUTTON OPENED BY THE C PANEL").
 *
 * 🧩 PANELCLICK (J, 11 Dec 08:51, on this list: "this is hideous too"): redone. A thin edge with a slight glow on dark
 * glass, no thick rim or blue slab; three tabs (Questions, Pages, Buttons), one open at a time; questions in age groups
 * (the newest open, older folded), each row its picture (or its kind), its chat and its words in two lines; the whole
 * of it, bigger, on a card beside the list while the pointer is on a row; a press opens it. The search line filters all
 * three tabs (each tab shows how many it finds). Esc or × closes it.
 */
import * as React from "react";
import { X, HelpCircle, Images, LayoutGrid, MousePointerClick, ChevronRight } from "lucide-react";
import { ageWords } from "./paneQuestionText";
import type { Kind } from "@/features/rounds/rateRules";
import { AskPic } from "@/features/rounds/AskPic";

export type AllAsk = { id: string; title: string; code: string; kind: "question" | "round"; at: number; tone: string; mine: boolean; /** 🧩 PANELCLICK: its first picture, when it has one. */ pic?: string; /** ⭐ RATEPLUS: what it is about, its options in the ratings' store (question, option), and how many its chat has answered of all it asked. */ about?: Kind; options?: [string, string][]; chatDone?: { done: number; of: number } };
type PageItem = { path: string; title: string; workspace: boolean };
type ButtonItem = { id: string; label: string; group: string; run: () => void };
type Tab = "asks" | "pages" | "buttons";

/* One thin edge and a slight glow (J's taste: the border every pane uses), on dark glass over the nebula. */
const EDGE = "rgba(159, 227, 255, 0.42)", LIT = "oklch(0.66 0.155 205)", GLASS = "rgba(7, 11, 24, 0.9)";
const INK = "oklch(0.97 0.01 220)", DIM = "oklch(0.78 0.05 215)", HOVER = "rgba(159, 227, 255, 0.12)";
const W = 400;

/** Age groups, newest first: the first group with anything in it starts open, the rest folded. */
const GROUPS: { id: string; label: string; upTo: number }[] = [
  { id: "new", label: "Last 12 hours", upTo: 12 * 3600_000 },
  { id: "days", label: "Last 2 days", upTo: 48 * 3600_000 },
  { id: "older", label: "Older", upTo: Infinity },
];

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
  const [tab, setTab] = React.useState<Tab>("asks");
  const [folds, setFolds] = React.useState<Record<string, boolean>>({});
  const [card, setCard] = React.useState<{ a: AllAsk; top: number } | null>(null);
  const me = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { let on = true; loadMap().then((m) => { if (on) setMap(m); }).catch(() => { if (on) setMap({ pages: [], buttons: [] }); }); return () => { on = false; }; }, []);
  React.useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const words = find.trim().toLowerCase();
  const has = (w: string) => !words || w.toLowerCase().includes(words);
  const list = [...asks].sort((a, b) => Number(b.mine) - Number(a.mine) || b.at - a.at).filter((a) => has(`${a.code} ${a.title}`));
  const pages = (map?.pages ?? []).filter((p) => has(`${p.title} ${p.path}`));
  const buttons = (map?.buttons ?? []).filter((b) => has(`${b.label} ${b.group}`));
  const grouped = GROUPS.map((g, i) => ({ ...g, items: list.filter((a) => { const age = now - a.at; return age < g.upTo && (i === 0 || age >= GROUPS[i - 1]!.upTo); }) })).filter((g) => g.items.length);
  /* Folded by default except the first group; a search opens every group that finds something. */
  const isOpen = (id: string, first: boolean) => (words ? true : folds[id] ?? first);

  const tabs: { id: Tab; label: string; n: number | null; Icon: typeof HelpCircle }[] = [
    { id: "asks", label: "Questions", n: list.length, Icon: HelpCircle },
    { id: "pages", label: "Pages", n: map ? pages.length : null, Icon: LayoutGrid },
    { id: "buttons", label: "Buttons", n: map ? buttons.length : null, Icon: MousePointerClick },
  ];
  const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 9, width: "100%", padding: "6px 8px", borderRadius: 9, border: 0, background: "transparent", color: INK, textAlign: "left", cursor: "pointer" };
  const lit = { onMouseEnter: (e: React.MouseEvent<HTMLButtonElement>) => { e.currentTarget.style.background = HOVER; }, onMouseLeave: (e: React.MouseEvent<HTMLButtonElement>) => { e.currentTarget.style.background = "transparent"; } };
  const empty = (w: string) => <div style={{ fontSize: 12.5, color: DIM, padding: "10px 8px" }}>{w}</div>;
  const showCard = (a: AllAsk | null, el?: HTMLElement) => {
    if (!a || !el || !me.current) { setCard(null); return; }
    const box = me.current.getBoundingClientRect(), r = el.getBoundingClientRect();
    setCard({ a, top: Math.max(box.top, Math.min(r.top, window.innerHeight - 260)) });
  };

  return (<>
    <div ref={me} data-all-in-one="" data-all-tab={tab} role="dialog" aria-label="Everything: questions, rounds, pages and buttons" onClick={(e) => e.stopPropagation()}
      className="fixed z-[90] flex flex-col" style={{ left: 12, top: "calc(var(--topbar-h, 48px) + 10px)", width: W, maxHeight: "min(640px, calc(100vh - var(--topbar-h, 48px) - 30px))", borderRadius: 12, background: GLASS, backdropFilter: "blur(10px)", border: `1px solid ${EDGE}`, boxShadow: "0 0 14px oklch(0.7 0.16 205 / 0.22), 0 14px 36px rgba(0,0,0,.6)", color: INK, overflow: "hidden", fontFamily: "Inter, system-ui, sans-serif" }}>
      <div className="flex items-center gap-2" style={{ padding: "9px 10px 7px" }}>
        <b style={{ fontSize: 15, fontWeight: 800, letterSpacing: 0.2 }}>Everything</b>
        <input data-all-in-one-find="" autoFocus value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="Find anything"
          style={{ flex: 1, minWidth: 0, height: 28, padding: "0 10px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(0,0,0,.4)", color: "#fff", fontSize: 12.5, outline: "none" }} />
        <button type="button" data-all-in-one-close="" aria-label="Close" title="Close (Esc)" onClick={onClose} style={{ width: 28, height: 28, display: "grid", placeItems: "center", borderRadius: 8, border: `1px solid ${EDGE}`, background: "transparent", color: "#fff" }}><X size={14} /></button>
      </div>
      <div role="tablist" className="flex" style={{ gap: 4, padding: "0 10px 8px", borderBottom: `1px solid ${EDGE}` }}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" data-all-tab-key={t.id} aria-selected={tab === t.id} onClick={() => { setTab(t.id); setCard(null); }}
            className="flex flex-1 items-center justify-center" style={{ gap: 5, height: 28, borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer", color: tab === t.id ? "#04121c" : INK, background: tab === t.id ? LIT : "transparent", border: `1px solid ${tab === t.id ? LIT : "rgba(255,255,255,.14)"}` }}>
            <t.Icon size={13} />{t.label}{t.n === null ? null : <span data-all-tab-count="" style={{ fontSize: 11, opacity: 0.8 }}>{t.n}</span>}
          </button>
        ))}
      </div>
      <div data-all-list="" className="min-h-0 flex-1 overflow-y-auto" style={{ padding: "6px 6px 8px", overscrollBehavior: "contain" }} onMouseLeave={() => setCard(null)}>
        {tab === "asks" ? (grouped.length ? grouped.map((g, gi) => {
          const open = isOpen(g.id, gi === 0);
          return (
            <section key={g.id} data-all-group={g.id} data-open={open ? "1" : "0"}>
              <button type="button" data-all-head="" aria-expanded={open} onClick={() => setFolds((f) => ({ ...f, [g.id]: !open }))}
                className="flex w-full items-center" style={{ gap: 6, padding: "6px 6px 4px", fontSize: 11.5, fontWeight: 800, color: DIM, background: "transparent", border: 0, cursor: "pointer", textTransform: "uppercase", letterSpacing: 0.6 }}>
                <ChevronRight size={13} style={{ transform: open ? "rotate(90deg)" : undefined, transition: "transform 120ms" }} />{g.label}<span style={{ marginLeft: "auto", fontWeight: 700 }}>{g.items.length}</span>
              </button>
              {open ? g.items.map((a) => (
                <button key={a.id} type="button" data-all-ask={a.id} data-all-ask-kind={a.kind} onClick={() => onAsk(a.id)} style={row}
                  onMouseEnter={(e) => { e.currentTarget.style.background = HOVER; showCard(a, e.currentTarget); }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                  onFocus={(e) => showCard(a, e.currentTarget)} onBlur={() => setCard(null)}>
                  <span aria-hidden data-all-ask-face="" className="grid shrink-0 place-items-center overflow-hidden" style={{ width: 46, height: 34, borderRadius: 7, background: "rgba(0,0,0,.45)", boxShadow: `inset 0 0 0 1.5px ${a.tone}` }}>
                    {a.pic ? <AskPic src={a.pic} kind={a.about} style={{ width: "100%", height: "100%" }} /> : a.kind === "round" ? <Images size={16} color={a.tone} /> : <HelpCircle size={16} color={a.tone} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center" style={{ gap: 6, fontSize: 10.5, fontWeight: 800, color: a.tone }}>{a.code || "?"}<span style={{ color: DIM, fontWeight: 600 }}>{a.kind === "round" ? "round" : "question"}</span><span data-all-ask-age="" style={{ marginLeft: "auto", color: DIM, fontWeight: 600 }}>{ageWords(a.at, now)}</span></span>
                    <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 13, lineHeight: 1.3, fontWeight: 600, color: "#fff" }}>{a.title}</span>
                  </span>
                </button>
              )) : null}
            </section>
          );
        }) : empty(words ? "No question or round has those words." : "Nothing waiting for you.")) : null}
        {tab === "pages" ? (!map ? empty("Loading…") : pages.length ? pages.map((p) => (
          <button key={p.path} type="button" data-all-page={p.path} onClick={() => { void openPath(p); onClose(); }} style={row} {...lit}>
            <span className="min-w-0 flex-1 truncate" style={{ fontSize: 13, fontWeight: 600 }}>{p.title}</span>
            <span style={{ fontSize: 11, color: DIM }}>{p.workspace ? "opens here" : p.path}</span>
          </button>
        )) : empty("No page by that name.")) : null}
        {tab === "buttons" ? (!map ? empty("Loading…") : buttons.length ? buttons.map((b) => (
          <button key={b.id} type="button" data-all-button={b.id} onClick={() => { onClose(); window.setTimeout(b.run, 0); }} style={row} {...lit}>
            <span className="min-w-0 flex-1 truncate" style={{ fontSize: 13, fontWeight: 600 }}>{b.label}</span>
            <span className="shrink-0" style={{ fontSize: 11, color: DIM }}>{b.group}</span>
          </button>
        )) : empty("No button by that name.")) : null}
      </div>
    </div>
    {/* The whole question on a card beside the list, bigger, while the pointer is on its row (outside the list: its glass would clip it). */}
      {card ? (
        <div data-all-card={card.a.id} role="tooltip" className="pointer-events-none fixed z-[91]" style={{ left: 12 + W + 8, top: card.top, width: 300, borderRadius: 12, background: GLASS, backdropFilter: "blur(10px)", border: `1px solid ${EDGE}`, boxShadow: "0 0 14px oklch(0.7 0.16 205 / 0.22), 0 10px 28px rgba(0,0,0,.6)", overflow: "hidden" }}>
          {card.a.pic ? <img src={card.a.pic} alt="" style={{ display: "block", width: "100%", maxHeight: 170, objectFit: "cover" }} /> : null}
          <div style={{ padding: "9px 11px 11px" }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: card.a.tone, marginBottom: 3 }}>{card.a.code} · {card.a.kind === "round" ? "round" : "question"} · {ageWords(card.a.at, now)}</div>
            <div style={{ fontSize: 14, lineHeight: 1.35, fontWeight: 600, color: "#fff" }}>{card.a.title}</div>
          </div>
        </div>
      ) : null}
  </>);
}
