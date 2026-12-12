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
import { ChatGraph } from "../graph/ChatGraph";
import { UsageLive, readUsage } from "../../usage/live/UsageLive";
import { CostGraph } from "./CostGraph";
import { ChatTree } from "./ChatTree";
import { uptimeMs } from "./cost";
import { nowStacks, type RunInfo } from "./now";
import { byModelEffort, type ModelRow } from "../../usage/usageFacts";
import { chatLabel, colourOfChat, coordLabel, type UsageChat, peaks, says, short, trend, type UsageRead } from "./model";

export const useGraphs = create<{ open: boolean }>(() => ({ open: false }));
export const openGraphs = (open: boolean) => useGraphs.setState({ open });

const INK = "#ece6ff", MUTED = "#a99fc4", LINE = "rgba(190,170,255,0.22)", TREND = "#f5f0ff";
const READ_MS = 30_000;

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
  const byModel = React.useMemo(() => byModelEffort(chats.map((c) => ({ id: c.id, label: c.kind === "coordinator" ? coordLabel(c) : chatLabel(c), emoji: c.emoji, colour: colourOfChat(c), tokens: c.tokens, model: c.model, effort: c.effort, kit: c.kit, kind: c.kind }))), [chats]);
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
          <section data-usage-section="rise" style={{ marginTop: 10 }}>
            <UsageLive />
          </section>
          <Fold id="models" title="Past chats by model and effort" fact={byModel.length ? `${byModel.length} groups · biggest: ${byModel[0]!.key}` : "none read yet"}>
            <ModelRows rows={byModel} />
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
