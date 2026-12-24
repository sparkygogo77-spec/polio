"use client";
/**
 * ⏭ NEXTCARDS (J, 7 Dec 2026): every unfinished pane carries a small ⏭ icon; it opens a task card like the desktop
 * app's: each follow-on (and its second choice) as a title and two short lines with Start, one note box whose words
 * travel with the start, Close (forgets the card in this browser), and the assumption the chat rests on with four
 * ratings, saved as the answer of its `*-assume-<lane>` question. With no follow-on written yet, the card says so and
 * can ask the chat to write one. The words: `next.ts`.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { HELPER_ORIGIN } from "../../context";
import { post } from "../../panel/MessageVoid";
import { codeOf, type QueueChat } from "../queue";
import { queueNeon } from "../Neon";
import { neonBrief } from "../neonRoute";
import { guidance } from "../choices";
import { CLOSED_KEY, RATINGS, askNextPress, assumeOf, assumeQuestion, cardLines, isAlt, nextCards, ratedAs, ratingAnswer, readClosed, shownCards, wantsNext, type NextChat, type NextFeed, type RatingKey } from "./next";

const SANS = "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif";
const readClosedNow = () => { try { return readClosed(localStorage.getItem(CLOSED_KEY)); } catch { return []; } };
/** Closed codes, shared by every pane in this tab. */
let closedNow: string[] | null = null;
const hear = new Set<() => void>();
const useClosed = () => React.useSyncExternalStore((h) => { hear.add(h); return () => { hear.delete(h); }; }, () => (closedNow ??= readClosedNow()), () => [] as string[]);
const closeCodes = (codes: string[]) => {
  closedNow = [...new Set([...(closedNow ?? readClosedNow()), ...codes])];
  try { localStorage.setItem(CLOSED_KEY, JSON.stringify(closedNow)); } catch { /* closed in this tab only */ }
  hear.forEach((h) => h());
};

const btn = (bg: string, ink = "#06210f"): React.CSSProperties => ({ height: 22, padding: "0 9px", borderRadius: 6, fontSize: 11, fontWeight: 800, color: ink, background: bg, border: "none", cursor: "pointer", whiteSpace: "nowrap" });
const ghost: React.CSSProperties = { ...btn("rgba(255,255,255,.08)", "#e9e4f7"), border: "1px solid rgba(255,255,255,.22)" };

async function start(x: QueueChat, note: string): Promise<string> {
  return (await queueNeon(neonBrief([x], [guidance([x]), note].filter(Boolean).join("\n")))).words;
}

function Task({ x, alt, said, onStart }: { x: NextChat; alt: boolean; said?: string; onStart: () => void }) {
  const { what, why } = cardLines(x);
  return (
    <div data-next-task={codeOf(x)} data-next-alt={alt ? "" : undefined} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "2px 8px", alignItems: "center", padding: "7px 8px", borderRadius: 8, background: "rgba(255,255,255,.05)", border: `1px solid ${alt ? "rgba(255,214,102,.35)" : "rgba(120,220,255,.35)"}` }}>
      <b style={{ fontSize: 12, color: "#f6f1ff", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={x.title}>
        {alt ? <span style={{ color: "#ffd86b", fontWeight: 800, marginRight: 5 }}>or</span> : null}{x.emoji || "🧩"} {codeOf(x)}
      </b>
      <button type="button" data-next-start={codeOf(x)} style={btn(said ? "#ffd86b" : "#5dff9c")} onClick={(e) => { e.stopPropagation(); onStart(); }}>{said ? "Recheck" : "Queue"}</button>
      <span data-next-what="" style={{ gridColumn: "1 / -1", fontSize: 11, color: "#e9e4f7", lineHeight: 1.3 }}>{what}</span>
      {why ? <span data-next-why="" style={{ gridColumn: "1 / -1", fontSize: 10.5, color: "#a59fb8", lineHeight: 1.3 }}>{why}</span> : null}
      {said ? <span data-next-said="" style={{ gridColumn: "1 / -1", fontSize: 10, color: "#c9f7ff" }}>{said}</span> : null}
    </div>
  );
}

/** The assumption a chat rests on, with J's four ratings. */
function Assume({ feed, x, note }: { feed: NextFeed | null; x: NextChat; note: string }) {
  const q = assumeQuestion(feed, x);
  const [mine, setMine] = React.useState<{ key: RatingKey; says: string } | null>(null);
  const was = mine?.key ?? ratedAs(q.answer);
  const words = assumeOf(feed, x);
  if (!words) return null;
  const rate = (key: RatingKey) => {
    setMine({ key, says: "saving…" });
    void post(`${HELPER_ORIGIN}/lanes/answer`, ratingAnswer(q.id, key, note), true).then((r) => setMine({ key, says: r.ok ? "saved" : r.says }));
  };
  return (
    <div data-next-assume={q.id} style={{ display: "flex", flexDirection: "column", gap: 4, padding: "6px 8px", borderRadius: 8, background: "rgba(0,0,0,.3)", border: "1px dashed rgba(255,255,255,.22)" }}>
      <span style={{ fontSize: 10, fontWeight: 800, color: "#a59fb8" }}>{x.emoji || "🧩"} {codeOf(x)} rests on</span>
      <span data-next-assume-words="" style={{ fontSize: 10.5, color: "#e9e4f7", lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }} title={words}>{words.replace(/^I assume\s+/i, "")}</span>
      <span style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
        {RATINGS.map((r) => (
          <button key={r.key} type="button" data-next-rate={r.key} aria-pressed={was === r.key} title={r.words} onClick={(e) => { e.stopPropagation(); rate(r.key); }}
            style={{ ...ghost, height: 20, fontSize: 10, ...(was === r.key ? { background: r.key === "A" ? "#5dff9c" : r.key === "B" ? "#9fe3ff" : r.key === "C" ? "#ff9b9b" : "#cfc8dd", color: "#0b0714" } : {}) }}>{r.label}</button>
        ))}
      </span>
      {mine ? <span data-next-rated={mine.says} style={{ fontSize: 10, color: mine.says === "saved" ? "#5dff9c" : "#ffd86b" }}>{mine.says === "saved" ? "Rating saved (your note goes with it)" : mine.says}</span> : null}
    </div>
  );
}

/** The ⏭ icon in a pane, and its card. */
export function NextIcon({ chat, feed }: { chat: NextChat; feed: NextFeed | null }) {
  const closed = useClosed();
  const all = React.useMemo(() => nextCards(feed, chat), [feed, chat]);
  const cards = React.useMemo(() => shownCards(all, closed), [all, closed]);
  const [open, setOpen] = React.useState(false);
  const [at, setAt] = React.useState<{ x: number; y: number } | null>(null);
  const [note, setNote] = React.useState("");
  const [said, setSaid] = React.useState<Record<string, string>>({});
  const [asked, setAsked] = React.useState("");
  const icon = React.useRef<HTMLButtonElement>(null);
  const card = React.useRef<HTMLDivElement>(null);
  /** Queue both's starts still to come: let go when the card closes, the pane goes, or it is pressed again. */
  const due = React.useRef(new Set<number>());
  const dropDue = React.useCallback(() => { due.current.forEach((t) => window.clearTimeout(t)); due.current.clear(); }, []);
  React.useEffect(() => (open ? dropDue : undefined), [open, dropDue]);
  React.useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!card.current?.contains(e.target as Node) && !icon.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  if (chat.id.startsWith("pending:")) return null;
  const closedAll = all.length > 0 && cards.length === 0;
  if (closedAll || (!cards.length && !wantsNext(chat))) return null;
  const toggle = () => {
    const r = icon.current?.getBoundingClientRect();
    if (r) setAt({ x: Math.max(8, Math.min(window.innerWidth - 328, r.left)), y: Math.min(r.bottom + 6, window.innerHeight - 80) });
    setOpen((o) => !o);
  };
  const go = (x: NextChat) => void start(x, note).then((w) => setSaid((m) => ({ ...m, [codeOf(x)]: w })));
  const both = () => {
    dropDue();
    cards.forEach((x, i) => { const t = window.setTimeout(() => { due.current.delete(t); go(x); }, i * 1200); due.current.add(t); });
  };
  const has = cards.length > 0;
  return (
    <>
      <button ref={icon} type="button" data-next-icon={codeOf(chat)} data-next-count={cards.length} aria-expanded={open}
        title={has ? `Next: ${cards.map((x) => `${x.emoji ?? ""} ${codeOf(x)}`).join(" or ")} (open its task card)` : "Its next task: none written yet (open to ask for one)"}
        onClick={(e) => { e.stopPropagation(); toggle(); }}
        className="shrink-0 rounded font-bold" style={{ height: 18, padding: "0 5px", fontSize: 10.5, lineHeight: "16px", color: has ? "#c9f7ff" : "#8f899e", background: "rgba(0,0,0,.35)", border: `1px solid ${has ? "rgba(120,220,255,.6)" : "rgba(255,255,255,.2)"}` }}>
        ⏭{cards.length > 1 ? <sup style={{ fontSize: 8, marginLeft: 1 }}>{cards.length}</sup> : null}
      </button>
      {open && at ? createPortal(
        <div ref={card} data-next-card={codeOf(chat)} role="dialog" aria-label={`Next task after ${codeOf(chat)}`} onClick={(e) => e.stopPropagation()}
          style={{ position: "fixed", left: at.x, top: at.y, zIndex: 200, width: 320, maxHeight: "70vh", overflowY: "auto", display: "flex", flexDirection: "column", gap: 7, padding: 10, borderRadius: 12, fontFamily: SANS, background: "rgba(14,10,24,.97)", border: "1px solid rgba(255,255,255,.28)", boxShadow: "0 12px 32px rgba(0,0,0,.6)" }}>
          <span style={{ fontSize: 11, fontWeight: 800, color: "#a59fb8" }}>⏭ After {chat.emoji ?? ""} {codeOf(chat)}{cards.length > 1 ? ": queue either or both" : ""}</span>
          {has ? cards.map((x) => <Task key={x.id} x={x} alt={isAlt(x, cards)} said={said[codeOf(x)]} onStart={() => go(x)} />) : (
            <div data-next-none="" style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 11, color: "#e9e4f7" }}>
              No follow-on written yet.
              <button type="button" data-next-ask="" style={{ ...ghost, alignSelf: "flex-start" }}
                onClick={() => void post(`${HELPER_ORIGIN}/lanes/press`, askNextPress(chat), true).then((r) => setAsked(r.ok ? "Asked: it writes one at its next turn" : r.says))}>Ask it for one</button>
              {asked ? <span data-next-asked="" style={{ fontSize: 10, color: "#c9f7ff" }}>{asked}</span> : null}
            </div>
          )}
          <textarea data-next-note="" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="A note that goes with the start (and with a rating)"
            style={{ resize: "vertical", minHeight: 34, padding: "5px 7px", borderRadius: 7, fontSize: 11, fontFamily: SANS, color: "#f6f1ff", background: "rgba(0,0,0,.4)", border: "1px solid rgba(255,255,255,.22)" }} />
          <span style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
            {cards.length > 1 ? <button type="button" data-next-both="" style={btn("#5dff9c")} onClick={both}>Queue both</button> : null}
            {has ? <button type="button" data-next-close="" title="Forget this card (it stays in lanes.json; only this card goes)" style={ghost} onClick={() => { closeCodes(cards.map(codeOf)); setOpen(false); }}>Close</button> : null}
          </span>
          <Assume feed={feed} x={chat} note={note} />
          {cards.map((x) => <Assume key={x.id} feed={feed} x={x} note={note} />)}
        </div>, document.body) : null}
    </>
  );
}
