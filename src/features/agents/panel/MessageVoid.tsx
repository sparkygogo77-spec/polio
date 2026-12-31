"use client";
/**
 * THE VOID (J, 2026-11-15, reading 8 of Pleo/handovers/open/dockleft/j-words.md): a collapsed coordinator panel's
 * body. The panel's own molten effect, in the coordinator's colour, fades down into pure black, and in the black are
 * the coordinator's messages and log lines, one to one and whole, newest at the bottom, with what J typed between
 * them. No boxed terminal. The input row (Send, Note, New chat) stays at the foot, in the panel's colour.
 *
 * Props `{ coord, feed, colour, priv }` (LEFTDOCK wires it into the panel). `look` picks the fade (round
 * `void-match`); `question` turns Send into Answer while one is open.
 */
import * as React from "react";
import { useDraft, DRAFT_PREFIX } from "@/features/agents/park/promptPictures";
import { keepSentNotes, answeredOf, useSentNotes, type NoteTo } from "../coordpanel/sentNotes";
import { chatsToWrite } from "../coordpanel/allChats";
import { NotesJump, NotesRound, ToWhom } from "../coordpanel/ToWhom";
import { UsageStrip } from "../coordpanel/UsageStrip";
import { keepNotePics, picKey } from "../coordpanel/noteKeep";
import { moltenClass, moltenKeyClass, moltenSeed } from "@/core/ui/molten";
import { HELPER_ORIGIN } from "../context";
import { queueNeon } from "../queue/Neon";
import { neonBrief, OPUS } from "../queue/neonRoute";
import { StartPageKey } from "../queue/start/StartPageKey";
import { ANSWER_URL } from "../Decisions";
import { STATE_COLOUR, isOpen, whenOf, type Decision, type LanesFeed } from "../lanes";
import { CircleHelp } from "lucide-react";
import { discardPastePic, usePastePic } from "@/features/studio/pastepic/store";
import { QG_TABS } from "../inbox/InboxShelf";
import { closeInbox, pressShelf, useInbox } from "../inbox/store";
import { openNaming } from "../naming/store";
import { EFFORTS, MODELS, SAY_WHEN, askerName, askerTag, askerWords, modelOf, type Colours } from "../manager";
import { scrub } from "../privacy";
import { BLOCKED_WORDS, useConnect } from "./connect";
import { SAID_KEY, headersOf, voidLines, type SaidLine, type VoidCoord, type VoidLook } from "./voidFeed";
import { Boxes, boxItems, type BoxPicture } from "./Boxes";
import { rowWords } from "@/features/markup/edits";
import { keepSent } from "@/features/markup/pending";
import { toPage } from "@/features/markup/register";
import { clearKept, loadKept, pressOf, readUpTo, refusedRename, removeKept, sentWords, useKept, withoutRenames } from "@/features/markup/kept";
import { IterPick, IterSquare } from "./IterPick";
import { LineKeys, cellStyle } from "./LineGrid";
import { cellSize } from "./cpanelBits";
import { useWatch, useWatching } from "../watch/store";
import { ITERATIONS, iterLine, openMarkup, setMarkupWords, useIterations, useMarkup, withIterations, type Iterations } from "@/features/markup/store";
import { NotePrompt } from "@/features/markup/NotePrompt";
import { NoteStack, useStackBase, type TypedLine } from "../coordpanel/NoteStack";
import { setAnswered } from "../coordpanel/answered";
import { edgeOn, groundOf, loadNoteBox, useNoteBox } from "../coordpanel/noteBox";
import { usePartLook } from "./partLook";
import { ModelKey, defaultRunsLine } from "../coordpanel/ModelKey";
import { NanoBox } from "../coordpanel/NanoBox";
import { TerminalTools, useHint } from "./terminalTools";
import { VoicePromptButton } from "../park/VoicePromptButton";
import { mergeTranscript } from "../park/voicePrompt";
import { dropHasText, readDrop } from "../coordpanel/dropFiles";
import { letterOf, useInk, useStackNotes } from "@/features/markup/noteInks";
import { keepRef } from "./mention/refs";
import { LineHistory, caretAfter } from "./lineUndo";
import { filesNameKey } from "./mention/TokenChip";
import { chipPicsIn } from "@/features/studio/interface/pick/chipStore";
import { ModelLines, useLiveSessions } from "@/features/markup/model/ModelLines";
import { stepLook } from "./partLook";
import { postBody, type PostBody } from "../cpages/agentchats/posts";
import { sendEveryModelNote } from "@/features/markup/model/sendNotes";
import { OrbColumn } from "./orb/Orb";
import { ventures } from "./orb/size";
import { ParkTray } from "../park/ParkTray";
import { lineAfter, loadPark, park, picSrc, pressFor, readPicture, saidPicsOf, thumbOf, unpark, usePark, type LinePic, type Parked } from "../park/park";
import { clearClip, tickClip, titleOf, useClip } from "../clip/clip";
import { ChatLine, ChatTextKey, chatTextStyle, useChatTextPrefs } from "./ChatText";
import { asNote } from "./notePress";
import { LiveReply } from "../replies/LiveReply";
import { foldLogs } from "../replies/massShape";
import { NoteTicks } from "../replies/NoteTicks";
import { RateReply } from "../replies/RateReply";
import { pointBack } from "../replies/coordLive";
import { AskCard, AskDone, AskJump, askingChats, useTurnAsks, type AskItem, type DoneItem } from "./TurnAsk";
import { StripDrop } from "./StripDrop";
import { BigPicture, LinePicture } from "./LinePicture";
import { lineColours } from "./textPrefs";
import { NANO_TOKEN, answerWithPictures, expandRefs, filesToken, healTokens, insertAt, keptLine, lineOfTag, noteAt, partsOf, picTags, picToken, retag, setIterations, setLineModel, setOneToken, shownLine, tokensIn, unbroken } from "./inlineTokens";
import { ResearchKey } from "./mention/ResearchKey";
import { GeminiKey } from "./mention/GeminiKey";
import { TokenChip, isRefToken } from "./mention/TokenChip";
import { Chip } from "./chips/Chip";
import "./mention/refs";
import { sendRoundsInPrompt } from "./mention/roundPrompt";
import { questionContext, useShownOption } from "../shownOption";


const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const INK = "#f6f1ff", DIM = "#9aa6b8";
/** A log line (one short line per step, ECHO) sits dimmer and smaller than a message. */
const LOG = "#8f899e";
const EDGE = "0 1px 2px #000, 0 0 4px #000";
/** 🎡 WHEELBACK: the docked line's row, and its type: three lines of 16 px fill it from edge to edge. */
const LINE_ROW = 48, LINE_PAD = 0;
const LINE_TYPE = `12.5px/16px ${mono}`;
/** A size of his own from the wheel: as many whole lines as fit, sharing the row's height. */
const lineFit = (size: unknown) => { const px = typeof size === "number" ? size : parseFloat(String(size ?? "")); return px > 0 ? `${LINE_ROW / Math.max(1, Math.floor(LINE_ROW / (px * 1.25)))}px` : undefined; };
const LIVE_BUILDER = "https://polio-two.vercel.app";

type Reply = { ok: true; at?: string } |{ ok: false; says: string; status?: number };
/** One press to the helper (shared with the quote composer, QUOTE). `status` is the helper's answer when it gave one. */
export async function post(url: string, body: Record<string, unknown>, newer = false, wait = 4000): Promise<Reply> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), wait);
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string; at?: string } | null;
    if (r.ok && j?.ok) return { ok: true, ...(typeof j.at === "string" ? { at: j.at } : {}) };
    if (r.status === 401) return { ok: false, status: 401, says: "Not sent: this browser is not paired with your PC." };
    return { ok: false, status: r.status, says: r.status === 403 && newer ? "Not saved on your PC: the Helper there is older than this Builder." : `Not sent: ${j?.error ?? `the helper answered ${r.status}`}.` };
  } catch {
    if (window.location.origin !== LIVE_BUILDER) return { ok: false, says: "Not sent: the helper takes presses from the live Builder only, while it runs." };
    if (useConnect.getState().access === "denied") return { ok: false, says: `Not sent. ${BLOCKED_WORDS}` };
    return { ok: false, says: "Not saved on your PC: the Helper is off. Start it, then press again." };
  } finally { clearTimeout(timer); }
}

/* 📝 NOTES2 (J, 10 Dec: "my prompts are leaving and my notes ive sent"): what J is writing is one draft for the line,
   whichever coordinator sits there, so a new coordinator seat never hides it. A draft kept under the old seat moves over once. */
const LINE_DRAFT = "void:line";
/** 🖼 PASTEPIC: the picture open over the workspace, as one of the box's pictures. */
const PASTEPIC_ID = "pastepic-open";
/** The picture editor's ✓ Done (`studio/pastepic/PastePic.tsx`, TO_PROMPT): its picture joins the words at the caret. */
const PASTEPIC_TO_PROMPT = "pastepic:to-prompt";
const adopted = new Set<string>();
function adoptSeatDraft(id: string | undefined) {
  if (!id || adopted.has(id) || typeof window === "undefined") return;
  adopted.add(id);
  try {
    for (const end of ["", ":pics"]) {
      const old = localStorage.getItem(`${DRAFT_PREFIX}void:${id}${end}`);
      if (old === null) continue;
      if (localStorage.getItem(`${DRAFT_PREFIX}${LINE_DRAFT}${end}`) === null) localStorage.setItem(`${DRAFT_PREFIX}${LINE_DRAFT}${end}`, old);
      if (localStorage.getItem(`${DRAFT_PREFIX}${LINE_DRAFT}${end}`) === old) localStorage.removeItem(`${DRAFT_PREFIX}void:${id}${end}`);
    }
  } catch { /* storage shut: the seat's own draft stays where it is */ }
}

const readSaid = (): SaidLine[] => { try { const v = JSON.parse(localStorage.getItem(SAID_KEY) ?? "[]"); return Array.isArray(v) ? (v as SaidLine[]) : []; } catch { return []; } };
/* 🎛 CPANELBAR (J, 8 Dec 20:27: "ive sent atleast 20 messages here and i need to know how much"): each line J sends is
   stamped with the coordinator's tokens spent so far, so what it cost is the spend from it to his next one. */
let spentNow: { id: string; total: number } | null = null;
const stampSpent = (v: SaidLine[]) => v.map((r) => (r.spent === undefined && spentNow && r.to === spentNow.id && Date.now() - Date.parse(r.at) < 60_000 ? { ...r, spent: spentNow.total } : r));
const keepSaid = (raw: SaidLine[]) => {
  const v = stampSpent(raw);
  try { localStorage.setItem(SAID_KEY, JSON.stringify(v)); return; } catch { /* too full: try with only the newest line's pictures */ }
  try { localStorage.setItem(SAID_KEY, JSON.stringify(v.map((r, i) => (i === v.length - 1 ? r : { ...r, pics: undefined })))); } catch { /* not kept, still shown */ }
};
/** ✉ MSGBOX: the pictures of a sent prompt as small copies on the lines they were added on, for the terminal. */
async function saidPics(items: readonly Parked[]): Promise<SaidLine["pics"]> {
  const out: NonNullable<SaidLine["pics"]> = [];
  for (const x of saidPicsOf(items)) { const src = await thumbOf(x.pic); if (src) out.push({ line: x.line, src, ...(x.pic.name ? { name: x.pic.name } : {}) }); }
  return out.length ? out : undefined;
}

/** How the molten face fades into the black, per look. Every one ends in transparent, over the void's #000. */
function Fade({ look, colour, seed }: { look: VoidLook; colour: Colours; seed: string }) {
  const face: React.CSSProperties = { ...(moltenSeed(seed) as React.CSSProperties), position: "absolute", borderRadius: 0, filter: [colour.turn ? `hue-rotate(${colour.turn}deg)` : "", colour.filter ?? ""].join(" ").trim() || undefined, pointerEvents: "none" };
  if (look === "rim") {
    const mask = "radial-gradient(ellipse 110% 85% at 50% 60%, transparent 50%, #000 100%)";
    return (
      <div aria-hidden data-void-fade="rim" className={moltenClass(colour.block)} style={{ ...face, inset: 0, maskImage: mask, WebkitMaskImage: mask }}>
        <span data-molten="" />
      </div>
    );
  }
  if (look === "ember") {
    const mask = "linear-gradient(to bottom, #000 0, #000 46px, transparent 64px)";
    return (
      <>
        <div aria-hidden data-void-fade="ember" className={moltenClass(colour.block)} style={{ ...face, inset: "0 0 auto 0", height: 64, maskImage: mask, WebkitMaskImage: mask }}><span data-molten="" /></div>
        <div aria-hidden style={{ position: "absolute", left: 0, right: 0, top: 50, height: 2, background: colour.inner, boxShadow: `0 0 10px 2px ${colour.outer}`, opacity: 0.85, pointerEvents: "none" }} />
      </>
    );
  }
  const mask = "linear-gradient(to bottom, #000 0%, rgba(0,0,0,.85) 14%, rgba(0,0,0,.35) 30%, transparent 40%)";
  return (
    <div aria-hidden data-void-fade="pour" className={moltenClass(colour.block)} style={{ ...face, inset: 0, maskImage: mask, WebkitMaskImage: mask }}>
      <span data-molten="" />
    </div>
  );
}

/** Per look: how far down the list starts (px) and how tall the band is where a line melts into the fire. */
/** 🪟 BEZEL: the bare look's lines melt only in a short band at the top, never into a frame. */
const SOFT_LINE = "#d9d0ee";

const BARE_MASK = "linear-gradient(to bottom, transparent 0, #000 14px, #000 100%)";

const TOP: Record<VoidLook, [number, number]> = { pour: [52, 70], rim: [14, 44], ember: [58, 22] };

export interface MessageVoidProps {
  coord: VoidCoord | null;
  feed?: LanesFeed | null;
  colour: Colours;
  priv: boolean;
  look?: VoidLook;
  question?: Decision | null;
  /** The coordinator's name as the panel shows it ("C11 · PIONEER"); its code word when left out. */
  name?: string;
  /** 🪐 SKY: the open picture questions and rounds, for the three boxes; a press opens one. */
  pictures?: BoxPicture[];
  onPicture?: (id: string) => void;
  /** 🪐 SKY (6:30 pm): what the coordinator runs on, asked for from a very small drop-down by the box. */
  asked?: { model: string; effort: string } | null;
  onModel?: (model: string, effort: string) => Promise<string>;
  /** 🪟 BEZEL (J, 23 Nov: "a much much thinner bezel … the black should blend seamlessly"): no fire at all, one black
   *  from the top to the line under it, and the height to the words; the panel draws the thin edge itself. */
  bare?: boolean;
  /** 🪟 BEZEL part 3, docked (`bare`): whether the messages show above the line; shut, the box is the line alone. */
  open?: boolean;
  /** Docked: what sits at the line's left (+N) and right (the panel's own keys), the line's height, and Esc. */
  lineStart?: React.ReactNode;
  lineEnd?: React.ReactNode;
  lineH?: number;
  onEscape?: () => void;
  /** 🎛 CPANELBAR: open the send screen (the Notes key opens it on J's notes). */
  onOpen?: () => void;
  /**
   * 🧩 SETPICK 4 part F1 (J's mark 1, 27 Nov: "the terminal should be inside this coordinator box not under the
   * question"): while a chat's round or picture question is open, this box talks to that chat: its emoji and code in
   * the box, a send tagged with its code and what is open (the coordinator relays it), and its newest line above the
   * box. `focus` changes when J pressed "+ line" for it. Null: the coordinator's box, as before.
   */
  toChat?: { chat: { id: string; name: string; code?: string; emoji?: string; messages?: { at: string; text: string }[] }; about: { id: string; title: string }; focus?: number } | null;
  /** ✉️ CHATPOST: the chat open on All chats. The line sends to it, with its pictures, chips and marks; `send` answers "" or why it did not go. */
  toAgent?: { id: string; name: string; send: (body: PostBody) => Promise<string> } | null;
  /** 📋 QHUB2: the open question's card (coordpanel/QuestionInChat), just over the line, shown open or shut. */
  card?: React.ReactNode;
  /** 💬 QHUB4 (J, 29 Nov 05:43): the question on screen; an Answer key over the + sends the typed words as its answer. */
  answerTo?: { id: string } | null;
  className?: string;
  style?: React.CSSProperties;
}

/** 💬 QHUB5 Part 2: the index of the newest line by `who`, or -1. */
export const lastFrom = (lines: { who: string }[], who: string): number => { for (let i = lines.length - 1; i >= 0; i--) if (lines[i]!.who === who) return i; return -1; };

export function MessageVoid({ coord, feed = null, colour, priv, look = "pour", question = null, name, pictures = [], onPicture, asked = null, onModel, bare = false, open = true, lineStart = null, lineEnd = null, lineH = 32, onEscape, onOpen, toChat = null, toAgent = null, card = null, answerTo = null, className, style }: MessageVoidProps) {
  const typing = React.useRef<HTMLTextAreaElement>(null);
  const tint = React.useRef<HTMLDivElement>(null);
  /* 🪟 BEZEL part 3: docked, the line grows upward with the words (up to about seven lines), and back down. */
  /* 📝 NOTES (J, 10 Dec: "it should only ever contain one prompt now lines that are not being typed rest fully visual
     above the terminator line"): docked, the line is as tall as the one line being typed (the caret's), scrolled to it;
     every other line stands whole in the stack above (coordpanel/NoteStack). */
  /* 🎡 WHEELBACK (J, 12 Dec: "this terminal shouldnt be doing this … utilize the black space its on … stretch the text all the
     way so its always against the keys and the left and against the top and bottom with a proper font that fits"): the words fill
     the row's black space edge to edge and never rise out of it; more than it holds scrolls inside it.
     Before: 📝 NOTELINE (J, 11 Dec: "instead of raising the terminal line upward lets make it stay how it is default … it should be
     able to fit two long lines of text prompt before hte rest begins filling above the terminal line over the background of
     my choice"): the box in the row is never taller than two lines (`slot`); a longer prompt rises out of it over the panel,
     on the notes' ground (`shown` in all), and past half the panel it scrolls (the mouse wheel too). */
  const rowSpan = React.useRef({ top: 0, end: 0 });
  const scrollLine = React.useCallback((to: number) => {
    const el = typing.current;
    if (!el) return;
    const top = Math.max(rowSpan.current.top, Math.min(to, rowSpan.current.end - el.clientHeight));
    el.scrollTop = top;
    if (tint.current) tint.current.scrollTop = top;
    if (picLayer.current) picLayer.current.scrollTop = top;
  }, []);
  const [past, setPast] = React.useState(false);
  const growLine = React.useCallback(() => {
    const el = typing.current, copy = tint.current;
    if (!bare || !el || !copy) return;
    const at = el.value.slice(0, el.selectionStart ?? el.value.length).split("\n").length - 1;
    const row = copy.querySelectorAll<HTMLElement>("[data-void-row]")[at];
    if (!row) return;
    const top = Math.max(0, row.offsetTop - LINE_PAD), tall = row.offsetHeight + 2 * LINE_PAD;
    rowSpan.current = { top, end: top + tall };
    /* 🖍 MARKNOTES (J, 13 Dec: "longer than the 3 lines it fits … immediately put lines into the box above with the notes"). */
    setPast(tall > el.clientHeight + 4);
    scrollLine(el.scrollTop);
  }, [bare, scrollLine]);
  /* The ground he made for his notes is behind the line too; else it is the black. */
  const lineGround = useNoteBox((s) => s.box);
  React.useEffect(() => loadNoteBox(), []);
  const lineLook = usePartLook("line");
  const lineFace: React.CSSProperties = bare ? Object.fromEntries(Object.entries({ fontFamily: lineLook.fontFamily, fontWeight: lineLook.fontWeight, fontSize: lineLook.fontSize, letterSpacing: lineLook.letterSpacing, lineHeight: lineLook.lineHeight ?? lineFit(lineLook.fontSize) }).filter(([, v]) => v !== undefined)) : {};
  React.useLayoutEffect(() => { growLine(); }, [growLine, lineLook.fontFamily, lineLook.fontWeight, lineLook.fontSize, lineLook.letterSpacing, lineLook.lineHeight]);
  React.useEffect(() => {
    const el = typing.current;
    if (!bare || !el) return;
    const ro = new ResizeObserver(() => growLine());
    ro.observe(el);
    const wheel = (e: WheelEvent) => { if (rowSpan.current.end - rowSpan.current.top <= el.clientHeight + 1) return; e.preventDefault(); e.stopPropagation(); scrollLine(el.scrollTop + e.deltaY); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => { ro.disconnect(); el.removeEventListener("wheel", wheel); };
  }, [bare, growLine, scrollLine]);
  const [said, setSaid] = React.useState<SaidLine[]>([]);
  React.useEffect(() => setSaid(readSaid()), []);
  /* 🎛 CPANELBAR (J, 8 Dec 17:49: "I want the coordinator chat text, specifically able to toggle between my notes … another
     button stacked on top of the plus button"): the send screen shows the chat or J's own lines, numbered by their place
     now (one taken out moves the rest up), each with what it cost. */
  useWatching();
  const spentTotal = useWatch((s) => (coord ? s.read?.chats[coord.id]?.spent?.total ?? null : null));
  React.useEffect(() => { spentNow = coord && typeof spentTotal === "number" ? { id: coord.id, total: spentTotal } : null; }, [coord, spentTotal]);
  /* 📝 NOTES (J, 10 Dec: "notes will be removed from the sends to the coordinator, it would clutter the screen"): what J
     sent as a note is not drawn among the coordinator's messages; his notes are the A-Z prompts above the line. */
  const lines = React.useMemo(() => voidLines(coord, said.filter((x) => x && x.kind !== "note")), [coord, said]);
  const heads = React.useMemo(() => headersOf(lines), [lines]);
  /* 🌈 NOTELINES (J, 7 Dec: "counting only every turn that the agent hasnt consumed as a note yet"): a message from the
     coordinator after the last send means it has read those notes, so the waiting ones count from 1 again. */
  const lastThem = React.useMemo(() => lines.reduce((m, l) => (l.who === "them" && l.at > m ? l.at : m), ""), [lines]);
  React.useEffect(() => { if (lastThem) readUpTo(lastThem); }, [lastThem]);
  const list = React.useRef<HTMLOListElement>(null);
  const textPrefs = useChatTextPrefs(coord?.id);
  /* Stuck to the bottom until J scrolls up; back at the bottom, stuck again. */
  const stuck = React.useRef(true);
  const [unseen, setUnseen] = React.useState(0);
  const seenCount = React.useRef(0);
  React.useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    if (stuck.current) { el.scrollTop = el.scrollHeight; setUnseen(0); seenCount.current = lines.length; }
    else setUnseen(Math.max(0, lines.length - seenCount.current));
  }, [lines]);
  const onScroll = () => {
    const el = list.current;
    if (!el) return;
    stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
    if (stuck.current) { setUnseen(0); seenCount.current = lines.length; }
  };
  const toBottom = () => { const el = list.current; if (!el) return; stuck.current = true; el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }); setUnseen(0); seenCount.current = lines.length; };

  adoptSeatDraft(coord?.id);
  /* 📝 NOTES3 (J, 11 Dec: "helper disconnecting deleted my prompt?"): the draft does not hang on a coordinator being
     there: with the Helper gone (no coordinator in the feed) the words stay in the line. */
  const [text, setText] = useDraft(LINE_DRAFT);
  /* 📝 NOTES2 (J, 10 Dec: "it should honestly save as a note instead of me sending it away into oblivion"): a send keeps
     what was in the line as notes in the stack above it (coordpanel/sentNotes), then empties the line. */
  /* 📝 NOTES3 (J, 11 Dec: "my tags are missing"): each note keeps the tag of the chat it went to. */
  const [pickTo, setPickTo] = React.useState<string | null>(null);
  const writeList = React.useMemo(() => chatsToWrite(feed, coord?.id), [feed, coord?.id]);
  const picked = !toChat && pickTo ? writeList.find((c) => c.id === pickTo) : undefined;
  const recipient = picked ?? coord;
  /* A chat picked from the list may carry no name of its own, only its code. */
  const toCalled = recipient ? { ...recipient, name: recipient.name || recipient.code || name || "the coordinator" } : null;
  const coordTo: NoteTo | undefined = recipient && toCalled ? { id: recipient.id, label: askerTag(toCalled, priv) } : undefined;
  /* 📝 NOTES4 (J, 11 Dec 07:58: "it needs to be inline and shown and hoverable again"): each sent note keeps its pictures,
     shrunk, in the browser's big store, so its red picture chips still show them big on hover. */
  const dropRef = React.useRef<LinePic[]>([]);
  const sentText = (to: NoteTo | null | undefined = coordTo) => {
    const notes = keepSentNotes(textRef.current, to ?? undefined);
    const pics = dropRef.current;
    setText("");
    const want = notes.flatMap((n) => tokensIn(n.text).flatMap((t) => { const p = t.kind === "pic" ? pics.find((x) => x.tag === t.tag) : undefined; return p ? [{ key: picKey(n.id, t.kind === "pic" ? t.tag : 0), p }] : []; }));
    if (want.length) void Promise.all(want.map(async (w) => [w.key, await thumbOf(w.p, 640)] as const)).then((got) => keepNotePics(Object.fromEntries(got.filter(([, v]) => !!v))));
  };
  /* 📝 NOTES: each line wears its letter's colour, the letters running on after the marks and model notes above it. */
  const stackBase = useStackBase();
  const ink = useInk();
  const lineColoured = lineColours(text).map((l) => (l.n ? { ...l, colour: ink(stackBase.lines + l.n - 1) } : l));
  const [busy, setBusy] = React.useState(false);
  const [says, setSays] = React.useState("");
  /* 🎛️ PANEL2: a "Saved …" or "Answered …" is not a warning: it never stands over the line. */
  const sayBad = !!says && !/^(Saved|Answered)/.test(says);
  const who = name || coord?.code || "the coordinator";
  /* 💭 BUBBLE: Mark up's kept edits wait here as chips beside J's words; Send carries both in one press. */
  React.useEffect(() => loadKept(), []);
  const kept = useKept((s) => s.edits);
  const keptPics = useKept((s) => s.pics);
  const keptFailed = useKept((s) => s.failed);
  /* 🧰 MBAR: while J marks up, the whole tool row is drawn into the slot right above this box (`MarkupLayer`); the
     words typed here are the mark-up's note, and a Send from the row clears them. */
  const marking = useMarkup((s) => s.on);
  const markupSent = useMarkup((s) => s.sentAt);
  React.useEffect(() => { if (marking) setMarkupWords(text); }, [marking, text]);
  /* ✍️ WORDS: a Send from the tool row shows here whole, as every other thing J sends does (he reads his chats here). */
  const sentSeen = React.useRef(markupSent);
  React.useEffect(() => {
    if (!markupSent || markupSent === sentSeen.current) return;
    sentText();
    const sent = useMarkup.getState().sent;
    if (!sent || !coord) return;
    const next = [...readSaid(), { at: new Date(markupSent).toISOString(), kind: "say", text: sent, to: coord.id } as SaidLine].slice(-60);
    keepSaid(next); setSaid(readSaid()); stuck.current = true;
  }, [markupSent]); // eslint-disable-line react-hooks/exhaustive-deps
  /* 🔆 ORB: each line of the box is its own venture, a new chat with its own orb; Send sends each line to a new chat. */
  const [caretLine, setCaretLine] = React.useState(0);
  const lineOf = (el: HTMLTextAreaElement) => setCaretLine(el.value.slice(0, el.selectionStart ?? 0).split("\n").length - 1);
  const ventureList = React.useMemo(() => ventures(text), [text]);
  /* 🔤 CHATTEXT Part 2 (J, 27 Nov: "shift enter a new line … enter should regularly send"): every line is a line of one
     message (numbered and coloured), so Send no longer turns each line into a new chat (🔆 ORB). */
  const many = false as boolean;
  const sendLines = async () => {
    if (busy || !coord || ventureList.length < 2) return;
    setBusy(true); setSays("");
    const done: SaidLine[] = [];
    let failed = "";
    for (const v of ventureList) {
      const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "new-chat", target: coord.id, text: v.text }, true);
      if (!r.ok) { failed = r.says; break; }
      done.push({ at: new Date().toISOString(), kind: "new-chat", text: v.text, to: coord.id });
    }
    setBusy(false);
    if (done.length) { const next = [...readSaid(), ...done].slice(-60); keepSaid(next); setSaid(readSaid()); stuck.current = true; }
    setText(ventureList.slice(done.length).map((v) => v.text).join("\n"));
    setSays(failed ? `${failed} ${done.length ? `${done.length} sent; the rest are` : "Your lines are"} kept: press Send again.` : `${done.length} new chats asked for. ${SAY_WHEN}`);
  };
  /* ✍️ WORDS (J, 18 Nov 2026: "Shouldnt have to type to send to a new chat"): Send and New chat both carry the kept
     edits with or without typed words; New chat asks the coordinator for a new chat with all of it. */
  const sendEdits = async (words: string, ask?: "new-chat" | "new-coordinator") => {
    if (!recipient) return;
    setBusy(true); setSays("");
    const press = pressOf(kept, keptPics, words, recipient.id, { w: window.innerWidth, h: window.innerHeight, page: window.location.pathname }, ask);
    let r = await post(`${HELPER_ORIGIN}/lanes/press`, press, true, 20_000);
    if (!r.ok && refusedRename(r.says)) r = await post(`${HELPER_ORIGIN}/lanes/press`, withoutRenames(press), true, 20_000);
    setBusy(false);
    if (!r.ok) { useKept.setState({ failed: r.says }); setSays(`${r.says} Your words and ${kept.length === 1 ? "edit are" : `${kept.length} edits are`} kept: press Send again.`); return; }
    const row: SaidLine = { at: r.at || new Date().toISOString(), kind: ask ?? "say", text: sentWords(kept, words), to: recipient.id };
    const next = [...readSaid(), row].slice(-60);
    /* 🌱 GROW: the edits that went stay on the board as ghosts until they are built. */
    keepSent(kept, r.at, (bx) => toPage(bx));
    keepSaid(next); setSaid(readSaid()); sentText(); clearKept(kept);
    if (ask === "new-coordinator") setToNew(false);
    stuck.current = true;
    setSays(ask === "new-coordinator" ? "Saved the request for a new coordinator." : SAY_WHEN);
  };
  /* 🪐 SKY (J, 18 Nov, 6:26 pm): New chat is a checkbox now: the next Send starts a new coordinator with the words as
     its brief (carrying this one's work), then the box unticks itself. */
  /* 🎛️ PANEL2 (J, 24 Nov: "a new coordinator textbox is unnecessary when im typing from this one"): no separate New
     coordinator box and no tick box. "Send to" is one small dropdown (this coordinator, or a new one carrying its work,
     or a fresh one); a new one's model and effort are ONE dropdown, where the coordinator's own model dropdown stands. */
  const [toNew, setToNewMode] = React.useState<false | "carry" | "fresh">(false);
  const setToNew = (on: false) => setToNewMode(on);
  const [newRuns, setNewRuns] = React.useState(NEW_COORD_RUNS);
  const sendNewCoordinator = async (words: string) => {
    if (busy || !words || !toNew) return;
    setBusy(true); setSays("");
    const mode = toNew === "carry" ? "Continue from the C96 handoff." : "Treat this as a fresh assignment.";
    const r = await queueNeon(neonBrief([], mode + "\n" + words, newRuns.split("|")[1]));
    setBusy(false);
    setSays(r.words);
    if (!r.ok) return;
    const row: SaidLine = { at: new Date().toISOString(), kind: "new-coordinator", text: words, to: "Neon" };
    keepSaid([...readSaid(), row].slice(-60));
    setSaid(readSaid()); sentText(null); setToNew(false);
    stuck.current = true;
  };
  /* 🅿️ PARK (J, 20 Nov 2026): the whole draft (words, pictures pasted or dropped here, Mark up's kept edits) can be
     put to the side; the tray above the box keeps them and says when to send them together. */
  React.useEffect(() => loadPark(), []);
  /* ✉ MSGBOX (J, 27 Nov: "i wanted to add a 2nd image from another interface in the same prompt"): a picture pasted,
     dropped or picked joins the prompt being written, on the line being typed (the caret's line). Nothing folds or
     parks on its own; only Park parks. Each picture keeps its line as lines are added or taken out above it. */
  const [drop, setDrop] = useDraft<LinePic[]>(`${LINE_DRAFT}:pics`, []);
  dropRef.current = drop;
  const caretRef = React.useRef(0); caretRef.current = caretLine;
  /* ✏ MARKPROMPT (J, 29 Nov: "insert it relevantly directly in between the text like I would want it here"): a picture
     pasted or dropped on the words goes in at the caret as `[pic N]`, drawn as the picture; the words stay around it. */
  const tagNext = React.useRef(0);
  const addPictures = async (files: Iterable<File>, inWords = false) => {
    const got: LinePic[] = [];
    const line = caretRef.current;
    tagNext.current = Math.max(tagNext.current, ...drop.map((p) => p.tag ?? 0), ...picTags(textRef.current)); /* never a number an old note pasted in already names */
    for (const f of files) if (f.type.startsWith("image/")) { const p = await readPicture(f); if (p) got.push({ ...p, line, ...(inWords ? { tag: ++tagNext.current } : {}) }); }
    if (!got.length) return 0;
    if (inWords) {
      const el = typing.current;
      let at = { text: textRef.current, caret: el?.selectionStart ?? textRef.current.length };
      for (const p of got) at = insertAt(at.text, at.caret, picToken(p.tag!));
      for (const p of got) p.line = lineOfTag(at.text, p.tag!) ?? line;
      setDrop((d) => [...d, ...got]);
      changeText(at.text, got);
      putCaret(at.caret);
    } else setDrop((d) => [...d, ...got]);
    return got.length;
  };
  /* 🖼 PASTEPIC3 (J, 11 Dec: "i plan to draw, copy the image into the prompt and close it usually"): the picture
     editor's ✓ Done puts its picture here at the caret, as a picture of the prompt's own, and closes. */
  const addRef = React.useRef(addPictures); addRef.current = addPictures;
  React.useEffect(() => {
    const take = (e: Event) => { const d = (e as CustomEvent<{ file: File; taken: boolean }>).detail; if (!d?.file || d.taken) return; d.taken = true; void addRef.current([d.file], true); };
    window.addEventListener(PASTEPIC_TO_PROMPT, take);
    return () => window.removeEventListener(PASTEPIC_TO_PROMPT, take);
  }, []);
  /* 📎 CLIP: the picks J ticked in the strip above the box ride with the message as pasted pictures do, each on the
     line that was being typed when it was picked. */
  const clipPicks = useClip((s) => s.picks);
  const [pickLine, setPickLine] = React.useState<Record<string, number>>({});
  React.useEffect(() => {
    const fresh = clipPicks.filter((p) => p.ticked && !(p.id in pickLine));
    if (fresh.length) setPickLine((m) => ({ ...m, ...Object.fromEntries(fresh.map((p) => [p.id, caretRef.current])) }));
  }, [clipPicks]); // eslint-disable-line react-hooks/exhaustive-deps
  /* 🖼 PASTEPIC (J, 11 Dec: "when its open it should be added to the prompt"): the picture open over the workspace rides
     with the message as a picked part does; its cross removes it from the workspace too. */
  const openPic = usePastePic((s) => s.pic);
  const clipped = React.useMemo<(LinePic & { id: string })[]>(() => [
    ...clipPicks.filter((p) => p.ticked && p.pic).map((p) => ({ ...p.pic!, name: titleOf(p), line: pickLine[p.id] ?? caretRef.current, id: p.id })),
    ...(openPic ? [{ ...openPic, line: 0, id: PASTEPIC_ID }] : []),
  ], [clipPicks, pickLine, openPic]);
  const pictureCount = drop.length + clipped.length;
  /* 🖍️ PICKMARK 2: a pick is in the message from its click, so once sent or parked it has gone with it. */
  const clearPictures = () => { setDrop([]); clearClip(); setPickLine({}); discardPastePic(); };
  const textRef = React.useRef(text); textRef.current = text;
  /** Every change of the words: the pictures move with their lines. */
  const changeText = (raw: string, added: readonly LinePic[] = []) => {
    const before = textRef.current;
    /* ✏ MARKPROMPT: a key that cuts into a `[pic N]` or `[iterations N]` takes it whole; a picture whose token is gone goes too. */
    const next = added.length ? raw : healTokens(before, raw);
    if (before !== next) {
      const tags = picTags(next);
      const isNew = new Set(added.map((p) => p.tag));
      const goneIter = tokensIn(before).some((t) => t.kind === "iterations") && !tokensIn(next).some((t) => t.kind === "iterations");
      if (goneIter && useIterations.getState().n) useIterations.setState((s) => ({ n: 0 as Iterations, at: s.at + 1 }));
      setDrop((d) => d.filter((p) => typeof p.tag !== "number" || tags.has(p.tag) || isNew.has(p.tag)).map((p) => ({ ...p, line: typeof p.tag === "number" ? lineOfTag(next, p.tag) ?? p.line : lineAfter(p.line ?? 0, before, next) })));
      setPickLine((m) => Object.fromEntries(Object.entries(m).map(([id, l]) => [id, lineAfter(l, before, next)])));
    }
    textRef.current = next;
    setText(next);
    if (next !== raw) { let p = 0; while (p < next.length && next[p] === raw[p]) p++; putCaret(p); }
  };
  /** The caret to here once React has put the words in. */
  const putCaret = (at: number) => requestAnimationFrame(() => { const el = typing.current; if (el) { el.setSelectionRange(at, at); setCaretLine(el.value.slice(0, at).split("\n").length - 1); } });
  /* ✏ MARKPROMPT (J: "the same thing for some buttons i press like the iterations button I want a matching icon"): a press of Iterations sets its chip in the words at the caret (one chip; off takes it out). */
  /* Any Iterations key (💬 QHUB6's 3/6/9 pick) sets the count; the chip follows each change of it, never the count already on at load. */
  React.useEffect(() => useIterations.subscribe((s, was) => {
    if (s.n === was.n && s.at === was.at) return;
    const at = setIterations(textRef.current, typing.current?.selectionStart ?? textRef.current.length, s.n);
    if (at.text === textRef.current) return;
    textRef.current = at.text;
    setText(at.text);
    putCaret(at.caret);
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const boxRows = React.useMemo(() => text.split("\n"), [text]);
  /** The box's pictures by line (a line past the last one shows on the last). */
  const boxPics = React.useMemo(() => {
    const last = Math.max(0, boxRows.length - 1);
    return [
      ...drop.map((p, i) => ({ p: p as LinePic, line: Math.min(last, p.line ?? 0), key: `d${i}`, remove: () => setDrop((d) => d.filter((_, j) => j !== i)) })).filter((x) => typeof x.p.tag !== "number"),
      ...clipped.map((p) => ({ p: p as LinePic, line: Math.min(last, p.line ?? 0), key: `c${p.id}`, remove: () => (p.id === PASTEPIC_ID ? discardPastePic() : tickClip(p.id)) })),
    ];
  }, [drop, clipped, boxRows.length]);
  const gutter = React.useMemo(() => { const n = new Map<number, number>(); for (const x of boxPics) n.set(x.line, (n.get(x.line) ?? 0) + 1); const most = Math.max(0, ...n.values()); return most ? most * 25 + 4 : 0; }, [boxPics]);
  const picLayer = React.useRef<HTMLDivElement>(null);
  /* 💬 QHUB7: a picture set in the words (`[pic N]`) shows big over the workspace while the pointer is on it. The words'
     copy under the box takes no pointer, so the box finds the picture under the pointer by its place. */
  const [inlineBig, setInlineBig] = React.useState<{ src: string; n: number } | null>(null);
  const pointAt = (x: number, y: number) => {
    const hit = [...(tint.current?.querySelectorAll<HTMLElement>('[data-void-inline="pic"]') ?? [])].find((el) => { const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
    const tag = hit ? Number(hit.getAttribute("data-void-inline-tag")) : NaN;
    const pic = Number.isFinite(tag) ? drop.find((p) => p.tag === tag) : undefined;
    setInlineBig((was) => (pic ? (was?.n === tag ? was : { src: picSrc(pic), n: tag }) : null));
  };
  const foldedLines = usePark((s) => s.items).filter((p) => p.line && p.target === recipient?.id);
  const chatOf = React.useCallback((id: string) => (coord && id === coord.id ? coord : feed?.coordinators.flatMap((c) => c.chats).find((x) => x.id === id) ?? null), [coord, feed]);
  const draftOf = (): Omit<Parked, "id" | "at"> | null => (coordTo && (text.trim() || kept.length || pictureCount) ? { text: text.trim(), target: coordTo.id, targetName: coordTo.label, edits: kept, pics: keptPics, pictures: [...drop, ...clipped.map(({ id: _id, ...p }) => p)] } : null);
  const parkNow = (): boolean => {
    const d = draftOf();
    if (!d || busy) return false;
    park(d);
    changeText(""); clearKept(); clearPictures();
    setSays("Saved: parked above the box, kept in this browser.");
    return true;
  };
  /* ✉ MSGBOX (J, 27 Nov: "this parked prompt that i cant edit and have to send"): Edit puts its words and pictures
     back in the box as they were, each picture on its line, under what is being written now (nothing else parks). */
  const editParked = (p: Parked) => {
    if (kept.length && p.edits.length) { if (!parkNow()) return; }
    const now = textRef.current.trimEnd();
    const shift = now ? now.split("\n").length : 0;
    /* ✏ MARKPROMPT: its pictures set in the words come back in place, under fresh numbers that never clash with the box's. */
    const re = retag(p.text, p.pictures.flatMap((x) => (typeof x.tag === "number" ? [x.tag] : [])), tagNext.current + 1);
    tagNext.current += re.map.size;
    const next = now ? `${now}\n${re.text}` : re.text;
    textRef.current = next; setText(next);
    if (p.edits.length) useKept.setState({ edits: p.edits, pics: p.pics, failed: "" });
    setDrop((d) => [...d, ...p.pictures.map((x) => ({ ...x, line: (x.line ?? 0) + shift, ...(typeof x.tag === "number" && re.map.has(x.tag) ? { tag: re.map.get(x.tag)! } : {}) }))]);
    unpark([p.id]);
    setSays("Saved: back in the box to change. Park or Send when it is right.");
    typing.current?.focus();
  };
  const sendParked = async (parked: Parked[], note = false): Promise<boolean> => {
    /* 🎯 CROSSCHIP: a part's chip sends its picture (a parked prompt's are found in its words; the draft brings its own). */
    const items = parked.map((p) => { const chips = chipPicsIn(p.text); return chips.length ? { ...p, pictures: [...p.pictures, ...chips] } : p; });
    if (busy || !items.length) return false;
    setBusy(true); setSays("");
    const made = pressFor(items, { w: window.innerWidth, h: window.innerHeight, page: window.location.pathname });
    /* 🔤 CHATTEXT (J, 27 Nov: "I also couldnt add my image to the note"): Note with pictures sends them with the note. */
    const press = note ? asNote(made.press) : made.press;
    const { said: words, edits } = made;
    const mark = press.kind === "markup";
    let r = await post(`${HELPER_ORIGIN}/lanes/press`, press, true, mark ? 20_000 : 4000);
    if (!r.ok && mark && refusedRename(r.says)) r = await post(`${HELPER_ORIGIN}/lanes/press`, withoutRenames(press as { edits: Record<string, unknown>[] }), true, 20_000);
    setBusy(false);
    if (!r.ok) { setSays(`${r.says} Nothing is lost: ${items.length === 1 ? "it is" : "they are"} still here.`); return false; }
    if (edits.length) keepSent(edits, r.at, (bx) => toPage(bx));
    const pics = await saidPics(items);
    /* ✉ MSGBOX: with the pictures drawn on their lines, the rows that only name them are left out of what J sees. */
    const shown = pics ? words.split("\n").filter((r) => !/^\(pictures? [\d, ]+ below\)$/.test(r.trim()) && !/^\d+\. Picture J added\b/.test(r.trim())).join("\n") : words;
    const next = [...readSaid(), { at: r.at || new Date().toISOString(), kind: note ? "note" : "say", text: shown, to: items[0]!.target, ...(pics ? { pics } : {}) } as SaidLine].slice(-60);
    keepSaid(next); setSaid(readSaid()); stuck.current = true;
    setSays(note ? `Saved as a note${made.press.kind === "markup" ? " with its pictures" : ""}. ${SAY_WHEN}` : items.length > 1 ? `Saved: ${items.length} parked prompts went as one message. ${SAY_WHEN}` : SAY_WHEN);
    return true;
  };
  /* 🪟 BEZEL: the Iterations toggle by Send; on, the words carry one plain line asking for that many attempts. */
  const iter = useIterations((s) => s.n);
  /* 🎛 CPANELBAR (J, 8 Dec 17:44: the count "never stays at 6 after sending"): the count lives in the line as its chip;
     once the words are gone (sent, or cleared) the store goes back to off. */
  React.useEffect(() => { if (!tokensIn(text).some((t) => t.kind === "iterations") && useIterations.getState().n) useIterations.setState((s) => ({ n: 0 as Iterations, at: s.at + 1 })); }, [text]);
  /* 🖍 MARKNOTES: the notes on models go with his Send (J, 13 Dec: "make them come into my prompt as notes"). */
  const modelNotes = useLiveSessions().reduce((n, s) => n + s.corrections.length, 0);
  const send = async (kind: "say" | "note" | "new-chat" | "answer", answerId: string | null = null) => {
    const typed = text.trim();
    // A picked chat uses the same picture and markup path as the default recipient.
    if (pickTo && !toChat && !picked && (kind === "say" || kind === "note")) {
      setPickTo(null);
      setSays("That chat is unavailable. Your draft is here. Check the recipient before sending.");
      return;
    }
    /* 🎚 RATESEND2: a line naming a round (`@r1`) is that round's answer: its scores go as the round's Send. */
    if (kind !== "new-chat" && !busy && tokensIn(typed).some((t) => t.kind === "round")) {
      setBusy(true); const said = await sendRoundsInPrompt(typed); setBusy(false);
      if (said != null) { setSays(said); if (said.startsWith("Sent as")) sentText(); return; }
    }
    if (modelNotes && kind !== "answer" && coord && !busy) {
      setBusy(true); setSays("Sending the notes on the models…");
      const went = await sendEveryModelNote();
      setBusy(false);
      /* Their words stay put until the notes are through, so nothing goes half. */
      if (went.bad) { setSays(went.bad); return; }
      setSays(`${went.sent === 1 ? "Your note" : `Your ${went.sent} notes`} on the model went. ${SAY_WHEN}`);
      if (!typed && !kept.length && !pictureCount && !foldedLines.length) return;
    }
    /* 📎 NOTEAT: note, line and research chips spelled out, so the chat reading it has their words. */
    const chip = tokensIn(typed).find((t) => t.kind === "iterations");
    const runs = tokensIn(typed).some((t) => t.kind === "model") ? "" : defaultRunsLine();
    const words = withIterations(expandRefs(runs ? `${runs} ${typed}` : typed), (chip && chip.kind === "iterations" ? chip.n : 0) as Iterations);
    /* 🎯 CROSSCHIP: the pictures of the part chips in the line go with it (a new coordinator takes none yet: it gets the words). */
    const chips = toNew ? [] : chipPicsIn(typed);
    const whole = () => { const d = draftOf(); return d ? { ...d, pictures: [...d.pictures, ...chips] } : null; };
    /* 🖍️ PICKMARK 2: the folded lines go first, each with its own pictures, then what is in the box: one message. */
    if ((kind === "say" || kind === "note") && foldedLines.length && coord && !busy && !toNew) {
      const d = whole();
      if (await sendParked([...foldedLines, ...(d ? [{ id: "draft", at: "", ...d, text: words }] : [])], kind === "note")) { unpark(foldedLines.map((p) => p.id)); sentText(); clearKept(kept); clearPictures(); }
      return;
    }
    /* 🔠 QBOARD (J's answer to spiderhunt-3, 1 Dec 18:31, came in as "[pic 1]…" with no picture): an answer with
       pictures pasted in sends them first, as a note on the question, then the answer naming them. */
    if (kind === "answer" && (pictureCount || chips.length) && coord && !busy) {
      const aid = answerId ?? question?.id ?? null;
      const d = whole();
      if (!aid || !d) return;
      if (!(await sendParked([{ id: "draft", at: "", ...d, text: `Pictures for my answer to ${aid}: ${words}` }], true))) return;
      const r = await post(ANSWER_URL, { id: aid, answer: answerWithPictures(words) });
      if (!r.ok) { setSays(`${r.says} The pictures went as a note.`); return; }
      sentText(); clearKept(kept); clearPictures();
      setSays("Answered with your pictures.");
      return;
    }
    if (toNew && kind === "say" && (kept.length || pictureCount || chips.length)) { setSays("Keep the images here and send to the current coordinator first. Reference the saved note in the Neon brief."); return; }
    /* 🅿️ PARK: pictures pasted on the box go with the words (and any kept edits) as one message. */
    if ((kind === "say" || kind === "note") && (pictureCount || chips.length) && coord && !busy) {
      if (toNew && kind === "say") { setSays("Pictures pasted here can't start a new coordinator yet: untick the box, or remove them."); return; }
      if (await sendParked([{ id: "draft", at: "", ...whole()!, text: words }], kind === "note")) { sentText(); clearKept(kept); clearPictures(); }
      return;
    }
    if (kind === "say" && toNew && !kept.length) return sendNewCoordinator(words);
    /* ✍️ WORDS + 🪐 SKY: with the box ticked, the marks (and any words) go to a new coordinator, whole; no typing needed. */
    if (kind === "say" && kept.length && !busy && coord) return sendEdits(words, toNew ? "new-coordinator" : undefined);
    if (kind === "new-chat" && kept.length && !busy && coord) return sendEdits(words, "new-chat");
    if (kind === "say" && many) return sendLines();
    if (busy || !typed || !coord || !recipient) return;
    const aid = answerId ?? question?.id ?? null;
    if (kind === "answer" && !aid) return;
    setBusy(true); setSays("");
    const r = kind === "answer"
      ? await post(ANSWER_URL, { id: aid!, answer: words })
      : await post(`${HELPER_ORIGIN}/lanes/press`, { kind, target: kind === "note" && question ? question.id : recipient.id, text: words }, true);
    setBusy(false);
    if (!r.ok) { setSays(r.says); return; }
    const row: SaidLine = { at: r.at || new Date().toISOString(), kind, text: words, to: recipient.id };
    const next = [...readSaid(), row].slice(-60);
    keepSaid(next); setSaid(readSaid()); sentText();
    stuck.current = true;
    setSays(kind === "answer" ? "Answered." : `Saved for ${toCalled ? askerName(toCalled, priv) : "the coordinator"}. Waiting for a reply.`);
  };
  /* 🧩 SETPICK 4 part F1: a line for the open round's chat, tagged as SETPICK 3's line box tagged it; kept edits,
     pictures and a new coordinator still go the box's own way. */
  const chatCode = toChat ? toChat.chat.code || toChat.chat.name : "", chatCalled = toChat ? askerName(toChat.chat, priv) : "";
  const forChat = !!toChat && !kept.length && !pictureCount && !toNew && !foldedLines.length;
  const forAgent = !!toAgent && !toChat && !toNew;
  const sendToAgent = async () => {
    const typed = text.trim();
    if (!toAgent || busy) return;
    if (tokensIn(typed).some((t) => t.kind === "round")) { setBusy(true); const said = await sendRoundsInPrompt(typed); setBusy(false); if (said != null) { setSays(said); if (said.startsWith("Sent as")) sentText(); return; } }
    /* Chips spelled out, as every send of this line does; then his folded lines, marks and pictures, all in one message. */
    const chip = tokensIn(typed).find((t) => t.kind === "iterations"), runs = !typed || tokensIn(typed).some((t) => t.kind === "model") ? "" : defaultRunsLine();
    const words = withIterations(expandRefs(runs ? `${runs} ${typed}` : typed), (chip && chip.kind === "iterations" ? chip.n : 0) as Iterations);
    const edits = kept, folded = foldedLines, own = draftOf()?.pictures ?? drop;
    const draft: Parked[] = typed || edits.length || pictureCount ? [{ id: "draft", at: "", target: toAgent.id, targetName: toAgent.name, text: words, edits, pics: keptPics, pictures: [...own, ...chipPicsIn(typed)] }] : [];
    const items = [...folded.map((p) => ({ ...p, pictures: [...p.pictures, ...chipPicsIn(p.text)] })), ...draft];
    if (!items.length) return;
    setBusy(true); setSays("");
    const why = await toAgent.send(postBody(pressFor(items, { w: window.innerWidth, h: window.innerHeight, page: window.location.pathname }).press));
    setBusy(false);
    if (why) { setSays(why); return; }
    /* It shows in the chat above, so it is no note of the line's own. */
    if (edits.length) { keepSent(edits, new Date().toISOString(), (bx) => toPage(bx)); clearKept(edits); }
    if (folded.length) unpark(folded.map((p) => p.id));
    setText(""); clearPictures();
  };
  const sendLabel = forAgent && toAgent ? toAgent.name : forChat ? chatCalled : toCalled ? askerName(toCalled, priv) : "coordinator";
  /* 🎙 What J says joins the end of the line. Words that finish while a send is on its way wait for it: the send empties the
     line, and they are the next draft. */
  const spoken = React.useRef<React.SetStateAction<string>[]>([]);
  const speak = (words: React.SetStateAction<string>) => {
    const next = typeof words === "function" ? words(textRef.current) : words;
    changeText(next);
    /* A new value puts the caret at its end; a selection set here later could undo one J makes right after. */
    setCaretLine(next.split("\n").length - 1);
  };
  const hear = (words: React.SetStateAction<string>) => { if (busy) spoken.current.push(words); else speak(words); };
  React.useEffect(() => { if (!busy) for (const w of spoken.current.splice(0)) speak(w); }, [busy]); // eslint-disable-line react-hooks/exhaustive-deps
  /* 🖥 The desktop window's own tools: the next prompt it offers (Tab takes it) and dictation on this PC. In the Builder there are none. */
  const tools = React.useContext(TerminalTools);
  const sentList = useSentNotes((st) => st.list);
  const target = forAgent ? undefined : forChat ? toChat?.chat.id : recipient?.id;
  const eligible = bare && tools && !priv && !text.trim() && !busy && !toNew && !question && !answerTo && !pictureCount && !kept.length && !foldedLines.length ? target : undefined;
  const request = React.useMemo(() => {
    if (!eligible || !tools) return "";
    const replies = forChat ? toChat?.chat.messages : picked ? feed?.coordinators.flatMap((c) => c.chats).find((c) => c.id === eligible)?.messages : coord?.messages;
    return tools.context(eligible, said, sentList, replies ?? []);
  }, [eligible, tools, said, sentList, forChat, toChat?.chat.messages, picked, feed, coord?.messages]);
  const { words: hint, source: hintFrom } = useHint(request, tools?.suggest);
  const appendWords = (words: string) => { speak((was) => mergeTranscript(was, words, true)); typing.current?.focus(); };
  const acceptHint = () => { if (hint && !textRef.current.trim() && !typing.current?.value.trim()) appendWords(hint); };
  const sendToChat = async () => {
    if (!busy && tokensIn(text).some((t) => t.kind === "round")) { setBusy(true); const said = await sendRoundsInPrompt(text.trim()); setBusy(false); if (said != null) { setSays(said); if (said.startsWith("Sent as")) sentText(); return; } }
    const words = expandRefs(text.trim());
    if (modelNotes && !busy) { const went = await sendEveryModelNote(); if (went.bad) { setSays(went.bad); return; } if (went.sent) setSays(went.sent === 1 ? "Your note on the model went." : `Your ${went.sent} notes on the model went.`); }
    if (!toChat || !words || busy) return;
    setBusy(true); setSays("");
    const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "say", target: toChat.chat.id, text: `${chatCode}, ${questionContext(toChat.about, useShownOption.getState().shown)}: ${words}` }, true);
    setBusy(false);
    if (!r.ok) { setSays(r.says); return; }
    const next = [...readSaid(), { at: r.at || new Date().toISOString(), kind: "say", text: words, to: toChat.chat.id } as SaidLine].slice(-60);
    keepSaid(next); setSaid(readSaid()); sentText({ id: toChat.chat.id, label: askerTag(toChat.chat, priv) });
    setSays(`Saved for ${chatCalled}. Waiting for a reply.`);
  };
  React.useEffect(() => { if (toChat?.focus) typing.current?.focus(); }, [toChat?.focus]);
  /* 🔤 CHATTEXT Part 2, P2.1: whose end-of-turn questions show here (the coordinator first, then the chats it runs); a
     press sends that answer to that chat as Send does. */
  const askWho = React.useMemo(() => (coord ? [
    { id: coord.id, label: askerTag(coord, priv) },
    ...askingChats(feed, coord.id).map((x) => ({ id: x.id, label: askerTag(x, priv), reply: scrub(priv, x.messages?.[x.messages.length - 1]?.text ?? "") })),
  ] : []), [coord, feed, name, priv]);
  const answerAsk = async (id: string, words: string): Promise<string | null> => {
    const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "say", target: id, text: words }, true);
    if (!r.ok) return r.says;
    const next = [...readSaid(), { at: new Date().toISOString(), kind: "say", text: words, to: id } as SaidLine].slice(-60);
    keepSaid(next); setSaid(readSaid()); stuck.current = true;
    setSays(SAY_WHEN);
    return null;
  };
  /* 💬 QHUB5 Part 2: the question card's place: right under the coordinator's newest message (its last "them" line). */
  const cardAfter = React.useMemo(() => lastFrom(lines, "them"), [lines]);
  /* 🔤 CHATTEXT Part 5, P5.1: each question card is an item of the list, after the last line written before it was asked. */
  const asks = useTurnAsks(coord ? askWho : [], answerAsk);
  const askAfter = React.useMemo(() => {
    const at = lines.map((l) => Date.parse(l.at));
    const out = new Map<number, (AskItem | DoneItem)[]>();
    for (const it of [...asks.folded, ...asks.open].sort((x, y) => x.at - y.at)) {
      let i = -1;
      for (let k = 0; k < at.length; k++) if ((at[k] ?? 0) <= it.at) i = k;
      out.set(i, [...(out.get(i) ?? []), it]);
    }
    return out;
  }, [lines, asks.open, asks.folded]);
  const askRow = (it: AskItem | DoneItem) => it.kind === "ask"
    ? <AskCard key={it.key} item={it} tone={colour.outer} busy={asks.busy} says={asks.says[it.key]} onPress={asks.press} />
    : <AskDone key={it.key} item={it} tone={colour.outer} />;
  /* A new open question keeps the list at the bottom only while it was there already (as a new line does). */
  const openCount = asks.open.length;
  /* 💬 COORDCHAT: the live foot of the chat grows as it types; the chat stays at its foot while J is there. */
  const atFoot = React.useCallback(() => { const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; }, []);
  const themTexts = React.useMemo(() => lines.filter((l) => l.who === "them").slice(-3).map((l) => l.text), [lines]);
  /* 💬 COORDCHAT (J, 12 Dec: "i cant read shit right now"): a run of log lines ("Wrote x", "Wrote y") is its newest line and a count. */
  const logFold = React.useMemo(() => foldLogs(lines.map((l) => l.who)), [lines]);
  const [logsOpen, setLogsOpen] = React.useState(false);
  const hide = React.useCallback((s: string) => scrub(priv, s), [priv]);
  React.useLayoutEffect(() => { const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; }, [openCount, asks.folded.length]);
  const chatLast = toChat ? [...(toChat.chat.messages ?? [])].pop() ?? null : null;
  const key = (kind: "say" | "note" | "new-chat" | "answer", words: string, primary = false) => {
    const off = busy || !coord || (!text.trim() && !(modelNotes && kind !== "answer") && !((kind === "say" || kind === "new-chat") && kept.length) && !((kind === "say" || kind === "note") && pictureCount) && !((kind === "say" || kind === "note") && foldedLines.length));
    return (
      <button key={kind} type="button" data-void-send={kind} disabled={off} onClick={() => void (kind === "say" && forChat ? sendToChat() : send(kind))}
        className={primary ? moltenKeyClass(colour.block) : undefined}
        style={{ ...(primary ? (moltenSeed(`${coord?.id ?? "void"}:send`) as React.CSSProperties) : {}), height: 26, padding: "0 11px", borderRadius: 7, fontSize: 11.5, fontWeight: 800, color: INK, textShadow: EDGE, background: primary ? undefined : "transparent", border: `1px solid ${primary ? colour.inner : "rgba(255,255,255,.22)"}`, opacity: off ? 0.45 : 1, filter: primary ? [colour.turn ? `hue-rotate(${colour.turn}deg)` : "", colour.filter ?? ""].join(" ").trim() || undefined : undefined }}>
        {primary ? <span data-molten="" /> : null}<span>{words}</span>
      </button>
    );
  };
  const listLook: React.CSSProperties = { position: "relative", zIndex: 1, flex: "1 1 auto", minHeight: 0, listStyle: "none", overflowY: "auto", display: "flex", flexDirection: "column", gap: 9, ...chatTextStyle(textPrefs), scrollbarWidth: "thin", scrollbarColor: `${colour.outer} transparent` };
  const KIND: Record<string, string> = { say: "", note: "note", "new-chat": "new chat", "new-coordinator": "new coordinator", answer: "answer" };

  /* 🪟 BEZEL part 3 (J, 23 Nov: "this textbox im currently texting from should actually be the bottom terminal line"):
     docked (`bare`), this row IS the panel's bottom line: +N at its left, the typing box, the line's own keys at its
     right. A click types at once (a real caret), the box grows upward with the words, Esc shuts the panel. */
  React.useLayoutEffect(() => growLine(), [text, caretLine, growLine]);
  /* 🎛 CPANELBAR: the message box's three squares in the line's grid (LineGrid): Research, Iterations and Notes. */
  const side = cellSize(lineH);
  /* 📝 NOTES: the model chip of the line being typed, put in or changed in place like the Iterations chip. */
  const caretRow = boxRows[caretLine] ?? "";
  const lineModel = (() => { const t = tokensIn(caretRow).find((x) => x.kind === "model"); return t && t.kind === "model" ? { model: t.model, effort: t.effort } : null; })();
  /* 📄 DOCOPEN (J, 12 Dec: "i cant undo yet"): Ctrl+Z and Ctrl+Shift+Z (or Ctrl+Y) in the box, its pictures with their words, a send too. */
  const history = React.useRef<LineHistory<LinePic> | null>(null);
  const historyOn = React.useRef(false);
  React.useEffect(() => { const t = setTimeout(() => { historyOn.current = true; }, 0); return () => { clearTimeout(t); historyOn.current = false; }; }, []);
  React.useEffect(() => {
    history.current ??= new LineHistory<LinePic>({ text, pics: drop });
    if (historyOn.current) history.current.saw({ text, pics: drop }); else history.current.start({ text, pics: drop });
  }, [text, drop]);
  const stepBack = (way: "undo" | "redo") => {
    const before = textRef.current, to = history.current?.[way]();
    if (!to) { stepLook(way); return; }
    const n = tokensIn(to.text).flatMap((t) => (t.kind === "iterations" ? [t.n] : []))[0] ?? 0;
    textRef.current = to.text; setText(to.text); setDrop([...to.pics]); putCaret(caretAfter(before, to.text));
    if (n !== useIterations.getState().n && (n || tokensIn(before).some((t) => t.kind === "iterations"))) useIterations.setState((s) => ({ n: n as Iterations, at: s.at + 1 }));
  };
  const putTokens = (at: { text: string; caret: number }) => { if (at.text === textRef.current) return; textRef.current = at.text; setText(at.text); putCaret(at.caret); };
  const putModel = (pick: { model: string; effort: string } | null) => { putTokens(setLineModel(textRef.current, typing.current?.selectionStart ?? textRef.current.length, pick)); typing.current?.focus(); };
  const iterN = (() => { const t = tokensIn(text).find((x) => x.kind === "iterations"); return t && t.kind === "iterations" ? t.n : 0; })();
  const hasNano = text.includes(NANO_TOKEN);
  const toggleNano = (on: boolean) => putTokens(setOneToken(textRef.current, typing.current?.selectionStart ?? textRef.current.length, NANO_TOKEN, on));
  /* 📝 NOTES (J: "give me the opportunity to drag and drop text folders into this box"): one 📁 chip per drop. */
  const addFiles = async (dt: DataTransfer) => {
    const caret = typing.current?.selectionStart ?? textRef.current.length;
    const got = await readDrop(dt);
    if (!got) { setSays("Nothing in that drop reads as text."); return; }
    const used = new Set(tokensIn(textRef.current).flatMap((t) => (t.kind === "files" ? [t.n] : [])));
    let n = 1 + (Date.now() % 9000);
    while (used.has(n)) n = n >= 9999 ? 1 : n + 1;
    const tok = filesToken(n);
    keepRef(tok, got.words); keepRef(filesNameKey(tok), got.name);
    putTokens(insertAt(textRef.current, caret, tok));
  };
  /* The lines J is not typing, for the stack above; a press on one brings it back into the line. */
  const draftPic = (tag: number) => { const p = drop.find((x) => x.tag === tag); return p ? picSrc(p) : undefined; };
  const stackLines: TypedLine[] = lineColoured.flatMap((l, row) => (l.n && (row !== caretLine || past) ? [{ row, n: l.n, text: l.text }] : []));
  /* 📝 NOTELINE: a typed line changed where it stands in the stack; the caret's own line keeps its place in the box. */
  const changeRow = (row: number, words: string) => {
    const all = textRef.current.split("\n");
    if (row >= all.length) return;
    all[row] = words;
    changeText(all.join("\n"));
  };
  const backToLine = () => {
    const el = typing.current;
    if (!el) return;
    const at = el.value.split("\n").slice(0, caretRef.current + 1).join("\n").length;
    el.focus(); el.setSelectionRange(at, at);
  };
  const curN = lineColoured.slice(0, caretLine).filter((l) => l.n).length + 1;
  const curInk = ink(stackBase.lines + curN - 1);
  /* 💬 COORDCHAT (J, 11 Dec: "^ should connect me to the previous note instead of forward"): a `^` becomes the note before's chip. */
  const typedOn = (el: HTMLTextAreaElement) => {
    const typed = keptLine(el.value);
    const back = pointBack(textRef.current, typed, el.selectionStart ?? typed.length, stackBase.lines + curN - 1, useStackNotes.getState().list);
    if (back) { keepRef(back.token, back.words); changeText(back.text); putCaret(back.caret); return; }
    changeText(typed); lineOf(el);
  };
  /* 📝 NOTES3 (J, 11 Dec: "all the prompts im prompting need to show in some kind of answered x/x questions progress
     indicator"): a sent note is answered once its chat has written after it; the line shows how many are. */
  const lastAt = React.useCallback((id: string): string => {
    if (coord && id === coord.id) return lastThem;
    const c = feed?.coordinators.flatMap((x) => x.chats).find((x) => x.id === id) as { messages?: { at?: string }[] } | undefined;
    const m = c?.messages;
    return m && m.length ? String(m[m.length - 1]?.at ?? "") : "";
  }, [coord, lastThem, feed]);
  const [answered, sentTo] = answeredOf(sentList, lastAt);
  // The chat log is scoped to this seat. Keep unanswered notes from other seats reachable too.
  const [roundOpen, setRoundOpen] = React.useState(false);
  const jumpToRound = () => { setRoundOpen(true); requestAnimationFrame(() => list.current?.querySelector("[data-void-notes-round]")?.scrollIntoView({ block: "nearest", behavior: "smooth" })); };
  React.useEffect(() => { if (bare) setAnswered(answered, sentTo); }, [bare, answered, sentTo]);
  const gridKeys = React.useMemo(() => ({
    research: <ResearchKey tone={colour.outer} ink={INK} edge={EDGE} square={side} />,
    iterations: <IterSquare size={side} />,
    /* ♊ NEONFIX: Gemini's two squares (its audit of the Builder, its Create from research). */
    gemini: <GeminiKey job="audit" square={side} />,
    create: <GeminiKey job="create" square={side} />,
    /* 📝 NOTES (J, 10 Dec: "were getting rid of this design"): the Notes list with costs is gone; its square holds the model chip. */
    notes: <ModelKey size={side} now={lineModel} onPick={putModel} />,
  }), [colour.outer, side, lineModel?.model, lineModel?.effort]); // eslint-disable-line react-hooks/exhaustive-deps
  const typeRow = (
        <span data-void-type="" data-terminal-row={bare ? "" : undefined} style={{ position: "relative", display: "flex", alignItems: bare ? "center" : "flex-start", gap: bare ? 3 : 6, ...(bare ? { height: LINE_ROW, marginLeft: open ? -10 : 0, background: "#000" } : {}) }}>
          {bare ? lineStart : null}
          {bare ? <NanoBox count={iterN} on={hasNano} onToggle={toggleNano} tone={colour.outer} /> : null}
          {bare ? null : <OrbColumn text={text} />}
          {/* 🔤 CHATTEXT Part 2, P2.4 (J, 27 Nov: "change the font color for each line prompt and cycle some good colors"):
              each line in its own colour, the same colour its note keeps once sent; the words show from a coloured copy
              under the box, whose own letters are see-through (the caret stays). */}
          {/* ✏️ MARKBOX Part 2 B's row of pasted pictures is folded into ✉ MSGBOX: each picture sits at the end of its own line in the box (below), drawn the 💬 CARDLINE way (hover big, press deletes). */}
          <span data-void-type-box="" data-part-look={bare ? "line" : undefined} data-void-letter={bare ? letterOf(stackBase.lines + curN - 1) : undefined} title={bare ? `You are writing note ${letterOf(stackBase.lines + curN - 1)}` : undefined} style={{ position: "relative", flex: "1 1 auto", minWidth: 0, display: "flex", background: bare && lineGround.paint ? groundOf(lineGround) : "#000", borderRadius: bare ? 0 : 7, ...(bare ? { alignSelf: "stretch" } : {}) }}>
          {inlineBig ? <BigPicture src={inlineBig.src} n={inlineBig.n} edge={colour.inner} /> : null}
          <div ref={tint} aria-hidden data-void-line-colours={lineColoured.length}
            style={{ position: "absolute", inset: 0, boxSizing: "border-box", padding: bare ? "0 4px" : "5px 8px", paddingRight: (bare ? 4 : 8) + gutter, border: bare ? 0 : "1px solid transparent", font: bare ? LINE_TYPE : `12.5px/1.35 ${mono}`, ...lineFace, whiteSpace: "pre-wrap", overflowWrap: "break-word", overflow: "hidden", pointerEvents: "none", color: "#fff", textShadow: bare && edgeOn(lineGround) ? "0 0 3px #000, 0 0 6px #000, 0 1px 1px #000" : undefined }}>
            {lineColoured.map((l, i) => bare
              ? <div key={i} data-void-row={i} data-void-typed-line={l.n || undefined} data-void-row-off={i !== caretLine && lineColoured.length > 1 ? "" : undefined} style={{ color: lineLook.color ?? l.colour, visibility: i !== caretLine && lineColoured.length > 1 ? "hidden" : undefined }}><InlineParts line={l.text} pics={drop} />{"\u200b"}</div>
              : <span key={i} data-void-typed-line={l.n || undefined} style={{ color: l.colour }}><InlineParts line={l.text} pics={drop} />{i < lineColoured.length - 1 ? "\n" : ""}</span>)}{bare ? null : "\u200b"}
          </div>
          {/* ✉️ CHATPOST: the box's own letters are see-through, its placeholder too, so where an empty line goes is written here. */}
          {bare && forAgent && !text ? <span aria-hidden data-void-agent-hint="" style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", padding: "0 8px", pointerEvents: "none" }}><span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 13, color: "#ff9fdd" }}>Message {sendLabel}</span></span> : null}
          {/* Spaces alone hide the placeholder, so the offer is written here then. */}
          {hint && text ? <span data-neon-blank-hint="" aria-hidden style={{ font: LINE_TYPE, ...lineFace }}>{hint}</span> : null}
          <textarea ref={typing} data-void-text-input="" data-terminal-line={bare ? "" : undefined} aria-label={question && !forChat && !forAgent ? `Answer, or say something to ${sendLabel}` : `Say something to ${sendLabel}`} data-void-to={forAgent ? toAgent?.id : forChat ? toChat?.chat.id : recipient?.id}
            autoFocus={bare && !!tools} data-next-prompt={hint || undefined}
            placeholder={hint || (forChat && toChat ? `Say something to ${askerTag(toChat.chat, priv)} about this` : forAgent ? `Message ${sendLabel}` : question ? "Type an answer, a note, or a new chat's brief" : `Say something to ${sendLabel}`)}
            value={shownLine(text)} rows={bare ? 1 : 2} onChange={(e) => typedOn(e.target)} onSelect={(e) => lineOf(e.currentTarget)}
            onMouseMove={(e) => pointAt(e.clientX, e.clientY)} onMouseLeave={() => setInlineBig(null)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (hint && e.key === "Tab" && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !e.nativeEvent.isComposing && !e.currentTarget.value.trim()) { e.preventDefault(); acceptHint(); return; }
              if (e.key === "Escape" && bare && onEscape) { e.preventDefault(); onEscape(); return; }
              const k = e.key.toLowerCase();
              if ((e.ctrlKey || e.metaKey) && !e.altKey && (k === "z" || k === "y")) { e.preventDefault(); stepBack(k === "y" || e.shiftKey ? "redo" : "undo"); return; }
              /* Each line is a note of its own: Ctrl+A takes the one he is in, and again takes them all (J, 30 Dec). */
              if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && k === "a") {
                const el = e.currentTarget, [from, to] = noteAt(el.value, el.selectionStart);
                if (from < to && (el.selectionStart !== from || el.selectionEnd !== to)) { e.preventDefault(); el.setSelectionRange(from, to); }
                return;
              }
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              /* 🧩 SETPICK 4: to the open round's chat, Enter sends (as its line box did); Shift+Enter writes on. */
              if (forAgent && !e.shiftKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); void sendToAgent(); return; }
              if (forChat && !e.shiftKey) { e.preventDefault(); void sendToChat(); return; }
              /* 🔤 CHATTEXT Part 2, P2.3 (J, 27 Nov: "make shift enter a new line … enter should regularly send and ctrl
                 enter should fold all the lines into notes"): Shift+Enter is a new line (its own colour); Enter sends;
                 Ctrl+Enter sends every line as a note, numbered and in its colour in the terminal. */
              if (e.shiftKey && !e.ctrlKey && !e.metaKey) return;
              e.preventDefault();
              if (e.ctrlKey || e.metaKey) { void send("note"); return; }
              void send(question ? "answer" : "say");
            }}
            onKeyUp={(e) => e.stopPropagation()}
            onCopy={(e) => { const el = e.currentTarget, cut = el.value.slice(el.selectionStart, el.selectionEnd); if (cut && keptLine(cut) !== cut) { e.preventDefault(); e.clipboardData.setData("text/plain", keptLine(cut)); } }}
            onPaste={(e) => { const files = [...e.clipboardData.files]; if (files.some((f) => f.type.startsWith("image/"))) { e.preventDefault(); void addPictures(files, true); } }}
            onDragOver={(e) => { if ([...e.dataTransfer.types].includes("Files")) e.preventDefault(); }}
            onDrop={(e) => { const files = [...e.dataTransfer.files]; if (files.some((f) => f.type.startsWith("image/"))) { e.preventDefault(); e.stopPropagation(); void addPictures(files, true); } else if (dropHasText(e.dataTransfer)) { e.preventDefault(); e.stopPropagation(); void addFiles(e.dataTransfer); } }}
            onScroll={(e) => { if (tint.current) tint.current.scrollTop = e.currentTarget.scrollTop; if (picLayer.current) picLayer.current.scrollTop = e.currentTarget.scrollTop; }}
            style={bare ? { position: "relative", width: "100%", boxSizing: "border-box", height: "100%", resize: "none", padding: "0 4px", paddingRight: 4 + gutter, border: 0, borderRadius: 0, background: "transparent", color: "transparent", scrollbarWidth: "none", caretColor: curInk, font: LINE_TYPE, ...lineFace, outline: "none", overflowY: "hidden" } : { position: "relative", width: "100%", boxSizing: "border-box", minHeight: 44, maxHeight: 140, resize: "none", padding: "5px 8px", paddingRight: 8 + gutter, borderRadius: 7, border: `1px solid ${colour.outer}66`, background: "transparent", color: "transparent", caretColor: colour.outer, scrollbarWidth: "none", font: `12.5px/1.35 ${mono}`, outlineColor: colour.inner, outlineOffset: -1 }} />
          {/* ✉ MSGBOX (J, 27 Nov: "each line should clearly have its pictures on the same line just aligned right"):
              a copy of the lines laid out as the box lays them out, with each line's pictures at its right end. */}
          {boxPics.length ? (
            <div ref={picLayer} data-void-line-pictures={boxPics.length}
              style={{ position: "absolute", inset: 0, zIndex: 1, boxSizing: "border-box", padding: bare ? "0 4px" : "5px 8px", paddingRight: (bare ? 4 : 8) + gutter, border: bare ? 0 : "1px solid transparent", font: bare ? LINE_TYPE : `12.5px/1.35 ${mono}`, ...lineFace, whiteSpace: "pre-wrap", overflowWrap: "break-word", overflow: "hidden", pointerEvents: "none", color: "transparent" }}>
              {boxRows.map((row, i) => {
                const on = boxPics.filter((x) => x.line === i);
                return (
                  <div key={i} data-void-box-line={i} style={{ position: "relative", visibility: bare && i !== caretLine && boxRows.length > 1 ? "hidden" : undefined }}>
                    {shownLine(row) || "\u200b"}
                    {on.length ? (
                      <span data-void-line-pics={i} style={{ position: "absolute", top: 0, right: -gutter, width: gutter, display: "flex", justifyContent: "flex-end", gap: 3, paddingRight: 3, boxSizing: "border-box" }}>
                        {on.map((x, k) => (
                          <span key={x.key} data-void-picture-line={i} title={x.p.name ? `Picture on line ${i + 1}: ${x.p.name}` : `Picture on line ${i + 1}`} style={{ display: "inline-flex", pointerEvents: "auto" }}>
                            <LinePicture src={picSrc(x.p)} n={k + 1} edge={colour.inner} onDelete={x.remove} w={22} h={16} />
                          </span>
                        ))}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}
          </span>
          {/* ✉ MSGBOX Part 3, P3.2 (J, 28 Nov: "the iterations button which Id prefer stayed to the right of the prompt
              since its unnecessarily on top of it … a button that has a sphere cone and cube icon the three in one"): at
              the line's right; the glyph is a placeholder until 🔵 ICONS draws the real one. */}
          {/* 🎙 Dictate, by the words it writes. The desktop window brings its own, which works in every browser. */}
          {tools ? null : <VoicePromptButton draft={text} setDraft={hear} bare />}
          {bare ? null : <IterKey iter={iter} tone={colour.outer} />}
          {bare ? <LineKeys.Provider value={gridKeys}>{lineEnd}</LineKeys.Provider> : null}
        </span>
  );

  return (
    <section data-message-void={coord?.id ?? ""} data-void-look={look} aria-label={`Messages from ${who}`} className={className}
      style={{ position: "relative", display: "flex", flexDirection: "column", minHeight: 0, overflow:  "hidden", background: "#000", color: INK, fontFamily: mono, ...style }}>
      {bare ? null : <Fade look={look} colour={colour} seed={`${coord?.id ?? "void"}:void`} />}
      {/* 🧭 FABLEPANEL item 6: Claude's 5-hour, weekly and Fable use and Neon's state, always at the top. */}
      {!bare || open ? <UsageStrip tone={colour.outer} /> : null}
      {/* The words sit in the black: the list starts under the hottest part of the fire, and a line scrolled up melts into it. */}
      {/* 🧩 CPANELQ (J, 9 Dec: "the look at questions tab should push down the chat contents so it doesnt get hidden under"): the tab and its strip take their own room above the messages. */}
      {/* 💬 COORDCHAT (J, 12 Dec: "take the questions out the coordinator panel"): docked, no strip; its questions are the small rows in the chat. */}
      {bare ? null : <StripDrop count={pictures.length} tone={colour.outer}>{<Boxes items={boxItems([], {}, pictures)} colour={colour} failed={!!keptFailed} onRemove={removeKept} onOpenEdit={openMarkup} onOpenPicture={onPicture} />}</StripDrop>}
      <ol ref={list} data-void-lines={lines.length} onScroll={onScroll}
        style={bare ? { ...listLook, margin: 0, padding: openCount ? "10px 38px 12px 14px" /* 💬 COORDCHAT: the jump key has its own strip, never over a row */ : "10px 14px 12px", maskImage: BARE_MASK, WebkitMaskImage: BARE_MASK, ...(open ? {} : { display: "none" }) } : { position: "relative", zIndex: 1, flex: "1 1 auto", minHeight: 0, margin: `${TOP[look][0]}px 0 0`, maskImage: `linear-gradient(to bottom, transparent 0, #000 ${TOP[look][1]}px, #000 calc(100% - 22px), transparent 100%)`, WebkitMaskImage: `linear-gradient(to bottom, transparent 0, #000 ${TOP[look][1]}px, #000 calc(100% - 22px), transparent 100%)`, listStyle: "none", overflowY: "auto", padding: `${Math.round(TOP[look][1] * 0.6)}px 14px 24px`, display: "flex", flexDirection: "column", gap: 9, ...chatTextStyle(textPrefs), scrollbarWidth: "thin", scrollbarColor: `${colour.outer} transparent` }}>
        {/* The list's first child pushes the lines to the bottom while they are few. */}
        <li aria-hidden style={{ flex: "1 1 auto" }} />
        {!lines.length ? <li data-void-empty="" style={{ color: DIM, textShadow: EDGE }}>{coord ? "Nothing from the coordinator yet. Its messages land here as it writes them." : "No live coordinator."}</li> : null}
        {/* 🔤 CHATTEXT: J's size, font and how his lines and the coordinator's are told apart; no line down the side;
            his lines numbered, each folded to one line until pressed. */}
        {(askAfter.get(-1) ?? []).map(askRow)}
        {lines.map((l, i) => (<React.Fragment key={l.key}>
          {logFold[i] === -1 && !logsOpen ? null : <ChatLine key={l.key} who={l.who} prefs={textPrefs} ink={INK} log={LOG} text={scrub(priv, l.text)} pics={l.pics}
            dataAttrs={{ "data-void-line": l.who, "data-void-at": l.at }}
            head={heads[i] ? <span data-void-who="">{heads[i]}</span> : undefined} />}
          {l.who === "you" && l.kind !== "answer" ? <li data-void-led={l.at} data-led-row="" style={{ listStyle: "none", marginTop: -5, paddingLeft: 12 }}><NoteTicks at={l.at} /></li> : null}
          {logFold[i]! > 0 ? <li data-void-log-more={logFold[i]} style={{ listStyle: "none", marginTop: -7 }}><button type="button" onClick={() => setLogsOpen((v) => !v)} style={{ padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 10.5, color: "#6d6779", cursor: "pointer" }}>{logsOpen ? "fewer" : `${logFold[i]} before it`}</button></li> : null}
          {l.who === "them" && coord ? <RateReply at={l.at || l.key} text={l.text} to={coord.id} newest={i === cardAfter} live={!bare || open} /> : null}
          {i === cardAfter && card ? <li data-void-card-under={l.key} style={{ listStyle: "none" }}>{card}</li> : null}
          {(askAfter.get(i) ?? []).map(askRow)}
        </React.Fragment>))}
        {cardAfter < 0 && card ? <li data-void-card-under="" style={{ listStyle: "none" }}>{card}</li> : null}
        {!bare || open ? <NotesRound notes={sentList} hide={hide} open={roundOpen} onToggle={() => setRoundOpen((v) => !v)} tone={colour.outer} /> : null}
        {coord && (!bare || open) ? <LiveReply id={coord.id} prefs={textPrefs} messages={themTexts} scrub={hide} onGrow={atFoot} /> : null}
        {/* NoteMass removed per J's 2026-12-19 markup note ("delete") */}
      </ol>
      {/* 🔤 CHATTEXT Part 2, P2.2 (J, 27 Nov: "remove the queue line of images/questions to the very top of the black
          terminal box … a collapsible dropdown from the top that floats over the terminal instead of shoving space for
          it"): a slim tab at the top; open, the strip floats over the messages and takes no room from them. */}
      {/* 🔤 CHATTEXT Part 5, P5.2: up and down through the open questions, with their count. */}
      {open ? <AskJump list={list} count={openCount} tone={colour.outer} onBottom={toBottom} /> : null}
      {!bare || open ? <NotesJump count={sentList.length} tone={colour.outer} onJump={jumpToRound} /> : null}
      {unseen && open ? (
        <button type="button" data-void-unseen={unseen} onClick={toBottom}
          style={{ position: "absolute", zIndex: 2, right: 14, bottom: 118, padding: "2px 10px", borderRadius: 999, fontSize: 11, fontWeight: 800, color: "#000", background: colour.inner, boxShadow: `0 0 10px ${colour.outer}` }}>
          ↓ {unseen} new
        </button>
      ) : null}
      {question && open && !toChat ? <p data-void-question={question.id} style={{ position: "relative", zIndex: 1, margin: 0, padding: "4px 14px", fontSize: 11, color: "#ffd0d0" }}>Open question · {question.question}</p> : null}
      <form data-void-input="" data-void-ventures={ventureList.length} onSubmit={(e) => { e.preventDefault(); void (forAgent ? sendToAgent() : forChat ? sendToChat() : send(question ? "answer" : "say")); }}
        style={{ position: "relative", zIndex: 1, flex: "0 0 auto", display: "flex", flexDirection: "column", padding: bare ? (open ? "4px 0 0 10px" : 0) : "8px 10px 9px", gap: bare && !open ? 0 : 6, background: bare ? "#000" : "linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,.85) 26px)" }}>
        {/* 🪟 BEZEL part 3: shut, the panel is its line alone (and the edit stack when asked); the rest shows open. */}
        {bare && !open ? null : <ParkTray chatOf={chatOf} busy={busy} onEdit={editParked} onSend={sendParked} />}
        {bare && !open || toChat || toNew ? null : <ToWhom list={writeList} pick={pickTo} onPick={setPickTo} tone={colour.outer} />}
        {/* 🪐 SKY (edit 13): three equal big boxes: Mark up's kept edits, then question pictures and rounds. */}
        {/* J, 22 Nov ("trying to type in the prompt box here expands the existing changes instead of clearing the box for me"): his kept edits are chips on the panel's bottom line (coordpanel/LineQueue), so the box he types in opens empty; the boxes here are question pictures and rounds only. */}
        {/* 🔤 CHATTEXT Part 2, P2.2: the strip of pictures and rounds is a dropdown at the top of the black box now (StripDrop). */}
        {kept.length && !(bare && !open) ? <span data-void-chips-words="" style={{ fontSize: 10.5, color: keptFailed ? "#ffc9c9" : DIM }}>{keptFailed ? "not sent yet: kept" : `${kept.length === 1 ? "edit goes" : "edits go"} with your words`}</span> : null}
        {/* ✍️ WORDS (J, 18 Nov 2026, 7:47 pm): Mark up's tools moved to the Add bar; this box keeps the note. */}
        {/* 🪟 BEZEL part 2: every mark not yet sent is a line of the prompt here, its note typed in place. */}
        {/* 🪟 BEZEL part 3: docked, they fold into the line's +N and stack up from the line when it is pointed at or pressed. */}
        {/* 🧩 SETPICK 4 part F1: who this box talks to now, and that chat's newest line (whole on hover), above the box. */}
        {/* ⭐ RATEPLUS (J, 12 Dec: "there are two question tiles on top the prompt line when i have a question open"): one tile, the
            chat's chip with the option in view, and that chat's newest line beside it, its marks (**, #) taken off. */}
        {toChat ? (
          <span data-void-chat={toChat.chat.id} title={chatLast ? chatLast.text : `No messages from ${chatCalled} yet.`}
            style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0, paddingRight: 10, fontSize: 11.5, color: SOFT_LINE, textShadow: EDGE }}>
            <QuestionAttached about={toChat.about} chat={toChat.chat} priv={priv} />
            <span data-void-chat-last="" style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{chatLast ? scrub(priv, plainLine(chatLast.text)) : "no messages yet"}</span>
          </span>
        ) : null}
        {/* 🔤 CHATTEXT Part 5: the questions are in the messages above now (where each was asked), not over the box. */}
        {/* 📝 NOTES: docked, one stack of A-Z prompts (marks, model notes and the lines not being typed) above the line. */}
        {bare ? open && <NoteStack tone={colour.outer} floating={false} quiet lines={stackLines} hold={past && !!text.trim()} onLine={changeRow} onBack={backToLine} draftPic={draftPic} /> : <NotePrompt tone={colour.outer} />}
        {/* ✏️ MARKBOX (J, 28 Nov: "put these prompt lines as colored matched IN the coordinator terminal"): each mark on a model, the red cube where the number is. */}
        {/* 📍 MARKTIME: marks on a moving model are pins on its timeline now; only a still model's marks are lines here. */}
        {bare ? null : <ModelLines stillOnly />}
        {bare ? null : typeRow}
        {/* 🎛 CPANELBAR (J, 8 Dec 20:27: "i dont want the tokens est thing anymore"): the words · tokens · cost line is gone. */}
        <span data-void-keys="" hidden={bare && !open} style={{ display: bare && !open ? "none" : "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
          {/* 🎨 CHATLOOK (J, 29 Nov, his marks and his words: "delete except the ones i dragged down to near the terminal
              button, font size and the note button. the note button shouldnt be a button" … "keep iterations buttons too"):
              gone: the model, Park, Note, the questions key and the help line. Kept: Aa and Iterations (IterPick)
              here; and, at the right end, just over the terminal button, where Send goes and Send. A note is still Ctrl+Enter. */}
          <ChatTextKey chatId={coord?.id} tone={colour.outer} />
          <IterPick tone={colour.outer} ink={INK} edge={EDGE} />
          {/* 📎 NOTEAT: Research beside Iterations; it also holds the page's `@` list of notes and status lines. */}
          <ResearchKey tone={colour.outer} ink={INK} edge={EDGE} />
          {/* 🚀 STARTPAGE: the Start page, from the coordinator's +. */}
          {bare ? <StartPageKey tone={colour.outer} ink={INK} edge={EDGE} onOpened={onEscape} /> : null}
          <span style={{ flex: "1 1 auto" }} />
          <span data-void-near-line="" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
          {toNew ? (
            <select data-void-new-coord-runs="" aria-label="What the new coordinator runs on" title="The new coordinator's model and effort" value={newRuns} onChange={(e) => setNewRuns(e.target.value)} style={PICK_LOOK}>
              {[OPUS].flatMap((m) => ["medium", "high"].map((ef) => <option key={`${m}|${ef}`} value={`${m}|${ef}`}>{m} · {ef}</option>))}
            </select>
          ) : null}
          {/* 🎛️ PANEL2: where Send goes, one small dropdown (no tick box, no second text box: these words are the brief). */}
          <select data-void-new-coord={toNew || "off"} aria-label="Send to" title="Send to this coordinator or queue a brief for Neon and Opus" value={toNew || ""}
            onChange={(e) => { setPickTo(null); setToNewMode(e.target.value === "carry" || e.target.value === "fresh" ? e.target.value : false); }}
            style={{ ...PICK_LOOK, marginRight: 0, maxWidth: 96, color: toNew ? "#04121c" : INK, background: toNew ? "#ffd166" : "#000", border: `1px solid ${toNew ? "#ffd166" : "rgba(255,255,255,.22)"}` }}>
            <option value="">To {sendLabel}</option>
            <option value="carry">Neon · continue</option>
            <option value="fresh">Neon · fresh</option>
          </select>
          {question ? key("answer", "Answer", true) : null}
          {!question || kept.length ? key("say", toNew && kept.length ? `Send · ${kept.length} to a new coordinator` : toNew && !kept.length ? "Send to a new coordinator" : many ? `Send · ${ventureList.length} new chats` : `${kept.length && keptFailed ? "Send again" : "Send"} to ${sendLabel}${kept.length ? ` · ${kept.length}` : ""}`, !question) : null}
          </span>
        </span>
        {/* 🎛️ PANEL2 (J's e3, "remove warning now"): "Saved on your PC. The coordinator reads it on its next turn…" no
            longer stands over the line after every send. Only a send that failed says so here; open, the plain hint. */}
        {/* 🎨 CHATLOOK: the standing help line is struck too; what was said after a send still shows. */}
        {(bare && !open && !sayBad) || !says ? null : (
          <span data-void-says="" data-void-says-bad={sayBad ? "" : undefined} role="status" style={{ fontSize: 10.5, color: sayBad ? "#ffc9c9" : DIM, paddingRight: bare ? 10 : 0 }}>
            {bare ? (sayBad ? says : "") : says}
          </span>
        )}
        {/* 💬 QHUB4 (J, 29 Nov 05:42: "inside the coordinator's terminal text box"): the question card sits in the box, just over the line. */}
        {/* …and (05:43) a key on top of the + sends what is typed as THE answer to the question on screen. */}
        {answerTo ? (
          <button type="button" data-void-answer={answerTo.id} disabled={busy || !text.trim()} title={text.trim() ? "Send what you typed as the answer to this question" : "Type the answer in the line first"}
            onClick={() => void send("answer", answerTo.id)}
            style={{ alignSelf: "flex-end", marginRight: 8, height: 22, padding: "0 10px", borderRadius: 6, fontSize: 11, fontWeight: 800, cursor: text.trim() ? "pointer" : "default", color: "#06130a", background: colour.outer, border: 0, opacity: text.trim() ? 1 : 0.55 }}>Answer</button>
        ) : null}
        {bare ? typeRow : null}
        {bare && tools ? (
          <div data-neon-input-tools="">
            {hint ? <button type="button" aria-label="Use suggested prompt" title={hint} data-suggestion-source={hintFrom} onClick={acceptHint}><kbd>Tab</kbd><span>Use suggestion</span></button> : null}
            {!priv && target === "antigravity-neon-1" ? (
              <button type="button" data-neon-predictor="" aria-pressed={tools.haiku} onClick={tools.toggle}
                title={tools.haiku ? "Switch back to local suggestions" : "Use Claude Haiku for follow-ups. Shares up to four recent exchanges with Claude and uses your quota."}>
                {!tools.haiku ? "Local" : hintFrom === "pending" ? "Haiku…" : hintFrom === "fallback" || hintFrom === "local" ? "Haiku · local" : "Haiku"}
              </button>
            ) : null}
            <tools.Voice onWords={appendWords} disabled={busy} />
          </div>
        ) : null}
      </form>
    </section>
  );
}

/**
 * ✏ MARKPROMPT: one typed line as the box draws it under the see-through words. A `[pic N]` keeps its letters (so the
 * caret lines up) but they are hidden under the picture; an `[iterations N]` is the Iterations key's glyph and count.
 */
function InlineParts({ line, pics }: { line: string; pics: readonly LinePic[] }) {
  return (
    <>
      {partsOf(line).map((p, k) => {
        if (p.kind === "text") return <React.Fragment key={k}>{p.text}</React.Fragment>;
        if (isRefToken(p)) return <TokenChip key={k} part={p} />;
        const pic = p.kind === "pic" ? pics.find((x) => x.tag === p.tag) : undefined;
        return (
          <span key={k} data-void-inline={p.kind} data-void-inline-tag={p.kind === "pic" ? p.tag : p.n} data-chip-raw={p.raw} style={{ position: "relative", color: "transparent" }}>
            {unbroken(p.raw)}
            {/* ⭐ RATEPLUS (J, 12 Dec: "importing an image looks like this, fix it"): the whole picture, not a thin strip cut out of its middle. */}
            {p.kind === "pic" ? <Chip kind="pic" over art={pic ? picSrc(pic) : undefined}>{String(p.tag)}</Chip> : <Chip kind="iter" over>{`×${p.n}`}</Chip>}
          </span>
        );
      })}
    </>
  );
}

/** ✉ MSGBOX P3.2: Iterations as one small key at the right of the line: a sphere, a cone and a cube in one; the count beside it when on. */
function IterKey({ iter, tone }: { iter: Iterations; tone: string }) {
  /* 💬 QHUB6: a press opens 3, 6 or 9 with their cost, as the Iterations key in the row below does. */
  return (
    <IterPick tone={tone} ink={INK} edge={EDGE} glyph
      buttonStyle={{ flex: "none", alignSelf: "flex-end", display: "inline-flex", alignItems: "center", gap: 3, height: 24, margin: "4px 2px", padding: "0 5px", borderRadius: 6, fontSize: 11, fontWeight: 800, fontFamily: mono, color: iter ? "#04121c" : INK, background: iter ? tone : "transparent", border: `1px solid ${iter ? tone : "rgba(255,255,255,.22)"}`, cursor: "pointer" }}>
      <svg aria-hidden data-iter-glyph="" width="20" height="14" viewBox="0 0 20 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
        <circle cx="4.5" cy="9" r="3.6" />
        <path d="M10 1.6 L13.6 12.4 L6.4 12.4 Z" />
        <path d="M13.2 5.6 h4.6 v6.8 h-4.6 z M13.2 5.6 l1.4 -1.4 h4.6 l-1.4 1.4 M19.2 4.2 v6.8 l-1.4 1.4" />
      </svg>
      {iter ? <span data-iter-n="">{iter}</span> : null}
    </IterPick>
  );
}

/** 🎛️ PANEL2: a new coordinator's model and effort until J picks others (as the old New coordinator box started). */
export const NEW_COORD_RUNS = "Opus 5.5|medium";
const PICK_LOOK: React.CSSProperties = { marginRight: "auto", height: 22, maxWidth: 150, padding: "0 4px", borderRadius: 6, fontSize: 10.5, fontWeight: 700, color: INK, background: "#000", border: "1px solid rgba(255,255,255,.22)", fontFamily: mono };

/** 🎛️ PANEL2 (item 9): the questions waiting on J, one small key in the send screen; a press opens Questions & guides on the right. */
function QuestionsKey({ feed, tone }: { feed: LanesFeed | null; tone: string }) {
  const open = useInbox((s) => !!s.open && QG_TABS.includes(s.open));
  const asks = (feed?.questions ?? []).filter(isOpen).length;
  return (
    <button type="button" data-void-questions={asks} aria-pressed={open} aria-label={`Questions and guides: ${asks} ${asks === 1 ? "question waits" : "questions wait"} on you`} title="Questions & guides: open them on the right"
      onClick={() => (open ? closeInbox() : pressShelf("questions"))}
      style={{ display: "inline-flex", alignItems: "center", gap: 4, height: 22, padding: "0 7px", borderRadius: 6, fontSize: 10.5, fontWeight: 800, color: open ? "#04121c" : INK, background: open ? tone : "transparent", border: `1px solid ${asks ? STATE_COLOUR.need : "rgba(255,255,255,.22)"}`, textShadow: open ? "none" : EDGE }}>
      <CircleHelp aria-hidden style={{ width: 12, height: 12 }} />{asks}
    </button>
  );
}

/**
 * 🪐 SKY (J's Mark up, 18 Nov 2026, 6:30 pm): "a very small model drop down … just the model is okay, the name and
 * effort", by the message box, in place of the head's big Runs on block. A pick is saved for the coordinator, who
 * alone sets it.
 */
function ModelPick({ now, asked, onModel, onSays }: { now: { model: string; effort: string } | null; asked: { model: string; effort: string } | null; onModel: (model: string, effort: string) => Promise<string>; onSays: (s: string) => void }) {
  const shown = asked ?? now;
  const value = shown ? `${shown.model}|${shown.effort || "medium"}` : "";
  return (
    <select data-void-model="" aria-label="The model the coordinator runs on" title="What the coordinator runs on: pick to ask for another" value={value}
      onChange={(e) => { const [m, ef] = e.target.value.split("|"); if (m && ef) void onModel(m, ef).then((r) => onSays(r || `Saved: the coordinator moves to ${m} · ${ef}.`)); }}
      style={PICK_LOOK}>
      {value ? null : <option value="">Model</option>}
      {MODELS.flatMap((m) => EFFORTS.map((ef) => <option key={`${m}|${ef}`} value={`${m}|${ef}`}>{m} · {ef}</option>))}
    </select>
  );
}

/** A message as one plain line: no **bold**, `code`, list or heading marks. */
const plainLine = (s: string) => s.replace(/[*`]+/g, "").replace(/(^|\n)\s*(#+|[-•])\s+/g, "$1").replace(/\s+/g, " ").trim();

/** 🎯 PANELPICKS (CARDLINE part 5): a small chip in the prompt line saying the open question (and the option on screen) goes with what J types. */
/* 📝 NOTES (J, 10 Dec: "when a question is open put the icon of the chat in the prompt as a chip"): the chip wears the asking chat's emoji and code word. */
function QuestionAttached({ about, chat, priv }: { about: { id: string; title: string }; chat: Parameters<typeof askerWords>[0]; priv: boolean }) {
  const called = askerWords(chat, priv);
  const shown = useShownOption((s) => s.shown);
  const opt = shown && shown.id === about.id ? shown : null;
  return (
    <span data-void-attached={about.id} data-void-attached-chat={chat.code || chat.name} data-void-attached-option={opt?.key ?? ""} title={`What you type goes to ${called} with this: ${about.title}${opt ? `, looking at ${opt.key.toUpperCase()} (${opt.label})` : ""}`}
      style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 4, maxWidth: 220, padding: "1px 8px", borderRadius: 999, fontSize: 11, fontWeight: 700, color: "#04121c", background: "#ffd98a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
      <span aria-hidden style={{ fontSize: 13 }}>{chat.emoji || "💬"}</span><span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{called}</span>{opt ? ` · ${opt.key.toUpperCase()}` : ""}
    </span>
  );
}
