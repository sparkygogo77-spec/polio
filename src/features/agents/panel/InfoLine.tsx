"use client";
/**
 * 📊 INFOLINE (J, 26 Nov: "I want iterations on what my single info line should look like, if i have to hover multiple
 * things … all the information its always there"): ONE line on a chat card that carries everything J ticked in "Every
 * chat card shows", always in view. J chose look A of the round: a small icon and a short code per fact, on its own
 * line under the name (the three other looks are gone).
 *
 * `ModelMark`: the model as one small mark (J on the round's "Picture and a letter": "This one looks better, make
 * colors brighter neon and give me a bunch of iteration attempts at icons, planets could be fine emphasizing shape for
 * the model by size, fable would be jupiter … effort should show on hover and click cycle to set"). Six sets for his
 * rounds (`polio.modelmark`, p1 to p6, then q1 to q6 after "More attempts"; nothing is chosen yet, so "p4", his tweaked pick made neon, stands in). The
 * effort is on hover; a press asks for the next effort.
 */
import * as React from "react";
import { useClock } from "@/core/lib/useClock";
import { AlarmClock, BookOpen, Briefcase, CircleCheck, Activity, Hand, Pause, Clock, Cog, Coins, Crown, Feather, FileDown, FilePen, Flag, Folder, Footprints, Gem, GitMerge, Hourglass, LayoutGrid, Leaf, MessageSquare, Minimize2, Moon, Package, PenLine, Repeat, RotateCw, Sparkles, Tag, Users } from "lucide-react";
import { ageOf, type LaneChat } from "../lanes";
import { EFFORTS, modelOf } from "../manager";
import { useWatch, useWatching } from "../watch/store";
import { compactionsOf, jobsOf, tokens, type Spent } from "../watch/watch";
import { moreOf, type FeedKey, type FeedPicks } from "./feedWords";
import { tightAge } from "./PanePolish";
import { depthOf, readDepthLook, type DepthLook } from "./depth";
import { inkOf, skillsOf } from "./skills";
import { DepthMark, FolderKey } from "./StatusBits";
import { PICKED, pickedOnce } from "@/features/agents/picks";
import { Timers, TokensKey } from "./TickerBits";
import { TokenLine } from "./TokenLine";
import { colourFor } from "../livework/live";

export type MarkSet = "p1" | "p2" | "p3" | "p4" | "p5" | "p6" | "q1" | "q2" | "q3" | "q4" | "q5" | "q6" | "r1";
export const MARK_SETS: readonly MarkSet[] = ["p1", "p2", "p3", "p4", "p5", "p6", "q1", "q2", "q3", "q4", "q5", "q6", "r1"];
export const MODELMARK_KEY = "polio.modelmark";
/* 🎛 CPANELBAR (J, 8 Dec 03:25: "i need new model icons"): r1, a new set, is the default once (his own switching after is kept). */
export const NEW_MARK_SET: MarkSet = "r1";
export const readMarkSet = (): MarkSet => { try { if (pickedOnce("cpanelbar-model-r1")) { pickedOnce("infoline-model-3"); localStorage.setItem(MODELMARK_KEY, NEW_MARK_SET); return NEW_MARK_SET; } if (pickedOnce("infoline-model-3")) { localStorage.setItem(MODELMARK_KEY, PICKED["infoline-model-3"]); return PICKED["infoline-model-3"]; } const v = localStorage.getItem(MODELMARK_KEY) as MarkSet | null; return v && MARK_SETS.includes(v) ? v : NEW_MARK_SET; } catch { return NEW_MARK_SET; } }; // J picked B, neon line planets (q2), 29 Nov

const INK = "#f6f1ff", DIM = "#a9b6c8";
const SANS = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";
/** A colour means one thing here: red waits on J, amber is over a limit, green is ready; the rest is plain. */
const TONE = { plain: INK, dim: DIM, warn: "#ffb84d", need: "#ff8a8a", good: "#3dffae" } as const;
type Tone = keyof typeof TONE;
type IconT = typeof Clock;

interface Mark { key: FeedKey; Icon: IconT; short: string; words: string; tone: Tone }

const MORE_ICON: Partial<Record<FeedKey, IconT>> = { ran: Hourglass, left: Footprints, waited: AlarmClock, wrote: PenLine, requests: Repeat, helpers: Users, jobs: Cog, edits: FilePen, messages: MessageSquare, quiet: Moon, job: Briefcase, area: LayoutGrid, kind: Tag, folder: Folder };
const STATE: Record<string, { Icon: IconT; tone: Tone; words: string }> = { work: { Icon: Activity, tone: "good", words: "working" }, need: { Icon: Hand, tone: "need", words: "waits on you" }, done: { Icon: CircleCheck, tone: "dim", words: "finished" }, park: { Icon: Pause, tone: "dim", words: "parked" }, rest: { Icon: Pause, tone: "dim", words: "idle" } };
const TURNS = 5;

/** Every ticked fact this card can say now, in one fixed order (so the same fact sits in the same place on every card). */
const SHOW_STARTED_BY: boolean = false;
export function marksOf(chat: LaneChat, picks: FeedPicks, x: { now: number; age: string; spent: Spent | null; helpers: number; jobs: number; askedAt: (string | number)[]; coordName?: (id: string) => string }): Mark[] {
  const out: Mark[] = [];
  if (picks.state) { const s = STATE[chat.state] ?? STATE.park!; out.push({ key: "state", Icon: s.Icon, short: s.words, words: `It is ${s.words}`, tone: s.tone }); }
  if (picks.steps && typeof chat.steps === "number") {
    const b = typeof chat.budget === "number" && chat.budget > 0 ? chat.budget : null;
    out.push({ key: "steps", Icon: Footprints, short: b ? `${chat.steps}/${b}` : String(chat.steps), words: b ? `${chat.steps} steps taken of its ${b}` : `${chat.steps} steps taken`, tone: b && chat.steps > b ? "warn" : "plain" });
  }
  if (picks.turns && typeof chat.turns === "number" && chat.kind === "coordinator") out.push({ key: "turns", Icon: RotateCw, short: `${chat.turns}/${TURNS}`, words: `${chat.turns} of ${TURNS} turns taken`, tone: chat.turns >= TURNS ? "warn" : "plain" });
  if (picks.spent && x.spent) out.push({ key: "spent", Icon: Coins, short: tokens(x.spent.total), words: `${tokens(x.spent.total)} tokens spent so far`, tone: "plain" });
  const sq = picks.compacted ? compactionsOf(chat, x.spent) : null;
  if (sq !== null) out.push({ key: "compacted", Icon: Minimize2, short: `${sq}×`, words: `Its context was compacted ${sq} ${sq === 1 ? "time" : "times"}`, tone: sq > 0 ? "warn" : "dim" });
  /* 🖥 CPANEL5 (J, 6 Dec: "I dont like seeing the started by coordinator line, its redundant"): never drawn. */
  if (SHOW_STARTED_BY && picks.coordinator && chat.runBy) { const n = x.coordName?.(chat.runBy) ?? ""; if (n) out.push({ key: "coordinator", Icon: Flag, short: n, words: `Started by ${n}`, tone: "plain" }); }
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

/** Neon, one colour per model family (the colour means the family, nothing else); `size`: bigger model, bigger planet. */
const FAMILY: Record<string, { tint: string; size: number; a: IconT; b: IconT }> = {
  fable: { tint: "#ff4dff", size: 17, a: BookOpen, b: Sparkles }, opus: { tint: "#ffd400", size: 14, a: Crown, b: Gem },
  sonnet: { tint: "#00e5ff", size: 11, a: PenLine, b: Feather }, haiku: { tint: "#39ff14", size: 8, a: Leaf, b: Leaf },
};
export const familyOf = (model: string): string => Object.keys(FAMILY).find((f) => model.toLowerCase().includes(f)) ?? "opus";

/**
 * 📊 INFOLINE 2 (J pressed "More attempts" on the round of six, 27 Nov): six more sets, q1 to q6. Same neon per family
 * and the same rule (the bigger the model, the bigger or fuller its mark); what changes is how the planet is drawn.
 */
function Drawn2({ set, fam, uid }: { set: MarkSet; fam: string; uid: string }) {
  const f = FAMILY[fam]!, t = f.tint, glow: React.CSSProperties = { filter: `drop-shadow(0 0 2.5px ${t})`, overflow: "visible" };
  const dark = "rgba(4,6,12,.6)", rank = fam === "fable" ? 3 : fam === "opus" ? 2 : fam === "sonnet" ? 1 : 0;
  const s = f.size, c = s / 2, clip = `q-${set}-${uid}`;
  if (set === "q1" || set === "q6") {
    /* q1: four different worlds: Jupiter (bands, spot), Saturn (ring), Earth (land), a cratered moon. q6: the same, lit
       from the upper left with a shaded night side, so each reads as a ball. */
    const r = c - (fam === "opus" ? 2.2 : 0.6), lit = set === "q6";
    return (
      <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} aria-hidden style={glow}>
        <defs>
          <clipPath id={clip}><circle cx={c} cy={c} r={r} /></clipPath>
          {lit ? <radialGradient id={`${clip}-g`} cx="32%" cy="28%" r="80%"><stop offset="0" stopColor="#fff" stopOpacity={0.85} /><stop offset="0.35" stopColor="#fff" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={0.7} /></radialGradient> : null}
        </defs>
        <circle cx={c} cy={c} r={r} fill={t} />
        <g clipPath={`url(#${clip})`}>
          {fam === "fable" ? <><rect x={0} y={c - 5.2} width={s} height={1.7} fill={dark} /><rect x={0} y={c - 1.6} width={s} height={2.1} fill={dark} /><rect x={0} y={c + 3} width={s} height={1.5} fill={dark} /><ellipse cx={c + 3} cy={c + 1.4} rx={2.2} ry={1.2} fill="#fff" opacity={0.85} /></> : null}
          {fam === "opus" ? <rect x={0} y={c - 0.6} width={s} height={1.2} fill={dark} opacity={0.6} /> : null}
          {fam === "sonnet" ? <><path d={`M${c - 4} ${c - 3} q2 -2 4 0 q1 2 -1 3 q-3 1 -3 -3Z`} fill={dark} /><path d={`M${c + 1} ${c + 1} q3 -1 3 2 q-2 2 -3 -2Z`} fill={dark} /></> : null}
          {fam === "haiku" ? <><circle cx={c - 1.2} cy={c - 1} r={1} fill={dark} /><circle cx={c + 1.4} cy={c + 1.3} r={0.7} fill={dark} /></> : null}
          {lit ? <circle cx={c} cy={c} r={r} fill={`url(#${clip}-g)`} /> : null}
        </g>
        {fam === "opus" ? <ellipse cx={c} cy={c} rx={c - 0.4} ry={2} fill="none" stroke={t} strokeWidth={1.3} transform={`rotate(-20 ${c} ${c})`} /> : null}
      </svg>
    );
  }
  if (set === "q2") {
    /* Line art: the planet as a thin neon outline, nothing filled. */
    const r = c - (fam === "opus" ? 2.2 : 1);
    return (
      <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} aria-hidden style={glow} fill="none" stroke={t} strokeWidth={1.4} strokeLinecap="round">
        <circle cx={c} cy={c} r={r} />
        {fam === "fable" ? <><path d={`M${c - r + 1.6} ${c - 2.6}H${c + r - 1.6}`} /><path d={`M${c - r + 0.6} ${c + 0.6}H${c + r - 0.6}`} /><path d={`M${c - r + 2.2} ${c + 3.6}H${c + r - 2.2}`} /></> : null}
        {fam === "opus" ? <ellipse cx={c} cy={c} rx={c - 0.6} ry={1.9} transform={`rotate(-20 ${c} ${c})`} /> : null}
        {fam === "sonnet" ? <path d={`M${c - r + 1} ${c}H${c + r - 1}`} /> : null}
      </svg>
    );
  }
  if (set === "q3") {
    /* A planet with the model's letter on it: size and letter both say it. */
    const z = [11, 13, 15, 17][rank]!;
    return (
      <svg width={z} height={z} viewBox={`0 0 ${z} ${z}`} aria-hidden style={glow}>
        <circle cx={z / 2} cy={z / 2} r={z / 2 - 0.5} fill={t} />
        <text x={z / 2} y={z / 2 + z * 0.24} textAnchor="middle" fontSize={z * 0.66} fontWeight={900} fontFamily={SANS} fill="#06080f">{fam.slice(0, 1).toUpperCase()}</text>
      </svg>
    );
  }
  if (set === "q4") {
    /* Stars, not planets: a sun with rays for Fable, then a six-point star, a four-point sparkle, a point of light. */
    const n = [0, 4, 6, 12][rank]!, z = [7, 12, 14, 17][rank]!, m = z / 2;
    if (!n) return <svg width={z} height={z} viewBox={`0 0 ${z} ${z}`} aria-hidden style={glow}><circle cx={m} cy={m} r={2.6} fill={t} /></svg>;
    const pts = Array.from({ length: n * 2 }, (_, i) => { const a = (Math.PI * i) / n - Math.PI / 2, rr = i % 2 ? m * (rank === 3 ? 0.62 : 0.36) : m - 0.4; return `${(m + Math.cos(a) * rr).toFixed(2)},${(m + Math.sin(a) * rr).toFixed(2)}`; }).join(" ");
    return <svg width={z} height={z} viewBox={`0 0 ${z} ${z}`} aria-hidden style={glow}><polygon points={pts} fill={t} />{rank === 3 ? <circle cx={m} cy={m} r={m * 0.34} fill="#fff" opacity={0.9} /> : null}</svg>;
  }
  /* q5: one small world and its rings: three rings for Fable, two, one, none. The more rings, the wider the mark. */
  const z = 8 + rank * 3.2, m = z / 2;
  return (
    <svg width={z} height={z} viewBox={`0 0 ${z} ${z}`} aria-hidden style={glow}>
      {Array.from({ length: rank }, (_, i) => <circle key={i} cx={m} cy={m} r={4.3 + i * 1.6} fill="none" stroke={t} strokeWidth={0.8} opacity={0.9 - i * 0.2} />)}
      <circle cx={m} cy={m} r={2.7} fill={t} />
    </svg>
  );
}

/** One mark of a set, drawn in the family's neon with a soft glow. */
/**
 * 🎛 CPANELBAR r1 (J, 8 Dec 03:25: "i need new model icons"): a small rounded tile in the family's neon, its own sign
 * drawn dark on it: Fable a four-point star, Opus a crown, Sonnet a wave, Haiku a leaf. The bigger the model, the
 * bigger the tile, so size still says rank at a glance.
 */
function ModelTile({ fam }: { fam: string }) {
  const t = FAMILY[fam]!.tint, rank = fam === "fable" ? 3 : fam === "opus" ? 2 : fam === "sonnet" ? 1 : 0;
  const z = [11, 13, 15, 17][rank]!;
  const ink = "#07080f";
  const sign = fam === "fable" ? <path d="M8 2.2 L9.3 6.7 L13.8 8 L9.3 9.3 L8 13.8 L6.7 9.3 L2.2 8 L6.7 6.7 Z" fill={ink} />
    : fam === "opus" ? <path d="M3 11.5 L3.4 5 L6 7.6 L8 3.6 L10 7.6 L12.6 5 L13 11.5 Z" fill={ink} />
    : fam === "sonnet" ? <path d="M2.6 9 q1.35 -3 2.7 0 t2.7 0 t2.7 0 t2.7 0" fill="none" stroke={ink} strokeWidth={1.8} strokeLinecap="round" />
    : <path d="M4 12 Q4 4.5 12 4 Q11.5 11.5 4 12 Z M4.2 11.8 L9.2 6.8" fill={ink} stroke={ink} strokeWidth={0.6} />;
  return (
    <svg data-model-tile={fam} width={z} height={z} viewBox="0 0 16 16" aria-hidden style={{ filter: `drop-shadow(0 0 2px ${t})`, overflow: "visible" }}>
      <rect x={0.5} y={0.5} width={15} height={15} rx={4} fill={t} />
      <rect x={0.5} y={0.5} width={15} height={7} rx={4} fill="#fff" opacity={0.18} />
      {sign}
    </svg>
  );
}

function Drawn({ set, fam, uid }: { set: MarkSet; fam: string; uid: string }) {
  const f = FAMILY[fam]!, t = f.tint, glow: React.CSSProperties = { filter: `drop-shadow(0 0 2.5px ${t})`, overflow: "visible" };
  const dark = "rgba(4,6,12,.55)";
  if (set === "r1") return <ModelTile fam={fam} />;
  if (set.startsWith("q")) return <Drawn2 set={set} fam={fam} uid={uid} />;
  if (set === "p4" || set === "p5") { const Icon = set === "p4" ? f.a : f.b; return <Icon aria-hidden style={{ width: 13, height: 13, color: t, ...glow }} strokeWidth={2.5} />; }
  if (set === "p1") {
    /* Real planets, sized by model: Jupiter with its bands and spot, Saturn with its ring, Neptune with a streak, a small moon. */
    const s = f.size, r = s / 2 - (fam === "opus" ? 2 : 0.6), c = s / 2, clip = `pm-${uid}`;
    return (
      <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} aria-hidden style={glow}>
        <defs><clipPath id={clip}><circle cx={c} cy={c} r={r} /></clipPath></defs>
        <circle cx={c} cy={c} r={r} fill={t} />
        {fam === "fable" ? <g clipPath={`url(#${clip})`}><rect x={0} y={c - 5.2} width={s} height={1.7} fill={dark} /><rect x={0} y={c - 1.6} width={s} height={2.1} fill={dark} /><rect x={0} y={c + 3} width={s} height={1.5} fill={dark} /><ellipse cx={c + 3} cy={c + 1.4} rx={2.2} ry={1.2} fill="#fff" opacity={0.85} /></g> : null}
        {fam === "opus" ? <ellipse cx={c} cy={c} rx={s / 2 - 0.4} ry={2} fill="none" stroke={t} strokeWidth={1.3} transform={`rotate(-20 ${c} ${c})`} /> : null}
        {fam === "sonnet" ? <g clipPath={`url(#${clip})`}><rect x={0} y={c - 1.8} width={s} height={1.3} fill={dark} /></g> : null}
      </svg>
    );
  }
  if (set === "p2") {
    /* Plain discs: only the size says the model. */
    const s = f.size;
    return <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} aria-hidden style={glow}><circle cx={s / 2} cy={s / 2} r={s / 2 - 0.6} fill={t} /><circle cx={s / 2 - s * 0.16} cy={s / 2 - s * 0.16} r={s * 0.14} fill="#fff" opacity={0.6} /></svg>;
  }
  if (set === "p3") {
    /* A planet and its moons: three for Fable, two, one, none. */
    const n = fam === "fable" ? 3 : fam === "opus" ? 2 : fam === "sonnet" ? 1 : 0, s = 16, c = 8;
    return (
      <svg width={s} height={s} viewBox="0 0 16 16" aria-hidden style={glow}>
        <circle cx={c} cy={c} r={3.4} fill={t} />
        {n ? <circle cx={c} cy={c} r={6.6} fill="none" stroke={t} strokeWidth={0.7} opacity={0.6} /> : null}
        {[[14.6, 8], [4.7, 2.3], [4.7, 13.7]].slice(0, n).map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.5} fill="#fff" />)}
      </svg>
    );
  }
  /* p6: moon phases, one size: full for Fable, then gibbous, half, a thin crescent. */
  const cut = fam === "fable" ? null : fam === "opus" ? 3.4 : fam === "sonnet" ? 0 : -3.2, clip = `pp-${uid}`;
  return (
    <svg width={14} height={14} viewBox="0 0 14 14" aria-hidden style={glow}>
      <defs><clipPath id={clip}><circle cx={7} cy={7} r={6} /></clipPath></defs>
      <circle cx={7} cy={7} r={6} fill={cut === null ? t : "rgba(255,255,255,.14)"} />
      {cut !== null ? <g clipPath={`url(#${clip})`}>{cut === 0 ? <rect x={7} y={0} width={7} height={14} fill={t} /> : cut > 0 ? <><rect x={7} y={0} width={7} height={14} fill={t} /><ellipse cx={7} cy={7} rx={cut} ry={6} fill={t} /></> : <><rect x={7} y={0} width={7} height={14} fill={t} /><ellipse cx={7} cy={7} rx={-cut} ry={6} fill="rgb(22,26,36)" /></>}</g> : null}
    </svg>
  );
}

/**
 * The model as one small mark in its family's neon. The effort is not drawn: it is on hover, and each press asks for
 * the next effort (low, medium, high, xhigh, max, then low again) the same way the model chip's Ask does.
 */
export function ModelMark({ chat, set, asked = null, onEffort }: { chat: Pick<LaneChat, "id" | "model" | "effort">; set: MarkSet; asked?: { model: string; effort: string } | null; onEffort?: (model: string, effort: string) => void }) {
  const m = modelOf(chat);
  if (!m) return null;
  const fam = familyOf(m.model);
  const shown = asked?.effort || m.effort;
  const at = (EFFORTS as readonly string[]).indexOf(shown.toLowerCase());
  const next = EFFORTS[(at + 1) % EFFORTS.length]!;
  const said = `${[m.model, shown].filter(Boolean).join(" · ")}${asked && asked.effort !== m.effort ? " asked" : ""}${onEffort ? ` · press for ${next}` : ""}`;
  return (
    <button type="button" data-info="model" data-model-mark={set} data-model-family={fam} data-model-effort={shown} title={said} aria-label={said} disabled={!onEffort}
      onClick={(e) => { e.stopPropagation(); onEffort?.(asked?.model || m.model, next); }} className="inline-flex shrink-0 items-center justify-center" style={{ minWidth: 18, height: 18, padding: 0, background: "transparent", border: 0, cursor: onEffort ? "pointer" : "default" }}>
      <Drawn set={set} fam={fam} uid={chat.id.replace(/[^a-z0-9]/gi, "")} />
    </button>
  );
}

/* ------------------------------------------------------------ the line */

export interface InfoLineProps { chat: LaneChat; picks: FeedPicks; set: MarkSet; now: number; age: string; askedAt: (string | number)[]; lead?: React.ReactNode; coordName?: (id: string) => string; asked?: { model: string; effort: string } | null; onEffort?: (model: string, effort: string) => void; /** 🧩 CPANELQ: the stop square, after the time. */ end?: React.ReactNode }
/** The one info line. Each fact names itself on hover (a short summary), but its number is always in view. */
export function InfoLine({ chat, picks, set, askedAt, lead, coordName, asked, onEffort, end }: InfoLineProps) {
  /* ⚡ GROUNDWORK: the line counts its own seconds; the panel round it does not draw again for them. */
  const now = useClock(), age = ageOf(chat.lastSeen || chat.sentAt, now);
  useWatching();
  const mine = useWatch((s) => s.read?.chats[chat.id] ?? null);
  const read = useWatch((s) => s.read);
  const marks = marksOf(chat, picks, { now, age, spent: mine?.spent ?? null, helpers: (mine?.helpers ?? []).filter((h) => !h.finished).length, jobs: jobsOf(read, chat).length, askedAt, coordName });
  const model = picks.model ? <ModelMark chat={chat} set={set} asked={asked} onEffort={onEffort} /> : null;
  /* 📊 STATUSLINE part 1: steps become the chat's depth (steps of its budget, tokens re-read, context full), in the
     look of J's round; the looks that carry the tokens re-read take the place of the spent count. */
  const [look, setLook] = React.useState<DepthLook>("a");
  React.useEffect(() => { setLook(readDepthLook()); const on = () => setLook(readDepthLook()); window.addEventListener("polio-depthlook", on); return () => window.removeEventListener("polio-depthlook", on); }, []);
  /* 📟 TICKER item 1 (J: "remove step count x/120, 31% context is fine"): the depth keeps its context only. */
  const deep = picks.steps && typeof chat.steps === "number" ? depthOf(chat, mine?.spent?.total ?? null) : null;
  const depth = deep && deep.ctxFill !== null ? { ...deep, steps: null, budget: null } : null;
  /* 📊 STATUSLINE part 4: "Builder" and the folder's name are one folder icon in the chat's colour; a press opens it. */
  const lane = chat.kind !== "coordinator" ? chat.lane?.trim() ?? "" : "";
  const folder = (picks.area || picks.folder) && lane ? <FolderKey key="folder-key" lane={lane} tint={inkOf(skillsOf(chat))?.a ?? "#7fd6ff"} chat={{ kit: chat.kit, area: chat.area, title: chat.title }} /> : null;
  /* 📟 TICKER items 1 to 3: no step counts, "wrote" is the token picture's, and the timers sit at the far right. */
  const shown = marks.filter((m) => m.key !== "area" && m.key !== "folder" && m.key !== "steps" && m.key !== "left" && m.key !== "wrote" && m.key !== "ran" && m.key !== "age" && !(depth && m.key === "spent" && (look === "b" || look === "e")));
  const hasTotal = !!(depth && depth.reread !== null && (look === "b" || look === "e")) || shown.some(m => m.key === "spent");
  const toks = <TokensKey spent={mine?.spent ?? null} ctx={chat} label={chat.name} />;
  const timers = <Timers row={chat} now={now} />;
  if (!shown.length && !model && !lead && !depth && !folder && !end) return null;
  return (
    <div data-info-line="a" aria-label={shown.map((m) => m.words).join(" · ")} onClick={(e) => e.stopPropagation()} className="flex min-w-0 shrink-0 items-center overflow-hidden whitespace-nowrap"
      style={{ font: `800 10.5px/1 ${SANS}`, fontVariantNumeric: "tabular-nums", textShadow: "none", letterSpacing: ".01em", height: 20, boxSizing: "border-box", gap: 4, padding: "0 2px" }}>
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
      {lead}{model}
      {depth ? <DepthMark d={depth} look={look} /> : null}
      {shown.map((m) => (
        <React.Fragment key={m.key}><span data-info={m.key} data-info-tone={m.tone} title={m.words} className="inline-flex shrink-0 items-center" style={{ gap: 2, color: TONE[m.tone] }}>
          <m.Icon aria-hidden style={{ width: 11, height: 11, opacity: 0.85 }} strokeWidth={2.4} /><span>{m.short}</span>
        </span></React.Fragment>
      ))}
      {toks}{/* 📈 TOKENGRAPH: its token line, step by step, in the look J picks */}<TokenLine showTotal={!hasTotal} id={chat.id} colour={colourFor(chat.id, chat.colour)} />{folder}
      </div>
      {/* 🧩 CPANELQ (J, 9 Dec: "put the button next to the 12h"): the stop square sits right after the newest-message time. */}
      <span data-info="end" className="inline-flex shrink-0 items-center" style={{ marginLeft: "auto", gap: 6 }}>{timers}{end}</span>
    </div>
  );
}
