"use client";
/**
 * 📈 GRAPHS (J, 28 Nov 2026: "I will want a 3d x y graph that shows the peaks of coordinator chat lengths as its own
 * trendline … then I want another line under it of maybe some bar graphs of its chats and how many tokens those used
 * represented by size and color and icon ofcourse as well as token size and name").
 *
 * One key in the C-Panel's head (`GraphsKey`) opens this page in the workspace beside the panel, alone on the nebula
 * (the board steps out of sight, as a focused model does), and Escape or ✕ puts it away. On top, each coordinator's
 * peak context over time in 3D depth, in its colour, with the line through the measured peaks and a plain sentence on
 * whether it falls; drag turns it. Under it, one row per coordinator: its chats as bars sized by tokens spent, each in
 * the chat's colour with its emoji, name and count. Live: read again every 30 s while open, from the Builder's own
 * route on this PC, else the Helper. Measured numbers only; what is missing is said on the page (model.ts).
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { ChartLine, X } from "lucide-react";
import { HELPER_ORIGIN } from "../context";
import type { LanesFeed } from "../lanes";
import { readRunningNow } from "../running/RunningOnPc";
import { groupRunning, mbWords, stateWords, type RunningNow } from "../running/running";
import { CORE, chatKits, kitsOf, useKits, usesOf, wordsLabel } from "../skilltree/kits";
import { KitIcon, pickKitSet, useKitSet } from "../skilltree/KitIcon";
import { SETS, SET_IDS } from "../skilltree/kitShapes";
import { NowGraph } from "./NowGraph";
import { TokenGraph } from "../graph/TokenGraph";
import { ChatGraph } from "../graph/ChatGraph";
import { TokenRise } from "../../usage/TokenRise";
import { CostGraph } from "./CostGraph";
import { ChatTree } from "./ChatTree";
import { uptimeMs } from "./cost";
import { nowStacks, type RunInfo } from "./now";
import { byModelEffort, type ModelRow } from "../../usage/usageFacts";
import { chatLabel, colourOfChat, coordLabel, type UsageChat, missing, peaks, rows, says, short, trend, type Point, type Row, type Trend, type UsageRead } from "./model";

export const useGraphs = create<{ open: boolean }>(() => ({ open: false }));
export const openGraphs = (open: boolean) => useGraphs.setState({ open });

const INK = "#ece6ff", MUTED = "#a99fc4", LINE = "rgba(190,170,255,0.22)", TREND = "#f5f0ff";
const READ_MS = 30_000;

async function readUsage(): Promise<UsageRead> {
  for (const url of ["/api/lanes/usage", `${HELPER_ORIGIN}/lanes/usage`]) {
    try {
      const r = await fetch(url, { cache: "no-store" });
      const j = (await r.json().catch(() => null)) as UsageRead | null;
      if (j && j.ok) return j;
    } catch { /* not here: the next door */ }
  }
  return { ok: false, error: "Neither this PC's Builder nor the Polio Helper answered: open the Helper to see the graphs." };
}

/** The key in the C-Panel's head: lit while the page is open. */
export function GraphsKey({ lit, feed = null }: { lit: (on: boolean) => React.CSSProperties; feed?: LanesFeed | null }) {
  const open = useGraphs((s) => s.open);
  return (
    <>
      <button type="button" data-panel-icon="graphs" data-graphs-key={open ? "on" : "off"} aria-pressed={open} style={lit(open)} title="Usage: every chat now as bars, what runs on this PC, kits, and chat lengths over time" aria-label="Usage" onClick={() => openGraphs(!open)}>
        <ChartLine style={{ width: 14, height: 14 }} />
      </button>
      {open ? <GraphsStage feed={feed} /> : null}
    </>
  );
}

/** The workspace beside the panel (the board's pane, above the console), with the board out of sight. */
function GraphsStage({ feed }: { feed: LanesFeed | null }) {
  const [el, setEl] = React.useState<HTMLDivElement | null>(null);
  React.useEffect(() => {
    const box = document.createElement("div");
    box.setAttribute("data-graphs-stage", "");
    Object.assign(box.style, { position: "fixed", zIndex: "46", overflow: "auto" });
    /* 📈 USAGEGRAPH (J, 11 Dec: "the 3 dots dont work over the usage"): the whole app is one stacking layer (AppShell's
       z-[1] box), so a stage on <body> at 46 sat over all of it, the bar's ⋯ popup too: drawn through, never pressed.
       Inside that layer, beside the top bar (z-56), the stage stays over the board's pane and under the bar and its ⋯. */
    (document.querySelector("[data-app-topbar]")?.parentElement ?? document.body).append(box);
    const veil = document.createElement("style");
    veil.setAttribute("data-graphs-veil", "");
    veil.textContent = "[data-studio-scroll]{visibility:hidden!important}";
    document.head.append(veil);
    /* ♊ NEONFIX: the stage is fitted when something that places it changes (the pane or a neighbour resizing, the
       window, the console's height on the studio root, a layout transition ending), at most once a frame, in place
       of measuring the page on every frame for as long as the page is open. */
    let raf = 0, was = "", seen: HTMLElement | null | undefined;
    const soon = () => { if (!raf) raf = requestAnimationFrame(fit); };
    const sizes = new ResizeObserver(soon), changes = new MutationObserver(soon);
    const watch = (pane: HTMLElement | null) => {
      seen = pane;
      sizes.disconnect(); changes.disconnect();
      sizes.observe(document.documentElement);
      const root = document.querySelector<HTMLElement>("[data-studio-root]");
      if (root) { sizes.observe(root); changes.observe(root, { attributes: true, attributeFilter: ["style", "class"] }); }
      /* The pane's neighbours too: one of them growing moves the pane. With no pane yet, wait for the page to bring one. */
      if (pane) { sizes.observe(pane); for (const beside of Array.from(pane.parentElement?.children ?? [])) sizes.observe(beside); }
      else changes.observe(document.body, { childList: true, subtree: true });
    };
    const fit = () => {
      raf = 0;
      const pane = document.querySelector<HTMLElement>("[data-studio-scroll]");
      if (pane !== seen) watch(pane);
      const r = pane?.getBoundingClientRect() ?? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
      const below = parseFloat(getComputedStyle(pane ?? document.documentElement).getPropertyValue("--console-h")) || 0;
      const now = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.max(120, Math.round(r.height - below))}`;
      if (now !== was) { was = now; const [l, t, w, h] = now.split(","); Object.assign(box.style, { left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${h}px` }); }
    };
    fit();
    window.addEventListener("resize", soon);
    window.addEventListener("transitionend", soon);
    setEl(box);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") openGraphs(false); };
    window.addEventListener("keydown", esc);
    /* 📈 USAGEGRAPH (J, 11 Dec: "the 3 dots dont work over the usage"): what the bar's ⋯ opens shows in the pane this
       stage covers (and veils), so a press on one of its keys puts Usage away first and the page it opened shows. */
    const more = (e: MouseEvent) => {
      const k = (e.target as Element | null)?.closest?.("[data-topbar-more] button, [data-topbar-more] a");
      if (k) window.setTimeout(() => openGraphs(false), 0);
    };
    window.addEventListener("click", more, true);
    return () => { window.removeEventListener("click", more, true); cancelAnimationFrame(raf); sizes.disconnect(); changes.disconnect(); window.removeEventListener("resize", soon); window.removeEventListener("transitionend", soon); window.removeEventListener("keydown", esc); veil.remove(); box.remove(); };
  }, []);
  return el ? createPortal(<GraphsPage feed={feed} />, el) : null;
}

export function GraphsPage({ feed = null, onClose = () => openGraphs(false) }: { feed?: LanesFeed | null; onClose?: () => void }) {
  const [got, setGot] = React.useState<UsageRead | null>(null);
  const [running, setRunning] = React.useState<RunningNow | null>(null);
  React.useEffect(() => {
    let live = true;
    const read = () => void readRunningNow().then((r) => { if (live && r) setRunning(r); });
    read();
    const t = window.setInterval(read, 15_000);
    return () => { live = false; window.clearInterval(t); };
  }, []);
  const addOns = useKits((st) => st.addOns);
  const known = useKits((st) => st.kits);
  React.useEffect(() => {
    let live = true;
    const read = () => void readUsage().then((u) => { if (live) setGot((was) => (u.ok || !was?.ok ? u : was)); });
    read();
    const t = window.setInterval(read, READ_MS);
    return () => { live = false; window.clearInterval(t); };
  }, []);
  const chats = got?.ok ? got.chats : [];
  const pts = React.useMemo(() => peaks(chats), [chats]);
  const t = React.useMemo(() => trend(pts), [pts]);
  const rs = React.useMemo(() => rows(chats), [chats]);
  const byModel = React.useMemo(() => byModelEffort(chats.map((c) => ({ id: c.id, label: c.kind === "coordinator" ? coordLabel(c) : chatLabel(c), emoji: c.emoji, colour: colourOfChat(c), tokens: c.tokens, model: c.model, effort: c.effort, kit: c.kit, kind: c.kind }))), [chats]);
  const gaps = React.useMemo(() => missing(chats), [chats]);
  const uptime = React.useMemo(() => { const by = new Map(chats.map((c) => [c.id, c])); return (id: string) => { const c = by.get(id); return c ? uptimeMs(c.from, c.to, c.live) : null; }; }, [chats]);
  const [stacks, allStacks] = React.useMemo(() => {
    const byId = new Map((feed?.coordinators ?? []).flatMap((c) => c.chats).map((c) => [c.id, c]));
    const coordIds = new Set((feed?.coordinators ?? []).map((c) => c.id));
    /* 📊 USAGEVIEW4: a chat the live feed no longer carries still wears the kit its lanes.json row names (usage read). */
    const usageKit = new Map(chats.map((c) => [c.id, c.kit ?? ""]));
    const kits = (id: string, coord: boolean) => {
      const c = byId.get(id);
      if (c) return chatKits(c, coordIds, addOns);
      const ids = kitsOf(usageKit.get(id));
      for (const a of addOns[id] ?? []) for (const k of kitsOf(a)) if (!ids.includes(k)) ids.push(k);
      return ids.length ? ids : coord ? ["coordinator"] : [];
    };
    const run = new Map<string, RunInfo>((running?.chats ?? []).flatMap((c): [string, RunInfo][] => (c.chat ? [[c.chat, { status: c.status, idleMin: c.idleMin, mb: c.mb, stopsAt: c.stopsAt, running: c.running }]] : [])));
    return [nowStacks(chats, { kits, run, uptime }), nowStacks(chats, { kits, run, uptime, max: Infinity })] as const;
  }, [chats, feed, addOns, known, running, uptime]); // eslint-disable-line react-hooks/exhaustive-deps
  /* 📊 USAGEVIEW4: whose skill tree the small screen shows: the hovered chat, else the clicked one, else the newest stack's biggest. */
  const [hoverChat, setHoverChat] = React.useState<string | null>(null);
  const [pickChat, setPickChat] = React.useState<string | null>(null);
  const treeFor = React.useMemo(() => {
    const want = hoverChat ?? pickChat;
    for (const st of stacks) for (const b of st.bars) if (b.id === want) return { bar: b, coord: `${st.emoji} ${st.label}` };
    const last = stacks[stacks.length - 1], b = last?.bars[last.bars.length - 1];
    return b ? { bar: b, coord: `${last!.emoji} ${last!.label}` } : null;
  }, [stacks, hoverChat, pickChat]);
  /* 🕸 CHATGRAPH: each chat's name, colour, kind and who started it, for the arrows. */
  const chatInfo = React.useMemo(() => chats.map((c) => ({ id: c.id, label: c.kind === "coordinator" ? coordLabel(c) : chatLabel(c), emoji: c.emoji, colour: colourOfChat(c), kind: c.kind, runBy: c.runBy, from: c.from })), [chats]);
  return (
    <div data-graphs-page="" data-trend={t?.verdict ?? "none"} style={{ color: INK, padding: "18px 22px 28px", maxWidth: 1200, margin: "0 auto", fontFamily: "inherit" }}>
      <div className="flex items-center" style={{ gap: 10 }}>
        <ChartLine style={{ width: 18, height: 18, color: TREND }} />
        <h2 className="m-0" style={{ fontSize: 17, fontWeight: 800, letterSpacing: 0.2 }}>Usage</h2>
        {got?.ok && got.updated ? <span style={{ fontSize: 11, color: MUTED }}>read {new Date(got.updated).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span> : null}
        <button type="button" data-graphs-close="" aria-label="Close" title="Close (Esc)" onClick={onClose} style={{ marginLeft: "auto", width: 28, height: 28, borderRadius: 8, border: `1px solid ${LINE}`, background: "rgba(10,4,24,0.6)", color: INK, display: "grid", placeItems: "center", cursor: "pointer" }}><X style={{ width: 14, height: 14 }} /></button>
      </div>
      {!got ? <p style={{ color: MUTED, fontSize: 13 }}>Reading…</p> : !got.ok ? <p data-graphs-error="" style={{ color: MUTED, fontSize: 13 }}>{got.error}</p> : (
        <>
          {/* 📈 USAGEGRAPH (J, 11 Dec: "compact all of our usage information into the one graph we have all in one … make
              sure theyre not always open but are kept as info"): the race is the one graph, open; everything else is a
              fold, shut until pressed, with its one-line fact on the fold. */}
          <section data-usage-section="rise">
            <h3 className="m-0" style={{ marginTop: 10, fontSize: 14, fontWeight: 800 }}>Every chat on one graph: tokens over time, model and effort, tokens a minute, each turn's steps</h3>
            <TokenRise usage={chats} />
          </section>
          <Fold id="models" title="Past chats by model and effort" fact={byModel.length ? `${byModel.length} groups · biggest: ${byModel[0]!.key}` : "none read yet"}>
            <ModelRows rows={byModel} />
          </Fold>
          <Fold id="tokens" title="Every step as a line" fact="each bump a step, hover to name it">
            <TokenGraph nameOf={(id) => { const c = chats.find((x) => x.id === id); return c ? { label: chatLabel(c), emoji: c.emoji, colour: colourOfChat(c) } : null; }} />
          </Fold>
          <Fold id="chatgraph" title="Who started or woke which chat" fact="and what each wake cost">
            <ChatGraph chats={chatInfo} />
          </Fold>
          <Fold id="now" title="Now: every chat under each coordinator" fact={`${stacks.length} coordinators`}>
            <ChatTree bar={treeFor?.bar ?? null} coord={treeFor?.coord ?? ""} pinned={!!pickChat} onUnpin={() => setPickChat(null)} />
            <NowGraph stacks={stacks} picked={treeFor?.bar.id ?? null} onHover={setHoverChat} onPick={(id) => setPickChat((p) => (p === id ? null : id))} />
          </Fold>
          <Fold id="cost" title="Is each coordinator getting cheaper?" fact={says(t)}>
            <CostGraph stacks={allStacks} />
          </Fold>
          <Fold id="running" title="Running on this PC" fact={running ? `${running.chats.length} chat programs` : "needs the Polio Helper"}>
            <RunningSection running={running} chats={chats} />
          </Fold>
          <Fold id="kits" title="Kits" fact="what each is, and the chats on it now">
            <KitsSection feed={feed} addOns={addOns} />
          </Fold>
          <Fold id="lengths" title="Chat lengths over time, and each coordinator's chats" fact={says(t)}>
          <section data-usage-section="lengths">
          <p data-graphs-says="" className="m-0" style={{ marginTop: 8, fontSize: 15, fontWeight: 700 }}>{says(t)}</p>
          <Peaks3D pts={pts} t={t} />
          {gaps.length ? <ul data-graphs-missing="" className="m-0" style={{ padding: "0 0 0 16px", fontSize: 11.5, color: MUTED, lineHeight: 1.5 }}>{gaps.map((g) => <li key={g}>{g}</li>)}</ul> : null}
          <h3 className="m-0" style={{ marginTop: 22, fontSize: 14, fontWeight: 800 }}>What each coordinator's chats spent</h3>
          <p className="m-0" style={{ fontSize: 11.5, color: MUTED }}>Tokens each chat spent in all; the tallest bar in a row is that row's biggest chat, and the numbers compare across rows. Newest coordinator on top.</p>
          <Bars rs={rs} />
          </section>
          </Fold>
        </>
      )}
    </div>
  );
}

/* ── 📈 USAGEGRAPH: a fold, shut until pressed (its open state stays on this browser), its one-line fact beside the title. ── */
const FOLD_KEY = "polio.usage.folds";
function Fold({ id, title, fact, children }: { id: string; title: string; fact: string; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(() => { try { return (JSON.parse(localStorage.getItem(FOLD_KEY) || "[]") as string[]).includes(id); } catch { return false; } });
  const flip = () => setOpen((v) => {
    try { const all = new Set(JSON.parse(localStorage.getItem(FOLD_KEY) || "[]") as string[]); if (v) all.delete(id); else all.add(id); localStorage.setItem(FOLD_KEY, JSON.stringify([...all])); } catch { /* private window */ }
    return !v;
  });
  return (
    <section data-usage-fold={id} data-open={open ? "1" : "0"} style={{ marginTop: 8, borderTop: `1px solid ${LINE}` }}>
      <button type="button" data-usage-fold-key={id} aria-expanded={open} onClick={flip}
        style={{ display: "flex", alignItems: "baseline", gap: 8, width: "100%", padding: "7px 2px", background: "transparent", border: 0, color: INK, cursor: "pointer", textAlign: "left" }}>
        <span style={{ width: 10, color: MUTED, fontSize: 11 }}>{open ? "▾" : "▸"}</span>
        <b style={{ fontSize: 13 }}>{title}</b>
        <span style={{ color: MUTED, fontSize: 11.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{fact}</span>
      </button>
      {open ? <div style={{ paddingBottom: 8 }}>{children}</div> : null}
    </section>
  );
}

/* ── 📈 USAGEGRAPH (J, 11 Dec: "its pointless to group them by coordinator … group chats by model and effort to see
   correlations and kits"): one row per model and effort, biggest spend first, its chats as bars on one shared scale. ── */
function ModelRows({ rows: rs }: { rows: ModelRow[] }) {
  if (!rs.length) return <p style={{ color: MUTED, fontSize: 13 }}>No chat has been read yet.</p>;
  const most = Math.max(1, ...rs.flatMap((r) => r.chats.map((c) => c.tokens ?? 0)));
  return (
    <div data-usage-model-rows={rs.length} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {rs.map((r) => (
        <div key={r.key} data-usage-model-row={r.key} style={{ display: "grid", gridTemplateColumns: "minmax(150px, 210px) 1fr", gap: 10, alignItems: "end" }}>
          <div style={{ fontSize: 12 }}>
            <b>{r.model}</b> <span style={{ color: MUTED }}>· {r.effort}</span>
            <div style={{ color: MUTED, fontSize: 11 }}>{r.chats.length} chat{r.chats.length === 1 ? "" : "s"} · {short(r.tokens)} in all · {short(r.avg)} a chat</div>
            {r.kits.length ? <div style={{ color: MUTED, fontSize: 10.5 }}>kits: {r.kits.slice(0, 5).join(", ")}{r.kits.length > 5 ? "…" : ""}</div> : null}
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 3, overflowX: "auto", minWidth: 0, height: 64, paddingBottom: 2 }}>
            {r.chats.map((c) => (
              <span key={c.id} data-usage-model-bar={c.label} title={`${c.emoji} ${c.label}: ${(c.tokens ?? 0).toLocaleString()} tokens${c.kit ? ` · ${c.kit}` : ""}`}
                style={{ flex: "0 0 auto", width: 9, height: Math.max(2, Math.round(((c.tokens ?? 0) / most) * 60)), borderRadius: "3px 3px 0 0", background: c.colour, opacity: c.kind === "coordinator" ? 1 : 0.8 }} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── 📈 USAGEVIEW: Running on this PC, read only (Stop stays on its key in the head), each program under its chat's badge. ── */
function RunningSection({ running, chats }: { running: RunningNow | null; chats: UsageChat[] }) {
  const byId = new Map(chats.map((c) => [c.id, c]));
  const g = running ? groupRunning(running) : null;
  return (
    <section data-usage-section="running" style={{ marginTop: 18 }}>
      <h3 className="m-0" style={{ fontSize: 14, fontWeight: 800 }}>Running on this PC</h3>
      {!g ? <p style={{ color: MUTED, fontSize: 12 }}>Start the Polio Helper to see what runs on this PC.</p> : !g.chats.length ? <p style={{ color: MUTED, fontSize: 12 }}>No Claude chat program is running.</p> : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
          {g.chats.map(({ chat: c, servers, mb }) => { const u = c.chat ? byId.get(c.chat) : undefined; const colour = u ? colourOfChat(u) : MUTED; return (
            <div key={c.pid} data-usage-run={c.pid} style={{ padding: "5px 9px", borderRadius: 8, border: `1px solid ${colour}88`, background: "rgba(14,8,30,.6)", fontSize: 11.5 }}>
              <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 8, background: colour, marginRight: 5 }} />
              <b>{u ? `${u.emoji} ${u.kind === "coordinator" ? coordLabel(u) : chatLabel(u)}` : c.name}</b> <span style={{ color: MUTED }}>{stateWords(c)} · {mbWords(mb)}{servers.length ? ` · ${servers.length} server${servers.length === 1 ? "" : "s"}` : ""}</span>
            </div>
          ); })}
        </div>
      )}
    </section>
  );
}

/* ── 📈 USAGEVIEW: the kits (the skill tree's cards, small): what each is, and the chats on it now. ── */
function KitsSection({ feed, addOns }: { feed: LanesFeed | null; addOns: Record<string, string[]> }) {
  const known = useKits((st) => st.kits);
  const kits = [CORE, ...known];
  const uses = usesOf(feed, addOns);
  return (
    <section data-usage-section="kits" style={{ marginTop: 18 }}>
      <h3 className="m-0 flex items-center" style={{ fontSize: 14, fontWeight: 800, gap: 8 }}>Kits <KitSetPicker /></h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 6, marginTop: 6 }}>
        {kits.map((k) => { const on = uses[k.id]?.now ?? []; return (
          <div key={k.id} data-usage-kit={k.id} title={k.does} style={{ padding: "6px 9px", borderRadius: 8, border: `1px solid ${k.colour}55`, background: "rgba(14,8,30,.6)", fontSize: 11.5 }}>
            <div className="flex items-center" style={{ gap: 6 }}><KitIcon id={k.id} size={14} drawn /><b>{k.name}</b><span style={{ color: MUTED }}>{wordsLabel(k.words)}</span></div>
            <div style={{ color: MUTED, marginTop: 2 }}>{on.length ? `On it now: ${on.map((c) => `${c.emoji ?? ""} ${c.code ?? c.name}`).join(", ")}` : "No chat on it now"}</div>
          </div>
        ); })}
      </div>
    </section>
  );
}

/* ── 📊 USAGEKITS: the four drawn icon sets, one key each; the pick stays on this browser. ── */
function KitSetPicker() {
  const set = useKitSet((st) => st.set);
  return (
    <span data-kit-set-picker={set} style={{ display: "inline-flex", gap: 4, fontWeight: 400 }}>
      {SET_IDS.map((s) => (
        <button key={s} type="button" data-kit-set-key={s} aria-pressed={set === s} title={`${SETS[s].name}: ${SETS[s].words}`} onClick={() => pickKitSet(s)}
          style={{ padding: "0 7px", borderRadius: 6, fontSize: 11, cursor: "pointer", color: INK, border: `1px solid ${set === s ? INK : LINE}`, background: set === s ? "rgba(255,255,255,.12)" : "transparent" }}>{s}</button>
      ))}
    </span>
  );
}

/* ── The 3D peaks: x time, y tokens, a little depth; drag turns it. ── */
type V3 = [number, number, number];
/* The grid wall stands in the spheres' own plane (z 0), so a height reads straight against its ticks; the floor runs out in front. */
const FRONT = -0.7;

function Peaks3D({ pts, t }: { pts: Point[]; t: Trend | null }) {
  const wrap = React.useRef<HTMLDivElement>(null);
  const [w, setW] = React.useState(900);
  const [turn, setTurn] = React.useState({ yaw: -0.42, pitch: 0.32 });
  const [hover, setHover] = React.useState<{ p: Point; x: number; y: number } | null>(null);
  const drag = React.useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(320, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const h = Math.round(Math.min(440, Math.max(280, w * 0.42)));
  if (!pts.length) return <p style={{ color: MUTED }}>No coordinator has been measured yet.</p>;
  const t0 = pts[0]!.at, t1 = pts[pts.length - 1]!.at || t0 + 1, span = Math.max(1, t1 - t0);
  const top = niceTop(Math.max(...pts.map((p) => p.tokens)));
  const X = (at: number) => ((at - t0) / span) * 2 - 1, Y = (v: number) => v / top - 0.5;
  const k = Math.min(w / 2.7, h / 1.35), cy = Math.cos(turn.yaw), sy = Math.sin(turn.yaw), cp = Math.cos(turn.pitch), sp = Math.sin(turn.pitch);
  const P = ([x, y, z]: V3): [number, number, number] => {
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    const s = 4 / (4 + z2);
    return [w / 2 + x1 * s * k, h / 2 + 10 - y2 * s * k, s];
  };
  const path = (vs: V3[]) => vs.map((v, i) => { const [x, y] = P(v); return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`; }).join("") + "Z";
  const floor = -0.5, back = 0, front = FRONT;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top);
  const days = dayTicks(t0, t1);
  const ribbon = t ? ([[X(t.from), Y(t.a + t.b * t.from)], [X(t.to), Y(t.a + t.b * t.to)]] as const) : null;
  const newest = pts[pts.length - 1]!, tallest = pts.reduce((m, p) => (p.tokens > m.tokens ? p : m), pts[0]!);
  return (
    <div ref={wrap} data-graphs-peaks={pts.length} style={{ position: "relative", marginTop: 6, touchAction: "none", cursor: drag.current ? "grabbing" : "grab", userSelect: "none" }}
      onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, ...turn }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; setTurn({ yaw: clamp(d.yaw + (e.clientX - d.x) / 300, -0.9, 0.9), pitch: clamp(d.pitch + (e.clientY - d.y) / 300, 0.05, 0.75) }); }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
      <svg width={w} height={h} role="img" aria-label="Each coordinator's peak context over time" style={{ display: "block", overflow: "visible" }}>
        <defs>
          {pts.map((p) => (
            <radialGradient key={p.id} id={`gs-${p.id}`} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity={0.95} />
              <stop offset="35%" stopColor={p.colour} />
              <stop offset="100%" stopColor={p.colour} stopOpacity={0.55} />
            </radialGradient>
          ))}
        </defs>
        {/* The floor and the back wall, thin lines on the nebula. */}
        <path d={path([[-1, floor, front], [1, floor, front], [1, floor, back], [-1, floor, back]])} fill="rgba(120,90,220,0.10)" stroke={LINE} />
        <path d={path([[-1, floor, back], [1, floor, back], [1, 0.5, back], [-1, 0.5, back]])} fill="rgba(120,90,220,0.05)" stroke={LINE} />
        {ticks.map((v) => { const [a, b] = [P([-1, Y(v), back]), P([1, Y(v), back])]; const [l1, l2] = P([-1, Y(v), back]); return (
          <g key={v}>
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={LINE} strokeDasharray={v ? "3 4" : undefined} />
            <text x={l1 - 8} y={l2 + 4} textAnchor="end" fill={MUTED} fontSize={11}>{short(v)}</text>
          </g>
        ); })}
        {days.map((d) => { const [a, b] = [P([X(d), floor, front]), P([X(d), floor, back])]; return (
          <g key={d}>
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={LINE} strokeDasharray="2 5" />
            <text x={a[0]} y={a[1] + 16} textAnchor="middle" fill={MUTED} fontSize={11}>{new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</text>
          </g>
        ); })}
        {/* The trendline as a ribbon with depth, through the measured peaks only. */}
        {ribbon ? (
          <g data-graphs-trend={t!.verdict}>
            <path d={path([[ribbon[0][0], ribbon[0][1], -0.24], [ribbon[1][0], ribbon[1][1], -0.24], [ribbon[1][0], ribbon[1][1], 0], [ribbon[0][0], ribbon[0][1], 0]])} fill="rgba(245,240,255,0.16)" stroke="rgba(245,240,255,0.35)" />
            {(() => { const [a, b] = [P([ribbon[0][0], ribbon[0][1], -0.03]), P([ribbon[1][0], ribbon[1][1], -0.03])]; return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={TREND} strokeWidth={2} strokeLinecap="round" />; })()}
          </g>
        ) : null}
        {/* Each coordinator: a shadow on the floor, a drop line, and its sphere in its colour (hollow: ended after a compaction). */}
        {pts.map((p) => {
          const [x, y, s] = P([X(p.at), Y(p.tokens), -0.03]), [fx, fy] = P([X(p.at), floor, -0.03]), r = 7 * s;
          return (
            <g key={p.id} data-graphs-point={p.label} data-measured={p.measured ? "1" : "0"} onPointerEnter={() => setHover({ p, x, y })} onPointerLeave={() => setHover((hv) => (hv?.p.id === p.id ? null : hv))}>
              <ellipse cx={fx} cy={fy} rx={r * 1.2} ry={r * 0.45} fill="rgba(0,0,0,0.45)" />
              <line x1={fx} y1={fy} x2={x} y2={y} stroke={p.colour} strokeOpacity={0.45} strokeWidth={1} />
              {p.measured ? <circle cx={x} cy={y} r={r} fill={`url(#gs-${p.id})`} stroke="#0b0418" strokeWidth={2} paintOrder="stroke" />
                : <circle cx={x} cy={y} r={r - 1} fill="#0b0418" stroke={p.colour} strokeWidth={2} />}
              <circle cx={x} cy={y} r={Math.max(14, r + 6)} fill="transparent" />
            </g>
          );
        })}
        {[newest, ...(tallest.id !== newest.id ? [tallest] : [])].map((p) => { const [x, y, s] = P([X(p.at), Y(p.tokens), -0.03]); return (
          <text key={`l-${p.id}`} x={x} y={y - 7 * s - 8} textAnchor="middle" fill={INK} fontSize={11.5} fontWeight={700} style={{ pointerEvents: "none" }}>{p.emoji} {p.label} · {short(p.tokens)}</text>
        ); })}
      </svg>
      {hover ? (
        <div data-graphs-tip="" style={{ position: "absolute", left: clamp(hover.x + 12, 0, w - 220), top: Math.max(0, hover.y - 64), width: 210, padding: "7px 9px", borderRadius: 8, border: `1px solid ${LINE}`, background: "rgba(8,3,20,0.92)", fontSize: 12, pointerEvents: "none" }}>
          <div style={{ fontWeight: 800 }}><span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 9, background: hover.p.colour, marginRight: 6 }} />{hover.p.emoji} {hover.p.label}</div>
          <div style={{ color: MUTED }}>{new Date(hover.p.at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
          <div>{hover.p.measured ? `Peak ${short(hover.p.tokens)} tokens` : `Ended at ${short(hover.p.tokens)} after ${hover.p.compactions} compaction${hover.p.compactions === 1 ? "" : "s"}; peak not recorded`}</div>
        </div>
      ) : null}
      <div style={{ position: "absolute", right: 4, bottom: 0, fontSize: 10.5, color: MUTED, pointerEvents: "none" }}>Drag to turn · solid: measured peak · hollow: ended after a compaction</div>
    </div>
  );
}

/* ── One row per coordinator: its chats as bars sized by tokens, each row on its own scale (one 164M chat would flatten every other row). ── */
const BAR_H = 120;
function Bars({ rs }: { rs: Row[] }) {
  if (!rs.length) return <p style={{ color: MUTED, fontSize: 13 }}>No coordinator has started a measured chat yet.</p>;
  return (
    <div data-graphs-rows={rs.length} style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 10 }}>
      {rs.map((r) => { const most = Math.max(1, ...r.bars.map((b) => b.tokens)); return (
        <section key={r.id} data-graphs-row={r.label} style={{ borderTop: `1px solid ${LINE}`, paddingTop: 8 }}>
          <div className="flex items-baseline" style={{ gap: 8, fontSize: 12.5 }}>
            <span style={{ width: 10, height: 10, borderRadius: 10, background: r.colour, alignSelf: "center", boxShadow: `0 0 8px ${r.colour}` }} />
            <b>{r.emoji} {r.label}</b>
            <span style={{ color: MUTED }}>{r.bars.length} chat{r.bars.length === 1 ? "" : "s"} · {short(r.bars.reduce((s, b) => s + b.tokens, 0))} tokens{r.unmeasured ? ` · ${r.unmeasured} not read yet` : ""}</span>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 6, overflowX: "auto", padding: "6px 2px 2px" }}>
            {r.bars.map((b) => {
              const hpx = Math.max(3, Math.round((b.tokens / most) * BAR_H));
              return (
                <div key={b.id} data-graphs-bar={b.label} data-tokens={b.tokens} title={`${b.emoji} ${b.label}: ${b.tokens.toLocaleString()} tokens`} style={{ flex: "0 0 auto", width: 58, display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                  <span style={{ fontSize: 15, lineHeight: "18px" }}>{b.emoji || "·"}</span>
                  <span style={{ fontSize: 10.5, color: INK, fontWeight: 700 }}>{short(b.tokens)}</span>
                  <span style={{ width: 26, height: hpx, borderRadius: "4px 4px 0 0", background: `linear-gradient(180deg, ${b.colour}, ${b.colour}aa)`, boxShadow: `0 0 10px ${b.colour}55` }} />
                  <span style={{ fontSize: 10, color: MUTED, maxWidth: 58, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.label}</span>
                </div>
              );
            })}
          </div>
        </section>
      ); })}
    </div>
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
function niceTop(v: number): number {
  const step = 10 ** Math.floor(Math.log10(Math.max(1, v))) / 2;
  return Math.ceil(v / step) * step || 1;
}
function dayTicks(t0: number, t1: number): number[] {
  const days = (t1 - t0) / 86_400_000, every = days > 40 ? 14 : days > 14 ? 7 : days > 5 ? 3 : 1;
  const start = new Date(t0); start.setHours(0, 0, 0, 0);
  const out: number[] = [];
  for (let d = start.getTime() + 86_400_000; d < t1; d += every * 86_400_000) out.push(d);
  return out;
}
