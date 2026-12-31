"use client";
/**
 * LEFTDOCK (J, 2026-11-15; Pleo/handovers/open/dockleft/j-words.md): THE COORDINATOR PANEL ON THE LEFT OF THE BOARD.
 *
 *   · the green flag key at the far right of the board's tool row is the Agents button: it stands for the first
 *     live coordinator, in its green. Every other live coordinator is a tab in its own colour (blue, yellow, red)
 *     that slides out from under the key's right edge and tucks back under it;
 *   · a press opens that coordinator's panel on the LEFT, in the place of the site panel; the board is sized down
 *     to the right of it, whole, and nothing covers it. The same press again gives the site panel back;
 *   · the panel is the Manager's framed column for that coordinator (`AgentsManager` docked), with the ring small
 *     at the top right over the board;
 *   · the helper is an outline on the key (green answering, red not; "last heard from" in its tooltip), and one
 *     press in the panel starts it (`polio-helper://start`);
 *   · J drags the panel's right edge to size it; the width is kept in this browser and the board refits.
 *
 * There is no dock on the right, no Agents button in the top bar and no red question ball any more. The helper's
 * own page (the site bridge, `bridge.ts`, and Ask agents' Plan it / Start) still loads while the panel shows: out
 * of sight, and shown at the top of the panel only while a part's Ask agents is open.
 */
import { useOfferSettings, useSettingsDoor } from "@/features/console/settingsKey";
import { useClock } from "@/core/lib/useClock";
import { LayoutStyles } from "./coordpanel/RedundantPruner";
import * as React from "react";
import { createPortal } from "react-dom";
import { Bot, ChevronDown, Code2, Download, ExternalLink, Lightbulb, Pencil, Play, RefreshCw, Server, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/core/lib/cn";
import { ctxProps } from "@/core/context-menu/ctx";
import { moltenKeyClass, moltenSeed } from "@/core/ui/molten";
import { Tooltip } from "@/core/ui/tooltip";
import { play } from "@/core/audio/engine";
import { useStudio } from "@/features/studio/board/store";
import { siteSystem } from "@/features/studio/system/api";
import { FlagCheck } from "@/features/studio/DrawQueue";
import { SideEdge } from "@/features/studio/page/side";
import { startAsked } from "@/features/builds/start";
import { INSTALLER_KIND, KindIcon, Ways, installerWays } from "./kinds";
import { useHeadSlot } from "@/features/studio/page/headSlots";
import { InstallHelper } from "./connect/InstallHelper";
import { ACTION_WORDS, DOCK_URL, HELPER_ORIGIN, PART_ACTIONS, START_LINK, checkContext, contextFor, installLine, uninstallLine, type AgentsContext, type PartAction, type PartLike, type SystemLike } from "./context";
import { readOrbit, useOrbitState } from "./coordpanel/orbit";
import { closeAction, closeAsk, closeDock, openDock, openManager, pressCoordinator, reachHelper, useAgents } from "./store";
import { AgentsManager, warmManager } from "./AgentsManagerLazy";
import { listen } from "./bridge";
import { dockShown, readHelper, readLanes, startLive, useLive, usePrivate } from "./feed";
import { HELPER_COLOUR } from "./lanes";
import { columnsOf, currentOf, coordLabel, paneCount, type Column } from "./manager";
import { useSeatPick } from "./limits/SeatSwitch";
import { veilFeed } from "./lanes";
import { freshColumns } from "./fresh";
import { TerminalTools } from "./panel/terminalTools";
import { badgeOf } from "./privacy";
import { PartLookPanel } from "./panel/PartLookPanel";
import { COMPACT_CSS } from "./panel/compact";
import { OFF_WORDS, askWords, blockedWords, pressAllow, reachCase, rowsFromWords, rowsStale, useAllow } from "./panel/connect";
import { NOT_PAIRED_WORDS, QuoteButton, QuoteComposer, canSend, hearPairing, needsPair, sendWords, startPairing, stopPairing, useConnect } from "./panel";

export const ACTION_ICONS: Record<PartAction, typeof Bot> = { change: Pencil, features: Lightbulb, security: ShieldCheck, backend: Server, explain: Code2 };

/** The context for a part (or the picked one), read from the board as it is now. */
export function readContext(action: PartAction | null, partId: string | null): AgentsContext {
  const s = useStudio.getState();
  const id = partId ?? s.selection.find((x) => s.nodes.some((n) => n.id === x)) ?? null;
  const node = id ? s.nodes.find((n) => n.id === id) ?? null : null;
  const page = s.pages.find((p) => p.id === (node?.pageId ?? s.activePageId)) ?? null;
  return contextFor(action, node as unknown as PartLike | null, page, s.frameWidth, siteSystem() as unknown as SystemLike | null);
}

/* What was handed to the frame, for the tests and for a look in the console. */
const sent: AgentsContext[] = [];
if (typeof window !== "undefined") { const w = window as unknown as { __agents?: Record<string, unknown> }; w.__agents = { ...(w.__agents ?? {}), sent, openManager, openDock, closeDock }; } /* 🖍️ MARKUP4: tests/markup4.mjs opens the whole-screen manager (its old key is gone). */

function hand(frame: HTMLIFrameElement | null, ctx: AgentsContext) {
  if (!frame?.contentWindow) return;
  const why = checkContext(ctx);
  if (why.length) { console.warn("Agents: context not sent:", why.join("; ")); return; }
  sent.push(ctx);
  // The helper's origin, never "*": a frame that navigated elsewhere gets nothing.
  frame.contentWindow.postMessage(ctx, HELPER_ORIGIN);
}

/** "12 s ago", ticking while it shows. */
const useNow = useClock;
export const heardWords = (at: number | null, now: number) => {
  if (!at) return "never heard from in this browser";
  const s = Math.max(0, Math.round((now - at) / 1000));
  return `last heard from ${s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min` : s < 86400 ? `${Math.floor(s / 3600)} h` : `${Math.floor(s / 86400)} d`} ago`;
};

/** The live coordinators, oldest first, each with its colour: the green key is the first, the tabs the rest. One unheard
 *  from for a day has no badge (`fresh.ts`), but `keep`. */
export function useCoordinators(keep = ""): Column[] {
  const read = useLive((s) => s.lanes.feed);
  const priv = usePrivate((s) => s.on);
  const seat = useSeatPick();
  const now = useClock(60_000);
  const all = React.useMemo(() => columnsOf(read ? veilFeed(read, priv, badgeOf) : null, {}, seat), [read, priv, seat]);
  return React.useMemo(() => freshColumns(all, now, keep), [all, now, keep]);
}

/* ------------------------------------------------------------ the key and its tabs */

/** The helper's outline on a coordinator's button: green answering, red not, grey while it is asked. */
const outlineOf = (state: keyof typeof HELPER_COLOUR, can = state === "paired") => (state === "off" ? "#ff4d4d" : state === "checking" ? HELPER_COLOUR.checking : can ? "#3dffae" : HELPER_COLOUR.answering);

/**
 * The Agents key: the green flag key (J: "the icons will be changed or maybe kept the same": kept, line 14), for the
 * first coordinator. Red is the questions waiting on J in that coordinator's column, green its finished chats.
 */
export function AgentsKey() {
  const cols = useCoordinators();
  const open = useAgents((s) => s.open && !s.manager);
  const left = useAgents((s) => s.left);
  /* ⚡ ROWSONLY: asked every 3 s, so only what this key draws; the last answer's time only while there is none. */
  const helperState = useLive((s) => s.helper.state), helperPaired = useLive((s) => s.helper.paired), lastHeard = useLive((s) => (s.helper.state === "off" || s.helper.state === "checking" ? s.helper.lastHeard : null));
  const helper = { state: helperState, paired: helperPaired, lastHeard };
  const feed = useLive((s) => s.lanes.feed);
  const now = useNow(30_000);
  React.useEffect(() => { warmManager(); return startLive(); }, []);
  const first = cols[0] ?? null;
  const rest = cols.slice(1);
  const shownId = open ? (left && cols.some((c) => c.id === left) ? left : first?.id ?? "") : null;
  /* Every open question in the first coordinator's column: the red ball's count, now on the key. */
  const waiting = first?.questions.length ?? 0;
  const finished = first?.foot.length ?? 0;
  /* QUOTE A: green means THIS browser can send (the Helper's frame here is paired), not only that some browser once paired. */
  const pair = useConnect();
  const can = canSend(helper.state, pair);
  const ring = outlineOf(helper.state, can);
  const heard = helper.state === "off" || helper.state === "checking" ? heardWords(helper.lastHeard, now) : "answering now";
  const who = first ? coordLabel(first) : "the coordinator";
  /* 📶 QBAR: the colour menu off the key (a right-click on it, or its small ▾). */
  const told = `Agents · ${who}${waiting ? ` · ${waiting} ${waiting === 1 ? "question waits" : "questions wait"} on you` : ""}. ${sendWords(helper.state, pair)}, ${heard}. ${shownId === (first?.id ?? "") && open ? "Press to give the site panel back." : "Press to open its panel on the left."}`;
  return (
    <span {...ctxProps("agents-key", "key")} data-agents-keys={cols.length} data-agents-tabs={rest.length} className="relative ml-1 inline-flex shrink-0 items-center pr-1">
      {/* The zoom of each pane, from here so the top bar and the workspace keep theirs with the panel shut. */}
      <LayoutStyles />
      <Tooltip content={told}>
        <button
          type="button"
          data-agents-key=""
          data-agents-button=""
          data-agents-helper-mark={helper.state} data-agents-can-send={can ? "1" : "0"}
          data-coord={first?.id ?? ""}
          aria-pressed={open && shownId === (first?.id ?? "")}
          aria-label={told}
          onClick={() => { play("confirm"); pressCoordinator(first?.id ?? ""); }}
          className={cn(moltenKeyClass(first?.colours.block ?? "verdant"), "process-key tactile relative z-10 flex h-7 shrink-0 select-none items-center gap-2 rounded-md pl-2 pr-2.5 text-small font-medium outline-none")}
          style={{ ...(moltenSeed("finish") as React.CSSProperties), ...(first?.colours.turn ? { filter: `hue-rotate(${first.colours.turn}deg)` } : {}), boxShadow: `0 0 0 2px ${ring}${open && shownId === (first?.id ?? "") ? `, 0 0 14px ${ring}` : ""}` }}
        >
          <span data-molten="" />
          <FlagCheck className="size-4" />
          <span className="num flex items-baseline gap-1.5 text-[13px] leading-none tabular-nums">
            <span data-agents-waiting={waiting} style={{ color: "#ff5a52" }}>{waiting}</span>
            <span style={{ color: "#5dff9a" }}>{finished}</span>
          </span>
        </button>
      </Tooltip>
      {/* Picture 4: the other coordinators' tabs stand in a row at the key's right edge, each 20 px in its colour; the one
          whose panel shows glows. 🧹 C117: each has its own pixels (they lay 12 px under the key, so a press on the edge of
          NEON's opened Agents). */}
      {rest.map((c, i) => {
        const on = open && shownId === c.id;
        return (
          <Tooltip key={c.id} content={`${coordLabel(c)}${feed && paneCount(feed, c) ? ` · ${paneCount(feed, c)} waiting on you` : ""}. ${on ? "Press to give the site panel back." : "Press to open its panel on the left."}`}>
            <button type="button" data-agents-tab-coord={c.id} data-colour={c.colours.outer} aria-pressed={on} aria-label={`${coordLabel(c)}: its panel on the left`}
              onClick={() => { play("select"); pressCoordinator(c.id); }}
              className="tactile relative flex h-6 shrink-0 items-center justify-center rounded-md text-[9px] font-black transition-[filter] duration-200 ease-out hover:brightness-125 focus-visible:brightness-125"
              style={{ width: 20, marginLeft: i ? 4 : 6, background: `linear-gradient(90deg, ${c.colours.fill}, ${c.colours.outer} 55%)`, border: `1px solid ${c.colours.inner}`, color: "#04121c", boxShadow: on ? `0 0 0 1.5px ${ring}, 0 0 12px ${c.colours.outer}` : `0 0 0 1px ${ring}99` }}>
              <span aria-hidden className="leading-none">{c.n % 100}</span>
              {/* A question waits in that coordinator's column: a red dot on its tab, as the key carries its red count. */}
              {c.questions.length ? <span data-agents-tab-waiting={c.questions.length} aria-hidden className="absolute -top-1 right-0.5 size-2 rounded-full" style={{ background: "#ff4d4d", boxShadow: "0 0 4px #ff4d4d" }} /> : null}
            </button>
          </Tooltip>
        );
      })}
      {/* 🎨 The coordinators' colours are one dropdown at the top right of the coordinator panel now (coordpanel/ColourDrop). */}
    </span>
  );
}

/* ------------------------------------------------------------ the panel on the left */

/* 📐 FIT (J, 18 Nov: "reduce panel width by 15%"): every width, the default, the floor and his kept one, 0.85 of
   what it was (460 → 391, 320 → 272). His kept width moves to a new key once, narrowed by the same share. */
export const PANEL_SHARE = 0.85;
export const LEFT_MIN = Math.round(320 * PANEL_SHARE);
export const LEFT_DEFAULT = Math.round(460 * PANEL_SHARE);
export const LEFT_KEY = "polio.agents.leftWidth.fit";
const LEFT_KEY_BEFORE = "polio.agents.leftWidth";
/* The board keeps at least 40% of the window: it is never sized away. */
export const leftMax = () => Math.max(LEFT_MIN, Math.round((typeof window === "undefined" ? 1440 : window.innerWidth) * 0.6));
export const clampLeft = (w: number) => Math.round(Math.min(leftMax(), Math.max(LEFT_MIN, w)));

function useLeftWidth(): [number, (w: number) => void] {
  const [w, setW] = React.useState(LEFT_DEFAULT);
  /* The width he asked for. A small window narrows what is drawn, never this, so widening the window brings it back. */
  const wanted = React.useRef(LEFT_DEFAULT);
  React.useEffect(() => {
    try {
      let kept = Number(localStorage.getItem(LEFT_KEY));
      if (!(Number.isFinite(kept) && kept > 0)) {
        const before = Number(localStorage.getItem(LEFT_KEY_BEFORE));
        if (Number.isFinite(before) && before > 0) { kept = Math.max(LEFT_MIN, Math.round(before * PANEL_SHARE)); localStorage.setItem(LEFT_KEY, String(kept)); }
      }
      if (Number.isFinite(kept) && kept > 0) { wanted.current = kept; setW(clampLeft(kept)); }
    } catch { /* the default stands */ }
    const fit = () => setW(clampLeft(wanted.current));
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  const set = React.useCallback((next: number) => {
    const v = clampLeft(next);
    wanted.current = v;
    setW(v);
    try { localStorage.setItem(LEFT_KEY, String(v)); } catch { /* kept for this visit only */ }
  }, []);
  return [w, set];
}

/** The commit this Builder was built from, for the install line (null until known). */
function useBuiltCommit(): string | null {
  const [commit, setCommit] = React.useState<string | null>(null);
  React.useEffect(() => {
    let on = true;
    fetch("/api/version", { cache: "no-store", signal: AbortSignal.timeout(8_000) }).then((r) => (r.ok ? r.json() : null)).then((v: { commit?: unknown } | null) => { if (on && typeof v?.commit === "string") setCommit(v.commit); }).catch(() => {});
    return () => { on = false; };
  }, []);
  return commit;
}

/**
 * The helper is not answering: ONE row (🪶 SLIM; J, 22 Nov: "the helper box is also too big but its anomalous because
 * it says not connected but below its looking like it is"). The dot, "Helper off", how old the rows under it are
 * (said here once; the rows themselves are dimmed, AgentsLeftPanel), and one main button. Everything else (the other
 * button, Again, the setup steps) sits behind one "more" press, in the page all along.
 */
function StartHelper() {
  const helper = useLive((s) => s.helper);
  const checking = useAgents((s) => s.reach === "checking");
  const now = useNow();
  const commit = useBuiltCommit();
  const install = installLine(commit);
  /* REACH: why the read failed, by Chrome's own answer (connect.ts): the Helper off, Chrome's block, or not yet allowed. */
  const why = reachCase(useConnect((c) => c.access));
  const blocked = why === "blocked";
  const ask = why === "ask";
  const { after, name } = useAllow();
  const kept = useLive((s) => (s.lanes.feed ? s.lanes.readAt : 0));
  const stale = rowsStale(kept, now);
  const words = blocked ? blockedWords(name) : ask ? askWords(after, name) : OFF_WORDS;
  const [more, setMore] = React.useState(false);
  /* 💬 COORDCHAT (J's mark-up, 12 Dec 02:29, marks 2 and 3): the strip is one small pill in the top bar, before Models; what
     "more" holds drops under it. With no top bar place (a phone-width bar) it stays the panel's row. */
  const bar = useHeadSlot("before");
  const pill = React.useRef<HTMLDivElement>(null);
  const spot = more && bar && pill.current ? pill.current.getBoundingClientRect() : null;
  const dropW = spot ? Math.min(340, window.innerWidth - 16) : 0;
  /* The one main button fits the case: Chrome's Allow when Chrome has not allowed; Install for a browser that has
     never heard a Helper (nothing to start yet); Start the helper otherwise. The other one waits under "more". */
  const allow = ask && after !== "open-in-chrome";
  const never = !helper.lastHeard;
  const mainIs: "allow" | "install" | "start" = allow ? "allow" : never && !ask ? "install" : "start";
  const installInRow = never;
  const start = (main: boolean) => (
    <a data-agents-start="" href={START_LINK} className={cn("inline-flex h-6 shrink-0 items-center gap-1 rounded-md px-2", main ? "font-bold" : "")} style={main ? { background: "#fff", color: "#04121c" } : { border: "1px solid rgba(255,255,255,.3)" }}><Play className="size-3" /> {bar ? "Start" : "Start the helper"}</a>
  );
  const strip = (
    <div ref={pill} data-agents-setup="" data-agents-setup-at={bar ? "bar" : "panel"} data-agents-reach={why} data-agents-setup-more={more ? "1" : "0"} className={cn("flex shrink-0 flex-col", bar ? "rounded-full px-2 text-[11px]" : "px-3 py-1 text-[11.5px]")} style={{ ...(bar ? { order: -1, height: 26, justifyContent: "center", whiteSpace: "nowrap", maxWidth: 300, border: `1px solid ${ask ? "rgba(255,201,77,.45)" : "rgba(255,120,120,.35)"}` } : {}), borderBottom: `1px solid ${ask ? "rgba(255,201,77,.45)" : "rgba(255,120,120,.35)"}`, background: ask ? "rgba(60,40,6,.6)" : "rgba(60,8,14,.55)", color: ask ? "#ffe9b8" : "#ffd9d9" }}>
      <span data-agents-setup-row="" className="flex min-h-6 items-center gap-2">
        <span aria-hidden className="inline-block size-2 shrink-0 rounded-full" style={{ background: ask ? HELPER_COLOUR.answering : HELPER_COLOUR.off }} />
        <span className={cn("min-w-0 flex-1", bar && "truncate")}>
          <span data-agents-blocked={blocked ? "1" : "0"} data-agents-ask-words={ask ? after : undefined} className="font-semibold">{words}</span>
          {/* The age, once: of the rows under this line when this browser kept some, else of the Helper itself. */}
          {stale ? <span data-agents-kept-as-of="" className="opacity-80"> · {rowsFromWords(heardWords(kept, now).replace("last heard from ", ""))}</span>
            : ask ? null : <span data-agents-helper-heard="" className="opacity-80"> · {heardWords(helper.lastHeard, now)}</span>}
        </span>
        {mainIs === "allow" ? (
          <button type="button" data-agents-allow="" disabled={after === "asking"} onClick={() => void pressAllow(() => Promise.all([readHelper(), reachHelper(), readLanes()]))} className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md px-2 font-bold" style={{ background: "#fff", color: "#04121c" }}><ShieldCheck className="size-3" />{after === "asking" ? "Asking Chrome…" : "Allow"}</button>
        ) : mainIs === "install" ? <InstallHelper where="panel" /> : start(true)}
        {/* 🧰 HELPERKIT (J, 22 Nov: Install "whenever the helper is not connected"): a browser that never heard a Helper keeps Install in the row beside Chrome's Allow. */}
        {installInRow && mainIs !== "install" ? <InstallHelper where="panel" quiet /> : null}
        <button type="button" data-agents-setup-more-press="" aria-expanded={more} aria-label={more ? "Fewer helper options" : "More helper options: install, look again, set up"} title="Install, look again, set up" onClick={() => setMore((m) => !m)}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md" style={{ border: "1px solid rgba(255,255,255,.3)" }}><ChevronDown className={cn("size-3.5 transition-transform", more ? "rotate-180" : "")} /></button>
      </span>
      {/* Behind the one "more" press; kept in the page so a link to a step still finds it. */}
      <div data-agents-setup-rest="" hidden={!more} className="flex-col gap-1.5 pb-1 pt-1.5" style={{ display: more ? "flex" : "none", ...(spot ? { position: "fixed", zIndex: 90, left: Math.max(8, Math.min(spot.left, window.innerWidth - dropW - 8)), top: spot.bottom + 6, width: dropW, maxHeight: "70vh", overflowY: "auto", whiteSpace: "normal", padding: 10, borderRadius: 10, background: "#16060b", border: "1px solid rgba(255,120,120,.45)" } : {}) }}>
        <span className="flex flex-wrap items-center gap-2">
          {mainIs === "start" ? null : start(false)}
          {/* 🧰 HELPERKIT: the installer, wherever the Builder says the Helper is not connected. */}
          {installInRow ? null : <InstallHelper where="panel" quiet />}
          <button type="button" data-agents-retry="" disabled={checking} className="inline-flex h-6 items-center gap-1 rounded-md px-1.5" style={{ border: "1px solid rgba(255,255,255,.3)" }} onClick={() => void reachHelper()}><RefreshCw className="size-3" />{checking ? "Looking…" : "Again"}</button>
        </span>
        <details data-agents-setup-steps="">
          <summary className="cursor-pointer opacity-80">Set up the helper</summary>
          <ol className="mt-1 list-decimal space-y-1 pl-5 opacity-90">
            <li>Install Polio Helper once: download the installer and double-click it. It needs Node 24 or newer and Git on the PC first.
              {/* 🧰 HELPERKIT: the setup file for the live commit (/api/helper/installer); the zip is for a browser that holds a .cmd back. */}
              <span className="mt-1 flex flex-wrap items-center gap-2">
                <a data-agents-installer="" href="/api/helper/installer" download className="inline-flex h-6 items-center gap-1 rounded-md px-2 font-bold" style={{ background: "#fff", color: "#04121c" }}><Download className="size-3" /> Download the installer</a>
                <a data-agents-installer-zip="" href="/api/helper/installer?as=zip" download className="underline-offset-2 opacity-80 hover:underline">as a zip</a>
              {/* 🏷️ KINDS: the installer is a script; its icon, and every way to run or install it. */}
              <span data-agents-installer-kind={INSTALLER_KIND} className="inline-flex items-center gap-1 opacity-90"><KindIcon kind={INSTALLER_KIND} size={13} /> Script</span>
              </span>
              <Ways ways={installerWays(install.line)} />
              <span className="mt-1 block opacity-80">Or paste this line into PowerShell. It doesn&apos;t start with Windows.</span>
              <code data-agents-install-line="" data-pinned={install.pinned ? "1" : "0"} className="mt-1 block select-all break-all rounded bg-black/60 p-1.5 font-mono text-[10px]">{install.line}</code></li>
            <li>Press Start the helper. The first time, Windows asks to open Polio Helper.</li>
            <li>When Chrome asks to connect to devices on your local network, press Allow.</li>
          </ol>
          <p className="mt-1 opacity-80">To remove it, paste this line:</p>
          <code data-agents-uninstall-line="" className="mt-1 block select-all break-all rounded bg-black/60 p-1.5 font-mono text-[10px]">{uninstallLine(commit)}</code>
          <a data-agents-fallback="" href={DOCK_URL} target="_blank" rel="noopener" className="mt-1 inline-flex items-center gap-1 underline-offset-2 hover:underline"><ExternalLink className="size-3" /> The helper&apos;s page in its own tab</a>
        </details>
      </div>
    </div>
  );
  return bar ? createPortal(strip, bar) : strip;
}

/* 🪶 SLIM: the orbit (the ring board at the top of the coordinator's column) folds to its name and a count. The
   choice is kept in this browser; with none kept, it starts folded when the panel is short. The ring itself is the
   manager's (AgentsManager, [data-manager-orbs]); folded, this panel hides it by a style rule and draws nothing new. */
/* 🎛️ PANEL2: the orbit's open or shut is shared (coordpanel/orbit), its press in the coordinator's head. */
export { ORBIT_KEY, ORBIT_FOLD_UNDER } from "./coordpanel/orbit";
/**
 * ⚡ CPANELPERF (J, 1 Dec 2026: "opening the C-Panel in the Builder is massively impacting my performance for the viewing
 * in my workspace"). Measured on the graphics card with a model floating in the workspace: the panel's ~50 molten keys
 * run ~200 endless glides and swells (`core/ui/molten.css`), and ticking them cost ~460 ms of main-thread work every
 * second (style ~160 ms/s plus paint), the workspace's frames with it. Their cycles are 20 to 47 seconds, so standing
 * still they look the same: they hold where they are while the pointer is off the panel and move again under it.
 * Pausing (not removing) keeps every key exactly where its light was. `tests/cpanelperf.mjs` holds it.
 */
export const CALM_CSS = [".molten::before", ".molten::after", "[data-molten]::before", "[data-molten]::after", ".molten-vine > i", ".coord-rim::after"]
  .map((s) => `[data-agents-left]:not(:hover) ${s}`).join(",\n") + "{animation-play-state:paused}";

const SLIM_CSS = `
[data-agents-left][data-agents-orbit="shut"] [data-manager-orbs]{display:none}
[data-agents-left][data-agents-stale="1"] [data-manager-orbs],
[data-agents-left][data-agents-stale="1"] [data-manager-column-body]{opacity:.45;filter:saturate(.4);transition:opacity .2s,filter .2s}
${CALM_CSS}
/* A phone-width window has no room for the board beside the panel: the panel takes all of it. */
@media (max-width:480px){[data-agents-left]{width:100%!important}[data-agents-left]>[data-side-edge]{display:none}}
/* A Stop key keeps its size in a tight row; the words beside it give way. */
[data-agents-left] :is([data-pane-stop],[data-queue-stop],[data-running-stop],[data-running-stop-all],[data-pc-act="stop"],[data-pc-stop-idle]){flex-shrink:0}
`;


/**
 * The helper's own page. Loaded while the panel shows, so the site bridge hears it; out of sight unless a part's
 * Ask agents is open, when it stands at the top of the panel with the part's chips handed to it.
 */
function HelperFrame() {
  const { action, partId, reach, seq } = useAgents();
  const frame = React.useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = React.useState(false);
  const picked = useStudio((s) => s.selection.join(","));
  React.useEffect(() => { if (loaded) hand(frame.current, readContext(action, partId)); }, [loaded, action, partId, picked, seq]);
  React.useEffect(() => (loaded && frame.current ? listen(frame.current) : undefined), [loaded]);
  React.useEffect(() => (frame.current ? hearPairing(frame.current) : undefined), [reach]);
  const pairing = useConnect((c) => c.pairing);
  const live = useLive((s) => s.helper.state);
  React.useEffect(() => {
    if (live === "checking") return;
    const want = live === "off" ? "down" : "up";
    if (reach !== "checking" && reach !== want) useAgents.setState({ reach: want });
  }, [live, reach]);
  const shown = (!!action || pairing) && reach === "up";
  return (
    <div data-agents-ask-frame={shown ? "shown" : "hidden"} className={shown ? "flex h-[46%] min-h-[220px] shrink-0 flex-col" : "pointer-events-none absolute h-px w-px overflow-hidden opacity-0"} aria-hidden={!shown}>
      {shown ? (
        <header className="flex h-7 shrink-0 items-center justify-between px-2 text-[11px] font-bold" style={{ background: "rgba(6,3,12,.8)", borderBottom: "1px solid rgba(255,255,255,.18)", color: "#f6f1ff" }}>
          <span>{action ? `Ask agents · ${ACTION_WORDS[action]}` : "Pair this browser with your PC"}</span>
          <button type="button" data-agents-ask-close="" aria-label={action ? "Put the ask away" : "Put the pair screen away"} onClick={() => (action ? closeAction() : stopPairing())}><X className="size-3.5" /></button>
        </header>
      ) : null}
      {reach === "up" ? (
        <iframe ref={frame} data-agents-frame="" title="Agents helper" src={DOCK_URL} onLoad={() => setLoaded(true)} tabIndex={shown ? 0 : -1}
          sandbox="allow-scripts allow-forms allow-same-origin allow-popups" allow="loopback-network; local-network; local-network-access" className="min-h-0 flex-1 border-0 bg-white" />
      ) : null}
    </div>
  );
}

/** QUOTE A: this browser cannot send (the Helper's frame says pair, or a send came back 401): one strip, one Pair. */
function PairStrip() {
  const c = useConnect();
  if (!needsPair(c)) return null;
  return (
    <p data-agents-pair-strip="" className="m-0 flex shrink-0 items-center gap-2 px-3 py-1.5 text-[11.5px]" style={{ borderBottom: "1px solid rgba(255,201,77,.45)", background: "rgba(60,40,6,.6)", color: "#ffe9b8" }}>
      <span aria-hidden className="inline-block size-2 shrink-0 rounded-full" style={{ background: HELPER_COLOUR.answering }} />
      <span className="font-semibold">{NOT_PAIRED_WORDS}</span>
      <button type="button" data-agents-pair="" aria-pressed={c.pairing} onClick={() => (c.pairing ? stopPairing() : startPairing())} className="ml-auto inline-flex h-6 items-center rounded-md px-2 font-bold" style={{ background: "#fff", color: "#04121c" }}>{c.pairing ? "Hide" : "Pair"}</button>
    </p>
  );
}

/**
 * The panel, standing where the site panel stands (StudioPage mounts it in that place): the coordinator's column,
 * its edge to drag, and the board refitting to the right of it.
 */
/** 🕹 CONSOLE Part 2: the share of the C-Panel's height the Settings section takes, dragged by its top edge. */
const SETTINGS_SHARE_KEY = "polio:cpanel-settings-share";
function useSettingsShare(): [number, (v: number) => void] {
  const [share, setShare] = React.useState(0.5);
  React.useEffect(() => { try { const v = Number(localStorage.getItem(SETTINGS_SHARE_KEY)); if (v > 0.1 && v < 0.95) setShare(v); } catch { /* private window */ } }, []);
  return [share, (v) => { const c = Math.min(0.9, Math.max(0.15, v)); setShare(c); try { localStorage.setItem(SETTINGS_SHARE_KEY, String(c)); } catch { /* private window */ } }];
}

/**
 * 🕹 CONSOLE Part 2 (J, 28 Nov 2026: "I wanted the entirety of the non coordinator side panel to actually always live
 * in the coordinator as its probably gonna always be there, the panel should be the side panel thats sent away now and
 * allows the focus board side to center out"): the Builder's side panel (the Settings page, every group and section)
 * is a section of the C-Panel, under the coordinator, resized by its top edge and folded by its own key. Folded, one
 * Settings key brings it back.
 *
 * `desktop`: the seat a window of its own shows (`helper/desktop`). That window is known by its `TerminalTools` too: the
 * panel fills it, with no edge to drag and none of the strips and frames only a browser tab needs.
 */
export function AgentsLeftPanel({ settings, settingsOpen = false, onSettings, desktop }: { settings?: React.ReactNode; settingsOpen?: boolean; onSettings?: (open: boolean) => void; desktop?: string } = {}) {
  const hosted = React.useContext(TerminalTools) !== null, alone = hosted || !!desktop;
  const [width, setWidth] = useLeftWidth();
  const [share, setShare] = useSettingsShare();
  const left = useAgents((s) => s.left);
  const helper = useLive((s) => s.helper.state);
  const manager = useAgents((s) => s.manager);
  const compare = useAgents((s) => s.compare);
  const seat = desktop ?? left;
  const cols = useCoordinators(alone ? seat ?? "" : "");
  const col = cols.find((c) => c.id === seat) ?? currentOf(cols) ?? null;
  React.useEffect(() => dockShown(), []);
  /* 🪶 SLIM: the rows are an old copy while the Helper is off: dimmed, so they do not look live. */
  const now = useNow(5000);
  const stale = useLive((s) => s.helper.state === "off" && rowsStale(s.lanes.feed ? s.lanes.readAt : 0, now));
  const panel = React.useRef<HTMLElement>(null);
  const orbit = useOrbitState((s) => s.open);
  React.useEffect(() => { readOrbit(panel.current?.clientHeight ?? 0); }, []);
  /* 🕹 CONSOLE3 Part 5: the Settings key is in the coordinator's head and Settings opens in its body
     (`console/settingsKey.tsx`); this panel keeps its own Settings section and row only while no head draws the key. */
  useOfferSettings(!!settings, settingsOpen, onSettings, settings);
  const lineKey = useSettingsDoor((s) => s.keys > 0);
  return (
    <aside ref={panel} data-agents-left="" data-agents-orbit={orbit ? "open" : "shut"} data-agents-stale={stale ? "1" : "0"} data-coord={col?.id ?? ""} data-colour={col?.colours.outer ?? ""} aria-label={`Agents · ${col ? coordLabel(col) : "coordinator"}`}
      className="relative flex min-h-0 shrink-0 flex-col" style={{ width: alone ? "100%" : width, flex: alone ? "1 1 auto" : undefined, background: "transparent", containerType: "inline-size", containerName: "cpanel" }}>
      <style data-agents-slim="">{SLIM_CSS}</style>
      <PartLookPanel />
      {/* 🪐 SKY (J, 18 Nov, edit 1): no section of its own: the board's nebula (mounted once under this panel and the
          board, StudioPage) shows round the coordinator's ring. */}
      {alone ? null : <SideEdge width={width} onWidth={setWidth} min={LEFT_MIN} max={leftMax()} dflt={LEFT_DEFAULT} label="Agents panel width" />}
      {alone ? null : helper === "off" ? <StartHelper /> : <PairStrip />}
      {/* A big agent change kept a copy of the site first (`bridge.ts`): the way to compare, whatever the panel shows. */}
      {compare ? (
        <p data-agents-compare="" className="m-0 flex shrink-0 items-center justify-between gap-2 px-3 py-1 text-[11px]" style={{ color: "#d9d0ee", borderBottom: "1px solid rgba(255,255,255,.14)" }}>
          <span>“{compare.name}” was big, so a copy of the site before it was kept.</span>
          <a href={compare.href} target="_blank" rel="noopener" className="shrink-0 underline-offset-2 hover:underline">Compare before and after</a>
        </p>
      ) : null}
      {alone ? null : <HelperFrame />}
      <div className="relative flex min-h-0 flex-1 flex-col">
        {/* One manager at a time: while the whole screen shows, it is the one that draws. */}
        {manager ? null : <AgentsManager docked={col?.id ?? ""} twin={alone} />}
      </div>
      {settings && settingsOpen && !lineKey ? (
        <div data-cpanel-settings="" className="relative flex min-h-0 shrink-0 flex-col" style={{ height: `${Math.round(share * 100)}%` }}>
          <div data-cpanel-settings-grip="" title="Drag to share the panel between the coordinator and the settings" className="absolute inset-x-0 -top-1 z-10 h-2 cursor-ns-resize"
            onPointerDown={(e) => {
              e.preventDefault();
              const box = panel.current?.getBoundingClientRect(); if (!box) return;
              const move = (ev: PointerEvent) => setShare((box.bottom - ev.clientY) / box.height);
              const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
              window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
            }} />
          {settings}
        </div>
      ) : settings && !lineKey ? (
        <button type="button" data-cpanel-settings-open="" onClick={() => onSettings?.(true)} title="Open the settings: parts, look, motion, pages, site, draw"
          className="tactile mx-1 mb-1 flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-white/15 bg-black/45 px-2 text-[12px] font-semibold text-[#e9e2ff] hover:border-white/40">
          <SlidersHorizontal aria-hidden style={{ width: 14, height: 14 }} /> Settings
        </button>
      ) : null}
      {/* QUOTE B: select words in a chat's messages, Comment, type under the quote, Send. */}
      <QuoteComposer />
      <QuoteButton />
    </aside>
  );
}

/* ------------------------------------------------------------ Ask agents, and the host */

/** The five actions, by a part, where the wheel's tray asked for them. */
function AskChooser() {
  const ask = useAgents((s) => s.ask);
  const box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!ask) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) closeAsk(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") closeAsk(); };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", esc); };
  }, [ask]);
  if (!ask) return null;
  const x = Math.max(8, Math.min(ask.x, window.innerWidth - 220));
  const y = Math.max(8, Math.min(ask.y, window.innerHeight - 220));
  return createPortal(
    <div ref={box} data-agents-ask={ask.partId} role="menu" aria-label="Ask agents" style={{ left: x, top: y }} className="fixed z-[70] w-52 rounded-md border border-border bg-elevated p-1 text-fg shadow-lg">
      <div className="px-2 py-1 text-xs text-fg-muted">Ask agents</div>
      {PART_ACTIONS.map((a) => {
        const Icon = ACTION_ICONS[a];
        return (
          <button key={a} role="menuitem" data-agents-action={a} onClick={() => openDock(a, ask.partId)} className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs hover:bg-hover">
            <Icon className="size-3.5" /> {ACTION_WORDS[a]}
          </button>
        );
      })}
    </div>,
    document.body,
  );
}

/** Mounted once from the top bar; draws nothing there itself: the whole-screen manager and Ask agents' chooser. */
export function AgentsHost() {
  const open = useAgents((s) => s.open);
  const manager = useAgents((s) => s.manager);
  const [here, setHere] = React.useState(false);
  /* Builds' agents entry opens the Builder with `?start=agents` (`builds/start.ts`): the panel opens with it. */
  React.useEffect(() => { setHere(true); const leave = startLive(); if (startAsked("agents")) openDock(); return leave; }, []);
  if (!here) return null;
  return (
    <>
      {open && manager ? createPortal(<AgentsManager />, document.body) : null}
      {/* 📏 C120: the small sizes of the docked panel and its floating twin, once for both. */}
      <style data-cpanel-compact="">{COMPACT_CSS}</style>
      <AskChooser />
    </>
  );
}
