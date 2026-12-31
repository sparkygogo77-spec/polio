"use client";
/**
 * C-Panel Unified Coordinator Identity Header, Status-Line Box Layouts (A–D),
 * and iPhone-Style Coordinator Group Chat (Astra C96, Fable C97, Neon, Opus, Dot & J).
 * Plugs directly into the existing C-Panel (no new floating interfaces).
 */
import { InspoWikiCard } from "../inspo/InspoCard";
import * as React from "react";
import { createPortal } from "react-dom";
import { pollHelper, readSince, sinceStart } from "../since";
import { chooseIn, useSlides } from "@/features/hub/sandui/Questions";
import { requestRound } from "@/features/previews/rounds";
import { askRoundFor, wantRound } from "@/features/sandrounds/store";
import { AnswerBar, LINE_BOX, QuestionInChat, sendAnswer, useAnswerBox, useKeptDraft } from "./QuestionInChat";
import type { AskFill } from "../askRow";
import type { Slide } from "../manager";
import { questionCards, LaneStrip, badge } from "../cpages/Conversation";
import { useLive, usePrivate } from "../feed";
import { scrub } from "../privacy";
import { shown as drawable } from "@/core/lib/oldEmoji";
import { useTokenStore } from "../graph/useTokens";
import { useUsageFeed } from "./UsageStrip";
import { deskTitleOf } from "../cpages/agentchats/store";
import { displayChatTitle, hasLeadingIcon, secondaryCodeBadge, withSingleEmoji } from "../desktopTitle";
import { bubbleIcon, chatFinder, chatName, messageSender, recipientName, shownProfiles, type SenderName } from "./senderName";
import { sendGate, type KeptReply } from "./groupDraft";
import { FullReportDrawer } from "./FullReportDrawer";
import { TermWords } from "@/features/terms/TermText";
import { WordsKey } from "@/features/terms/WordsKey";
import { AtJBadge, AtJFilter, MentionText, OriginChips, UnifiedGroupDeck, atJRing, type FindIdea } from "./UnifiedGroupDeck";
import { laneLeads, type UnifiedPaneInput } from "./swarmStackModel";
import type { TokenCostInput } from "./tokenCostModel";
import { Button } from "@/core/ui";
import { VoicePromptButton } from "../park/VoicePromptButton";
import { CHAT_FONTS, FONT_ORDER, NOTE_PALETTES, useChatText, loadChatText, setChatText, type ChatFont } from "../panel/textPrefs";
import { HELPER_ORIGIN } from "../context";
import { openDoc } from "./files/DocOver";
import { docId, readWhole, useDocs } from "@/features/docs/store";
import {
  EFFORT_INFO, FEED_BOTTOM_PAD, HIGHLIGHT_CSS, HIGHLIGHT_EVENT, HIGHLIGHT_MS, MODEL_INFO, MODEL_KEYS, OPEN_PANEL_EVENT, SWATCHES,
  atBottom, boxRows, bubbleColorFor, bubbleStyle, buildThreads, clipWords, ideaWordsFor, isOriginRef, mentionsJ, originsOf, plainSummary, plainTitle, replyGoesTo, codeEntriesOf, detailLine, diffLines, docEntriesOf, effortOf, fullReportOf, highlightDetail,
  isShipped, loadBubbleColors, modelKeyOf, modelPills, normalizeMessages, normalizeProfiles, previewExplain, previewTargetOf, promptDetail, reportMeta, saveBubbleColor, threadReplyBody,
  type ChatMessage, type ChatProfile, type ColorMap, type Effort, type HighlightDetail, type ModelKey, type Thread,
} from "./groupChatModel";

export type LayoutKey = "pills" | "kanban" | "orbital" | "ticker";
// Include edits and profile changes even when the last message id stays the same.
export function usePollRows<T>() {
  const [rows, setRows] = React.useState<T[]>([]);
  const previous = React.useRef("[]");
  const accept = React.useCallback((next: T[]) => {
    const payload = JSON.stringify(next);
    if (payload === previous.current) return;
    previous.current = payload;
    setRows(next);
  }, []);
  return [rows, accept] as const;
}

export type CoordProfile = {
  id: string;
  seat: string;
  code: string;
  name: string;
  desktopTitle?: string;
  icon: string;
  colour: string;
  model: string;
  role: string;
  state: string;
  statusLine: string;
  questions: number;
};
export type GroupMessage = {
  id: string;
  at: string;
  fromId: string;
  to: string;
  replyTo: string | null;
  text: string;
  stats?: { status?: string; added?: number; removed?: number; files?: number; deleted?: number;
    images?: number; icons?: number; models?: number; effort?: string; workload?: string };
  refs: { kind: string; id: string; label: string }[];
  reactions: { by: string; emoji: string }[];
} & Pick<ChatMessage, "title" | "model" | "effort" | "task" | "tokens" | "summary" | "thumb" | "images" | "target" | "code" | "doc" | "fullReport" | "originRequest" | "ideaRef">;

export function formatStatusLine(text: string) {
  const line = text
    .replace(/"[A-Za-z]:[\\/][^"\n]*"/g, " ")
    .replace(/(?:[A-Za-z]:[\\/]|\b(?:src|helper|tests|handovers|agents|docs|public|scripts)[\\/]|\/(?:Users|home|tmp)\/)[^\s,;]*/g, " ")
    .replace(/\b(?:(?:in|at|from|on|with)\s+)?commit\s+[0-9a-f]{7,40}\b/gi, " ")
    .replace(/\b[0-9a-f]{10,40}\b/gi, " ")
    .replace(/\b(?:neon:|lane\s+)?(?!UI\b|API\b|UX\b|CSS\b|HTML\b|ADS\b|FPS\b|GLB\b|MCP\b|C\d{2,3}\b)[A-Z][A-Z0-9_-]{3,}\b/g, " ")
    .replace(/[\x60*]|[([]\s*[\])]/g, "")
    .replace(/\s+/g, " ").replace(/^[\s:·|,;–—-]+|[\s:·|,;–—-]+$/g, "")
    .replace(/\s+(?:in|at|from|to|on|with)?\s*([.!?]|$)/gi, "$1")
    .split(/(?<=[.!?])\s+|[;|]\s+/)[0]?.trim() || "Status updated";
  return line.length > 140 ? line.slice(0, 137).replace(/\s+\S*$/, "") + "…" : line;
}

export function StatusLineBadges({ stats = {}, text = "" }: { stats?: GroupMessage["stats"]; text?: string }) {
  const status = stats.status || text;
  const [label, tone] = /\b(blocked|failed|error)\b/i.test(status) ? ["Blocked", "text-down"]
    : /\b(review|waiting|pending)\b/i.test(status) ? ["Review", "text-amber-400"]
    : /\b(live|done|merged|shipped|complete[d]?)\b/i.test(status) ? ["Live", "text-up"]
    : ["Working", "text-blue-400"];
  const chips = [
    ["added", "+", "text-up"], ["removed", "-", "text-down"], ["files", "📄 ", "text-blue-400"],
    ["deleted", "🗑️ ", "text-down"], ["images", "🖼️ ", "text-purple-400"],
    ["icons", "✨ ", "text-amber-400"], ["models", "🧊 ", "text-cyan-400"],
  ] as const;
  const pill = "rounded-full border border-current/25 bg-current/5 px-1.5 py-px ";
  return <div className="mb-1 flex flex-wrap gap-1 text-plain font-semibold tabular-nums">
    <span className={pill + tone}>● {label}</span>
    {chips.map(([key, symbol, color]) => {
      const n = stats[key];
      return n && n > 0 ? <span key={key} title={key} className={pill + color}>{symbol}{n}</span> : null;
    })}
  </div>;
}

export const FontPicker=React.memo(function FontPicker() {
  const font = useChatText(s=>s.font);
  React.useEffect(loadChatText, []);
  return <label className="inline-flex items-center gap-1 text-plain">
    <select aria-label="Group Chat font and palette" className="rounded bg-panel text-fg" value={font}
      onChange={e=>setChatText({font:e.target.value as ChatFont})}>
      {FONT_ORDER.map(f=><option key={f} value={f}>{CHAT_FONTS[f].label}</option>)}
    </select>
    <span className="grid grid-cols-5 gap-px" aria-hidden>{NOTE_PALETTES[font].map(color=><i key={color} className="size-1.5 rounded-full" style={{background:color}}/>)}</span>
  </label>;
});

export function noteStyle(text: string, fallback: number, font: ChatFont = "round") {
  const accents = NOTE_PALETTES[font];
  const number = Number(/^\s*N(\d+)\b/i.exec(text)?.[1]) || fallback;
  const color = accents[(number - 1) % accents.length]!;
  return { label: "N" + number, color, background: color + "16" };
}

export function groupNotes(messages: {id:string; fromId?:string; text:string}[], font: ChatFont = "round") {
  const notes = new Map<string, ReturnType<typeof noteStyle>>();
  for (const m of messages) {
    if (m.fromId === "j") notes.set(m.id, noteStyle(m.text, notes.size + 1, font));
  }
  return notes;
}

export type Profile = Pick<CoordProfile, "id" | "name" | "desktopTitle" | "statusLine"> & {
  state?: string; startedAt?: string | number; since?: string | number;
};
const triggerKey = "polio.groupchat.statusTriggers.v1";
const labels = {think:"Thinking", read:"Reading", edit:"Editing", test:"Tests", done:"Finished / Errors"};
export type Trigger = keyof typeof labels;
export const triggers = Object.keys(labels) as Trigger[];
type Event = {kind?:string; what?:string; text?:string; words?:string};
function category(step: Event): Trigger {
  const kind = step.kind?.toLowerCase() ?? "";
  if (triggers.includes(kind as Trigger)) return kind as Trigger;
  const words = [kind, step.what, step.text, step.words].join(" ");
  if (/\b(error|failed|failure|done|finished|completed|passed|exit code)\b/i.test(words)) return "done";
  if (/\b(tests?|testing|typecheck(?:ing)?|tsc|vitest|jest|pytest|build|lint)\b/i.test(words)) return "test";
  if (/\b(edit(?:ing|ed)?|write|writing|wrote|apply_patch|patch|changing|notebookedit|set-content)\b/i.test(words)) return "edit";
  if (/\b(read(?:ing)?|inspect(?:ing)?|search(?:ing)?|grep|rg|glob|cat|get-content|ls|looking)\b/i.test(words)) return "read";
  return "think";
}

export function filterStatusEvents<T extends Event>(steps: readonly T[], enabled: readonly Trigger[] | ReadonlySet<Trigger>) {
  const active = new Set(enabled);
  return steps.filter(step=>active.has(category(step)));
}

// Measure the panel itself, including when docked inside a much larger window.
export function useChatHeader(constrained = true) {
  const ref = React.useRef<HTMLElement>(null);
  const [compact, setCompact] = React.useState(true);
  const [drawer, setDrawer] = React.useState<"options" | "live" | null>(null);
  React.useEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    const short = window.matchMedia("(max-height: 520px)");
    const measure = () => setCompact(short.matches || panel.clientWidth <= 480 ||
      (constrained && panel.clientHeight <= 520));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    short.addEventListener("change", measure);
    return () => { observer.disconnect(); short.removeEventListener("change", measure); };
  }, [constrained]);
  const toggle = (key: "options" | "live", label: string) => compact && (
    <Button size="xs" className="shrink-0" aria-expanded={drawer === key}
      onClick={() => setDrawer(current => current === key ? null : key)}>{label}</Button>
  );
  return { ref, compact, toggle, options: !compact || drawer === "options", live: !compact || drawer === "live" };
}

// usePollRows retains the array reference until a snapshot changes. React.memo
// can compare that reference without serializing the profiles on every keystroke.
export const LiveDock=React.memo(function LiveDock({profiles = []}: {profiles?: Profile[]}) {
  const [enabled, setEnabled] = React.useState(triggers);
  React.useEffect(()=>{
    try {
      const saved = JSON.parse(localStorage.getItem(triggerKey) ?? "null");
      if (Array.isArray(saved)) setEnabled(triggers.filter(t=>saved.includes(t)));
    } catch { /* defaults */ }
  }, []);
  function toggle(t:Trigger) {
    const next = enabled.includes(t) ? enabled.filter(x=>x!==t) : [...enabled,t];
    setEnabled(next);
    try { localStorage.setItem(triggerKey,JSON.stringify(next)); } catch { /* session only */ }
  }
  return <div data-live-thinking="" className="min-w-0 shrink-0 text-plain">
    <details>
      <summary className="cursor-pointer text-fg-muted">Status Triggers · {enabled.length}/5</summary>
      <div className="flex flex-wrap gap-1 py-1">{triggers.map(t=>
        <Button key={t} size="xs" aria-pressed={enabled.includes(t)} variant={enabled.includes(t)?"primary":"outline"} onClick={()=>toggle(t)}>{labels[t]}</Button>
      )}</div>
    </details>
      <LaneStrip profiles={profiles} enabled={enabled}/>
  </div>;
});

export function StreamQuestions({ onFill, filled }: { onFill?: (s: Slide, fill: AskFill) => void; filled?: AskFill | null }) {
  const { slides } = useSlides();
  const feed = useLive(s => s.lanes.feed);
  const tokens = useTokenStore(s => s.byId);
  const [notice, say] = React.useState("");
  const cards = React.useMemo(() => feed ? questionCards(feed, slides, tokens) : [], [feed, slides, tokens]);
  async function show(at: number, key: string | null) {
    const card = cards[at];
    if (!card) return;
    say("");
    const option = card.options.find(o => o.key === key) ?? card.model;
    if (option?.glb) {
      const { openAllTakes, optionsOf } = await import("../RoundSwap");
      const error = openAllTakes(optionsOf(card.s).filter(o => o.key === option.key));
      if (error) return say(error);
      askRoundFor(card.s.id, option.key);
    } else if (card.picture || card.s.kind === "round") {
      wantRound([]);
      askRoundFor(card.s.id, key ?? "");
      requestRound("rounds");
    }
  }
  return <>
    <QuestionInChat slides={cards.map(c => c.s)} openAt={null} tone="var(--accent)" inLine
      onShow={show} onChoose={chooseIn} onTweak={() => {}} onDone={() => {}} onFill={onFill} filled={filled} />
    {notice && <small role="status">{notice}</small>}
  </>;
}

/* ============================================================ 💬 CPANELCHAT v2 (J, 21 Dec 2026)
 * Model-coloured bubbles J can recolour, an effort badge in each bubble's corner, prompt/return details, shipped-work
 * thumbnails that take him to the updated area and trace its edge, Code and Doc tabs per message, and reply threads.
 * Rules live in groupChatModel.ts (node-tested); this is the drawing. */

const ls = () => { try { return typeof window === "undefined" ? null : window.localStorage; } catch { return null; } };

/** Listens for `polio:highlight-target`: finds the updated area (retrying while its panel opens), scrolls to it and runs
 * the edge-trace pulse for HIGHLIGHT_MS. Mounted by the C-Panel; a second copy skips events the first already took. */
export function useHighlightListener() {
  React.useEffect(() => {
    if (!document.getElementById("polio-highlight-css")) {
      const s = document.createElement("style");
      s.id = "polio-highlight-css"; s.textContent = HIGHLIGHT_CSS;
      document.head.appendChild(s);
    }
    const timers = new Set<number>();
    const on = (e: globalThis.Event) => {
      const d = (e as CustomEvent<HighlightDetail>).detail;
      if (!d || d.handled) return;
      d.handled = true;
      let tries = 0;
      const seek = () => {
        const el = Array.from(document.querySelectorAll<HTMLElement>(d.selector)).find((x) => x.offsetWidth > 0 && x.offsetHeight > 0);
        if (!el) { if (tries++ < 12) timers.add(window.setTimeout(seek, 120)); return; }
        el.scrollIntoView({ block: "nearest", behavior: "smooth" });
        el.removeAttribute("data-highlight-pulse");
        void el.offsetWidth; // restart the animation
        el.setAttribute("data-highlight-pulse", d.panel);
        timers.add(window.setTimeout(() => el.removeAttribute("data-highlight-pulse"), d.ms || HIGHLIGHT_MS));
      };
      timers.add(window.setTimeout(seek, 60));
    };
    window.addEventListener(HIGHLIGHT_EVENT, on);
    return () => { window.removeEventListener(HIGHLIGHT_EVENT, on); timers.forEach((t) => window.clearTimeout(t)); };
  }, []);
}

/** Opens the panel the finished work lives in, then asks for the edge trace round the updated area. */
export function openShipped(m: GroupMessage) {
  const d = highlightDetail(m);
  if (d.panel === "sandbox") requestRound("rounds");
  window.dispatchEvent(new CustomEvent(OPEN_PANEL_EVENT, { detail: { panel: d.panel, from: m.id } }));
  window.dispatchEvent(new CustomEvent<HighlightDetail>(HIGHLIGHT_EVENT, { detail: d }));
  return d;
}

function EffortBadge({ effort }: { effort: Effort | null }) {
  if (!effort) return null;
  const e = EFFORT_INFO[effort];
  return <span data-effort-badge={effort} title={e.words} aria-label={e.words}
    style={{ position: "absolute", top: -7, right: 8, display: "inline-flex", alignItems: "center", gap: 3, padding: "0 5px", height: 14, borderRadius: 99,
      fontSize: 9, fontWeight: 900, letterSpacing: ".03em", textTransform: "uppercase", color: e.color, background: "#0b1020", border: `1px solid ${e.color}88` }}>
    <span aria-hidden style={{ display: "inline-flex", gap: 1, alignItems: "flex-end" }}>
      {[1, 2, 3, 4].map((n) => <i key={n} style={{ width: 2, height: 3 + n * 1.5, borderRadius: 1, background: n <= e.bars ? e.color : "#ffffff26" }} />)}
    </span>{e.label}
  </span>;
}

function ColorSwapper({ colors, onPick }: { colors: ColorMap; onPick: (k: ModelKey, c: string | null) => void }) {
  /* On the page itself, not in the options row: that row scrolls when the panel is small and cut the list off under Neon. */
  const key = React.useRef<HTMLButtonElement>(null), menu = React.useRef<HTMLDivElement>(null);
  const [at, setAt] = React.useState<React.CSSProperties | null>(null);
  const place = React.useCallback(() => {
    const r = key.current?.getBoundingClientRect();
    if (!r || !r.width) return setAt(null);
    const W = Math.min(236, window.innerWidth - 16), under = window.innerHeight - r.bottom - 12, over = r.top - 12, up = under < 300 && over > under;
    setAt({ width: W, left: Math.max(8, Math.min(r.right - W, window.innerWidth - W - 8)), maxHeight: Math.min(440, Math.max(120, up ? over : under)), ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) });
  }, []);
  const open = !!at;
  React.useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { const t = e.target as Node; if (!menu.current?.contains(t) && !key.current?.contains(t)) setAt(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setAt(null); key.current?.focus(); } };
    const moved = (e: globalThis.Event) => { if (!menu.current?.contains(e.target as Node)) place(); };
    window.addEventListener("pointerdown", off, true); window.addEventListener("keydown", esc, true);
    window.addEventListener("resize", place); window.addEventListener("scroll", moved, true);
    return () => { window.removeEventListener("pointerdown", off, true); window.removeEventListener("keydown", esc, true); window.removeEventListener("resize", place); window.removeEventListener("scroll", moved, true); };
  }, [open, place]);
  return <span data-color-swapper="" style={{ flex: "none" }}>
    <button ref={key} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => (open ? setAt(null) : place())} style={{ cursor: "pointer", background: "transparent", padding: "2px 7px", borderRadius: 7, fontSize: 10.5, fontWeight: 800, whiteSpace: "nowrap", border: "1px solid rgba(255,255,255,.16)", color: "#cbd5e1" }}>🎨 Colors</button>
    {at ? createPortal(<div ref={menu} data-color-menu="" role="dialog" aria-label="Bubble colours" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()} style={{ ...at, position: "fixed", zIndex: 2650, boxSizing: "border-box", overflowY: "auto", overscrollBehavior: "contain", fontFamily: "Inter, system-ui, sans-serif", padding: 8, borderRadius: 10, background: "#0b1222", border: "1px solid rgba(255,255,255,.18)", boxShadow: "0 12px 30px #000a", display: "grid", gap: 6 }}>
      {MODEL_KEYS.filter((k) => k !== "other").map((k) => {
        const cur = bubbleColorFor(k, colors);
        return <div key={k} data-color-row={k} style={{ display: "grid", gap: 3 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10.5, fontWeight: 800, color: cur }}>
            {MODEL_INFO[k].icon} {MODEL_INFO[k].name}
            <input type="color" aria-label={`${MODEL_INFO[k].name} bubble colour`} value={cur} onChange={(e) => onPick(k, e.target.value)} style={{ marginLeft: "auto", width: 22, height: 16, padding: 0, border: 0, background: "none" }} />
            {colors[k] ? <button type="button" title="Back to default" onClick={() => onPick(k, null)} style={{ fontSize: 10, color: "#94a3b8", background: "none", border: 0, cursor: "pointer" }}>↺</button> : null}
          </div>
          <div style={{ display: "flex", gap: 3 }}>{SWATCHES.map((s) =>
            <button key={s} type="button" aria-label={`Use ${s} for ${MODEL_INFO[k].name}`} onClick={() => onPick(k, s)}
              style={{ width: 14, height: 14, borderRadius: 4, background: s, cursor: "pointer", border: s === cur ? "2px solid #fff" : "1px solid #0006" }} />)}</div>
        </div>;
      })}
    </div>, document.body) : null}
  </span>;
}

function ShippedThumb({ m, byId, onOpen }: { m: GroupMessage; byId: Map<string, ChatProfile>; onOpen: (m: GroupMessage) => void }) {
  const [hover, setHover] = React.useState(false);
  const x = previewExplain(m, byId), t = previewTargetOf(m);
  return <div data-shipped-thumb={t.panel} style={{ position: "relative", marginTop: 6 }} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)}>
    <button type="button" onClick={() => onOpen(m)} title={`Open ${t.label} and show what changed`}
      style={{ display: "flex", alignItems: "center", gap: 7, width: "100%", maxWidth: "min(260px, 100%)", padding: 5, borderRadius: 9, cursor: "pointer", textAlign: "left", color: "#eef2ff", background: "rgba(52,227,162,.08)", border: "1px solid rgba(52,227,162,.45)" }}>
      {m.thumb ? <img src={m.thumb} alt="" style={{ width: 44, height: 30, objectFit: "cover", borderRadius: 5 }} />
        : <span aria-hidden style={{ display: "grid", placeItems: "center", width: 44, height: 30, borderRadius: 5, fontSize: 16, background: "linear-gradient(135deg,#123,#1d3b35)" }}>{t.icon}</span>}
      <span style={{ minWidth: 0, display: "grid" }}>
        <b style={{ fontSize: 10.5, color: "#34e3a2" }}>✓ Shipped · {t.label}</b>
        <span style={{ fontSize: 10.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.title}</span>
      </span>
      <span aria-hidden style={{ marginLeft: "auto", fontSize: 11, color: "#7dd3fc" }}>↗</span>
    </button>
    {hover && <div role="tooltip" data-shipped-explain="" style={{ position: "absolute", left: 0, top: "calc(100% + 4px)", zIndex: 30, width: "min(320px, 100%)", maxHeight: "35dvh", overflowY: "auto", overflowWrap: "anywhere", padding: 9, borderRadius: 10, background: "#0b1222f2", border: "1px solid rgba(125,211,252,.4)", boxShadow: "0 12px 28px #000b", fontSize: 11, lineHeight: 1.45, display: "grid", gap: 3 }}>
      <b style={{ color: "#7dd3fc" }}>{x.title}</b>
      <span>{x.what}</span>
      <span style={{ color: "#9aa3b8" }}>{x.where} · by {x.who}</span>
      <span style={{ color: "#9aa3b8" }}>{x.counts}</span>
      {x.files.length ? <span style={{ fontFamily: MONO_FONT, fontSize: 10, color: "#c4b5fd" }}>{x.files.join(" · ")}</span> : null}
      <span style={{ color: "#34e3a2" }}>Click to open it and trace what changed.</span>
    </div>}
  </div>;
}

const MONO_FONT = "ui-monospace, Menlo, Consolas, monospace";
const DIFF_INK = { add: "#4ee08a", del: "#ff6b6b", hunk: "#7dd3fc", file: "#c4b5fd", same: "#cbd5e1" } as const;
const splitFile = (p: string) => { const i = p.lastIndexOf("/"); return i < 0 ? { file: p, folder: "" } : { file: p.slice(i + 1), folder: p.slice(0, i) }; };

function FileText({ doc, first = "" }: { doc: { file: string; folder: string }; first?: string }) {
  const id = docId(doc);
  const whole = useDocs((s) => s.whole[id]);
  const [asked, setAsked] = React.useState(false);
  React.useEffect(() => { void readWhole(doc).finally(() => setAsked(true)); }, [doc.file, doc.folder]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = whole ?? first;
  return <pre data-doc-view="" style={{ margin: 0, maxHeight: 240, overflow: "auto", padding: "5px 7px", whiteSpace: "pre-wrap", fontFamily: MONO_FONT, fontSize: 10, lineHeight: 1.45, color: "#dbe4f5" }}>
    {text || (asked ? "The Helper could not read this file (it may be outside the shared folders)." : "Reading…")}
  </pre>;
}

function CodeTab({ m }: { m: GroupMessage }) {
  const entries = codeEntriesOf(m);
  const [open, setOpen] = React.useState<string | null>(entries.find((e) => e.diff)?.file ?? null);
  if (!entries.length) return <div data-code-tab="" style={{ fontSize: 10.5, color: "#9aa3b8", marginTop: 5 }}>No code changes were attached to this message.</div>;
  return <div data-code-tab="" style={{ display: "grid", gap: 3, marginTop: 5 }}>
    {entries.map((c) => {
      const isOpen = open === c.file, d = splitFile(c.file);
      return <div key={c.file} style={{ borderRadius: 7, background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.1)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "3px 6px", fontSize: 10.5 }}>
          <button type="button" onClick={() => setOpen(isOpen ? null : c.file)} style={{ background: "none", border: 0, color: "#e2e8f0", cursor: "pointer", fontFamily: MONO_FONT, fontSize: 10.5, textAlign: "left", minWidth: 0, overflowWrap: "anywhere" }}>
            {isOpen ? "▾" : "▸"} {c.file}
          </button>
          <span style={{ marginLeft: "auto", fontWeight: 800, color: DIFF_INK.add }}>{c.added ? "+" + c.added : ""}</span>
          <span style={{ fontWeight: 800, color: DIFF_INK.del }}>{c.removed ? "−" + c.removed : ""}</span>
          <button type="button" title="Open the whole file in the document viewer" onClick={() => openDoc(d, c.diff ?? "")} style={{ background: "none", border: 0, color: "#7dd3fc", cursor: "pointer", fontSize: 10 }}>Open</button>
        </div>
        {isOpen && (c.diff
          ? <pre style={{ margin: 0, maxHeight: 220, overflow: "auto", padding: "4px 6px", fontFamily: MONO_FONT, fontSize: 10, lineHeight: 1.4 }}>
              {diffLines(c.diff).map((l, i) => <div key={i} style={{ color: DIFF_INK[l.kind], background: l.kind === "add" ? "#4ee08a14" : l.kind === "del" ? "#ff6b6b14" : undefined }}>{l.line || " "}</div>)}
            </pre>
          : <FileText doc={d} />)}
      </div>;
    })}
  </div>;
}

function DocTab({ m }: { m: GroupMessage }) {
  const docs = docEntriesOf(m);
  if (!docs.length) return <div data-doc-tab="" style={{ fontSize: 10.5, color: "#9aa3b8", marginTop: 5 }}>
    No document was attached. <button type="button" onClick={() => openDoc({ file: `message-${m.id}.md`, folder: "" }, m.text)} style={{ background: "none", border: 0, color: "#7dd3fc", cursor: "pointer", fontSize: 10.5 }}>Open this message as a document</button>
  </div>;
  return <div data-doc-tab="" style={{ display: "grid", gap: 4, marginTop: 5 }}>
    {docs.map((d) => <div key={d.folder + "/" + d.file} style={{ borderRadius: 7, background: "#fbfaf60d", border: "1px solid rgba(255,255,255,.12)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "3px 6px", fontSize: 10.5 }}>
        <span>📄 {d.title || d.file}</span>
        <span style={{ color: "#64748b", fontFamily: MONO_FONT, fontSize: 9.5, overflowWrap: "anywhere" }}>{d.folder}</span>
        <button type="button" data-doc-edit="" onClick={() => openDoc({ file: d.file, folder: d.folder }, d.text ?? "")} style={{ marginLeft: "auto", background: "none", border: 0, color: "#7dd3fc", cursor: "pointer", fontSize: 10.5, fontWeight: 800 }}>✎ Edit</button>
      </div>
      <FileText doc={{ file: d.file, folder: d.folder }} first={d.text ?? ""} />
    </div>)}
  </div>;
}

type Tab = "code" | "doc" | null;
type BubbleProps = {
  m: GroupMessage; byId: Map<string, CoordProfile>; colors: ColorMap; notes: Map<string, ReturnType<typeof noteStyle>>;
  messages: GroupMessage[]; whoOf: (m: GroupMessage) => SenderName; depth: number; onReply: (m: GroupMessage) => void; onReact: (m: GroupMessage) => void;
  onOpenRef?: (ref: { kind: string; id: string; label: string }) => void; onZoom?: (item: { src: string; title: string; subtitle: string }) => void;
  findIdea?: FindIdea; thread?: Thread<GroupMessage>; threadOpen?: boolean; onThread?: () => void;
};
function messageImagesOf(m: Pick<GroupMessage, "thumb" | "images">): string[] {
  const list = Array.isArray(m.images) ? m.images.filter((x): x is string => typeof x === "string" && x.length > 0) : [];
  if (!list.length && m.thumb) list.push(m.thumb);
  return list;
}
function Bubble({ m, byId, colors, notes, messages, whoOf, depth, onReply, onReact, onOpenRef, findIdea, onZoom, thread, threadOpen, onThread }: BubbleProps) {
  const [tab, setTab] = React.useState<Tab>(null);
  const note = notes.get(m.id);
  const isJ = m.fromId === "j";
  const sender = byId.get(m.fromId);
  const key = modelKeyOf(m, sender);
  const color = bubbleColorFor(key, colors);
  const look = bubbleStyle(color);
  const effort = effortOf(m);
  const detail = promptDetail(m, byId);
  const quoted = depth === 0 && m.replyTo ? messages.find((x) => x.id === m.replyTo) : null;
  const forJ = mentionsJ(m), said = plainSummary(m.text);
  /* The return line only when it adds something: it used to say the bubble's own sentence again. */
  const back = !isJ && detail.direction === "return" && m.summary ? plainSummary(m.summary) : "";
  const origins = React.useMemo(() => originsOf(m, new Map(messages.map((x) => [x.id, x]))), [m, messages]);
  const refs = m.refs?.filter((r) => !isOriginRef(r)) ?? [];
  /* "Opus · Opus 5.6" is one name said twice, unless sender carries an exact Desktop title. */
  const model = m.model || sender?.model || "";
  const desktop = sender?.desktopTitle?.trim() || "";
  const who = whoOf(m), name = who.name;
  const named = !desktop && model.toLowerCase().includes(name.toLowerCase());
  const bubbleLabel = named ? model : plainTitle(name);
  const senderBadge = withSingleEmoji(bubbleIcon(sender?.icon, who.icon, MODEL_INFO[key].icon), bubbleLabel);
  const line = detailLine(detail), did = line.startsWith(detail.fromLabel) ? line.slice(detail.fromLabel.length).replace(/^[\s·]+/, "") : line;
  const codes = codeEntriesOf(m).length, docs = docEntriesOf(m).length;
  const tabBtn = (t: Exclude<Tab, null>, label: string, n: number) => <button type="button" data-msg-tab={t} aria-pressed={tab === t} onClick={() => setTab(tab === t ? null : t)}
    style={{ fontSize: 10, padding: "1px 6px", borderRadius: 6, cursor: "pointer", border: `1px solid ${tab === t ? color : "rgba(255,255,255,.14)"}`, background: tab === t ? color + "26" : "transparent", color: tab === t ? color : "#8c96ad" }}>
    {label}{n ? " · " + n : ""}</button>;
  return <div data-gc-message={m.id} data-gc-model={key} style={{ overflowWrap: "anywhere", flexShrink: 0, display: "flex", flexDirection: "column", alignItems: isJ ? "flex-end" : "flex-start", gap: 2 }}>
    <div style={{ fontSize: 10, color: "#9aa3b8", padding: "0 6px", maxWidth: "92%", overflowWrap: "anywhere" }}>
      {note ? <b style={{ color: note.color }}>{note.label} · You</b>
        : <b title={bubbleLabel} style={{ color, display: "inline-block", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", verticalAlign: "bottom" }}>{senderBadge}</b>}
      {forJ ? <>{" "}<AtJBadge /></> : null}
      {!isJ && model && !named ? <span style={{ color: "#64748b" }}> · {model}</span> : null}
      {" · "}<span data-gc-detail={detail.direction} title={detail.task && !line.includes(detail.task) ? `${line} · ${detail.task}` : line}>{did}</span>
      {" · "}{new Date(m.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
    </div>
    {quoted ? <div style={{ maxWidth: "82%", fontSize: 10.5, color: "#9aa3b8", padding: "3px 8px", borderLeft: `2px solid ${bubbleColorFor(modelKeyOf(quoted, byId.get(quoted.fromId)), colors)}`, background: "rgba(255,255,255,.04)", borderRadius: 6 }}>
      Replying to {plainTitle(whoOf(quoted).name)}: {clipWords(quoted.fromId === "j" ? quoted.text : plainSummary(quoted.text), 75)}
    </div> : null}
    <div data-gc-bubble={key} data-for-j={forJ ? "" : undefined} style={{ ...atJRing(forJ), position: "relative", maxWidth: "88%", padding: "8px 11px", borderRadius: isJ ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
      background: note ? note.background : look.background, border: note ? "1px solid " + note.color : look.border, borderLeft: isJ ? undefined : `3px solid ${look.stripe}`, lineHeight: 1.4 }}>
      <EffortBadge effort={effort} />
      {isJ ? <div>{m.text}</div> : <>
        <StatusLineBadges stats={m.stats} text={m.text} />
        <div><TermWords text={said}>{(mark) => <MentionText text={said} mark={mark} />}</TermWords></div>
        {back && back !== said ? <div data-gc-return="" style={{ marginTop: 4, fontSize: 10.5, color: "#cbd5e1", borderTop: "1px dashed rgba(255,255,255,.14)", paddingTop: 3 }}>↩ <MentionText text={back} /></div> : null}
      </>}
      {origins.length ? <div style={{ marginTop: 5 }}><OriginChips origins={origins} onOpenRef={onOpenRef} findIdea={findIdea} /></div> : null}
      <FullReportDrawer text={fullReportOf(m)} meta={reportMeta(m, sender)} />
      {refs.length ? <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 5 }}>
        {refs.map((r, idx) => <InspoWikiCard key={idx} modelId={r.label + " " + r.id}><button type="button" onClick={() => onOpenRef?.(r)}
          style={{ padding: "1px 6px", borderRadius: 6, fontSize: 10, fontWeight: 700, cursor: "pointer", background: "rgba(0,0,0,.32)", color: "#8ec5ff", border: "1px solid rgba(142,197,255,.35)" }}>
          {r.kind}: {r.label}</button></InspoWikiCard>)}
      </div> : null}
      {(() => {
        const imgs = messageImagesOf(m);
        if (!imgs.length) return null;
        return <div data-gc-images="" style={{ display: "grid", gridTemplateColumns: imgs.length > 1 ? "repeat(2, minmax(0, 1fr))" : "1fr", gap: 5, marginTop: 6 }}>
          {imgs.map((src, i) => <button key={src + i} type="button" onClick={() => onZoom?.({ src, title: (m.summary && plainSummary(m.summary)) || m.model || m.fromId, subtitle: `${m.model || sender?.name || m.fromId}${effort ? " · " + effort : ""}${m.tokens ? " · " + m.tokens.toLocaleString() + " tok" : ""}` })}
            style={{ padding: 0, border: "1px solid rgba(255,255,255,.18)", borderRadius: 8, overflow: "hidden", background: "#05070d", cursor: "zoom-in" }}>
            <img src={src} alt={m.summary || "Lane render"} loading="lazy" style={{ display: "block", width: "100%", maxHeight: 190, objectFit: "cover" }} />
          </button>)}
        </div>;
      })()}
      {isShipped(m) ? <ShippedThumb m={m} byId={byId} onOpen={openShipped} /> : null}
      {tab === "code" ? <CodeTab m={m} /> : tab === "doc" ? <DocTab m={m} /> : null}
    </div>
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4, padding: "0 6px" }}>
      {m.reactions?.map((r, i) => <span key={i} style={{ fontSize: 10, padding: "1px 5px", borderRadius: 99, background: "rgba(255,255,255,.08)" }}>{r.emoji} {r.by}</span>)}
      {!isJ && tabBtn("code", "⟨/⟩ Code", codes)}
      {tabBtn("doc", "📄 Doc", docs)}
      {thread && onThread ? <button type="button" data-thread-toggle={m.id} aria-expanded={!!threadOpen} onClick={onThread}
        style={{ fontSize: 10, color: thread.replies.length ? color : "#8c96ad", background: "none", border: 0, cursor: "pointer", fontWeight: thread.replies.length ? 800 : 400 }}>
        💬 {thread.replies.length ? `Thread · ${thread.replies.length}${thread.backAndForth ? " ⇄" : ""}` : "Start thread"}</button> : null}
      <button type="button" onClick={() => onReply(m)} style={{ fontSize: 10, color: "#8c96ad", background: "none", border: 0, cursor: "pointer" }}>↩ Reply</button>
      <button type="button" onClick={() => onReact(m)} style={{ fontSize: 10, color: "#8c96ad", background: "none", border: 0, cursor: "pointer" }}>✅</button>
    </div>
  </div>;
}

function ThreadComposer({ root, parentId, coords, onPost }: { root: GroupMessage; parentId: string; coords: CoordProfile[]; onPost: (body: Record<string, unknown>) => Promise<boolean> }) {
  const [text, setText] = React.useState("");
  const [as, setAs] = React.useState("j");
  const [gate] = React.useState(sendGate);
  const busy = React.useSyncExternalStore(gate.subscribe, gate.busy, () => false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    /* Words typed while it goes out stay. */
    await gate.run(async () => { if (await onPost(threadReplyBody(root, parentId, text, as))) setText((now) => (now === text ? "" : now)); });
  }
  return <form data-thread-composer={root.id} onSubmit={submit} style={{ display: "flex", gap: 4, alignItems: "center", marginTop: 2 }}>
    <select aria-label="Who answers next in this thread" value={as} onChange={(e) => setAs(e.target.value)}
      style={{ minWidth: 0, maxWidth: 110, fontSize: 10.5, borderRadius: 6, background: "#0b1222", color: "#e2e8f0", border: "1px solid rgba(255,255,255,.16)" }}>
      <option value="j">You</option>
      {coords.filter((c) => c.id !== "j").map((c) => <option key={c.id} value={c.id}>Hand to {c.desktopTitle || c.name}</option>)}
    </select>
    <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="Reply in thread…"
      style={{ flex: 1, minWidth: 0, padding: "4px 9px", borderRadius: 999, border: "1px solid rgba(255,255,255,.18)", background: "rgba(0,0,0,.35)", color: "#fff", fontSize: 11 }} />
    <button type="submit" disabled={busy || !text.trim()} style={{ padding: "4px 9px", borderRadius: 999, border: 0, background: "#2563eb", color: "#fff", fontWeight: 800, fontSize: 10.5, cursor: "pointer", opacity: busy || !text.trim() ? 0.6 : 1 }}>Send</button>
  </form>;
}

/** J's words behind a note's id, from the Helper's ledger of every note he sent. Asked only when he presses the chip. */
const findIdea: FindIdea = async (id) => {
  const r = await fetch(`${HELPER_ORIGIN}/lanes/ideas?limit=1000`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error("ideas " + r.status);
  return ideaWordsFor(id, ((await r.json()) as { ideas?: unknown } | null)?.ideas);
};

/* One for the page, not per opening: a message still going out when the panel is shut and opened again is not sent twice. */
let made: ReturnType<typeof sendGate> | null = null;
const boxGate = () => (made ??= sendGate());
const watchBox = (f: () => void) => boxGate().subscribe(f), boxBusy = () => boxGate().busy();

export const CoordGroupChat=React.memo(function CoordGroupChat({ onOpenRef, fill = false }: { onOpenRef?: (ref: { kind: string; id: string; label: string }) => void; fill?: boolean }) {
  const header = useChatHeader(fill);
  const [readCoords, setCoords] = usePollRows<CoordProfile>();
  const [messages, setMessages] = usePollRows<GroupMessage>();
  const [layout, setLayout] = React.useState<LayoutKey>("pills");
  const [target, setTarget] = React.useState<string>("all");
  const [modelFilter, setModelFilter] = React.useState<ModelKey | "all">("all");
  const [onlyJ, setOnlyJ] = React.useState(false);
  const [openThreads, setOpenThreads] = React.useState<Record<string, boolean>>({});
  const [colors, setColors] = React.useState<ColorMap>({});
  /* While J's box answers a question, Send goes to that question, not to the group. */
  const line = useAnswerBox<KeptReply>();
  const { draft, setDraft, answering } = line;
  const wentOut = useKeptDraft({ box: line.box, setBox: line.setBox, to: target, setTo: setTarget, people: readCoords });
  /* A reply brought back after a reload has only its id and words until the feed is read. */
  const replyTo = React.useMemo(() => {
    const r = line.replyTo;
    return r && (messages.find((m) => m.id === r.id) ?? ({ ...r, at: "", replyTo: null, refs: [], reactions: [] } satisfies GroupMessage));
  }, [line.replyTo, messages]);
  const sending = React.useSyncExternalStore(watchBox, boxBusy, () => false);
  const boxRef = React.useRef<HTMLTextAreaElement>(null);
  const [status, setStatus] = React.useState("");
  const [answered, setAnswered] = React.useState("");
  const [pinned, setPinned] = React.useState(true);
  const [showGrid, setShowGrid] = React.useState(false);
  const [stackedView, setStackedView] = React.useState(true);
  const [zoomImg, setZoomImg] = React.useState<{ src: string; title: string; subtitle: string } | null>(null);
  const feedRef = React.useRef<HTMLDivElement>(null);
  const lanesFeed = useLive((s) => s.lanes.feed);
  const { index: usageById } = useUsageFeed();
  const priv = usePrivate((s) => s.on);
  /* Every chat by id, so a coordinator J renamed goes by that name here too. */
  const chatOf = React.useMemo(() => chatFinder((lanesFeed?.coordinators ?? []).flatMap((c) => c.chats ?? [])), [lanesFeed]);
  const coords = React.useMemo(() => shownProfiles(readCoords, chatOf, priv), [readCoords, chatOf, priv]);
  /* The deck groups by the real names and hides them itself, so private mode moves no card. */
  const deckProfiles = React.useMemo(() => shownProfiles(readCoords, chatOf), [readCoords, chatOf]);
  const lanes = React.useMemo(() => laneLeads(lanesFeed?.coordinators ?? [], (id) => { const c = chatOf(id); return c?.namedAt ? chatName(c) : ""; }), [lanesFeed, chatOf]);
  const look = React.useMemo(() => ({ chatOf, priv, lanes }), [chatOf, priv, lanes]);
  useHighlightListener();
  React.useEffect(() => setColors(loadBubbleColors(ls())), []);
  const pickColor = (k: ModelKey, c: string | null) => setColors((map) => saveBubbleColor(ls(), map, k, c));

  const pollVersion = React.useRef(0), since = React.useRef(sinceStart());
  const load = React.useCallback(async (signal: AbortSignal) => {
    const version = pollVersion.current;
    const j = await readSince<{ coordinators?: CoordProfile[]; messages?: GroupMessage[]; layout?: LayoutKey }>(`${HELPER_ORIGIN}/lanes/groupchat`, since.current, { signal });
    if (!j) return false;
    if (j === "same") return true;
    /* Passed over for a send of his own: the next read must be whole again. */
    if (version !== pollVersion.current) { since.current.tag = ""; return true; }
    pollVersion.current++;
    if (Array.isArray(j.coordinators)) setCoords(normalizeProfiles<CoordProfile>(j.coordinators));
    if (Array.isArray(j.messages)) setMessages(normalizeMessages<GroupMessage>(j.messages));
    if (j.layout) setLayout(j.layout);
    return true;
  }, [setCoords, setMessages]);

  React.useEffect(() => pollHelper(load, { every: 2500 }), [load]);

  const byId = React.useMemo(() => new Map(coords.map((c) => [c.id, c])), [coords]);
  const whoOf = React.useCallback((m: GroupMessage) => messageSender(m, byId.get(m.fromId), chatOf(m.fromId), priv), [byId, chatOf, priv]);
  const font = useChatText(s=>s.font);
  const notes = groupNotes(messages, font);
  const pills = React.useMemo(() => modelPills(messages, byId), [messages, byId]);
  const picked = React.useMemo(
    () => messages.filter((m) =>
      (target === "all" || m.fromId === target || m.to === target || (m.to ?? "all") === "all") &&
      (modelFilter === "all" || modelKeyOf(m, byId.get(m.fromId)) === modelFilter)),
    [messages, target, modelFilter, byId],
  );
  const forJ = React.useMemo(() => picked.filter(mentionsJ), [picked]);
  const shown = onlyJ ? forJ : picked;
  /* Roots are worked out over every message, so a filtered reply keeps its thread; then only shown ones stay. */
  const threads = React.useMemo(() => {
    const keep = new Set(shown.map((m) => m.id));
    return buildThreads(messages).map((t) => ({ ...t, replies: t.replies.filter((r) => keep.has(r.id)) }))
      .filter((t) => keep.has(t.root.id) || t.replies.length)
      /* A thread with a fresh reply moves to the bottom, where the feed is pinned, so a return is never missed above. */
      .map((t, i) => ({ t, i, last: Math.max(...[t.root, ...t.replies].map((m) => Date.parse(m.at) || 0)) }))
      .sort((a, b) => a.last - b.last || a.i - b.i).map((x) => x.t);
  }, [messages, shown]);

  const lastId = messages.at(-1)?.id;
  React.useLayoutEffect(() => {
    const el = feedRef.current;
    if (el && pinned) el.scrollTop = el.scrollHeight;
  }, [lastId, pinned]);
  const toBottom = () => { const el = feedRef.current; if (el) { el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }); setPinned(true); } };

  async function post(body: Record<string, unknown>) {
    try {
      const r = await fetch(`${HELPER_ORIGIN}/lanes/groupchat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
      if (!r.ok) {
        const bad = (await r.json().catch(() => null)) as { error?: string } | null;
        setStatus(bad?.error ?? `Could not save (${r.status})`);
        return false;
      }
      const j = (await r.json().catch(() => null)) as { ok?: boolean; state?: { coordinators?: unknown; messages?: unknown; layout?: LayoutKey }; error?: string } | null;
      if (j?.ok && j.state) {
        pollVersion.current++;
        if (Array.isArray(j.state.coordinators)) setCoords(normalizeProfiles<CoordProfile>(j.state.coordinators));
        if (Array.isArray(j.state.messages)) setMessages(normalizeMessages<GroupMessage>(j.state.messages));
        if (j.state.layout) setLayout(j.state.layout);
        return true;
      }
      setStatus(j?.error ?? `Could not save (${r.status})`);
    } catch (e) {
      /* Timed out: the Helper may still have saved it, so don't say it wasn't sent. */
      setStatus((e as Error)?.name === "TimeoutError" ? "Helper is slow to answer: check the chat before sending again. Your draft is kept." : "Helper offline: not sent. Your draft is kept.");
    }
    return false;
  }

  function fillBox(s: Slide, fill: AskFill) {
    line.fill(s, fill);
    setStatus(""); setAnswered("");
    boxRef.current?.focus();
  }
  const replyToMessage = (m: GroupMessage) => { line.reply(m); boxRef.current?.focus(); };

  async function onSend(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const sent = line.box;
    await boxGate().run(async () => {
      setAnswered("");
      if (answering) {
        const no = await sendAnswer(answering, draft);
        if (no) { setStatus(no); return; }
        wentOut(sent); setStatus(""); setAnswered(`Answered: ${answering.s.title}`);
        return;
      }
      const ok = await post({ fromId: "j", to: replyGoesTo(replyTo, target), replyTo: replyTo?.id ?? null, text });
      if (ok) { wentOut(sent); setStatus(""); setPinned(true); }
    });
  }

  const asksShown = target === "all" && modelFilter === "all" && !onlyJ;
  const gridImages = React.useMemo(() => {
    const out: { id: string; src: string; title: string; subtitle: string; color: string; ref?: { kind: string; id: string; label: string } }[] = [];
    for (const m of shown) {
      const imgs = messageImagesOf(m);
      if (!imgs.length) continue;
      const sender = byId.get(m.fromId);
      const k = modelKeyOf(m, sender);
      const col = bubbleColorFor(k, colors);
      const eff = effortOf(m), ref = m.refs?.find((r) => !isOriginRef(r));
      for (let i = 0; i < imgs.length; i++) {
        out.push({
          id: `${m.id}-${i}`,
          src: imgs[i]!,
          title: ref?.label || (m.summary && plainSummary(m.summary)) || sender?.name || m.fromId,
          subtitle: `${m.model || sender?.name || MODEL_INFO[k].name}${eff ? " · " + eff : ""}${m.tokens ? " · " + Math.round(m.tokens / 1000) + "K tok" : ""}`,
          color: col,
          ref,
        });
      }
    }
    return out;
  }, [shown, byId, colors]);

  const unifiedPanes = React.useMemo<UnifiedPaneInput[]>(() => {
    const out: UnifiedPaneInput[] = [];
    const seen = new Set<string>();
    for (const grp of lanesFeed?.coordinators ?? []) {
      const lead = chatOf(grp.id), leadName = lead?.namedAt ? chatName(lead) : "";
      for (const ch of grp.chats ?? []) {
        if (!ch?.id || ch.archived || ch.hidden) continue;
        seen.add(ch.id);
        const u = usageById.get(ch.id);
        const dt = ch.namedAt ? undefined : deskTitleOf(ch) || u?.desktopTitle || undefined;
        out.push({
          id: ch.id,
          code: ch.code,
          name: dt || (ch.namedAt && ch.code) || ch.name,
          desktopTitle: dt,
          area: ch.area,
          role: ch.note,
          coordinator: leadName || grp.desktopTitle || grp.name || grp.id,
          runBy: grp.id,
          model: u?.model || ch.model,
          effort: u?.effort || ch.effort,
          state: ch.state,
          status: ch.last || ch.note,
          live: u?.live,
          tokens: u?.total ?? u?.tokens ?? undefined,
          contextPct: ch.contextPct ?? u?.contextPct ?? null,
          lastSeen: ch.lastSeen,
        });
      }
    }
    for (const [id, u] of usageById) {
      if (seen.has(id)) continue;
      const isActive = u.live === true || (typeof u.live === "object" && !!u.live?.busy) || /^(active|work|working|running|busy)$/i.test(String(u.state || u.status || ""));
      if (!isActive) continue;
      const label = displayChatTitle(u, u.model || id);
      out.push({
        id,
        code: u.code || id,
        name: label,
        desktopTitle: u.desktopTitle || undefined,
        model: u.model,
        effort: u.effort,
        state: u.state || "running",
        status: u.status || "Active session",
        live: u.live,
        tokens: u.total ?? u.tokens ?? undefined,
        contextPct: u.contextPct ?? null,
      });
    }
    return out;
  }, [lanesFeed, usageById, chatOf]);

  const usageSessions = React.useMemo<TokenCostInput[]>(
    () => [...usageById.values()].map((u) => ({
      id: u.id,
      model: u.model,
      effort: u.effort,
      tokens: u.tokens,
      total: u.total,
      input: u.input,
      cacheRead: u.cached,
      out: u.out,
      live: u.live,
      state: u.state,
      status: u.status,
    })),
    [usageById],
  );

  const bubble = (m: GroupMessage, depth: number, t?: Thread<GroupMessage>) => <Bubble key={m.id} m={m} byId={byId} colors={colors} notes={notes} messages={messages} whoOf={whoOf} depth={depth}
    onReply={replyToMessage} onReact={(x) => void post({ action: "react", messageId: x.id, emoji: "✅", by: "j" })} onOpenRef={onOpenRef} findIdea={findIdea} onZoom={setZoomImg}
    thread={t} threadOpen={t ? !!openThreads[t.root.id] : false} onThread={t ? () => setOpenThreads((o) => ({ ...o, [t.root.id]: !o[t.root.id] })) : undefined} />;

  return (
    <section ref={header.ref} data-coord-groupchat={layout} className="min-h-0 min-w-0" onWheel={(e) => e.stopPropagation()} style={{ fontFamily:CHAT_FONTS[font].family, fontWeight:CHAT_FONTS[font].weight, display: "flex", flexDirection: "column", gap: header.compact ? 4 : 8, padding: 8, borderRadius: 12, background: "rgba(10,12,20,.72)", border: "1px solid rgba(255,255,255,.12)", color: "#edf1fa", fontSize: 12, minHeight: 0, ...(fill ? { flex: "1 1 auto", height: "100%" } : null) }}>
      {/* Named Coordinator Identity Bar (every coordinator names itself, in its model's colour) */}
      <div className="flex min-w-0 shrink-0 items-center gap-1">
        {header.compact ? (
          <select aria-label="Group recipient" className="min-w-0 flex-1 rounded bg-panel text-fg" value={target} onChange={e => setTarget(e.target.value)}>
            <option value="all">Group ({messages.length})</option>
            {coords.map(c => {
              const title = c.desktopTitle || c.name;
              const codeBadge = secondaryCodeBadge(title, c.code);
              return <option key={c.id} value={c.id}>{title}{codeBadge ? ` (${codeBadge})` : ""}{c.questions ? " · " + c.questions + " questions" : ""}</option>;
            })}
          </select>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            <button type="button" onClick={() => setTarget("all")}
              style={{ padding: "3px 8px", borderRadius: 999, fontWeight: 800, fontSize: 11, cursor: "pointer", border: "1px solid rgba(255,255,255,.18)", background: target === "all" ? "#2f7bff" : "rgba(255,255,255,.06)", color: "#fff" }}>
              💬 Group ({messages.length})
            </button>
            {coords.map((c) => {
              const col = bubbleColorFor(modelKeyOf({ fromId: c.id, model: c.model }, c), colors);
              const title = c.desktopTitle || c.name;
              const codeBadge = secondaryCodeBadge(title, c.code);
              const showIcon = !!c.icon && !hasLeadingIcon(title);
              return <button key={c.id} type="button" onClick={() => setTarget(c.id)} title={`${title}${codeBadge ? ` (${codeBadge})` : ""}${c.role ? ` — ${c.role}` : ""}${c.model ? ` · ${c.model}` : ""}`}
                style={{ display: "inline-flex", alignItems: "center", gap: 4, maxWidth: 240, padding: "3px 8px", borderRadius: 999, fontWeight: 700, fontSize: 11, cursor: "pointer",
                  border: `1px solid ${target === c.id ? col : "rgba(255,255,255,.14)"}`, background: target === c.id ? `${col}28` : "rgba(255,255,255,.04)", color: "#eef2ff" }}>
                {showIcon ? <span className="shrink-0">{drawable(c.icon)}</span> : null}
                <span className="min-w-0 truncate">{title}</span>
                {codeBadge ? <span className="shrink-0" style={{ opacity: 0.65, fontSize: 10 }}>{codeBadge}</span> : null}
                {c.questions > 0 ? <span className="shrink-0" style={{ padding: "0 4px", borderRadius: 99, background: col, color: "#05070d", fontSize: 9.5, fontWeight: 900 }}>{c.questions}</span> : null}
              </button>;
            })}
          </div>
        )}
        {header.toggle("options", onlyJ ? "@J" : modelFilter === "all" ? "Options" : MODEL_INFO[modelFilter].name)}
        <button
          type="button"
          data-gc-stack-toggle=""
          aria-pressed={stackedView}
          onClick={() => { setShowGrid(false); setStackedView((v) => !v); }}
          title="Switch between stacked Swarms/Waves/Turns + Token Cost view and classic flat bubbles"
          style={{ padding: "2px 7px", borderRadius: 6, fontSize: 10, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap", border: `1px solid ${stackedView && !showGrid ? "#34e3a2" : "rgba(255,255,255,.16)"}`, background: stackedView && !showGrid ? "rgba(52,227,162,.2)" : "rgba(255,255,255,.05)", color: stackedView && !showGrid ? "#86efac" : "#cbd5e1" }}
        >
          {stackedView ? "🧩 Stacked" : "💬 Classic"}
        </button>
        {header.toggle("live", "Live")}
      </div>
      {header.options && <div className="flex min-h-0 shrink-0 flex-col gap-1" style={header.compact ? { maxHeight: "30%", overflowY: "auto" } : undefined}>
        <div className="relative flex shrink-0 flex-wrap items-center gap-1">
          <button type="button" data-gc-grid-toggle="" aria-pressed={showGrid} onClick={() => setShowGrid((v) => !v)}
            style={{ flex: "none", whiteSpace: "nowrap", padding: "2px 7px", borderRadius: 6, fontSize: 10, fontWeight: 800, cursor: "pointer", border: `1px solid ${showGrid ? "#7dd3fc" : "rgba(255,255,255,.16)"}`, background: showGrid ? "rgba(125,211,252,.22)" : "rgba(255,255,255,.05)", color: showGrid ? "#7dd3fc" : "#cbd5e1" }}>
            🖼️ Grid ({gridImages.length})
          </button>
          {(["pills", "kanban", "orbital", "ticker"] as LayoutKey[]).map((k) => (
            <button key={k} type="button" aria-pressed={layout === k} onClick={() => void post({ action: "layout", layout: k })}
              style={{ padding: "2px 6px", borderRadius: 6, fontSize: 10, fontWeight: 700, cursor: "pointer", border: "1px solid rgba(255,255,255,.14)", background: layout === k ? "rgba(77,163,255,.25)" : "transparent", color: layout === k ? "#8ec5ff" : "#9aa3b8" }}>
              {k}
            </button>
          ))}
          <ColorSwapper colors={colors} onPick={pickColor} />
        </div>

        {/* Model filter pills: Neon, Opus and Astra always, then any other model that spoke */}
        <div data-model-pills="" style={{ display: "flex", flexWrap: "wrap", gap: 4, flexShrink: 0 }}>
          <button type="button" aria-pressed={modelFilter === "all"} onClick={() => setModelFilter("all")}
            style={{ padding: "2px 8px", borderRadius: 999, fontSize: 10.5, fontWeight: 800, cursor: "pointer", border: "1px solid rgba(255,255,255,.18)", background: modelFilter === "all" ? "rgba(255,255,255,.16)" : "transparent", color: "#e2e8f0" }}>All models</button>
          <AtJFilter count={forJ.length} on={onlyJ} onToggle={() => setOnlyJ((v) => !v)} />
          {pills.map((p) => {
            const col = bubbleColorFor(p.key, colors), on = modelFilter === p.key;
            return <button key={p.key} type="button" data-model-pill={p.key} aria-pressed={on} onClick={() => setModelFilter(on ? "all" : p.key)}
              title={p.count ? `${p.count} ${p.name} messages` : `No ${p.name} messages logged yet`}
              style={{ padding: "2px 8px", borderRadius: 999, fontSize: 10.5, fontWeight: 800, cursor: "pointer", border: `1px solid ${col}${on ? "" : "66"}`, background: on ? col + "30" : col + "0d", color: col, opacity: p.count ? 1 : 0.6 }}>
              {p.icon} {p.name} · {p.count}
            </button>;
          })}
        </div>

        <div className="shrink-0"><FontPicker/> <WordsKey height={22} /></div>
      </div>}
      {header.live && (
        <div className="min-h-0 shrink-0 overflow-y-auto overscroll-contain" style={{ maxHeight: fill ? "18%" : "18dvh" }}>
          <LiveDock profiles={coords}/>
        </div>
      )}
      {showGrid ? (
        <div data-gc-image-grid="" style={{ flex: fill ? "1 1 0%" : "0 1 auto", minHeight: "min(160px, 45%)", maxHeight: fill ? undefined : "min(56dvh, 460px)", overflowY: "auto", overscrollBehavior: "contain", display: "grid", gridAutoRows: "max-content", alignContent: "start", gridTemplateColumns: "repeat(auto-fill, minmax(min(220px, 100%), 1fr))", gap: 8, padding: "4px 2px 16px" }}>
          {!gridImages.length && <span style={{ color: "#9aa3b8", fontSize: 11 }}>No lane images posted yet.</span>}
          {gridImages.map((item) => (
            <div key={item.id} data-gc-grid-card="" style={{ display: "flex", flexDirection: "column", flexShrink: 0, borderRadius: 10, overflow: "hidden", background: "rgba(15,20,34,.9)", border: `1px solid ${item.color}66` }}>
              <button type="button" onClick={() => setZoomImg(item)} style={{ display: "block", width: "100%", flexShrink: 0, padding: 0, border: 0, background: "#05070d", cursor: "zoom-in" }}>
                <img src={item.src} alt={item.title} loading="lazy" style={{ display: "block", width: "100%", aspectRatio: "4/3", objectFit: "cover" }} />
              </button>
              <div style={{ padding: "6px 8px", display: "flex", flexDirection: "column", gap: 2 }}>
                <b style={{ fontSize: 11, color: item.color }}>{item.title}</b>
                <span style={{ fontSize: 10, color: "#9aa3b8" }}>{item.subtitle}</span>
                {item.ref && onOpenRef ? <button type="button" onClick={() => onOpenRef(item.ref!)} style={{ alignSelf: "flex-start", marginTop: 2, padding: "1px 6px", borderRadius: 6, fontSize: 10, fontWeight: 700, cursor: "pointer", background: "rgba(125,211,252,.14)", color: "#7dd3fc", border: "1px solid rgba(125,211,252,.35)" }}>Open 3D round ↗</button> : null}
              </div>
            </div>
          ))}
        </div>
      ) : stackedView ? (<>
        <UnifiedGroupDeck
          messages={picked}
          feed={messages}
          look={look}
          onlyJ={onlyJ}
          onOnlyJ={setOnlyJ}
          findIdea={findIdea}
          panes={unifiedPanes}
          profiles={deckProfiles}
          usageSessions={usageSessions}
          colors={colors}
          onReply={(m) => replyToMessage(m as GroupMessage)}
          onOpenRef={onOpenRef}
        />
        {asksShown && <div data-gc-questions="" className="shrink-0 overflow-y-auto overscroll-contain" style={{ maxHeight: "min(30%, 220px)" }}><StreamQuestions onFill={fillBox} filled={answering?.fill} /></div>}
      </>) : (
      /* iPhone-style feed: fills the box and scrolls all the way to the last question */
      <div style={{ position: "relative", flex: fill ? "1 1 0%" : "0 1 auto", minHeight: 0, display: "flex", flexDirection: "column" }}>
        <div ref={feedRef} data-gc-feed="" role="log" aria-label="Messages and questions" onScroll={(e) => setPinned(atBottom(e.currentTarget))} onWheel={(e) => e.stopPropagation()} style={{ display: "flex", flexDirection: "column", gap: 9, flex: "1 1 0%", minHeight: 0, ...(fill ? null : { maxHeight: "min(56dvh, 460px)" }), overscrollBehavior: "contain", touchAction: "pan-y", overflowY: "auto", padding: header.compact ? "4px 2px 8px" : `8px 2px ${FEED_BOTTOM_PAD}px`, scrollPaddingBottom: FEED_BOTTOM_PAD }}>
          {!shown.length && <span style={{ color: "#9aa3b8", fontSize: 11 }}>{onlyJ ? "Nothing here says @J right now." : modelFilter === "all" ? "No messages yet." : `No ${MODEL_INFO[modelFilter].name} messages logged yet.`}</span>}
          {threads.map((t) => {
            const open = !!openThreads[t.root.id];
            const showReplies = open || t.replies.length > 0;
            return <div key={t.root.id} data-gc-thread={t.root.id} style={{ display: "flex", flexDirection: "column", gap: 4, flexShrink: 0 }}>
              {bubble(t.root, 0, t)}
              {showReplies ? <div data-gc-replies={t.root.id} style={{ marginLeft: 18, paddingLeft: 8, borderLeft: `2px solid ${bubbleColorFor(modelKeyOf(t.root, byId.get(t.root.fromId)), colors)}55`, display: "flex", flexDirection: "column", gap: 5 }}>
                {!open && t.replies.length > 1 ? <button type="button" onClick={() => setOpenThreads((o) => ({ ...o, [t.root.id]: true }))} style={{ alignSelf: "flex-start", fontSize: 10, color: "#8c96ad", background: "none", border: 0, cursor: "pointer" }}>… {t.replies.length - 1} earlier in this thread</button> : null}
                {(open ? t.replies : t.replies.slice(-1)).map((r) => bubble(r, 1))}
                {open ? <ThreadComposer root={t.root} parentId={t.replies.at(-1)?.id ?? t.root.id} coords={coords} onPost={post} /> : null}
              </div> : null}
            </div>;
          })}
          {asksShown && <div data-gc-questions="" style={{ flexShrink: 0 }}><StreamQuestions onFill={fillBox} filled={answering?.fill} /></div>}
          <div aria-hidden style={{ flexShrink: 0, height: 1 }} />
        </div>
        {!pinned && <button type="button" data-gc-to-bottom="" onClick={toBottom}
          style={{ position: "absolute", right: 10, bottom: 8, padding: "3px 9px", borderRadius: 999, border: "1px solid rgba(125,211,252,.5)", background: "#0b1222e6", color: "#7dd3fc", fontSize: 10.5, fontWeight: 800, cursor: "pointer" }}>↓ Latest</button>}
      </div>
      )}
      {zoomImg ? (
        <div role="dialog" aria-label={zoomImg.title} onClick={() => setZoomImg(null)} style={{ position: "fixed", inset: 0, zIndex: 2700, background: "rgba(3,6,14,.86)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 16, cursor: "zoom-out" }}>
          <img src={zoomImg.src} alt={zoomImg.title} style={{ maxWidth: "94vw", maxHeight: "84vh", borderRadius: 10, border: "1px solid rgba(255,255,255,.22)", boxShadow: "0 20px 60px #000" }} />
          <div style={{ marginTop: 8, fontSize: 12, color: "#e2e8f0", textAlign: "center" }}><b>{zoomImg.title}</b> · <span style={{ color: "#9aa3b8" }}>{zoomImg.subtitle}</span> · click anywhere to close</div>
        </div>
      ) : null}

      {/* Composer */}
      <form onSubmit={onSend} style={{ display: "flex", flexDirection: "column", gap: 4, flexShrink: 0 }}>
        {replyTo ? (
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: "#8ec5ff", padding: "2px 6px", background: "rgba(77,163,255,.12)", borderRadius: 6 }}>
            <span className="truncate">Replying to {plainTitle(whoOf(replyTo).name)}: {clipWords(replyTo.fromId === "j" ? replyTo.text : plainSummary(replyTo.text), 60)}</span>
            <button type="button" aria-label="Cancel reply" title="Cancel reply" onClick={() => line.reply(null)} style={{ background: "none", border: 0, color: "#fff", cursor: "pointer" }}>✕</button>
          </div>
        ) : null}
        <AnswerBar box={line.box} onUnfill={line.unfill} priv={priv} hide={(t) => scrub(priv, t)} />
        <VoicePromptButton draft={draft} setDraft={setDraft} />
        <div style={{ display: "flex", gap: 5 }}>
          <textarea ref={boxRef} data-gc-box="" rows={boxRows(draft)} value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
            placeholder={answering ? "Your answer…" : replyTo ? `Reply to ${whoOf(replyTo).name}…` : target === "all" ? "Message all coordinators in group chat…" : `Message ${recipientName(coords, target)}…`}
            style={{ flex: 1, minWidth: 0, padding: "6px 10px", borderRadius: 14, border: "1px solid rgba(255,255,255,.18)", background: "rgba(0,0,0,.35)", color: "#fff", fontSize: 12, lineHeight: 1.35, resize: "none", ...LINE_BOX }} />
          <button type="submit" disabled={sending} style={{ padding: "6px 12px", borderRadius: 999, border: 0, background: "#2563eb", color: "#fff", fontWeight: 800, fontSize: 11.5, cursor: "pointer" }}>{answering ? "Answer" : "Send"}</button>
        </div>
        {answered ? <div role="status" className="truncate" style={{ fontSize: 10.5, color: "#86efac" }}>{answered}</div> : null}
        {status ? <div style={{ fontSize: 10.5, color: "#ff9b9b" }}>{status}</div> : null}
      </form>
    </section>
  );
});
