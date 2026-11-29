"use client";
/**
 * 🏠 HOMEPAGE: the Home layer (`store.ts` says what and why). It stands over the board's column, on the same nebula
 * (no backdrop of its own), with the five kinds to start from and what is open now; a press on an open thing lifts
 * Home and shows it, already drawn. Four layouts (round homepage-1); the store remembers which.
 */
import * as React from "react";
import { Box, Clapperboard, Globe, Home, Image as ImageIcon, Sparkles, X } from "lucide-react";
import { useActions } from "@/core/actions";
import { useBuilds, kindOf, KIND_WORDS } from "@/features/builds/store";
import { focusFloating, useFloatModels } from "@/features/models/float/store";
import { KINDS, type Kind } from "./kinds";
import { LAYOUTS, leaveHome, openHome, pickKind, setLayout, toggleHome, useHome, type Layout } from "./store";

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

function Steps({ kind, row }: { kind: Kind; row?: boolean }) {
  const ctx = useActions();
  return (
    <div data-home-steps={kind.id} style={{ display: "flex", flexDirection: row ? "row" : "column", gap: 6, flexWrap: "wrap" }}>
      {kind.steps.map((s, i) => (
        <button key={s.id} type="button" data-home-step={`${kind.id}:${s.id}`} title={s.hint} onClick={(e) => { e.stopPropagation(); s.run(ctx); }} {...down}
          style={{ ...press, display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderRadius: 9, border: `1px solid ${kind.colour}55`, background: "rgba(8,6,20,0.55)", color: INK, font: `600 13px ${SANS}`, textAlign: "left" }}>
          <span style={{ width: 20, height: 20, borderRadius: 10, background: kind.colour, color: "#0b0616", display: "grid", placeItems: "center", font: `800 11px ${SANS}`, flex: "none" }}>{i + 1}</span>
          <span style={{ display: "flex", flexDirection: "column" }}><span>{s.label}</span>{row ? null : <span style={{ color: DIM, font: `500 11px ${SANS}` }}>{s.hint}</span>}</span>
        </button>
      ))}
    </div>
  );
}

function KindCard({ kind, tall, open }: { kind: Kind; tall?: boolean; open: boolean }) {
  return (
    <div data-home-kind={kind.id} data-open={open ? "" : undefined} onClick={() => pickKind(kind.id)} {...down}
      style={{ ...press, display: "flex", flexDirection: "column", gap: 10, padding: 16, borderRadius: 14, minHeight: tall ? 300 : 0, border: `1px solid ${open ? kind.colour : EDGE}`, boxShadow: open ? `0 0 22px ${kind.colour}44` : `0 0 10px ${kind.colour}18`, background: "rgba(10,8,26,0.42)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, color: kind.colour }}>{ICONS[kind.id]}<span style={{ color: INK, font: `800 19px ${SANS}` }}>{kind.label}</span></div>
      <div style={{ color: DIM, font: `500 13px ${SANS}` }}>{kind.summary}</div>
      {open ? <Steps kind={kind} /> : null}
    </div>
  );
}

function OpenChip({ t, n, big }: { t: OpenThing; n: number; big?: boolean }) {
  return (
    <button type="button" data-home-open={t.id} data-now={t.now ? "" : undefined} onClick={t.go} {...down} title={`${t.what} · ${n <= 9 ? `key ${n}` : ""}`}
      style={{ ...press, display: "flex", alignItems: "center", gap: 8, padding: big ? "12px 14px" : "6px 10px", minWidth: big ? 200 : 0, borderRadius: 10, border: `1px solid ${t.now ? t.colour : EDGE}`, background: "rgba(10,8,26,0.5)", color: INK, font: `600 ${big ? 14 : 12}px ${SANS}`, textAlign: "left" }}>
      <span style={{ width: 8, height: 8, borderRadius: 4, background: t.colour, flex: "none" }} />
      <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
        <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: big ? 220 : 140 }}>{t.label}</span>
        {big ? <span style={{ color: DIM, font: `500 11px ${SANS}` }}>{t.what}</span> : null}
      </span>
      {n <= 9 ? <span style={{ marginLeft: "auto", color: DIM, font: `700 10px ${SANS}` }}>{n}</span> : null}
    </button>
  );
}

const Title = ({ children }: { children: React.ReactNode }) => <div style={{ color: DIM, font: `700 11px ${SANS}`, letterSpacing: 1.2, textTransform: "uppercase" }}>{children}</div>;

/* A · Five doors: the kinds side by side, tall; a press opens its steps in place. What is open runs along the top. */
function LayoutA({ things, kind }: { things: OpenThing[]; kind: string | null }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28, padding: "28px 36px", height: "100%" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><Title>Open now</Title>{things.map((t, i) => <OpenChip key={t.id} t={t} n={i + 1} />)}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 14, alignContent: "center", flex: 1 }}>
        {KINDS.map((k) => <KindCard key={k.id} kind={k} tall open={kind === k.id} />)}
      </div>
    </div>
  );
}

/* B · Orbit: the kinds as orbs round one Make sun; the picked orb's steps stand under the sun. What is open: a row of moons below. */
function LayoutB({ things, kind }: { things: OpenThing[]; kind: string | null }) {
  const picked = KINDS.find((k) => k.id === kind) ?? null;
  const R = 165;
  return (
    <div style={{ position: "relative", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20 }}>
      <div style={{ position: "relative", width: R * 2 + 140, height: R * 2 + 100 }}>
        <div style={{ position: "absolute", left: "50%", top: "50%", width: R * 2, height: R * 2, marginLeft: -R, marginTop: -R, borderRadius: "50%", border: `1px solid ${EDGE}` }} />
        <div style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: 200, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
          <div style={{ width: 92, height: 92, borderRadius: "50%", background: `radial-gradient(circle at 40% 35%, #fff6d8, ${picked?.colour ?? "#ffcf6a"} 55%, transparent 72%)`, boxShadow: `0 0 50px ${picked?.colour ?? "#ffcf6a"}88` }} />
          <div style={{ color: INK, font: `800 18px ${SANS}` }}>{picked ? picked.label : "Make"}</div>
          {picked ? null : <div style={{ color: DIM, font: `500 12px ${SANS}`, textAlign: "center" }}>Pick what to start</div>}
        </div>
        {KINDS.map((k, i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / KINDS.length;
          const on = kind === k.id;
          return (
            <div key={k.id} data-home-kind={k.id} data-open={on ? "" : undefined} onClick={() => pickKind(k.id)} {...down} title={k.summary}
              style={{ ...press, position: "absolute", left: `calc(50% + ${Math.cos(a) * R}px)`, top: `calc(50% + ${Math.sin(a) * R}px)`, transform: "translate(-50%,-50%)", display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
              <div style={{ width: on ? 76 : 64, height: on ? 76 : 64, borderRadius: "50%", display: "grid", placeItems: "center", color: "#0b0616", background: `radial-gradient(circle at 35% 30%, #ffffffcc, ${k.colour} 60%)`, boxShadow: `0 0 ${on ? 34 : 18}px ${k.colour}99` }}>{ICONS[k.id]}</div>
              <span style={{ color: INK, font: `700 14px ${SANS}` }}>{k.label}</span>
            </div>
          );
        })}
      </div>
      {picked ? <Steps kind={picked} row /> : null}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>{things.map((t, i) => <OpenChip key={t.id} t={t} n={i + 1} />)}</div>
    </div>
  );
}

/* C · Start and open: the kinds down the left, each with its steps as one row of presses (nothing to unfold); what is open, big, on the right. */
function LayoutC({ things }: { things: OpenThing[] }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.5fr) minmax(0, 1fr)", gap: 32, padding: "28px 36px", height: "100%", alignContent: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <Title>Start something new</Title>
        {KINDS.map((k) => (
          <div key={k.id} data-home-kind={k.id} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 14px", borderRadius: 12, border: `1px solid ${EDGE}`, boxShadow: `inset 3px 0 0 ${k.colour}`, background: "rgba(10,8,26,0.42)" }}>
            <div style={{ color: k.colour, width: 26 }}>{ICONS[k.id]}</div>
            <div style={{ width: 150, flex: "none" }}><div style={{ color: INK, font: `800 16px ${SANS}` }}>{k.label}</div><div style={{ color: DIM, font: `500 11px ${SANS}` }}>{k.summary}</div></div>
            <Steps kind={k} row />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <Title>Open now · press or 1–9</Title>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: "60vh", overflowY: "auto" }} className="no-bars">{things.map((t, i) => <OpenChip key={t.id} t={t} n={i + 1} big />)}</div>
      </div>
    </div>
  );
}

/* D · Rail: what is open is a rail down the left, like tabs; the kinds a 3 + 2 grid that opens its steps in place. */
function LayoutD({ things, kind }: { things: OpenThing[]; kind: string | null }) {
  return (
    <div style={{ display: "flex", height: "100%" }}>
      <div style={{ width: 230, flex: "none", display: "flex", flexDirection: "column", gap: 8, padding: "24px 14px", borderRight: `1px solid ${EDGE}` }}>
        <Title>Open now</Title>
        {things.map((t, i) => <OpenChip key={t.id} t={t} n={i + 1} big />)}
      </div>
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(6, minmax(0, 1fr))", gap: 14, padding: "28px 36px", alignContent: "center" }}>
        {KINDS.map((k, i) => <div key={k.id} style={{ gridColumn: i < 3 ? "span 2" : i === 3 ? "2 / span 2" : "span 2" }}><KindCard kind={k} open={kind === k.id} /></div>)}
      </div>
    </div>
  );
}

/** The Home key, for the bar: lit while Home is up. */
export function HomeKey() {
  const open = useHome((s) => s.open);
  return (
    <button type="button" data-home-key="" aria-label="Home" title="Home: start something new, or swap to what is open" onClick={toggleHome} {...down}
      style={{ ...press, display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: 8, border: `1px solid ${open ? "#ffcf6a" : EDGE}`, background: open ? "rgba(255,207,106,0.14)" : "transparent", color: open ? "#ffcf6a" : INK }}>
      <Home size={15} />
    </button>
  );
}

export function HomeLayer() {
  const open = useHome((s) => s.open);
  const layout = useHome((s) => s.layout);
  const kind = useHome((s) => s.kind);
  const things = useOpenThings();
  const thingsRef = React.useRef(things);
  thingsRef.current = things;

  /* The address says Home: open on it. */
  React.useEffect(() => { if (window.location.pathname === "/home") openHome(); }, []);

  /* Escape leaves Home, 1–9 swap to what is open (never while typing). */
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!useHome.getState().open) return;
      if (e.key === "Escape") { e.preventDefault(); leaveHome(); return; }
      const n = Number(e.key);
      if (n >= 1 && n <= 9) { const th = thingsRef.current[n - 1]; if (th) { e.preventDefault(); th.go(); } }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  if (!open) return null;
  const body: Record<Layout, React.ReactNode> = {
    A: <LayoutA things={things} kind={kind} />,
    B: <LayoutB things={things} kind={kind} />,
    C: <LayoutC things={things} />,
    D: <LayoutD things={things} kind={kind} />,
  };
  return (
    <div data-home-layer="" data-layout={layout} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: "var(--console-h, 0px)", zIndex: 40, overflow: "auto", fontFamily: SANS, visibility: "visible" }} className="no-bars">
      <button type="button" aria-label="Back to what was open" data-home-close="" onClick={() => leaveHome()} {...down}
        style={{ ...press, position: "absolute", top: 12, right: 14, zIndex: 1, width: 28, height: 28, borderRadius: 8, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, display: "grid", placeItems: "center" }}>
        <X size={15} />
      </button>
      {/* The four layouts (round homepage-1), one press each, until J keeps one. */}
      <div data-home-layouts="" style={{ position: "absolute", top: 12, right: 50, zIndex: 1, display: "flex", gap: 4 }}>
        {LAYOUTS.map((L) => (
          <button key={L} type="button" data-home-layout={L} aria-pressed={L === layout} title={`Layout ${L}`} onClick={() => setLayout(L)} {...down}
            style={{ ...press, width: 24, height: 28, borderRadius: 7, border: `1px solid ${L === layout ? "#ffcf6a" : EDGE}`, background: "transparent", color: L === layout ? "#ffcf6a" : DIM, font: `800 12px ${SANS}` }}>{L}</button>
        ))}
      </div>
      {body[layout]}
    </div>
  );
}
