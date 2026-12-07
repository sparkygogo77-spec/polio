"use client";
/**
 * 🏠 HOMEPAGE: the Home layer (`store.ts` says what and why). It stands over the board's column, on the same nebula
 * (no backdrop of its own), with the five kinds to start from and what is open now; a press on an open thing lifts
 * Home and shows it, already drawn. Four takes on layout C (round homepage-2); the store remembers which.
 */
import * as React from "react";
import { Box, Clapperboard, Globe, Home, Image as ImageIcon, Sparkles, X } from "lucide-react";
import { useActions } from "@/core/actions";
import { useBuilds, kindOf, KIND_WORDS } from "@/features/builds/store";
import { focusFloating, useFloatModels } from "@/features/models/float/store";
import { KINDS, type Kind } from "./kinds";
import { ProjectsTier } from "@/features/hub/Projects";
import { ModPage, useMod } from "@/features/hub/ModPage";
import { InterfacePage, useInterfacePage } from "@/features/hub/InterfacePage";
import { LAYOUTS, leaveHome, openHome, setLayout, toggleHome, useHome, type Layout } from "./store";
import { boardEmpty, somethingUnder, startPlace } from "./place";
import { useStudio } from "@/features/studio/board/store";
import { StartSession } from "@/features/sessions/StartSession";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
const ICONS: Record<string, React.ReactNode> = {
  graphics: <ImageIcon size={22} />, sites: <Globe size={22} />, models: <Box size={22} />, animations: <Clapperboard size={22} />, anything: <Sparkles size={22} />,
};
const BOARD = "#38d6ff", MODEL = "#ffb454";

/** One thing that is open now, and the press that brings it forward. */
type OpenThing = { id: string; label: string; what: string; colour: string; go: () => void; now?: boolean };

function useOpenThings(): OpenThing[] {
  const projects = useBuilds((s) => s.projects);
  const activeId = useBuilds((s) => s.activeId);
  const models = useFloatModels((s) => s.models);
  const focused = useFloatModels((s) => s.focused);
  return React.useMemo(() => {
    const out: OpenThing[] = [];
    const active = projects.find((p) => p.id === activeId);
    out.push({ id: "board", label: active?.name ?? "Screens", what: active ? KIND_WORDS[kindOf(active)] : "Screens", colour: BOARD, now: !focused, go: () => leaveHome(() => focusFloating(null)) });
    for (const m of [...models].reverse()) out.push({ id: `model:${m.id}`, label: m.name, what: "Model", colour: m.project?.colour ?? MODEL, now: m.id === focused, go: () => leaveHome(() => focusFloating(m.id)) });
    const others = projects.filter((p) => p.id !== activeId).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);
    for (const p of others) out.push({ id: `build:${p.id}`, label: p.name, what: KIND_WORDS[kindOf(p)], colour: BOARD, go: () => leaveHome(() => { focusFloating(null); void useBuilds.getState().open(p.id); }) });
    return out;
  }, [projects, activeId, models, focused]);
}

const press: React.CSSProperties = { cursor: "pointer", transition: "transform 90ms ease, background 120ms ease, border-color 120ms ease" };
const down = { onPointerDown: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = "scale(0.97)"; }, onPointerUp: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; }, onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; } };

/* A step is one press that does it. `hints` shows what it does under its name; `big` draws it as a square key (C4). */
function Steps({ kind, all, hints, row, big }: { kind: Kind; all?: boolean; hints?: boolean; row?: boolean; big?: boolean }) {
  const ctx = useActions();
  const list = all ? kind.steps : kind.steps.filter((s) => !s.more);
  return (
    <div data-home-steps={kind.id} style={{ display: big ? "grid" : "flex", gridTemplateColumns: big ? "repeat(auto-fill, minmax(140px, 1fr))" : undefined, flexDirection: row ? "row" : "column", gap: big ? 8 : 6, flexWrap: "wrap", flex: 1, minWidth: 0 }}>
      {list.map((s, i) => (
        <button key={s.id} type="button" data-home-step={`${kind.id}:${s.id}`} title={s.hint} onClick={(e) => { e.stopPropagation(); s.run(ctx); }} {...down}
          style={{ ...press, display: "flex", flexDirection: "row", alignItems: big ? "flex-start" : "center", gap: 8, padding: big ? "10px 12px" : "7px 10px", minHeight: big ? 66 : 0, borderRadius: big ? 12 : 9, border: `1px solid ${kind.colour}${big ? "88" : "55"}`, boxShadow: big ? `inset 0 -3px 0 ${kind.colour}66, 0 0 14px ${kind.colour}22` : undefined, background: "rgba(8,6,20,0.55)", color: INK, font: `600 ${big ? 15 : 13}px ${SANS}`, textAlign: "left" }}>
          <span style={{ width: big ? 24 : 20, height: big ? 24 : 20, borderRadius: 12, background: kind.colour, color: "#0b0616", display: "grid", placeItems: "center", font: `800 11px ${SANS}`, flex: "none" }}>{i + 1}</span>
          <span style={{ display: "flex", flexDirection: "column", gap: 2 }}><span>{s.label}</span>{hints || big ? <span style={{ color: DIM, font: `500 11px ${SANS}` }}>{s.hint}</span> : null}</span>
        </button>
      ))}
    </div>
  );
}

function OpenChip({ t, n, big, tile }: { t: OpenThing; n: number; big?: boolean; tile?: boolean }) {
  const wide = big || tile;
  return (
    <button type="button" data-home-open={t.id} data-now={t.now ? "" : undefined} onClick={t.go} {...down} title={`${t.what}${n <= 9 ? ` · key ${n}` : ""}`}
      style={{ ...press, display: "flex", flexDirection: tile ? "column" : "row", alignItems: tile ? "flex-start" : "center", gap: 8, padding: wide ? "12px 14px" : "6px 10px", minWidth: tile ? 170 : big ? 200 : 0, maxWidth: tile ? 220 : undefined, flex: "none", borderRadius: 10, border: `1px solid ${t.now ? t.colour : EDGE}`, boxShadow: t.now ? `0 0 16px ${t.colour}55` : undefined, background: "rgba(10,8,26,0.5)", color: INK, font: `600 ${wide ? 14 : 12}px ${SANS}`, textAlign: "left" }}>
      <span style={{ display: "flex", alignItems: "center", gap: 8, color: t.colour }}>{t.what === "Model" ? <Box size={tile ? 20 : 14} /> : <Globe size={tile ? 20 : 14} />}{tile && n <= 9 ? <span style={{ color: DIM, font: `700 11px ${SANS}` }}>{n}</span> : null}</span>
      <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
        <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: wide ? 190 : 140 }}>{t.label}</span>
        {wide ? <span style={{ color: t.now ? t.colour : DIM, font: `500 11px ${SANS}` }}>{t.now ? `${t.what} · in view` : t.what}</span> : null}
      </span>
      {!tile && n <= 9 ? <span style={{ marginLeft: "auto", color: DIM, font: `700 10px ${SANS}` }}>{n}</span> : null}
    </button>
  );
}

const Title = ({ children }: { children: React.ReactNode }) => <div style={{ color: DIM, font: `700 11px ${SANS}`, letterSpacing: 1.2, textTransform: "uppercase" }}>{children}</div>;
const KindHead = ({ k }: { k: Kind }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
    <span style={{ color: k.colour, display: "grid" }}>{ICONS[k.id]}</span>
    <span style={{ display: "flex", flexDirection: "column" }}><span style={{ color: INK, font: `800 16px ${SANS}` }}>{k.label}</span><span style={{ color: DIM, font: `500 11px ${SANS}` }}>{k.summary}</span></span>
  </div>
);
const OpenList = ({ things }: { things: OpenThing[] }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <Title>Open now · press or 1–9</Title>
    <div className="no-bars" style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: "62vh", overflowY: "auto" }}>{things.map((t, i) => <OpenChip key={t.id} t={t} n={i + 1} big />)}</div>
  </div>
);
const Row = ({ k, children, top }: { k: Kind; children: React.ReactNode; top?: boolean }) => (
  <div data-home-kind={k.id} style={{ display: "flex", alignItems: top ? "flex-start" : "center", gap: 14, padding: "12px 14px", borderRadius: 12, border: `1px solid ${EDGE}`, boxShadow: `inset 3px 0 0 ${k.colour}`, background: "rgba(10,8,26,0.42)" }}>
    <div style={{ width: 200, flex: "none", paddingTop: top ? 4 : 0 }}><KindHead k={k} /></div>
    {children}
  </div>
);

/* C1 · Close: round 1's C, with what each step does written under it. Kinds down the left, open things down the right. */
function LayoutC1({ things }: { things: OpenThing[] }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.6fr) minmax(0, 1fr)", gap: 32, padding: "28px 36px", minHeight: "100%", alignContent: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <Title>Start something new</Title>
        {KINDS.map((k) => <Row key={k.id} k={k}><Steps kind={k} row hints /></Row>)}
      </div>
      <OpenList things={things} />
    </div>
  );
}

/* C2 · Every option: the same rows, each with every way to start it (not only the first steps), wrapping to a second line. */
function LayoutC2({ things }: { things: OpenThing[] }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: 28, padding: "28px 36px", minHeight: "100%", alignContent: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <Title>Every way to start</Title>
        {KINDS.map((k) => <Row key={k.id} k={k} top><Steps kind={k} row all /></Row>)}
      </div>
      <OpenList things={things} />
    </div>
  );
}

/* C3 · Matrix: what is open in one strip along the top; the five kinds as five columns, every option stacked in each. */
function LayoutC3({ things }: { things: OpenThing[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22, padding: "24px 36px", minHeight: "100%", justifyContent: "center" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", paddingRight: 190 }}><Title>Open now</Title>{things.map((t, i) => <OpenChip key={t.id} t={t} n={i + 1} />)}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 12 }}>
        {KINDS.map((k) => (
          <div key={k.id} data-home-kind={k.id} style={{ display: "flex", flexDirection: "column", gap: 12, padding: 14, borderRadius: 12, border: `1px solid ${EDGE}`, boxShadow: `inset 0 3px 0 ${k.colour}`, background: "rgba(10,8,26,0.42)" }}>
            <KindHead k={k} />
            <Steps kind={k} all hints />
          </div>
        ))}
      </div>
    </div>
  );
}

/* C4 · Launchpad (bold): every option a big key on one board, a band per kind in its colour; what is open a dock of tiles along the foot. */
function LayoutC4({ things }: { things: OpenThing[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, padding: "22px 36px 16px", minHeight: "100%" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1, justifyContent: "center" }}>
        {KINDS.map((k) => (
          <div key={k.id} data-home-kind={k.id} style={{ display: "flex", alignItems: "stretch", gap: 14 }}>
            <div style={{ width: 200, flex: "none", display: "flex", alignItems: "center", paddingLeft: 12, borderLeft: `3px solid ${k.colour}` }}><KindHead k={k} /></div>
            <Steps kind={k} all big />
          </div>
        ))}
      </div>
      <div data-home-dock="" className="no-bars" style={{ display: "flex", gap: 10, alignItems: "stretch", overflowX: "auto", padding: "10px 12px", borderRadius: 14, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.5)" }}>
        <div style={{ display: "flex", alignItems: "center", paddingRight: 6 }}><Title>Open now</Title></div>
        {things.map((t, i) => <OpenChip key={t.id} t={t} n={i + 1} tile />)}
      </div>
    </div>
  );
}

/** The Home key, for the bar: lit while Home is up. */
export function HomeKey() {
  const open = useHome((s) => s.open);
  return (
    <button type="button" data-home-key="" aria-label="Home" title="Home: start something new, or swap to what is open" onClick={() => (useHome.getState().open ? somethingUnder() && toggleHome() : toggleHome())} {...down}
      style={{ ...press, display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: 8, border: `1px solid ${open ? "#ffcf6a" : EDGE}`, background: open ? "rgba(255,207,106,0.14)" : "transparent", color: open ? "#ffcf6a" : INK }}>
      <Home size={15} />
    </button>
  );
}

export function HomeLayer() {
  const open = useHome((s) => s.open);
  const layout = useHome((s) => s.layout);
  const mod = useMod((s) => s.mod);
  const iface = useInterfacePage((s) => s.open);
  const things = useOpenThings();
  const thingsRef = React.useRef(things);
  thingsRef.current = things;

  /* 🏠 HOMEFALL: land on Home, or where J was (place.ts); /home always opens on Home. */
  React.useEffect(() => { startPlace(); if (window.location.pathname === "/home") openHome(); }, []);
  /* Something to go back to: a model in view, or a site page with something on it. Nothing: Home stays. */
  const columns = useFloatModels((s) => s.columns.length);
  const filled = useStudio(() => !boardEmpty());
  const canLeave = columns > 0 || filled;

  /* Escape leaves Home, 1–9 swap to what is open (never while typing). */
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!useHome.getState().open) return;
      if (e.key === "Escape") { e.preventDefault(); if (somethingUnder()) leaveHome(); return; }
      const n = Number(e.key);
      if (n >= 1 && n <= 9) { const th = thingsRef.current[n - 1]; if (th) { e.preventDefault(); th.go(); } }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  if (!open) return null;
  const body: Record<Layout, React.ReactNode> = {
    C1: <LayoutC1 things={things} />,
    C2: <LayoutC2 things={things} />,
    C3: <LayoutC3 things={things} />,
    C4: <LayoutC4 things={things} />,
  };
  return (
    <div data-home-layer="" data-layout={layout} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: "var(--console-h, 0px)", zIndex: 40, overflow: "auto", fontFamily: SANS, visibility: "visible" }} className="no-bars">
      {canLeave ? <button type="button" aria-label="Back to what was open" data-home-close="" onClick={() => leaveHome()} {...down}
        style={{ ...press, position: "absolute", top: 12, right: 14, zIndex: 1, width: 28, height: 28, borderRadius: 8, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, display: "grid", placeItems: "center" }}>
        <X size={15} />
      </button> : null}
      {/* The four takes on C (round homepage-2), one press each, until J keeps one. */}
      <div data-home-layouts="" style={{ position: "absolute", top: 12, right: 50, zIndex: 1, display: "flex", gap: 4 }}>
        {/* 🎬 SESSIONS: the one Start session control (a running one shows how long and opens its page). */}
        <StartSession />
        {LAYOUTS.map((L) => (
          <button key={L} type="button" data-home-layout={L} aria-pressed={L === layout} title={`Layout ${L}`} onClick={() => setLayout(L)} {...down}
            style={{ ...press, minWidth: 30, height: 28, borderRadius: 7, border: `1px solid ${L === layout ? "#ffcf6a" : EDGE}`, background: "transparent", color: L === layout ? "#ffcf6a" : DIM, font: `800 12px ${SANS}` }}>{L}</button>
        ))}
      </div>
      {/* 🏠 HUB: My projects first, every project one tier (round hub-1); then the kinds to start from. */}
      {iface ? <InterfacePage /> : mod ? <ModPage /> : <><ProjectsTier />{body[layout]}</>}
    </div>
  );
}
