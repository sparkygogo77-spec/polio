"use client";
/**
 * 🏠 HOMEPAGE: the Home layer (`store.ts` says what and why). It stands over the board's column, on the same nebula
 * (no backdrop of its own), with the five kinds to start from and what is open now; a press on an open thing lifts
 * Home and shows it, already drawn. One look: J's pick, take C3 of layout C.
 */
import * as React from "react";
import { Box, Clapperboard, Globe, Home, Image as ImageIcon, Minimize2, Mountain, X } from "lucide-react";
import { createPortal } from "react-dom";
import { asideCss, FORM_WORDS, formRect, HOME_FORMS, wideRect, type HomeForm } from "./floatPlan";
import { Pocket, usePockets, type PocketIcon } from "./pocket/Pocket";
import { useActions } from "@/core/actions";
import { useBuilds, kindOf, KIND_WORDS } from "@/features/builds/store";
import { focusFloating, useFloatModels } from "@/features/models/float/store";
import { KINDS, type Kind } from "./kinds";
import { useMod } from "@/features/hub/modStore";
import { warmFloat } from "@/features/models/float/FloatModelsLazy";
import { InterfacePage, useInterfacePage } from "@/features/hub/InterfacePage";
import { showConstruct } from "./constructs";
import { homeShows, leaveHome, openHome, toggleHome, useHome } from "./store";
import { pickPage, useWorkspacePages } from "@/core/shell/workspacePages";
import { boardEmpty, somethingUnder, startPlace } from "./place";
import { sandboxBehind, setWhenNothing, somethingLast } from "./boardShows";
import { useStudio } from "@/features/studio/board/store";
import { PagesPane, openBuilderPage } from "./AllPages";
import { ModelsPane } from "./ModelsPane";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
const ICONS: Record<string, React.ReactNode> = {
  graphics: <ImageIcon size={22} />, sites: <Globe size={22} />, models: <Box size={22} />, animations: <Clapperboard size={22} />,
};
const BOARD = "#38d6ff", MODEL = "#ffb454", PAGE = "#b28cff";

/** One thing that is open now, and the press that brings it forward. */
type OpenThing = { id: string; label: string; what: string; colour: string; go: () => void; now?: boolean };

function useOpenThings(): OpenThing[] {
  const projects = useBuilds((s) => s.projects);
  const activeId = useBuilds((s) => s.activeId);
  const models = useFloatModels((s) => s.models);
  const focused = useFloatModels((s) => s.focused);
  const tabs = useWorkspacePages((s) => s.tabs);
  const filled = useStudio(() => !boardEmpty());
  return React.useMemo(() => {
    const out: OpenThing[] = [];
    const active = projects.find((p) => p.id === activeId);
    /* 📑 PROPERPAGES 2 (J, 11 Dec): an empty board is not something open. */
    if (filled) out.push({ id: "board", label: active?.name ?? "Screens", what: active ? KIND_WORDS[kindOf(active)] : "Screens", colour: BOARD, now: !focused, go: () => leaveHome(() => focusFloating(null)) });
    for (const m of [...models].reverse()) out.push({ id: `model:${m.id}`, label: m.name, what: "Model", colour: m.project?.colour ?? MODEL, now: m.id === focused, go: () => leaveHome(() => focusFloating(m.id)) });
    /* 🧯 AUDITFIX: the pages opened earlier, put away while Home shows: one press brings one back. */
    for (const t of tabs) out.push({ id: `page:${t.path}`, label: t.title, what: "Page", colour: PAGE, go: () => leaveHome(() => pickPage(t.path)) });
    const others = projects.filter((p) => p.id !== activeId).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);
    for (const p of others) out.push({ id: `build:${p.id}`, label: p.name, what: KIND_WORDS[kindOf(p)], colour: BOARD, go: () => leaveHome(() => { focusFloating(null); void useBuilds.getState().open(p.id); }) });
    return out;
  }, [projects, activeId, models, focused, filled, tabs]);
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
    {ICONS[k.id] ? <span style={{ color: k.colour, display: "grid" }}>{ICONS[k.id]}</span> : null}
    <span style={{ display: "flex", flexDirection: "column" }}><span style={{ color: INK, font: `800 16px ${SANS}` }}>{k.label}</span><span style={{ color: DIM, font: `500 11px ${SANS}` }}>{k.summary}</span></span>
  </div>
);
/** The Home key, for the bar: lit while Home is up. */
export function HomeKey() {
  const up = useHome((s) => s.open);
  const page = useWorkspacePages((s) => s.shown);
  const open = up && !page;
  return (
    <button type="button" data-home-key="" aria-label="Home" title="Home: start something new, or swap to what is open" onClick={() => (homeShows() ? somethingUnder() && toggleHome() : openHome())} {...down}
      style={{ ...press, display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: 8, border: `1px solid ${open ? "#ffcf6a" : EDGE}`, background: open ? "rgba(255,207,106,0.14)" : "transparent", color: open ? "#ffcf6a" : INK }}>
      <Home size={15} />
    </button>
  );
}

/* ⚡ ROWSONLY: the rings and a mod's page carry the 3D engine; each loads when Home shows it. */
const ProjectsTier = React.lazy(() => import("@/features/hub/Projects").then((m) => ({ default: m.ProjectsTier })));
const ModPage = React.lazy(() => import("@/features/hub/ModPage").then((m) => ({ default: m.ModPage })));
const DoomLab = React.lazy(() => import("@/features/skins/doom/DoomLab"));

export function HomeLayer() {
  const [doom, setDoom] = React.useState(false);
  React.useEffect(() => {
    const enter = () => setDoom(true);
    window.addEventListener("builder-doom", enter);
    return () => window.removeEventListener("builder-doom", enter);
  }, []);
  const open = useHome((s) => s.open);
  React.useEffect(warmFloat, []);
  const mod = useMod((s) => s.mod);
  const iface = useInterfacePage((s) => s.open);
  const things = useOpenThings();
  const thingsRef = React.useRef(things);
  thingsRef.current = things;

  /* 🏠 HOMEFALL: land on Home, or where J was (place.ts); /home always opens on Home. */
  React.useEffect(() => {
    setWhenNothing(() => openBuilderPage({ view: "sandbox" }));
    const asked = startPlace();
    const params = new URLSearchParams(window.location.search);
    if (params.get("sandbox") === "doom") { setDoom(true); return; }
    if (["wild","wounds","rounds"].includes(params.get("sandbox") ?? "")) { leaveHome(); return; }
    if (showConstruct(params.get("construct"))) return;
    if (window.location.pathname === "/home") openHome();
    if (asked === "models") openBuilderPage({ view: "models" });
    /* 🏠 HOMEFLOAT: Home lands over the sandbox he kept last, not on an empty page. */
    else if (homeShows() && useFloatModels.getState().columns.length === 0) sandboxBehind();
  }, []);
  /* Something to go back to: a model in view, or a site page with something on it. Nothing: Home stays. */
  const columns = useFloatModels((s) => s.columns.length);
  const filled = useStudio(() => !boardEmpty());
  const canLeave = columns > 0 || filled || (open && somethingLast());

  /* Escape leaves Home, 1–9 swap to what is open (never while typing). */
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!homeShows()) return;
      /* 🏠 HOMEFLOAT: over a running world the keys are the world's, unless the pointer is on Home. */
      if (useFloatModels.getState().columns.length && !document.querySelector("[data-home-layer]:hover")) return;
      if (e.key === "Escape") { e.preventDefault(); if (somethingUnder()) leaveHome(); return; }
      const n = Number(e.key);
      if (n >= 1 && n <= 9) { const th = thingsRef.current[n - 1]; if (th) { e.preventDefault(); th.go(); } }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  if (doom) return createPortal(<React.Suspense fallback={<div style={{position:"fixed",inset:0,zIndex:2147483647,background:"#101916",color:"white",padding:32}}>Opening the range…</div>}>
    <DoomLab close={() => {
      const url = new URL(location.href);
      if (url.searchParams.get("sandbox") === "doom") {
        url.searchParams.delete("sandbox");
        history.replaceState(history.state, "", url);
        openHome();
      }
      setDoom(false);
    }} />
  </React.Suspense>, document.body);
  if (!open) return null;
  return <HomeFloat things={things} over={columns > 0} canLeave={canLeave}>{iface ? <InterfacePage /> : mod ? <React.Suspense fallback={null}><ModPage /></React.Suspense> : null}</HomeFloat>;
}

/* ---- 🏠 HOMEFLOAT: Home as a panel floating over the sandbox (`floatPlan.ts` has J's words and the four versions) ---- */
const FORM_KEY = "polio.home.form";
const readForm = (): HomeForm => { try { const v = localStorage.getItem(FORM_KEY) as HomeForm; return HOME_FORMS.includes(v) ? v : "H1"; } catch { return "H1"; } };
const TABS: { id: string; name: string; icon: PocketIcon }[] = [{ id: "models", name: "Models", icon: "box" }, { id: "projects", name: "Projects", icon: "star" }, { id: "open", name: "Open now", icon: "box" }, { id: "start", name: "Start", icon: "zap" }, { id: "pages", name: "Pages", icon: "archive" }];
const small = (on: boolean): React.CSSProperties => ({ ...press, display: "grid", placeItems: "center", minWidth: 24, height: 24, padding: "0 6px", borderRadius: 7, border: `1px solid ${on ? "#ffcf6a" : EDGE}`, background: on ? "rgba(255,207,106,0.14)" : "transparent", color: on ? "#ffcf6a" : DIM, font: `700 11px ${SANS}` });

/** 🧹 C117: the tab the address asks for (/home?tab=projects, from Builds), else Models. */
const askedTab = () => { const t = new URLSearchParams(window.location.search).get("tab"); return TABS.some((x) => x.id === t) ? t! : "models"; };

function StartPane() {
  const [at, setAt] = React.useState(KINDS[0]!.id);
  const k = KINDS.find((x) => x.id === at)!;
  return (
    <div data-home-kind={k.id} style={{ display: "flex", flexDirection: "column", gap: 10, padding: 12 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>{KINDS.map((x) => <button key={x.id} type="button" data-home-kind-tab={x.id} aria-pressed={x.id === at} onClick={() => setAt(x.id)} {...down} style={{ ...small(false), color: x.colour, borderColor: x.id === at ? x.colour : EDGE }}>{x.label}</button>)}</div>
      <KindHead k={k} />
      <Steps kind={k} all hints />
    </div>
  );
}

function HomeFloat({ things, over, canLeave, children }: { things: OpenThing[]; over: boolean; canLeave: boolean; children: React.ReactNode }) {
  const [form, setForm] = React.useState<HomeForm>(readForm);
  const [folded, setFolded] = React.useState(() => readForm() === "H4" && !/[?&]tab=/.test(window.location.search));
  const [tab, setTab] = React.useState(askedTab);
  /* An address that names a tab opens on it; the address then goes back to plain /home. */
  React.useEffect(() => { if (/[?&]tab=/.test(window.location.search)) window.history.replaceState(window.history.state, "", window.location.pathname); }, []);
  const pockets = usePockets((s) => s.all);
  const [box, setBox] = React.useState({ l: 0, t: 0, w: 0, h: 0 });
  /* The workspace's own box (the board's column), less the console when it is drawn. */
  React.useEffect(() => {
    const el = document.querySelector<HTMLElement>("[data-studio-scroll]");
    const fit = () => {
      const r = el?.getBoundingClientRect() ?? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
      const low = over ? 30 : parseFloat(getComputedStyle(el ?? document.documentElement).getPropertyValue("--console-h")) || 0;
      /* C123: with a model up, its title and the tabs run along the top of the workspace: Home starts under them, where the view does. */
      const view = over ? document.querySelector("[data-model-focus-stage] [data-split-host]")?.getBoundingClientRect() : null;
      const head = view?.height ? Math.max(0, view.top - r.top) : 0;
      const n = { l: Math.round(r.left), t: Math.round(r.top + head), w: Math.round(r.width), h: Math.max(200, Math.round(r.height - low - head)) };
      setBox((b) => (b.l === n.l && b.t === n.t && b.w === n.w && b.h === n.h ? b : n));
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (el) ro.observe(el);
    window.addEventListener("resize", fit);
    /* the view is put up, and moved down for the tabs, after Home is drawn */
    const t = over ? window.setInterval(fit, 500) : 0;
    return () => { ro.disconnect(); window.clearInterval(t); window.removeEventListener("resize", fit); };
  }, [over]);
  /* The orb folds itself when he goes back to the world. */
  React.useEffect(() => {
    if (form !== "H4" || folded || !over) return;
    const off = (e: PointerEvent) => { if ((e.target as Element | null)?.closest?.("[data-model-focus-stage]")) setFolded(true); };
    window.addEventListener("pointerdown", off, true);
    return () => window.removeEventListener("pointerdown", off, true);
  }, [form, folded, over]);
  if (!box.w) return null;
  const r = !folded && children ? wideRect(box) : formRect(form, box, folded);
  const pick = (f: HomeForm) => { setForm(f); setFolded(f === "H4"); try { localStorage.setItem(FORM_KEY, f); } catch { /* this visit */ } };
  const pane = (id: string) => (id === "models" ? <ModelsPane /> : id === "projects" ? <React.Suspense fallback={null}><ProjectsTier /></React.Suspense> : id === "start" ? <StartPane /> : id === "pages" ? <PagesPane />
    : <div style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: 12 }}>{things.length ? things.slice(0, 12).map((t, i) => <OpenChip key={t.id} t={t} n={i + 1} />) : <span style={{ color: DIM, font: `500 12px ${SANS}` }}>Nothing is open yet.</span>}</div>);
  return createPortal(
    <div data-home-layer="" data-layout={form} data-home-over={over ? "" : undefined} data-home-folded={folded ? "" : undefined}
      style={{ position: "fixed", left: box.l + r.x, top: box.t + r.y, width: r.w, height: r.h, zIndex: 47, display: "flex", flexDirection: "column", overflow: "hidden", borderRadius: folded ? 26 : 16, border: `1px solid ${EDGE}`, background: "rgba(12,9,26,0.9)", boxShadow: "0 14px 40px rgba(0,0,0,0.5)", color: INK, fontFamily: SANS, transition: "width 260ms cubic-bezier(.2,.8,.2,1), height 260ms cubic-bezier(.2,.8,.2,1), border-radius 260ms ease" }}>
      {over ? <style data-home-aside="">{asideCss(form, r, box, folded)}</style> : null}
      {folded ? <button type="button" data-home-unfold="" aria-label="Open Home" title="Home" onClick={() => setFolded(false)} style={{ ...press, width: "100%", height: "100%", display: "grid", placeItems: "center", border: 0, background: "transparent", color: "#ffcf6a" }}><Home size={20} /></button> : <>
        <div data-home-head="" style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 4, padding: "8px 10px", borderBottom: `1px solid ${EDGE}`, flex: "none" }}>
          {TABS.map((t) => <button key={t.id} type="button" data-home-tab={t.id} aria-pressed={!children && tab === t.id} onClick={() => { useMod.setState({ mod: null }); useInterfacePage.setState({ open: null }); setTab(t.id); }} {...down} style={small(!children && tab === t.id)}>{t.name}</button>)}
          <span style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
            {over ? null : <button type="button" data-home-world="" aria-label="Sandbox behind Home" title="Bring your sandbox up behind Home" onClick={() => openBuilderPage({ view: "sandbox" })} {...down} style={small(false)}><Mountain size={13} /></button>}
            {HOME_FORMS.map((f) => <button key={f} type="button" data-home-form={f} aria-pressed={f === form} title={FORM_WORDS[f]} onClick={() => pick(f)} {...down} style={small(f === form)}>{f}</button>)}
            <button type="button" data-home-fold="" aria-label="Fold Home" title="Fold Home to one small button" onClick={() => setFolded(true)} {...down} style={small(false)}><Minimize2 size={13} /></button>
            {canLeave ? <button type="button" aria-label="Back to what was open" data-home-close="" onClick={() => leaveHome()} {...down} style={small(false)}><X size={14} /></button> : null}
          </span>
        </div>
        <div data-home-body="" className="no-bars" style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
          {children ?? TABS.filter((t) => t.id === tab || pockets[`home:${t.id}`]?.folded).map((t) => <Pocket key={t.id} id={`home:${t.id}`} name={t.name} icon={t.icon}>{pane(t.id)}</Pocket>)}
        </div>
      </>}
    </div>,
    document.body,
  );
}
