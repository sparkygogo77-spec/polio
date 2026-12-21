"use client";
/**
 * C-Panel Unified Coordinator Identity Header, Status-Line Box Layouts (A–D),
 * and iPhone-Style Coordinator Group Chat (Astra C96, Fable C97, Neon, Opus, Dot & J).
 * Plugs directly into the existing C-Panel (no new floating interfaces).
 */
import { InspoWikiCard } from "../inspo/InspoCard";
import { LaneSwitch } from "../coordpanel/RedundantPruner";
import * as React from "react";
import { chooseIn, useSlides } from "@/features/hub/sandui/Questions";
import { requestRound } from "@/features/previews/rounds";
import { askRoundFor, wantRound } from "@/features/sandrounds/store";
import { QuestionInChat } from "./QuestionInChat";
import { questionCards, LaneStrip, badge } from "../cpages/Conversation";
import { useLive } from "../feed";
import { useTokenStore } from "../graph/useTokens";
import { Button } from "@/core/ui";
import { VoicePromptButton } from "../park/VoicePromptButton";
import { CHAT_FONTS, FONT_ORDER, NOTE_PALETTES, useChatText, loadChatText, setChatText, type ChatFont } from "../panel/textPrefs";
import { HELPER_ORIGIN } from "../context";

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
};

export function formatStatusLine(text: string) {
  const line = text
    .replace(/"[A-Za-z]:[\\/][^"\n]*"/g, " ")
    .replace(/(?:[A-Za-z]:[\\/]|\b(?:src|helper|tests|handovers|agents|docs|public|scripts)[\\/]|\/(?:Users|home|tmp)\/)[^\s,;]*/g, " ")
    .replace(/\b(?:commit\s+)?[0-9a-f]{7,40}\b/gi, " ")
    .replace(/\b(?:neon:|lane\s+)?(?!UI\b|API\b|UX\b|CSS\b|HTML\b)[A-Z][A-Z0-9_-]{2,}\b/g, " ")
    .replace(/[#＋+-]?\b\d+(?:[.,]\d+)*%?(?:\s+(?:files?|lines?|images?|icons?|models?))?/gi, " ")
    .replace(/[\x60*]|[([]\s*[\])]/g, "")
    .replace(/\s+/g, " ").replace(/^[\s:·|,;–—-]+|[\s:·|,;–—-]+$/g, "")
    .replace(/\s+(?:in|at|from|to|on|with)?\s*([.!?]|$)/gi, "$1")
    .split(/(?<=[.!?])\s+|[;|]\s+/)[0]?.trim() || "Status updated";
  return line.length > 120 ? line.slice(0, 117).replace(/\s+\S*$/, "") + "…" : line;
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

export type Profile = Pick<CoordProfile, "id" | "name" | "statusLine"> & {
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
},(a,b)=>JSON.stringify(a.profiles)===JSON.stringify(b.profiles));

export function StreamQuestions() {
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
      onShow={show} onChoose={chooseIn} onTweak={() => {}} onDone={() => {}} />
    {notice && <small role="status">{notice}</small>}
  </>;
}


export const CoordGroupChat=React.memo(function CoordGroupChat({ onOpenRef }: { onOpenRef?: (ref: { kind: string; id: string; label: string }) => void }) {
  const [coords, setCoords] = usePollRows<CoordProfile>();
  const [messages, setMessages] = usePollRows<GroupMessage>();
  const [layout, setLayout] = React.useState<LayoutKey>("pills");
  const [target, setTarget] = React.useState<string>("all");
  const [replyTo, setReplyTo] = React.useState<GroupMessage | null>(null);
  const [draft, setDraft] = React.useState("");
  const [status, setStatus] = React.useState("");

  const pollVersion = React.useRef(0);
  const load = React.useCallback(async () => {
    const version = pollVersion.current;
    try {
      const r = await fetch(`${HELPER_ORIGIN}/lanes/groupchat`, { cache: "no-store" });
      if (!r.ok) return;
      const j = (await r.json()) as { coordinators?: CoordProfile[]; messages?: GroupMessage[]; layout?: LayoutKey };
      if (version !== pollVersion.current) return;
      pollVersion.current++;
      if (Array.isArray(j.coordinators)) setCoords(j.coordinators);
      if (Array.isArray(j.messages)) setMessages(j.messages);
      if (j.layout) setLayout(j.layout);
    } catch { /* helper offline */ }
  }, [setCoords, setMessages]);

  React.useEffect(() => {
    if (!document.hidden) void load();
    const t = window.setInterval(() => { if (!document.hidden) void load(); }, 2500);
    return () => window.clearInterval(t);
  }, [load]);

  const byId = React.useMemo(() => new Map(coords.map((c) => [c.id, c])), [coords]);
  const font = useChatText(s=>s.font);
  const notes = groupNotes(messages, font);
  const shown = React.useMemo(
    () => (target === "all" ? messages : messages.filter((m) => m.fromId === target || m.to === target || (m.to ?? "all") === "all")),
    [messages, target],
  );

  async function post(body: Record<string, unknown>) {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/groupchat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; state?: { coordinators: CoordProfile[]; messages: GroupMessage[]; layout: LayoutKey }; error?: string } | null;
    if (r.ok && j?.ok && j.state) {
      pollVersion.current++;
      setCoords(j.state.coordinators);
      setMessages(j.state.messages);
      setLayout(j.state.layout);
      return true;
    }
    setStatus(j?.error ?? `Could not save (${r.status})`);
    return false;
  }

  async function onSend(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const ok = await post({ fromId: "j", to: target, replyTo: replyTo?.id ?? null, text });
    if (ok) { setDraft(""); setReplyTo(null); setStatus(""); }
  }

  return (
    <section data-coord-groupchat={layout} className="min-h-0" onWheel={(e) => e.stopPropagation()} style={{ fontFamily:CHAT_FONTS[font].family, fontWeight:CHAT_FONTS[font].weight, display: "flex", flexDirection: "column", gap: 8, padding: 8, borderRadius: 12, background: "rgba(10,12,20,.72)", border: "1px solid rgba(255,255,255,.12)", color: "#edf1fa", fontSize: 12 }}>
      {/* Named Coordinator Identity Bar (replaces lone C96 header so every coordinator names itself) */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 5, justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          <button type="button" onClick={() => setTarget("all")}
            style={{ padding: "3px 8px", borderRadius: 999, fontWeight: 800, fontSize: 11, cursor: "pointer", border: "1px solid rgba(255,255,255,.18)", background: target === "all" ? "#2f7bff" : "rgba(255,255,255,.06)", color: "#fff" }}>
            💬 Group ({messages.length})
          </button>
          {coords.map((c) => (
            <button key={c.id} type="button" onClick={() => setTarget(c.id)} title={`${c.name} (${c.code}) — ${c.role}`}
              style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 8px", borderRadius: 999, fontWeight: 700, fontSize: 11, cursor: "pointer",
                border: `1px solid ${target === c.id ? c.colour : "rgba(255,255,255,.14)"}`, background: target === c.id ? `${c.colour}28` : "rgba(255,255,255,.04)", color: "#eef2ff" }}>
              <span>{c.icon}</span>
              <span>{c.name}</span>
              <span style={{ opacity: 0.65, fontSize: 10 }}>{c.code}</span>
              {c.questions > 0 ? <span style={{ padding: "0 4px", borderRadius: 99, background: c.colour, color: "#05070d", fontSize: 9.5, fontWeight: 900 }}>{c.questions}</span> : null}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 3 }}>
          {(["pills", "kanban", "orbital", "ticker"] as LayoutKey[]).map((k) => (
            <button key={k} type="button" onClick={() => void post({ action: "layout", layout: k })}
              style={{ padding: "2px 6px", borderRadius: 6, fontSize: 10, fontWeight: 700, cursor: "pointer", border: "1px solid rgba(255,255,255,.14)", background: layout === k ? "rgba(77,163,255,.25)" : "transparent", color: layout === k ? "#8ec5ff" : "#9aa3b8" }}>
              {k}
            </button>
          ))}
        </div>
      </div>

      <FontPicker/><LaneSwitch/>
      <LiveDock profiles={coords}/>
      {/* iPhone-Style Group Text Feed */}
      <div onWheel={(e) => e.stopPropagation()} style={{ display: "flex", flexDirection: "column", gap: 7, maxHeight: "min(56dvh, 460px)", minHeight: 0, overscrollBehavior: "contain", touchAction: "pan-y", overflowY: "auto", padding: "4px 2px" }}>
        {shown.map((m) => {
          const note = notes.get(m.id);
          const isJ = !!note;
          const sender = byId.get(m.fromId);
          const quoted = m.replyTo ? messages.find((x) => x.id === m.replyTo) : null;
          return (
            <div key={m.id} style={{ flexShrink: 0, display: "flex", flexDirection: "column", alignItems: isJ ? "flex-end" : "flex-start", gap: 2 }}>
              <div style={{ fontSize: 10, color: "#9aa3b8", padding: "0 6px" }}>
                {note ? <b style={{color:note.color}}>{note.label} · You</b> : `${sender?.icon ?? "🤖"} ${sender?.name ?? (m.fromId.startsWith("neon:") ? "Astra" : "Agent")}`}
                {m.to && m.to !== "all" ? ` → @${m.to}` : ""} · {new Date(m.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
              </div>
              {quoted ? (
                <div style={{ maxWidth: "82%", fontSize: 10.5, color: "#9aa3b8", padding: "3px 8px", borderLeft: "2px solid #4da3ff", background: "rgba(255,255,255,.04)", borderRadius: 6 }}>
                  Replying to {quoted.fromId}: {(quoted.fromId === "j" ? quoted.text : formatStatusLine(quoted.text)).slice(0, 75)}
                </div>
              ) : null}
              <div style={{ maxWidth: "86%", padding: "7px 11px", borderRadius: isJ ? "14px 14px 4px 14px" : "14px 14px 14px 4px", background: note ? note.background : "rgba(255,255,255,.09)", border: note ? "1px solid " + note.color : `1px solid ${(sender?.colour ?? "#fff")}33`, lineHeight: 1.4 }}>
                {isJ ? <div>{m.text}</div> : <>
                  <StatusLineBadges stats={m.stats} text={m.text}/>
                  <div>{formatStatusLine(m.text)}</div>
                </>}
                {m.refs?.length ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 5 }}>
                    {m.refs.map((r, idx) => (
                      <InspoWikiCard key={idx} modelId={r.label+" "+r.id}><button type="button" onClick={() => onOpenRef?.(r)}
                        style={{ padding: "1px 6px", borderRadius: 6, fontSize: 10, fontWeight: 700, cursor: "pointer", background: "rgba(0,0,0,.32)", color: "#8ec5ff", border: "1px solid rgba(142,197,255,.35)" }}>
                        {r.kind}: {r.label}
                      </button></InspoWikiCard>
                    ))}
                  </div>
                ) : null}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "0 6px" }}>
                {m.reactions?.map((r, i) => (
                  <span key={i} style={{ fontSize: 10, padding: "1px 5px", borderRadius: 99, background: "rgba(255,255,255,.08)" }}>{r.emoji} {r.by}</span>
                ))}
                <button type="button" onClick={() => setReplyTo(m)} style={{ fontSize: 10, color: "#8c96ad", background: "none", border: 0, cursor: "pointer" }}>Reply</button>
                <button type="button" onClick={() => void post({ action: "react", messageId: m.id, emoji: "✅", by: "j" })} style={{ fontSize: 10, color: "#8c96ad", background: "none", border: 0, cursor: "pointer" }}>✅</button>
              </div>
            </div>
          );
        })}
        {target === "all" && <StreamQuestions/>}
      </div>

      {/* Composer */}
      <form onSubmit={onSend} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {replyTo ? (
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: "#8ec5ff", padding: "2px 6px", background: "rgba(77,163,255,.12)", borderRadius: 6 }}>
            <span>Replying to {replyTo.fromId}: {(replyTo.fromId === "j" ? replyTo.text : formatStatusLine(replyTo.text)).slice(0, 60)}</span>
            <button type="button" onClick={() => setReplyTo(null)} style={{ background: "none", border: 0, color: "#fff", cursor: "pointer" }}>✕</button>
          </div>
        ) : null}
        <VoicePromptButton draft={draft} setDraft={setDraft} />
        <div style={{ display: "flex", gap: 5 }}>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={target === "all" ? "Message all coordinators in group chat…" : `Message @${target}…`}
            style={{ flex: 1, padding: "6px 10px", borderRadius: 999, border: "1px solid rgba(255,255,255,.18)", background: "rgba(0,0,0,.35)", color: "#fff", fontSize: 12 }} />
          <button type="submit" style={{ padding: "6px 12px", borderRadius: 999, border: 0, background: "#2563eb", color: "#fff", fontWeight: 800, fontSize: 11.5, cursor: "pointer" }}>Send</button>
        </div>
        {status ? <div style={{ fontSize: 10.5, color: "#ff9b9b" }}>{status}</div> : null}
      </form>
    </section>
  );
});
