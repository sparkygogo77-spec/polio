"use client";
/**
 * 📊 INFOLINE (J, 26 Nov: "I want iterations on what my single info line should look like, if i have to hover multiple
 * things … all the information its always there"): ONE line on a chat card that carries everything J ticked in "Every
 * chat card shows", always in view. Four looks for his picture round (nothing is chosen yet; the card keeps its
 * old look until this browser is told one, as the PC bar's round did with `polio.manager.pcbar`):
 *
 *   a  codes    a small icon and a short code per fact, on its own line under the name
 *   b  gauges   each fact as a small drawing with its number (ring, pips, bar, notches)
 *   c  in the tracker   the facts sit at the right end of the thick tracker pill; one line in all
 *   d  on the name's line   bare numbers after the name; the card is one line when nothing needs him
 *
 * `ModelMark`: the model as a small mark with the effort beside it (J: "model and effort should be smaller maybe a
 * icon to identify models ill pick later"); three sets for the same round.
 */
import * as React from "react";
import { AlarmClock, BookOpen, Briefcase, CircleCheck, Activity, Hand, Pause, Clock, Cog, Coins, Crown, FileDown, FilePen, Flag, Folder, Footprints, GitMerge, Hourglass, LayoutGrid, Leaf, MessageSquare, Minimize2, Moon, Package, PenLine, Repeat, RotateCw, Tag, Users } from "lucide-react";
import type { LaneChat } from "../lanes";
import { modelOf } from "../manager";
import { useWatch, useWatching } from "../watch/store";
import { compactionsOf, jobsOf, tokens, type Spent } from "../watch/watch";
import { moreOf, shortSpan, type FeedKey, type FeedPicks } from "./feedWords";
import { tightAge } from "./PanePolish";

export type InfoLook = "0" | "a" | "b" | "c" | "d";
export type MarkSet = "a" | "b" | "c";
export const INFOLINE_KEY = "polio.infoline", MODELMARK_KEY = "polio.modelmark";
export const readLook = (): InfoLook => { try { const v = localStorage.getItem(INFOLINE_KEY); return v === "a" || v === "b" || v === "c" || v === "d" ? v : "0"; } catch { return "0"; } };
export const readMarkSet = (): MarkSet => { try { const v = localStorage.getItem(MODELMARK_KEY); return v === "b" || v === "c" ? v : "a"; } catch { return "a"; } };

const INK = "#f6f1ff", DIM = "#a9b6c8";
const SANS = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";
/** A colour means one thing here: red waits on J, amber is over a limit, green is ready; the rest is plain. */
const TONE = { plain: INK, dim: DIM, warn: "#ffb84d", need: "#ff8a8a", good: "#3dffae" } as const;
type Tone = keyof typeof TONE;
type IconT = typeof Clock;

interface Mark { key: FeedKey; Icon: IconT; short: string; words: string; tone: Tone; share?: number; pips?: [number, number]; notches?: number }

const MORE_ICON: Partial<Record<FeedKey, IconT>> = { ran: Hourglass, left: Footprints, waited: AlarmClock, wrote: PenLine, requests: Repeat, helpers: Users, jobs: Cog, edits: FilePen, messages: MessageSquare, quiet: Moon, job: Briefcase, area: LayoutGrid, kind: Tag, folder: Folder };
const STATE: Record<string, { Icon: IconT; tone: Tone; words: string }> = { work: { Icon: Activity, tone: "good", words: "working" }, need: { Icon: Hand, tone: "need", words: "waits on you" }, done: { Icon: CircleCheck, tone: "dim", words: "finished" }, park: { Icon: Pause, tone: "dim", words: "parked" } };
const TURNS = 5;

/** Every ticked fact this card can say now, in one fixed order (so the same fact sits in the same place on every card). */
export function marksOf(chat: LaneChat, picks: FeedPicks, x: { now: number; age: string; spent: Spent | null; helpers: number; jobs: number; askedAt: (string | number)[]; coordName?: (id: string) => string }): Mark[] {
  const out: Mark[] = [];
  if (picks.state) { const s = STATE[chat.state] ?? STATE.park!; out.push({ key: "state", Icon: s.Icon, short: s.words, words: `It is ${s.words}`, tone: s.tone }); }
  if (picks.steps && typeof chat.steps === "number") {
    const b = typeof chat.budget === "number" && chat.budget > 0 ? chat.budget : null;
    out.push({ key: "steps", Icon: Footprints, short: b ? `${chat.steps}/${b}` : String(chat.steps), words: b ? `${chat.steps} steps taken of its ${b}` : `${chat.steps} steps taken`, tone: b && chat.steps > b ? "warn" : "plain", share: b ? Math.min(1, chat.steps / b) : undefined });
  }
  if (picks.turns && typeof chat.turns === "number") out.push({ key: "turns", Icon: RotateCw, short: `${chat.turns}/${TURNS}`, words: `${chat.turns} of ${TURNS} turns taken`, tone: chat.turns >= TURNS ? "warn" : "plain", pips: [chat.turns, TURNS] });
  if (picks.spent && x.spent) out.push({ key: "spent", Icon: Coins, short: tokens(x.spent.total), words: `${tokens(x.spent.total)} tokens spent so far`, tone: "plain", share: Math.max(0.04, Math.min(1, Math.log10(Math.max(1, x.spent.total) / 1e5) / Math.log10(200))) });
  const sq = picks.compacted ? compactionsOf(chat, x.spent) : null;
  if (sq !== null) out.push({ key: "compacted", Icon: Minimize2, short: `${sq}×`, words: `Its context was compacted ${sq} ${sq === 1 ? "time" : "times"}`, tone: sq > 0 ? "warn" : "dim", notches: sq });
  if (picks.coordinator && chat.runBy) { const n = x.coordName?.(chat.runBy) ?? ""; if (n) out.push({ key: "coordinator", Icon: Flag, short: n, words: `Started by ${n}`, tone: "plain" }); }
  if (picks.files && chat.files?.length) out.push({ key: "files", Icon: FileDown, short: String(chat.files.length), words: `${chat.files.length} finished for you`, tone: "good" });
  if (picks.made && chat.products?.length) out.push({ key: "made", Icon: Package, short: String(chat.products.length), words: `Made ${chat.products.length} before`, tone: "plain" });
  if (picks.merge && chat.toMerge) out.push({ key: "merge", Icon: GitMerge, short: "merge", words: "Ready to merge", tone: "good" });
  for (const m of moreOf(chat, picks, { now: x.now, askedAt: x.askedAt, spent: x.spent, helpers: x.helpers, jobs: x.jobs }))
    out.push({ key: m.key, Icon: MORE_ICON[m.key] ?? Tag, short: m.words.replace(/^(ran|asked|wrote|quiet) /, "").replace(/ (ago|steps left|requests|left running|messages?|helpers?|files? written)$/, ""), words: m.words, tone: m.key === "waited" ? "need" : m.key === "quiet" ? "warn" : "plain" });
  /* The age is always last: the right end of the line, where it sat on the card before. */
  if (picks.age && x.age) out.push({ key: "age", Icon: Clock, short: tightAge(x.age), words: `Last step ${x.age} ago`, tone: "dim" });
  return out;
}

/* ------------------------------------------------------------ the model, small */

const FAMILY: Record<string, { tint: string; letter: string; Icon: IconT }> = {
  fable: { tint: "#c9a6ff", letter: "F", Icon: BookOpen }, opus: { tint: "#ffd76a", letter: "O", Icon: Crown },
  sonnet: { tint: "#7fd6ff", letter: "S", Icon: PenLine }, haiku: { tint: "#9df0b0", letter: "H", Icon: Leaf },
};
const LEVEL: Record<string, number> = { low: 1, medium: 2, high: 3, xhigh: 4, max: 5 };
function Shape({ fam, tint }: { fam: string; tint: string }) {
  const d = fam === "fable" ? "M6 .6 7.6 4.3 11.5 4.7 8.6 7.3 9.4 11.2 6 9.2 2.6 11.2 3.4 7.3 .5 4.7 4.4 4.3Z" : fam === "opus" ? "M6 .8 11.2 6 6 11.2 .8 6Z" : fam === "sonnet" ? "M6 1.2 11.3 10.6H.7Z" : "";
  return <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden>{d ? <path d={d} fill={tint} /> : <circle cx={6} cy={6} r={4.6} fill={tint} />}</svg>;
}
/** The model as one small mark in its family's colour, the effort beside it. Three sets; the words are on hover. */
export function ModelMark({ chat, set }: { chat: Pick<LaneChat, "model" | "effort">; set: MarkSet }) {
  const m = modelOf(chat);
  if (!m) return null;
  const fam = Object.keys(FAMILY).find((f) => m.model.toLowerCase().includes(f)) ?? "opus";
  const f = FAMILY[fam]!, lv = LEVEL[m.effort.toLowerCase()] ?? 0;
  const said = [m.model, m.effort].filter(Boolean).join(" · ");
  const bars = lv ? <svg width={11} height={10} viewBox="0 0 11 10" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={i * 2.2} y={8 - i * 1.8} width={1.5} height={2 + i * 1.8} rx={0.5} fill={i < lv ? f.tint : "rgba(255,255,255,.22)"} />)}</svg> : null;
  return (
    <span data-info="model" data-model-mark={set} data-model-family={fam} title={said} aria-label={said} className="inline-flex shrink-0 items-center" style={{ gap: 2 }}>
      {set === "a" ? <><Shape fam={fam} tint={f.tint} />{bars}</> : null}
      {set === "b" ? (
        <svg width={15} height={15} viewBox="0 0 15 15" aria-hidden>
          <circle cx={7.5} cy={7.5} r={6.4} fill="none" stroke="rgba(255,255,255,.2)" strokeWidth={1.6} />
          {lv ? <circle cx={7.5} cy={7.5} r={6.4} fill="none" stroke={f.tint} strokeWidth={1.6} strokeDasharray={`${(2 * Math.PI * 6.4 * lv / 5).toFixed(2)} 99`} transform="rotate(-90 7.5 7.5)" /> : null}
          <text x={7.5} y={10.3} textAnchor="middle" fontSize={7.6} fontWeight={900} fontFamily={SANS} fill={f.tint}>{f.letter}</text>
        </svg>
      ) : null}
      {set === "c" ? <><f.Icon style={{ width: 12, height: 12, color: f.tint }} strokeWidth={2.4} />{m.effort ? <sup style={{ font: `800 8px/1 ${SANS}`, color: f.tint, marginLeft: -1 }}>{m.effort === "xhigh" ? "X" : m.effort.slice(0, 1).toUpperCase()}</sup> : null}</> : null}
    </span>
  );
}

/* ------------------------------------------------------------ the line */

function Gauge({ m }: { m: Mark }) {
  const tint = TONE[m.tone];
  if (m.pips) return <span aria-hidden className="inline-flex items-center" style={{ gap: 1.5 }}>{Array.from({ length: m.pips[1] }, (_, i) => <span key={i} style={{ width: 4, height: 9, borderRadius: 1.5, background: i < m.pips![0] ? tint : "rgba(255,255,255,.2)" }} />)}{m.pips[0] > m.pips[1] ? <b style={{ fontSize: 9, color: tint }}>+{m.pips[0] - m.pips[1]}</b> : null}</span>;
  if (m.key === "steps" && m.share !== undefined) { const r = 5, c = 2 * Math.PI * r; return <svg width={14} height={14} viewBox="0 0 14 14" aria-hidden><circle cx={7} cy={7} r={r} fill="none" stroke="rgba(255,255,255,.22)" strokeWidth={2.6} /><circle cx={7} cy={7} r={r} fill="none" stroke={tint} strokeWidth={2.6} strokeDasharray={`${(c * m.share).toFixed(2)} ${c.toFixed(2)}`} transform="rotate(-90 7 7)" /></svg>; }
  if (m.share !== undefined) return <span aria-hidden style={{ width: 22, height: 6, borderRadius: 3, background: "rgba(255,255,255,.2)", overflow: "hidden", display: "inline-block" }}><span style={{ display: "block", width: `${Math.round(m.share * 100)}%`, height: "100%", background: tint }} /></span>;
  if (m.notches !== undefined) return <span aria-hidden className="inline-flex items-end" style={{ gap: 1.5, height: 10 }}>{m.notches ? Array.from({ length: Math.min(6, m.notches) }, (_, i) => <span key={i} style={{ width: 2, height: 9, background: tint, borderRadius: 1 }} />) : <span style={{ width: 8, height: 2, background: "rgba(255,255,255,.3)", borderRadius: 1, marginBottom: 4 }} />}</span>;
  return <m.Icon aria-hidden style={{ width: 11, height: 11, color: tint, opacity: 0.9 }} strokeWidth={2.4} />;
}

export interface InfoLineProps { chat: LaneChat; picks: FeedPicks; look: Exclude<InfoLook, "0">; set: MarkSet; now: number; age: string; askedAt: (string | number)[]; lead?: React.ReactNode; coordName?: (id: string) => string }
/** The one info line. Each fact names itself on hover (a short summary), but its number is always in view. */
export function InfoLine({ chat, picks, look, set, now, age, askedAt, lead, coordName }: InfoLineProps) {
  useWatching();
  const mine = useWatch((s) => s.read?.chats[chat.id] ?? null);
  const read = useWatch((s) => s.read);
  const marks = marksOf(chat, picks, { now, age, spent: mine?.spent ?? null, helpers: (mine?.helpers ?? []).filter((h) => !h.finished).length, jobs: jobsOf(read, chat).length, askedAt, coordName });
  const model = picks.model ? <ModelMark chat={chat} set={set} /> : null;
  if (!marks.length && !model && !lead) return null;
  const sum = marks.map((m) => m.words).join(" · ");
  const wrap: React.CSSProperties = { font: `800 10.5px/1 ${SANS}`, fontVariantNumeric: "tabular-nums", textShadow: "none", letterSpacing: ".01em" };
  const cell = (m: Mark, body: React.ReactNode, gap = 3) => <span key={m.key} data-info={m.key} data-info-tone={m.tone} title={m.words} className="inline-flex shrink-0 items-center" style={{ gap, color: TONE[m.tone], ...(m.key === "age" && look !== "d" ? { marginLeft: "auto" } : {}) }}>{body}</span>;
  const all = (
    <>
      {lead}{model}
      {marks.map((m) => look === "b" ? cell(m, <><Gauge m={m} />{m.pips || m.notches ? null : <span>{m.short}</span>}</>, 3)
        : look === "d" || look === "c" ? cell(m, <span>{m.short}</span>)
        : cell(m, <><m.Icon aria-hidden style={{ width: 11, height: 11, opacity: 0.85 }} strokeWidth={2.4} /><span>{m.short}</span></>, 2))}
    </>
  );
  if (look === "c") return <span data-info-line="c" aria-label={sum} className="inline-flex shrink-0 items-center" style={{ ...wrap, fontSize: 10, gap: 6, paddingLeft: 7, marginLeft: 2, borderLeft: "1px solid rgba(255,255,255,.28)" }}>{all}</span>;
  if (look === "d") return <span data-info-line="d" aria-label={sum} className="inline-flex min-w-0 flex-1 items-center justify-end overflow-hidden" style={{ ...wrap, gap: 7 }}>{all}</span>;
  return (
    <div data-info-line={look} aria-label={sum} onClick={(e) => e.stopPropagation()} className="flex min-w-0 shrink-0 items-center overflow-hidden whitespace-nowrap"
      style={{ ...wrap, height: 20, boxSizing: "border-box", gap: look === "b" ? 9 : 8, padding: "0 2px" }}>{all}</div>
  );
}

export { shortSpan };
