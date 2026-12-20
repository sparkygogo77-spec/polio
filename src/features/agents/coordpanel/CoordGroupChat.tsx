"use client";
/**
 * C-Panel Unified Coordinator Identity Header, Status-Line Box Layouts (A–D),
 * and iPhone-Style Coordinator Group Chat (Astra C96, Fable C97, Neon, Opus, Dot & J).
 * Plugs directly into the existing C-Panel (no new floating interfaces).
 */
import * as React from "react";
import { chooseIn, useSlides } from "@/features/hub/sandui/Questions";
import { requestRound } from "@/features/previews/rounds";
import { askRoundFor, wantRound } from "@/features/sandrounds/store";
import { QuestionInChat } from "./QuestionInChat";
import { questionCards, LaneStrip, badge } from "../cpages/Conversation";
import { useLive, usePrivate } from "../feed";
import { useTokenStore } from "../graph/useTokens";
import { nowOf, stepsOf } from "../replies/coordLive";
import { scrub } from "../privacy";
import { HELPER_ORIGIN } from "../context";

export type LayoutKey = "pills" | "kanban" | "orbital" | "ticker";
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
  refs: { kind: string; id: string; label: string }[];
  reactions: { by: string; emoji: string }[];
};

const accents = ["#facc15", "#38bdf8", "#f472b6", "#a3e635", "#c084fc"];
export function noteStyle(text: string, fallback: number) {
  const number = Number(/^\s*N(\d+)\b/i.exec(text)?.[1]) || fallback;
  const color = accents[(number - 1) % accents.length]!;
  return { label: "N" + number, color, background: color + "16" };
}

export function groupNotes(messages: {id:string; fromId?:string; text:string}[]) {
  const notes = new Map<string, ReturnType<typeof noteStyle>>();
  for (const m of messages) {
    if (m.fromId === "j") notes.set(m.id, noteStyle(m.text, notes.size + 1));
  }
  return notes;
}

type Profile = Pick<CoordProfile, "id" | "name" | "statusLine">;
export function LiveDock({profiles = []}: {profiles?: Profile[]}) {
  const tokens = useTokenStore(s => s.byId);
  const feed = useLive(s => s.lanes.feed);
  const priv = usePrivate(s => s.on);
  const now = Date.now();
  const people = new Map(feed?.coordinators.flatMap(c => c.chats.map(x => [x.id,x] as const)));
  const lines = new Map<string, string>();
  for (const p of profiles) {
    if (p.statusLine) lines.set(p.id, badge(p.id,p.name) + " · " + p.statusLine);
  }
  for (const chat of Object.values(tokens)) {
    const person = people.get(chat.id);
    if (person?.hidden || person?.archived) { lines.delete(chat.id); continue; }
    const live = nowOf(chat,now);
    if (!live?.busy) continue;
    const step = stepsOf(chat,live.since,1).at(-1)?.words;
    const words = [...new Set([live.doing, live.said || step].filter(Boolean))];
    lines.set(chat.id, [badge(chat.id, person?.code || person?.name), ...words].join(" · "));
  }
  return <div className="shrink-0 text-plain">
    {!!lines.size && <div data-live-thinking="" role="status" className="max-h-20 overflow-y-auto text-fg">
      {Array.from(lines, ([id,line]) => <div key={id} className="whitespace-normal break-words">{scrub(priv,line)}</div>)}
    </div>}
    <details open data-chat-panes="">
      <summary className="cursor-pointer text-fg-muted">Chat panes</summary>
      <LaneStrip/>
    </details>
  </div>;
}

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

const STATE_DOT: Record<string, string> = { work: "#34e3a2", idle: "#8b93a8", need: "#ff7b7b", park: "#ffc46b" };

export function CoordGroupChat({ onOpenRef }: { onOpenRef?: (ref: { kind: string; id: string; label: string }) => void }) {
  const [coords, setCoords] = React.useState<CoordProfile[]>([]);
  const [messages, setMessages] = React.useState<GroupMessage[]>([]);
  const [layout, setLayout] = React.useState<LayoutKey>("pills");
  const [target, setTarget] = React.useState<string>("all");
  const [replyTo, setReplyTo] = React.useState<GroupMessage | null>(null);
  const [draft, setDraft] = React.useState("");
  const [status, setStatus] = React.useState("");

  const load = React.useCallback(async () => {
    try {
      const r = await fetch(`${HELPER_ORIGIN}/lanes/groupchat`, { cache: "no-store" });
      if (!r.ok) return;
      const j = (await r.json()) as { coordinators?: CoordProfile[]; messages?: GroupMessage[]; layout?: LayoutKey };
      if (Array.isArray(j.coordinators)) setCoords(j.coordinators);
      if (Array.isArray(j.messages)) setMessages(j.messages);
      if (j.layout) setLayout(j.layout);
    } catch { /* helper offline */ }
  }, []);

  React.useEffect(() => {
    void load();
    const t = window.setInterval(() => { if (!document.hidden) void load(); }, 6000);
    return () => window.clearInterval(t);
  }, [load]);

  const byId = React.useMemo(() => new Map(coords.map((c) => [c.id, c])), [coords]);
  const notes = groupNotes(messages);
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
    <section data-coord-groupchat={layout} style={{ display: "flex", flexDirection: "column", gap: 8, padding: 8, borderRadius: 12, background: "rgba(10,12,20,.72)", border: "1px solid rgba(255,255,255,.12)", color: "#edf1fa", fontSize: 12 }}>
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

      {/* Unified Status-Line Box Area (all coordinators share identical slot structure) */}
      <div style={{ display: "grid", gridTemplateColumns: layout === "kanban" ? "repeat(auto-fit, minmax(150px, 1fr))" : layout === "ticker" ? "1fr" : "repeat(auto-fit, minmax(190px, 1fr))", gap: 5 }}>
        {coords.map((c) => (
          <div key={c.id} onClick={() => setTarget(c.id)} style={{ cursor: "pointer", padding: layout === "ticker" ? "4px 8px" : "6px 8px", borderRadius: 8, background: "rgba(255,255,255,.04)", border: `1px solid ${c.colour}44`, display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 7, height: 7, borderRadius: 99, background: STATE_DOT[c.state] ?? "#888", flexShrink: 0 }} />
            <span style={{ fontWeight: 800, color: c.colour, whiteSpace: "nowrap" }}>{c.icon} {c.name}</span>
            <span style={{ color: "#cfd6e6", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>{c.statusLine}</span>
          </div>
        ))}
      </div>

      <LiveDock/>
      {/* iPhone-Style Group Text Feed */}
      <div style={{ display: "flex", flexDirection: "column", gap: 7, maxHeight: 280, overflowY: "auto", padding: "4px 2px" }}>
        {shown.map((m) => {
          const note = notes.get(m.id);
          const isJ = !!note;
          const sender = byId.get(m.fromId);
          const quoted = m.replyTo ? messages.find((x) => x.id === m.replyTo) : null;
          return (
            <div key={m.id} style={{ display: "flex", flexDirection: "column", alignItems: isJ ? "flex-end" : "flex-start", gap: 2 }}>
              <div style={{ fontSize: 10, color: "#9aa3b8", padding: "0 6px" }}>
                {note ? <b style={{color:note.color}}>{note.label} · You</b> : `${sender?.icon ?? "🤖"} ${sender?.name ?? m.fromId ?? "Agent"} · ${sender?.code ?? ""}`}
                {m.to && m.to !== "all" ? ` → @${m.to}` : ""} · {new Date(m.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
              </div>
              {quoted ? (
                <div style={{ maxWidth: "82%", fontSize: 10.5, color: "#9aa3b8", padding: "3px 8px", borderLeft: "2px solid #4da3ff", background: "rgba(255,255,255,.04)", borderRadius: 6 }}>
                  Replying to {quoted.fromId}: {quoted.text.slice(0, 75)}
                </div>
              ) : null}
              <div style={{ maxWidth: "86%", padding: "7px 11px", borderRadius: isJ ? "14px 14px 4px 14px" : "14px 14px 14px 4px", background: note ? note.background : "rgba(255,255,255,.09)", border: note ? "1px solid " + note.color : `1px solid ${(sender?.colour ?? "#fff")}33`, lineHeight: 1.4 }}>
                <div>{m.text}</div>
                {m.refs?.length ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 5 }}>
                    {m.refs.map((r, idx) => (
                      <button key={idx} type="button" onClick={() => onOpenRef?.(r)}
                        style={{ padding: "1px 6px", borderRadius: 6, fontSize: 10, fontWeight: 700, cursor: "pointer", background: "rgba(0,0,0,.32)", color: "#8ec5ff", border: "1px solid rgba(142,197,255,.35)" }}>
                        {r.kind}: {r.label}
                      </button>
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
            <span>Replying to {replyTo.fromId}: {replyTo.text.slice(0, 60)}</span>
            <button type="button" onClick={() => setReplyTo(null)} style={{ background: "none", border: 0, color: "#fff", cursor: "pointer" }}>✕</button>
          </div>
        ) : null}
        <div style={{ display: "flex", gap: 5 }}>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={target === "all" ? "Message all coordinators in group chat…" : `Message @${target}…`}
            style={{ flex: 1, padding: "6px 10px", borderRadius: 999, border: "1px solid rgba(255,255,255,.18)", background: "rgba(0,0,0,.35)", color: "#fff", fontSize: 12 }} />
          <button type="submit" style={{ padding: "6px 12px", borderRadius: 999, border: 0, background: "#2563eb", color: "#fff", fontWeight: 800, fontSize: 11.5, cursor: "pointer" }}>Send</button>
        </div>
        {status ? <div style={{ fontSize: 10.5, color: "#ff9b9b" }}>{status}</div> : null}
      </form>
    </section>
  );
}
