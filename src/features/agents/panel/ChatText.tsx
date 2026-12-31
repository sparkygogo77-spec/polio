"use client";
/**
 * 🔤 CHATTEXT: the chat terminals' text as J sets it (see textPrefs.ts). `ChatTextKey` is the small "Aa" key with its
 * drop-down (size, font, how his lines and the chat's are told apart); `ChatLine` draws one terminal line by whose it
 * is; `NoteLines` draws J's message as numbered lines, each folded to one line until pressed.
 */
import { MessageWords } from "../panel/MessageWords";
import * as React from "react";
import { Bot, User } from "lucide-react";
import { CHAT_FONTS, FONT_ORDER, SIZE_MAX, SIZE_MIN, SIZE_STEP, TELL_PICKS, TELL_WORDS, NOTE_LABELS, loadOwnText, setOwnText, useOwnText, type ChatFont, YOU_TINT, lineColour, loadChatText, noteLines, pictureRuns, setChatText, useChatText, type ChatTextPrefs } from "./textPrefs";
import { SECTION_INK, boldRuns, sectionsOf } from "./sections";
import { BigPicture } from "./LinePicture";
import { noteLabel } from "../park/lines";
import { pointLinesOf } from "./pointLines";
import { PointLines } from "./PointAnswer";
import { Chip, WordChip } from "./chips/Chip";
import { sentRuns } from "./chips/sentChips";
import { TermWords, type Mark } from "@/features/terms/TermText";
import { WordsKey } from "@/features/terms/WordsKey";

const INK = "#f6f1ff", DIM = "#9aa6b8";
const MENU_W = 214;

/** The kept setting, loaded on first use. */
export function useChatTextPrefs(chatId?: string): ChatTextPrefs {
  React.useEffect(() => { loadChatText(); loadOwnText(); }, []);
  const size = useChatText((s) => s.size), font = useChatText((s) => s.font), tell = useChatText((s) => s.tell);
  const own = useOwnText((s) => (chatId ? s[chatId] : undefined));
  return { size: own?.size ?? size, font: own?.font ?? font, tell };
}

/** 🌈 NOTELINES: notes labelled A B C instead of 1 2 3 (the Aa menu's Notes row). */
export function useNoteAbc(): boolean {
  React.useEffect(() => { loadChatText(); }, []);
  return useChatText((s) => s.labels === "abc");
}

/** The style a terminal's list takes from the setting: size, font and weight (a line's own size is relative to it). */
export function chatTextStyle(p: ChatTextPrefs, scale = 1): React.CSSProperties {
  const f = CHAT_FONTS[p.font];
  return { fontSize: Math.round(p.size * scale * 2) / 2, fontFamily: f.family, fontWeight: f.weight, lineHeight: 1.45 };
}

export function ChatTextKey({ tone = "#9fe3ff", compact = false, chatId }: { tone?: string; compact?: boolean; chatId?: string }) {
  const p = useChatTextPrefs(chatId);
  const owned = useOwnText((s) => !!(chatId && s[chatId]));
  /* With a chat given, size and font are set for THIS pane only; Tell stays the one setting. */
  const put = (c: { size?: number; font?: ChatFont }) => (chatId ? setOwnText(chatId, c) : setChatText(c));
  const [open, setOpen] = React.useState(false);
  const abc = useNoteAbc();
  /* The menu opens toward the side with room: leftward from the key, or rightward when the key is near the left edge. */
  const [toRight, setToRight] = React.useState(false);
  const me = React.useRef<HTMLSpanElement>(null);
  const flip = () => { const r = me.current?.getBoundingClientRect(); setToRight(!!r && r.right - MENU_W < 8); setOpen((v) => !v); };
  React.useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!me.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", off, true); window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("pointerdown", off, true); window.removeEventListener("keydown", esc); };
  }, [open]);
  const pill = (on: boolean): React.CSSProperties => ({ height: 22, padding: "0 8px", borderRadius: 6, fontSize: 11, fontWeight: 800, color: on ? "#04121c" : INK, background: on ? tone : "transparent", border: `1px solid ${on ? tone : "rgba(255,255,255,.22)"}`, cursor: "pointer" });
  const h = compact ? 18 : 26;
  return (<>
    <span ref={me} data-chat-text="" style={{ position: "relative", display: "inline-flex" }} onClick={(e) => e.stopPropagation()}>
      <button type="button" data-chat-text-key="" aria-expanded={open} aria-label="Chat text: size, font, yours and the chat's"
        title={`Chat text: ${p.size}px · ${CHAT_FONTS[p.font].label} · ${TELL_WORDS[p.tell]}`} onClick={flip}
        style={{ height: h, minWidth: h, padding: "0 6px", borderRadius: compact ? 5 : 7, fontSize: compact ? 10.5 : 11.5, fontWeight: 800, color: INK, background: open ? "rgba(255,255,255,.12)" : "transparent", border: `1px solid ${open ? tone : "rgba(255,255,255,.22)"}`, cursor: "pointer" }}>
        Aa
      </button>
      {open ? (
        <span data-chat-text-menu="" role="dialog" aria-label="Chat text"
          style={{ position: "absolute", zIndex: 90, ...(toRight ? { left: 0 } : { right: 0 }), bottom: h + 6, width: MENU_W, display: "flex", flexDirection: "column", gap: 7, padding: "8px 9px", borderRadius: 9, background: "rgba(8,6,14,.97)", border: `1px solid ${tone}`, boxShadow: `0 0 12px ${tone}55`, color: INK, fontFamily: CHAT_FONTS.mono.family, fontSize: 11, textAlign: "left" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ color: DIM, width: 38 }}>Size</span>
            <button type="button" data-chat-text-smaller="" aria-label="Smaller text" disabled={p.size <= SIZE_MIN} onClick={() => put({ size: p.size - SIZE_STEP })} style={{ ...pill(false), opacity: p.size <= SIZE_MIN ? 0.4 : 1 }}>A−</button>
            <b data-chat-text-size={p.size} style={{ minWidth: 30, textAlign: "center" }}>{p.size}</b>
            <button type="button" data-chat-text-bigger="" aria-label="Bigger text" disabled={p.size >= SIZE_MAX} onClick={() => put({ size: p.size + SIZE_STEP })} style={{ ...pill(false), fontSize: 13, opacity: p.size >= SIZE_MAX ? 0.4 : 1 }}>A+</button>
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
            <span style={{ color: DIM, width: 38 }}>Font</span>
            {FONT_ORDER.map((f) => (
              <button key={f} type="button" data-chat-text-font={f} aria-pressed={p.font === f} onClick={() => put({ font: f })}
                style={{ ...pill(p.font === f), fontFamily: CHAT_FONTS[f].family, fontWeight: Math.max(700, CHAT_FONTS[f].weight) }}>{CHAT_FONTS[f].label}</button>
            ))}
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
            <span style={{ color: DIM, width: 38 }}>Tell</span>
            {TELL_PICKS.map((t) => (
              <button key={t} type="button" data-chat-text-tell={t} aria-pressed={p.tell === t} onClick={() => setChatText({ tell: t })} style={pill(p.tell === t)}>{TELL_WORDS[t]}</button>
            ))}
          </span>
          {/* 🌈 NOTELINES (J, 7 Dec: "the option of maybe making it ABC in the settings (settings showing all the time are tacky)"): here, under Aa, not on screen. */}
          <span style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
            <span style={{ color: DIM, width: 38 }}>Notes</span>
            {NOTE_LABELS.map((l) => (
              <button key={l} type="button" data-chat-text-labels={l} aria-pressed={abc === (l === "abc")} onClick={() => setChatText({ labels: l })} style={pill(abc === (l === "abc"))}>{l === "abc" ? "A B C" : "1 2 3"}</button>
            ))}
          </span>
        </span>
      ) : null}
    </span>
    <WordsKey height={h} />
  </>);
}

/**
 * J's message, one numbered line each. ✉ MSGBOX (J, 27 Nov: "the prompts shouldnt fold without me and each line
 * should clearly have its pictures on the same line just aligned right"): every line is whole until he presses it to
 * fold it (and again to open it); the pictures that went with a line sit at that line's right end.
 */
function SentPicture({ src, name, n, inline }: { src: string; name?: string; n?: number; inline?: boolean }) {
  const [big, setBig] = React.useState(false);
  /* 🧩 CPANELLEFT: a press keeps it open full size over the workspace (another press, or Escape, puts it away). */
  const [kept, setKept] = React.useState(false);
  React.useEffect(() => {
    if (!kept) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setKept(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [kept]);
  if (!src) return null;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img data-you-pic={n ?? ""} data-you-pic-inline={inline ? "" : undefined} data-you-pic-kept={kept ? "" : undefined} src={src} alt={name ? `Picture: ${name}` : n ? `Picture ${n}` : "Picture"} title={`${name ?? (n ? `Picture ${n}` : "Picture")}: hover to see it full size, press to keep it open`} draggable={false}
        onMouseEnter={() => setBig(true)} onMouseLeave={() => setBig(false)}
        onClick={(e) => { e.stopPropagation(); setKept((k) => !k); }}
        style={{ width: inline ? 44 : 30, height: inline ? 30 : 22, objectFit: "cover", borderRadius: 3, border: "1px solid rgba(255,255,255,.35)", cursor: "zoom-in", ...(inline ? { display: "inline-block", verticalAlign: "middle", margin: "0 3px" } : {}) }} />
      {big || kept ? <BigPicture src={src} edge="rgba(255,255,255,.6)" n={n} /> : null}
    </>
  );
}

/** 🏷 CHIPSNEXT: a sent line's words with the chips J put in them (the send spelled them out for the chat). */
function SentWords({ text }: { text: string }) {
  return <>{sentRuns(text).map((r, k) => ("chip" in r ? <WordChip key={k} chip={r.chip} /> : <React.Fragment key={k}>{r.text}</React.Fragment>))}</>;
}

export function NoteLines({ text, tint: _tint, pics = [] }: { text: string; tint: string; pics?: readonly { line: number; src: string; name?: string }[] }) {
  const lines = React.useMemo(() => noteLines(text), [text]);
  const abc = useNoteAbc();
  const [folded, setFolded] = React.useState<Set<number>>(() => new Set());
  /* 🧩 CPANELLEFT: each line's words cut at its `[picture N]`, the N-th picture of the message drawn there instead. */
  const runs = React.useMemo(() => lines.map((l) => pictureRuns(l.text, (n) => !!pics[n - 1])), [lines, pics]);
  const inlined = React.useMemo(() => new Set(runs.flatMap((r) => r.flatMap((x) => ("pic" in x ? [x.pic - 1] : [])))), [runs]);
  /* Which line each other picture sits on: the line that holds its row (a row folded into the line before goes with it). */
  const picsOf = React.useMemo(() => {
    const by = new Map<number, { src: string; name?: string }[]>();
    for (const [k, p] of pics.entries()) {
      if (inlined.has(k)) continue;
      let at = 0;
      lines.forEach((l, i) => { if (l.row <= p.line) at = i; });
      by.set(at, [...(by.get(at) ?? []), p]);
    }
    return by;
  }, [lines, pics, inlined]);
  if (!lines.length) return null;
  const many = lines.length > 1;
  return (
    <span data-you-lines={lines.length} style={{ flex: "1 1 auto", display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
      {lines.map((l, i) => {
        const whole = !folded.has(i);
        const own = picsOf.get(i) ?? [];
        return (
          <button key={i} type="button" data-you-line={l.n} data-you-open={whole ? "1" : "0"} data-you-pics={own.length || undefined} title={whole ? "Fold this line" : l.text}
            onClick={(e) => { e.stopPropagation(); setFolded((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; }); }}
            data-you-colour={lineColour(i)} style={{ display: "flex", alignItems: "baseline", gap: 6, minWidth: 0, width: "100%", padding: 0, border: 0, background: "transparent", color: lineColour(i), font: "inherit", textAlign: "left", cursor: "pointer" }}>
            {many ? <b data-you-n="" style={{ flexShrink: 0, minWidth: "1.4em", textAlign: "right", color: lineColour(i), opacity: 0.75 }}>{noteLabel(l.n, abc)}</b> : null}
            <span data-you-text="" style={whole ? { flex: "1 1 auto", minWidth: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" } : { flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{runs[i]!.map((r, k) => ("pic" in r ? <Chip key={k} kind="pic" tall attrs={{ "data-sent-chip": "pic" }}><SentPicture src={pics[r.pic - 1]!.src} name={pics[r.pic - 1]!.name} n={r.pic} inline /><span>{r.pic}</span></Chip> : <SentWords key={k} text={r.text} />))}</span>
            {own.length ? (
              <span data-you-line-pics={own.length} style={{ flexShrink: 0, alignSelf: "flex-start", display: "inline-flex", gap: 3, marginLeft: "auto", paddingLeft: 6 }}>
                {/* 💬 QHUB7: hover shows a sent picture big over the workspace, as the prompt box's pictures do. */}
                {own.map((p, k) => <SentPicture key={k} src={p.src} name={p.name} />)}
              </span>
            ) : null}
          </button>
        );
      })}
    </span>
  );
}

/**
 * One terminal line by whose it is. `who`: "you" (J), "them" (the chat or coordinator), "log" (a step, dimmer).
 * `head` is an optional small line above it (the time). J's lines are always numbered and folded (NoteLines).
 */
/** Words with their `**bold**` runs drawn bold (the asterisks are not shown). */
function bolded(text: string, mark: Mark) {
  return boldRuns(text).map((r, i) => (r.bold ? <b key={i}>{mark(r.text)}</b> : <React.Fragment key={i}>{mark(r.text)}</React.Fragment>));
}

/**
 * 🎨 CHATLOOK item 3 (J, 29 Nov: his marks painting a report's parts green, yellow, blue and purple): a chat's report
 * as its sections, each one coloured block under its own head (`sections.ts`). Any other message reads as before.
 */
function Sectioned({ text }: { text: string }) {
  /* 🟡 GOLDTEXT: an answer written one line per point, each naming its chat, reads as coloured links to the panes. */
  const points = pointLinesOf(text);
  if (points) return <TermWords text={text} linked>{() => <PointLines lines={points} />}</TermWords>;
  const parts = sectionsOf(text);
  if (parts.length === 1 && parts[0]!.kind === "lead") return <span data-chat-text-body="" style={{ minWidth: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}><TermWords text={text}>{(mark) => mark(text)}</TermWords></span>;
  /* 📖 TERMTABS: one `mark` for the whole message, called in reading order, so a new word is marked once. */
  return <TermWords text={text}>{(mark) => (
    <span data-chat-text-body="" data-chat-sections={parts.length} style={{ minWidth: 0, flex: "1 1 auto", display: "flex", flexDirection: "column", gap: 6 }}>
      {parts.map((p, i) => p.kind === "lead"
        ? <span key={i} data-chat-section="lead" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{bolded(p.body, mark)}</span>
        : (
          <span key={i} data-chat-section={p.kind} style={{ display: "block", padding: "6px 9px 7px", borderRadius: 8, background: `${SECTION_INK[p.kind]}1f`, boxShadow: `inset 0 0 0 1px ${SECTION_INK[p.kind]}55` }}>
            <b data-chat-section-head="" style={{ display: "block", color: SECTION_INK[p.kind], fontSize: "0.86em", letterSpacing: ".04em", textTransform: "uppercase", marginBottom: p.body ? 3 : 0 }}>{p.label}</b>
            {p.body ? <span style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{bolded(p.body, mark)}</span> : null}
          </span>
        ))}
    </span>
  )}</TermWords>;
}

export function ChatLine({ who, text, head, lead, prefs, ink = INK, log = "#8f899e", dataAttrs, pics }: { who: "you" | "them" | "log"; text: string; head?: React.ReactNode; lead?: React.ReactNode; prefs: ChatTextPrefs; ink?: string; log?: string; dataAttrs?: Record<string, string | undefined>; pics?: readonly { line: number; src: string; name?: string }[] }) {
  const you = who === "you";
  const icons = prefs.tell === "icons", sides = prefs.tell === "sides";
  const colour = you ? YOU_TINT : who === "log" ? log : ink;
  const iconSize = Math.max(11, Math.round(prefs.size * 0.95));
  const icon = icons && who !== "log"
    ? (you ? <User data-chat-who-icon="you" aria-label="You" style={{ width: iconSize, height: iconSize, flexShrink: 0, marginTop: "0.2em", color: YOU_TINT }} />
      : <Bot data-chat-who-icon="them" aria-label="The chat" style={{ width: iconSize, height: iconSize, flexShrink: 0, marginTop: "0.2em", color: "#9fe3ff" }} />)
    : null;
  return (
    <li {...dataAttrs} data-chat-line={who} data-chat-tell={prefs.tell}
      style={{ listStyle: "none", minWidth: 0, color: colour, fontSize: who === "log" ? "0.92em" : undefined, display: "flex", flexDirection: "column", alignItems: sides ? (you ? "flex-end" : "flex-start") : "stretch" }}>
      {head ? <span data-chat-line-head="" style={{ display: "block", fontSize: "0.82em", color: you ? YOU_TINT : DIM, opacity: 0.85, letterSpacing: ".04em" }}>{head}</span> : null}
      <span style={{ display: "flex", alignItems: "flex-start", gap: 6, minWidth: 0, maxWidth: sides ? "88%" : "100%", ...(sides && you ? { padding: "3px 9px", borderRadius: 9, background: "rgba(255,217,138,.12)" } : {}) }}>
        {icon}
        {lead ? <span data-chat-line-lead="" style={{ flexShrink: 0, color: DIM, fontSize: "0.9em" }}>{lead}</span> : null}
        {you ? <NoteLines text={text} tint={YOU_TINT} pics={pics} /> : who === "them" ? <MessageWords><Sectioned text={text} /></MessageWords> : <span data-chat-text-body="" style={{ minWidth: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{text}</span>}
      </span>
    </li>
  );
}

/* J's own lines to a chat, kept in this browser beside the coordinator box's (the same key, told apart by `to`). */
const SAID_KEY = "polio.manager.said";
export interface MineLine { at: string; kind: string; text: string; to: string }
export function readMine(to: string): MineLine[] {
  try { const v = JSON.parse(window.localStorage.getItem(SAID_KEY) ?? "[]") as unknown; return Array.isArray(v) ? (v as MineLine[]).filter((r) => r && r.to === to && typeof r.text === "string" && typeof r.at === "string") : []; } catch { return []; }
}
export function keepMine(row: MineLine) {
  try {
    const v = JSON.parse(window.localStorage.getItem(SAID_KEY) ?? "[]") as unknown;
    const all = Array.isArray(v) ? (v as MineLine[]) : [];
    window.localStorage.setItem(SAID_KEY, JSON.stringify([...all, row].slice(-60)));
  } catch { /* shown this time only */ }
}
