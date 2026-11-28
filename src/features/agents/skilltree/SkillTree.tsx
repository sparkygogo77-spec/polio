"use client";
/**
 * 🌳 SKILLTREE: the kits as a skill tree, on the right workspace like the model page (the board steps out of sight,
 * the tree sits on the nebula). Each kit is a node: its icon, its cost in words, the chats on it now. Hover says what
 * it carries; a press opens it in place (what it carries, cost, budget, every chat now and before). Add-ons hang off
 * the kits they extend. Three looks from the design round: a tree, a network grid, an orbit (`store.ts`).
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { HELPER_ORIGIN } from "../context";
import type { LaneChat, LanesFeed } from "../lanes";
import { STATE_COLOUR } from "../lanes";
import { CORE, KITS, usesOf, wordsLabel, type Kit, type KitId } from "./kits";
import { KitIcon } from "./KitIcon";
import { closeSkillTree, openKitNode, useSkillTree, type TreeLook } from "./store";

const INK = "#f6f1ff", SOFT = "#d9d0ee";
const SANS = "Inter, system-ui, sans-serif";

type P = { x: number; y: number };
type Layout = { at: Record<KitId, P>; edges: [KitId, KitId][]; elbow: boolean };

const BASE: KitId[] = ["coordinator", "builder-lane", "console-lane", "harness-lane", "modelling-lane", "research-lane"];
const ADDS = KITS.filter((k) => k.extends);
const parentEdges = (): [KitId, KitId][] => ADDS.flatMap((a) => a.extends!.map((p) => [p, a.id] as [KitId, KitId]));

/** Where each node stands, as fractions of the workspace, per look. */
export function layoutOf(look: TreeLook): Layout {
  if (look === "grid") {
    const at = {
      core: { x: 0.1, y: 0.5 },
      coordinator: { x: 0.34, y: 0.2 }, "research-lane": { x: 0.34, y: 0.5 }, "modelling-lane": { x: 0.34, y: 0.8 },
      "builder-lane": { x: 0.6, y: 0.2 }, "console-lane": { x: 0.6, y: 0.5 }, "harness-lane": { x: 0.6, y: 0.8 },
      "drawing-loop": { x: 0.86, y: 0.32 }, "merge-request": { x: 0.86, y: 0.68 },
    } as Record<KitId, P>;
    return { at, edges: [...BASE.map((b) => ["core", b] as [KitId, KitId]), ...parentEdges()], elbow: true };
  }
  if (look === "orbit") {
    const at = { core: { x: 0.5, y: 0.5 } } as Record<KitId, P>;
    const angle: Record<string, number> = {};
    BASE.forEach((id, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / BASE.length;
      angle[id] = a;
      at[id] = { x: 0.5 + 0.25 * Math.cos(a), y: 0.5 + 0.3 * Math.sin(a) };
    });
    ADDS.forEach((k, i) => {
      const ps = k.extends!.map((p) => angle[p] ?? 0);
      const a = ps.reduce((t, v) => t + v, 0) / ps.length + (i ? 0.25 : -0.25);
      at[k.id] = { x: 0.5 + 0.42 * Math.cos(a), y: 0.5 + 0.44 * Math.sin(a) };
    });
    return { at, edges: [...BASE.map((b) => ["core", b] as [KitId, KitId]), ...parentEdges()], elbow: false };
  }
  const at = { core: { x: 0.5, y: 0.12 } } as Record<KitId, P>;
  BASE.forEach((id, i) => { at[id] = { x: 0.09 + i * 0.164, y: 0.45 }; });
  at["drawing-loop"] = { x: 0.3, y: 0.8 };
  at["merge-request"] = { x: 0.5, y: 0.8 };
  return { at, edges: [...BASE.map((b) => ["core", b] as [KitId, KitId]), ...parentEdges()], elbow: true };
}

/** The live kits from the Helper (words counted now, add-ons each brief names), when it has the route. */
type Live = { kits: { id: string; words: number; carries?: string; budget?: number | null }[]; addOns: Record<string, string[]> };
function useLiveKits(on: boolean): Live | null {
  const [live, setLive] = React.useState<Live | null>(null);
  React.useEffect(() => {
    if (!on) return;
    const stop = new AbortController();
    fetch(`${HELPER_ORIGIN}/lanes/kits`, { cache: "no-store", signal: stop.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: Live | null) => { if (j && Array.isArray(j.kits)) setLive({ kits: j.kits, addOns: j.addOns && typeof j.addOns === "object" ? j.addOns : {} }); })
      .catch(() => { /* no Helper, or an older one: the kits as written in kits.ts */ });
    return () => stop.abort();
  }, [on]);
  return live;
}

/** The workspace's box: the board's pane above the console, fixed, the board out of sight while the tree is up. */
function useStage(on: boolean): HTMLDivElement | null {
  const [stage, setStage] = React.useState<HTMLDivElement | null>(null);
  React.useEffect(() => {
    if (!on) return;
    const el = document.createElement("div");
    el.setAttribute("data-skilltree-stage", "");
    Object.assign(el.style, { position: "fixed", zIndex: "47", overflow: "hidden", left: "0px", top: "0px", width: "100vw", height: "100vh" });
    document.body.append(el);
    const veil = document.createElement("style");
    veil.setAttribute("data-skilltree-veil", "");
    veil.textContent = "[data-studio-scroll]{visibility:hidden!important}[data-model-focus-stage]{visibility:hidden!important}";
    document.head.append(veil);
    let raf = 0, was = "";
    const fit = () => {
      const pane = document.querySelector<HTMLElement>("[data-studio-scroll]");
      const r = pane?.getBoundingClientRect() ?? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
      const below = parseFloat(getComputedStyle(pane ?? document.documentElement).getPropertyValue("--console-h")) || 0;
      const now = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.max(200, Math.round(r.height - below))}`;
      if (now !== was) {
        was = now;
        const [l, t, w, h] = now.split(",");
        Object.assign(el.style, { left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${h}px` });
      }
      raf = requestAnimationFrame(fit);
    };
    fit();
    setStage(el);
    return () => { cancelAnimationFrame(raf); veil.remove(); el.remove(); setStage(null); };
  }, [on]);
  return stage;
}

/** The page, drawn by the C-Panel head that opened it. */
export function SkillTreePage({ feed }: { feed: LanesFeed | null }) {
  const stage = useStage(true);
  const look = useSkillTree((s) => s.look);
  const openKit = useSkillTree((s) => s.openKit);
  const live = useLiveKits(true);
  const kits = React.useMemo(() => {
    const byId = new Map((live?.kits ?? []).map((k) => [k.id.replace(/^kit-/, ""), k]));
    return [CORE, ...KITS].map((k) => {
      const l = byId.get(k.id);
      return l ? { ...k, words: typeof l.words === "number" && l.words > 0 ? l.words : k.words, budget: l.budget === undefined ? k.budget : l.budget } : k;
    });
  }, [live]);
  const uses = React.useMemo(() => usesOf(feed, live?.addOns), [feed, live]);
  const lay = layoutOf(look);
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") (useSkillTree.getState().openKit ? openKitNode(null) : closeSkillTree()); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  if (!stage) return null;
  const pos = (id: KitId) => lay.at[id];
  return createPortal(
    <div data-skilltree="" data-skilltree-look={look} className="absolute inset-0" style={{ fontFamily: SANS, color: INK }} onPointerDown={(e) => { if (e.target === e.currentTarget) openKitNode(null); }}>
      {look === "grid" ? <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: "linear-gradient(rgba(160,140,255,.10) 1px, transparent 1px), linear-gradient(90deg, rgba(160,140,255,.10) 1px, transparent 1px)", backgroundSize: "48px 48px" }} /> : null}
      {look === "orbit" ? (
        <svg aria-hidden className="pointer-events-none absolute inset-0" width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="none">
          <ellipse cx="500" cy="500" rx="250" ry="300" fill="none" stroke="rgba(160,140,255,.22)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          <ellipse cx="500" cy="500" rx="420" ry="440" fill="none" stroke="rgba(160,140,255,.14)" strokeDasharray="4 6" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        </svg>
      ) : null}
      <svg aria-hidden data-skilltree-edges={lay.edges.length} className="pointer-events-none absolute inset-0" width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="none">
        {lay.edges.map(([a, b]) => {
          const p = pos(a), q = pos(b);
          const kb = kits.find((k) => k.id === b)!;
          const add = !!kb.extends;
          const d = lay.elbow
            ? look === "grid" ? `M${p.x * 1000},${p.y * 1000} H${(p.x + q.x) * 500} V${q.y * 1000} H${q.x * 1000}` : `M${p.x * 1000},${p.y * 1000} V${(p.y + q.y) * 500} H${q.x * 1000} V${q.y * 1000}`
            : `M${p.x * 1000},${p.y * 1000} L${q.x * 1000},${q.y * 1000}`;
          return <path key={`${a}-${b}`} data-skilltree-edge={`${a}>${b}`} d={d} fill="none" stroke={add ? kb.colour : "rgba(246,241,255,.32)"} strokeOpacity={add ? 0.6 : 1} strokeDasharray={add ? "5 5" : undefined} strokeWidth={add ? 1.5 : 1.25} vectorEffect="non-scaling-stroke" />;
        })}
      </svg>
      {kits.map((k) => <Node key={k.id} k={k} at={pos(k.id)} use={uses[k.id] ?? { now: [], before: [] }} open={openKit === k.id} />)}
      <button type="button" data-skilltree-close="" aria-label="Close the skill tree" title="Close (Esc)" onClick={closeSkillTree}
        className="absolute grid place-items-center" style={{ right: 10, top: 8, width: 28, height: 28, borderRadius: 8, border: 0, background: "transparent", color: INK, cursor: "pointer" }}>
        <X style={{ width: 18, height: 18 }} />
      </button>
    </div>,
    stage,
  );
}

const chip = (c: LaneChat) => `${(c.emoji ?? "").trim()} ${(c.code ?? c.name ?? "").toUpperCase()}`.trim();

/** One kit: folded, its icon, name, cost and the chats on it now; open, everything about it. */
function Node({ k, at, use, open }: { k: Kit; at: P; use: { now: LaneChat[]; before: LaneChat[] }; open: boolean }) {
  const [hover, setHover] = React.useState(false);
  const add = !!k.extends;
  const below = at.y > 0.6;
  /* The icon's middle stands on the point, so every line ends at the icon's disc, never through the words. */
  const iconHalf = Math.round(((add ? 20 : k.id === "core" ? 26 : 24) * 1.75) / 2);
  return (
    <div data-skilltree-node={k.id} data-skilltree-now={use.now.length} data-skilltree-before={use.before.length} data-skilltree-open={open ? "" : undefined}
      className="absolute" style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%`, transform: `translate(-50%, -${iconHalf}px)`, zIndex: open ? 5 : hover ? 4 : 2 }}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <button type="button" data-skilltree-press={k.id} aria-expanded={open} aria-label={`${k.name} kit: ${k.carries} ${wordsLabel(k.words)}. ${use.now.length} chats now, ${use.before.length} before.`}
        onClick={() => openKitNode(k.id)}
        className="flex flex-col items-center" style={{ gap: 4, border: 0, background: "transparent", color: INK, cursor: "pointer", padding: 0, minWidth: 110 }}>
        <span className="relative" style={{ transition: "transform .12s", transform: hover ? "scale(1.07)" : undefined }}>
          <KitIcon id={k.id} size={add ? 20 : k.id === "core" ? 26 : 24} ring />
          {use.now.length ? <b data-skilltree-count="" className="absolute grid place-items-center" style={{ right: -6, top: -4, minWidth: 18, height: 18, padding: "0 4px", borderRadius: 9, background: STATE_COLOUR.work, color: "#04121c", fontSize: 11, fontWeight: 900, lineHeight: 1 }}>{use.now.length}</b> : null}
        </span>
        <span data-skilltree-words="" className="flex flex-col items-center" style={{ gap: 2, padding: "2px 8px 3px", borderRadius: 8, background: "rgba(4,2,10,.82)" }}>
        <b style={{ fontSize: add ? 12.5 : 14, fontWeight: 800, whiteSpace: "nowrap" }}>{k.name}</b>
        <span data-skilltree-cost="" style={{ fontSize: 11, color: k.colour, fontWeight: 700, textShadow: "0 1px 2px #000" }}>{wordsLabel(k.words)}{add ? " · add-on" : ""}</span>
        </span>
        {use.now.length ? (
          <span className="flex flex-wrap justify-center" style={{ gap: 2, maxWidth: 140, fontSize: 12 }}>
            {use.now.slice(0, 5).map((c) => <span key={c.id} title={chip(c)}>{(c.emoji ?? "").trim() || "💬"}</span>)}
            {use.now.length > 5 ? <span style={{ fontSize: 10.5, color: SOFT }}>+{use.now.length - 5}</span> : null}
          </span>
        ) : null}
      </button>
      {hover && !open ? (
        <div data-skilltree-card="" role="tooltip" className="pointer-events-none absolute" style={{ left: "50%", [below ? "bottom" : "top"]: "100%", transform: "translateX(-50%)", marginTop: 6, marginBottom: 6, width: 220, padding: "7px 9px", borderRadius: 8, background: "rgba(0,0,0,.86)", border: `1px solid ${k.colour}66`, fontSize: 12, lineHeight: 1.35, color: INK }}>
          {k.carries}
        </div>
      ) : null}
      {open ? <Detail k={k} use={use} below={below} /> : null}
    </div>
  );
}

function Detail({ k, use, below }: { k: Kit; use: { now: LaneChat[]; before: LaneChat[] }; below: boolean }) {
  const [all, setAll] = React.useState(false);
  const before = all ? use.before : use.before.slice(0, 18);
  const row = (c: LaneChat, live: boolean) => (
    <span key={c.id} data-skilltree-chat={c.id} title={c.title || c.name} className="inline-flex items-center" style={{ gap: 3, padding: "1px 6px", borderRadius: 6, fontSize: 11.5, fontWeight: 700, background: live ? `${STATE_COLOUR[c.state]}22` : "rgba(255,255,255,.06)", border: `1px solid ${live ? STATE_COLOUR[c.state] : "rgba(255,255,255,.14)"}`, color: INK }}>{chip(c) || "💬"}</span>
  );
  return (
    <div data-skilltree-detail={k.id} className="absolute" onPointerDown={(e) => e.stopPropagation()}
      style={{ left: "50%", [below ? "bottom" : "top"]: "100%", transform: "translateX(-50%)", margin: "8px 0", width: 300, maxHeight: 300, overflowY: "auto", padding: "10px 12px", borderRadius: 10, background: "rgba(0,0,0,.9)", border: `1px solid ${k.colour}`, boxShadow: `0 0 18px ${k.colour}40`, fontSize: 12.5, lineHeight: 1.4 }}>
      <div style={{ color: INK }}>{k.carries}</div>
      <div className="flex flex-wrap" style={{ gap: "2px 12px", marginTop: 6, color: SOFT, fontSize: 12 }}>
        <span>Cost <b style={{ color: k.colour }}>{wordsLabel(k.words)}</b></span>
        {k.budget ? <span>Budget <b style={{ color: INK }}>{k.budget} steps</b></span> : null}
        {k.extends ? <span>Adds to <b style={{ color: INK }}>{k.extends.map((p) => KITS.find((x) => x.id === p)?.name).join(", ")}</b></span> : null}
      </div>
      <div style={{ marginTop: 8, fontSize: 11, fontWeight: 800, color: STATE_COLOUR.work, letterSpacing: ".04em" }}>NOW · {use.now.length}</div>
      <div className="flex flex-wrap" style={{ gap: 3, marginTop: 3 }}>{use.now.length ? use.now.map((c) => row(c, true)) : <span style={{ color: SOFT }}>none</span>}</div>
      <div style={{ marginTop: 8, fontSize: 11, fontWeight: 800, color: SOFT, letterSpacing: ".04em" }}>BEFORE · {use.before.length}</div>
      <div className="flex flex-wrap" style={{ gap: 3, marginTop: 3 }}>
        {before.length ? before.map((c) => row(c, false)) : <span style={{ color: SOFT }}>none</span>}
        {!all && use.before.length > before.length ? <button type="button" onClick={() => setAll(true)} style={{ border: 0, background: "transparent", color: k.colour, fontWeight: 800, fontSize: 11.5, cursor: "pointer" }}>+{use.before.length - before.length} more</button> : null}
      </div>
    </div>
  );
}
