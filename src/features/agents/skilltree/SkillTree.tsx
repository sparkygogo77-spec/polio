"use client";
/**
 * 🌳 SKILLTREE: the kits as a skill tree, on the right workspace like the model page (the board steps out of sight,
 * the tree sits on the nebula). Each kit is a node: its icon, its cost in words, the chats on it now. Hover says what
 * it carries; a press opens it in place (what it carries, cost, budget, every chat now and before). Add-ons hang off
 * the kits they extend. Three looks from the design round: a tree, a network grid, an orbit (`store.ts`).
 */
import * as React from "react";
import { fitStage } from "@/core/lib/fitStage";
import { createPortal } from "react-dom";
import { LayoutList, Network, X } from "lucide-react";
import { HELPER_ORIGIN } from "../context";
import type { LaneChat, LanesFeed } from "../lanes";
import { STATE_COLOUR } from "../lanes";
import { CORE, changedLabel, mayWords, setLiveKits, useKits, usesOf, wordsLabel, type Kit, type KitId, type KitRead } from "./kits";
import { KitIcon } from "./KitIcon";
import { DETAIL_W, detailSpot } from "./detailSpot";
import { postPress } from "@/features/markup/MarkupLayer";
import { closeSkillTree, openKitNode, setLook, useSkillTree, type TreeLook } from "./store";

const INK = "#f6f1ff", SOFT = "#d9d0ee";
const SANS = "Inter, system-ui, sans-serif";

type P = { x: number; y: number };
type Layout = { at: Record<KitId, P>; edges: [KitId, KitId][]; elbow: boolean };

const KNOWN_BASE: KitId[] = ["coordinator", "builder-lane", "console-lane", "harness-lane", "modelling-lane", "research-lane"];

/** 🧰 KITSPAGE: kits the layouts below do not know (a new kit folder) stand in a row along the foot. */
function withNew(at: Record<KitId, P>, kits: Kit[]): Record<KitId, P> {
  const fresh = kits.filter((k) => !at[k.id]);
  fresh.forEach((k, i) => { at[k.id] = { x: (i + 1) / (fresh.length + 1), y: 0.94 }; });
  return at;
}

/** Where each node stands, as fractions of the workspace, per look. */
export function layoutOf(look: TreeLook, kits: Kit[] = useKits.getState().kits): Layout {
  const BASE = KNOWN_BASE.filter((id) => kits.some((k) => k.id === id));
  const ADDS = kits.filter((k) => k.extends);
  const edges = (): [KitId, KitId][] => [
    ...kits.filter((k) => !k.extends).map((k) => ["core", k.id] as [KitId, KitId]),
    ...ADDS.flatMap((a) => a.extends!.filter((p) => kits.some((k) => k.id === p)).map((p) => [p, a.id] as [KitId, KitId])),
  ];
  if (look === "grid") {
    const at = {
      core: { x: 0.1, y: 0.5 },
      coordinator: { x: 0.34, y: 0.2 }, "research-lane": { x: 0.34, y: 0.5 }, "modelling-lane": { x: 0.34, y: 0.8 },
      "builder-lane": { x: 0.6, y: 0.2 }, "console-lane": { x: 0.6, y: 0.5 }, "harness-lane": { x: 0.6, y: 0.8 },
      "drawing-loop": { x: 0.86, y: 0.32 }, "merge-request": { x: 0.86, y: 0.68 },
    } as Record<KitId, P>;
    return { at: withNew(at, kits), edges: edges(), elbow: true };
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
      const ps = k.extends!.length ? k.extends!.map((p) => angle[p] ?? 0) : [Math.PI / 2];
      const a = ps.reduce((t, v) => t + v, 0) / ps.length + (i ? 0.25 : -0.25);
      at[k.id] = { x: 0.5 + 0.42 * Math.cos(a), y: 0.5 + 0.44 * Math.sin(a) };
    });
    return { at: withNew(at, kits), edges: edges(), elbow: false };
  }
  const at = { core: { x: 0.5, y: 0.12 } } as Record<KitId, P>;
  BASE.forEach((id, i) => { at[id] = { x: 0.09 + i * 0.164, y: 0.45 }; });
  at["drawing-loop"] = { x: 0.3, y: 0.8 };
  at["merge-request"] = { x: 0.5, y: 0.8 };
  return { at: withNew(at, kits), edges: edges(), elbow: true };
}

/** The live kits from the Helper (words counted now, dates, add-ons each brief names), when it has the route; into `useKits`. */
function useLiveKits(on: boolean) {
  React.useEffect(() => {
    if (!on) return;
    const stop = new AbortController();
    fetch(`${HELPER_ORIGIN}/lanes/kits`, { cache: "no-store", signal: stop.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { kits?: KitRead[]; addOns?: Record<string, string[]> } | null) => { if (j && Array.isArray(j.kits)) setLiveKits(j.kits, j.addOns && typeof j.addOns === "object" ? j.addOns : {}); })
      .catch(() => { /* no Helper, or an older one: the kits as written in kits.ts */ });
    return () => stop.abort();
  }, [on]);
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
    const unfit = fitStage(el, 200);
    setStage(el);
    return () => { unfit(); veil.remove(); el.remove(); setStage(null); };
  }, [on]);
  return stage;
}

/** The page, drawn by the C-Panel head that opened it. */
export function SkillTreePage({ feed }: { feed: LanesFeed | null }) {
  const stage = useStage(true);
  const look = useSkillTree((s) => s.look);
  const openKit = useSkillTree((s) => s.openKit);
  useLiveKits(true);
  const known = useKits((st) => st.kits);
  const addOns = useKits((st) => st.addOns);
  const kits = React.useMemo(() => [CORE, ...known], [known]);
  const uses = React.useMemo(() => usesOf(feed, addOns), [feed, addOns, known]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = React.useMemo(() => liveChats(feed), [feed]);
  const lay = layoutOf(look === "page" ? "tree" : look, known);
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") (useSkillTree.getState().openKit ? openKitNode(null) : closeSkillTree()); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  if (!stage) return null;
  const pos = (id: KitId): P => lay.at[id] ?? { x: 0.5, y: 0.94 };
  return createPortal(
    look === "page" ? (
      <div data-skilltree="" data-skilltree-look="page" className="absolute inset-0" style={{ fontFamily: SANS, color: INK }}>
        <KitsPage kits={kits} uses={uses} openKit={openKit} chats={live} />
        <Corner look={look} />
      </div>
    ) : (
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
      <Corner look={look} />
    </div>
    ),
    stage,
  );
}

/** Top right: the page or the tree, and close. */
function Corner({ look }: { look: TreeLook }) {
  const key = (on: boolean): React.CSSProperties => ({ width: 28, height: 28, borderRadius: 8, border: 0, background: on ? "rgba(255,211,77,.18)" : "transparent", color: on ? "#ffd34d" : INK, cursor: "pointer" });
  return (
    <div className="absolute flex items-center" style={{ right: 10, top: 8, gap: 2, zIndex: 9 }}>
      <button type="button" data-skilltree-look-key="page" aria-pressed={look === "page"} title="Kits as a page: what each does" onClick={() => setLook("page")} className="grid place-items-center" style={key(look === "page")}><LayoutList style={{ width: 17, height: 17 }} /></button>
      <button type="button" data-skilltree-look-key="tree" aria-pressed={look !== "page"} title="Kits as a skill tree" onClick={() => setLook("tree")} className="grid place-items-center" style={key(look !== "page")}><Network style={{ width: 17, height: 17 }} /></button>
      <button type="button" data-skilltree-close="" aria-label="Close the kits" title="Close (Esc)" onClick={closeSkillTree} className="grid place-items-center" style={key(false)}><X style={{ width: 18, height: 18 }} /></button>
    </div>
  );
}

type Use = { now: LaneChat[]; before: LaneChat[] };

/**
 * 🧰 KITSPAGE: every kit on one page, in plain words: what it does, what it may change, the chats on it now, and when
 * its file last changed. A "Started with kit X" line opens the page at X (lit and scrolled to).
 */
function KitsPage({ kits, uses, openKit, chats }: { kits: Kit[]; uses: Record<string, Use>; openKit: string | null; chats: LaneChat[] }) {
  const box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!openKit) return;
    box.current?.querySelector(`[data-kitspage-kit="${CSS.escape(openKit)}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [openKit]);
  const order = [...kits.filter((k) => k.id !== "core" && !k.extends), ...kits.filter((k) => k.extends), ...kits.filter((k) => k.id === "core")];
  return (
    <div ref={box} data-kitspage="" className="absolute inset-0 overflow-y-auto" style={{ padding: "44px 20px 28px" }}>
      <div className="mx-auto grid" style={{ maxWidth: 1080, gap: 10, gridTemplateColumns: "repeat(auto-fill, minmax(330px, 1fr))" }}>
        {order.map((k) => <KitCard key={k.id} k={k} kits={kits} use={uses[k.id] ?? { now: [], before: [] }} lit={openKit === k.id} chats={chats} />)}
      </div>
    </div>
  );
}

function KitCard({ k, kits, use, lit, chats }: { k: Kit; kits: Kit[]; use: Use; lit: boolean; chats: LaneChat[] }) {
  const may = mayWords(k.may);
  const parents = (k.extends ?? []).map((p) => kits.find((x) => x.id === p)?.name ?? p);
  const kind = k.id === "core" ? "Under every kit" : k.extends ? `Add-on${parents.length ? ` to ${parents.join(", ")}` : ""}` : "Kit";
  const label: React.CSSProperties = { fontSize: 10.5, fontWeight: 800, letterSpacing: ".05em", color: SOFT };
  return (
    <section data-kitspage-kit={k.id} data-kitspage-lit={lit ? "" : undefined} data-kitspage-now={use.now.length}
      style={{ padding: "11px 13px 12px", borderRadius: 10, background: "rgba(4,2,10,.84)", border: `1px solid ${lit ? k.colour : "rgba(246,241,255,.16)"}`, boxShadow: lit ? `0 0 22px ${k.colour}` : "none", transition: "box-shadow .2s, border-color .2s" }}>
      <header className="flex items-center" style={{ gap: 10 }}>
        <KitIcon id={k.id} size={20} ring />
        <div className="min-w-0 flex-1">
          <b style={{ fontSize: 15.5, fontWeight: 850 }}>{k.name}</b>
          <div style={{ fontSize: 11.5, color: k.colour, fontWeight: 700 }}>{kind} · {wordsLabel(k.words)}{k.budget ? ` · ${k.budget} steps` : ""}</div>
        </div>
        <span data-kitspage-changed={k.changed ?? ""} title="When this kit's file last changed" style={{ fontSize: 11, color: SOFT, textAlign: "right", whiteSpace: "nowrap" }}>Changed<br /><b style={{ color: INK }}>{changedLabel(k.changed)}</b></span>
      </header>
      <p data-kitspage-does="" style={{ margin: "8px 0 0", fontSize: 13, lineHeight: 1.42, color: INK }}>{k.does ?? k.carries}</p>
      <div style={{ ...label, marginTop: 9 }}>MAY CHANGE</div>
      <div data-kitspage-may="" className="flex flex-wrap" style={{ gap: 4, marginTop: 3 }}>
        {may.length ? may.map((m) => <span key={m} style={{ padding: "1px 7px", borderRadius: 6, fontSize: 11.5, fontWeight: 650, color: INK, border: `1px solid ${k.colour}88` }}>{m}</span>) : <span style={{ fontSize: 11.5, color: SOFT }}>{k.id === "core" ? "nothing on its own" : "only what its brief names"}</span>}
      </div>
      <div style={{ ...label, marginTop: 9 }}>CHATS ON IT NOW · {use.now.length}{use.before.length ? <span style={{ fontWeight: 600 }}> ({use.before.length} before)</span> : null}</div>
      <div data-kitspage-chats="" className="flex flex-wrap" style={{ gap: 3, marginTop: 3, maxHeight: 76, overflowY: "auto" }}>
        {use.now.length ? use.now.map((c) => (
          <span key={c.id} data-skilltree-chat={c.id} title={c.title || c.name} className="inline-flex items-center" style={{ gap: 3, padding: "1px 6px", borderRadius: 6, fontSize: 11.5, fontWeight: 700, background: `${STATE_COLOUR[c.state]}22`, border: `1px solid ${STATE_COLOUR[c.state]}` }}>{chip(c) || "💬"}</span>
        )) : <span style={{ fontSize: 11.5, color: SOFT }}>none now</span>}
      </div>
      {k.id === "core" ? null : <GiveKit k={k} chats={chats} on={use.now} />}
    </section>
  );
}


/** The chats J can hand a kit to: every live one under a coordinator still at work (not finished, parked or archived). */
export function liveChats(feed: LanesFeed | null): LaneChat[] {
  if (!feed) return [];
  const seen = new Set<string>(), out: LaneChat[] = [];
  for (const co of feed.coordinators) {
    if (co.retired) continue;
    for (const c of co.chats) {
      if (seen.has(c.id) || c.archived || c.state === "done" || c.state === "park") continue;
      seen.add(c.id); out.push(c);
    }
  }
  return out;
}

/** The note the coordinator gets when J hands a kit to a chat himself. */
export const giveWords = (k: Pick<Kit, "id" | "name">, c: LaneChat) =>
  `J gives the ${k.name} kit (skill kit-${k.id}) to ${chip(c) || c.name} (${c.id}) himself, from the Kits page: tell that chat to call kit-${k.id} and work by it from its next turn, and put it on its brief's Kit line.`;

/**
 * ✏️ MARKSNAP (J, 8 Dec 19:58: "give me the option to get familiar with my kits to assign them myself if it is at all more
 * efficient"): under each kit, the live chats not on it yet; pick one and Give: the coordinator gets one note naming the kit
 * and the chat, and hands it over (a kit is a skill the chat calls, so its coordinator starts it on one).
 */
function GiveKit({ k, chats, on }: { k: Kit; chats: LaneChat[]; on: LaneChat[] }) {
  const free = chats.filter((c) => !on.some((o) => o.id === c.id));
  const [to, setTo] = React.useState("");
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const c = free.find((x) => x.id === to);
  const give = async () => {
    if (!c || busy) return;
    setBusy(true); setSaid("");
    const bad = await postPress({ kind: "note", target: "coordinator", text: giveWords(k, c) });
    setBusy(false);
    setSaid(bad ? `Not sent: ${bad}` : `Sent: your coordinator gives ${chip(c) || c.name} the ${k.name} kit.`);
    if (!bad) setTo("");
  };
  return (
    <div data-kit-give={k.id} className="flex flex-wrap items-center" style={{ gap: 5, marginTop: 9 }}>
      <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: ".05em", color: SOFT }}>GIVE IT TO</span>
      <select data-kit-give-to="" aria-label={`Give the ${k.name} kit to a chat`} value={to} onChange={(e) => { setTo(e.target.value); setSaid(""); }} disabled={!free.length}
        style={{ flex: "1 1 120px", minWidth: 0, height: 24, borderRadius: 6, background: "#120c20", color: INK, border: `1px solid ${k.colour}88`, fontSize: 12, padding: "0 4px" }}>
        <option value="">{free.length ? "a chat at work…" : "no other chat at work"}</option>
        {free.map((x) => <option key={x.id} value={x.id}>{chip(x) || x.name}</option>)}
      </select>
      <button type="button" data-kit-give-send="" disabled={!c || busy} onClick={() => void give()} title="Your coordinator hands this kit to that chat"
        style={{ height: 24, padding: "0 10px", borderRadius: 6, fontSize: 12, fontWeight: 800, color: c ? "#04121c" : SOFT, background: c ? k.colour : "transparent", border: `1px solid ${k.colour}`, cursor: c ? "pointer" : "default" }}>Give</button>
      {said ? <span data-kit-give-said="" role="status" style={{ flexBasis: "100%", fontSize: 11.5, color: /^Not/.test(said) ? "#ffb4b4" : "#b8f5c8" }}>{said}</span> : null}
    </div>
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
  const me = React.useRef<HTMLDivElement>(null);
  const [spot, setSpot] = React.useState<React.CSSProperties>({ left: 0, top: "100%", width: DETAIL_W, maxHeight: 200, visibility: "hidden" });
  React.useLayoutEffect(() => {
    const node = me.current?.parentElement, stage = node?.closest<HTMLElement>("[data-skilltree]");
    if (!node || !stage) return;
    const fit = () => setSpot(detailSpot(stage.getBoundingClientRect(), node.getBoundingClientRect(), below));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage); ro.observe(node);
    return () => ro.disconnect();
  }, [below]);
  const before = all ? use.before : use.before.slice(0, 18);
  const row = (c: LaneChat, live: boolean) => (
    <span key={c.id} data-skilltree-chat={c.id} title={c.title || c.name} className="inline-flex items-center" style={{ gap: 3, padding: "1px 6px", borderRadius: 6, fontSize: 11.5, fontWeight: 700, background: live ? `${STATE_COLOUR[c.state]}22` : "rgba(255,255,255,.06)", border: `1px solid ${live ? STATE_COLOUR[c.state] : "rgba(255,255,255,.14)"}`, color: INK }}>{chip(c) || "💬"}</span>
  );
  return (
    <div ref={me} data-skilltree-detail={k.id} className="absolute flex flex-col" onPointerDown={(e) => e.stopPropagation()}
      style={{ ...spot, boxSizing: "border-box", overflow: "hidden", padding: "10px 12px", borderRadius: 10, background: "rgba(0,0,0,.92)", border: `1px solid ${k.colour}`, boxShadow: `0 0 18px ${k.colour}40`, fontSize: 12.5, lineHeight: 1.4 }}>
      <div data-skilltree-detail-scroll="" style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", scrollbarWidth: "thin", scrollbarColor: `${k.colour}88 transparent` }}>
        <div style={{ color: INK }}>{k.carries}</div>
        <div className="flex flex-wrap" style={{ gap: "2px 12px", marginTop: 6, color: SOFT, fontSize: 12 }}>
          <span>Cost <b style={{ color: k.colour }}>{wordsLabel(k.words)}</b></span>
          {k.budget ? <span>Budget <b style={{ color: INK }}>{k.budget} steps</b></span> : null}
          {k.extends ? <span>Adds to <b style={{ color: INK }}>{k.extends.map((p) => useKits.getState().kits.find((x) => x.id === p)?.name).join(", ")}</b></span> : null}
        </div>
        <div style={{ marginTop: 8, fontSize: 11, fontWeight: 800, color: STATE_COLOUR.work, letterSpacing: ".04em" }}>NOW · {use.now.length}</div>
        <div className="flex flex-wrap" style={{ gap: 3, marginTop: 3 }}>{use.now.length ? use.now.map((c) => row(c, true)) : <span style={{ color: SOFT }}>none</span>}</div>
        <div style={{ marginTop: 8, fontSize: 11, fontWeight: 800, color: SOFT, letterSpacing: ".04em" }}>BEFORE · {use.before.length}</div>
        <div className="flex flex-wrap" style={{ gap: 3, marginTop: 3, paddingBottom: 4 }}>
          {before.length ? before.map((c) => row(c, false)) : <span style={{ color: SOFT }}>none</span>}
          {!all && use.before.length > before.length ? <button type="button" onClick={() => setAll(true)} style={{ border: 0, background: "transparent", color: k.colour, fontWeight: 800, fontSize: 11.5, cursor: "pointer" }}>+{use.before.length - before.length} more</button> : null}
        </div>
      </div>
      {!all && use.before.length > before.length ? <div data-skilltree-detail-more="" style={{ flex: "none", paddingTop: 4, borderTop: "1px solid rgba(255,255,255,.1)", fontSize: 10.5, color: k.colour, textAlign: "center" }}>Scroll for more ({use.before.length - before.length} hidden)</div> : null}
    </div>
  );
}
