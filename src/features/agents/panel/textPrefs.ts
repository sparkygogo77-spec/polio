/**
 * 🔤 CHATTEXT (J, 27 Nov 2026, Mark up mark 2 circling "End this chat": "text in the terminal still isnt font sizable
 * bymself and the font should also be choosable and differentiable between my and the chats text … with maybe even icon
 * options and removing the green line going down, i should also see my note line numbers in the chat instead of these
 * folded lines, make each note the one line each that can expand but is naturally folded").
 *
 * One setting for every chat terminal (the coordinator's box and each chat pane's): the text size, the font, and how
 * J's lines are told apart from the chat's. Kept in this browser. The pure helpers here are what the tests read.
 */
import { create } from "zustand";
import { PICKED, pickedOnce } from "../picks.ts";

export const CHAT_TEXT_KEY = "polio.chatText.v1";

export const CHAT_FONTS = {
  /* 🖥 CPANEL6 (J, 6 Dec: "the chat font is ugly"): two rounder faces that ship with Windows and Mac; "round" is the new default. */
  round: { label: "Round", family: "'Trebuchet MS', 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif", weight: 500 },
  clear: { label: "Clear", family: "Verdana, 'Segoe UI', system-ui, sans-serif", weight: 400 },
  mono: { label: "Mono", family: "ui-monospace, 'JetBrains Mono', 'Cascadia Mono', Menlo, Consolas, monospace", weight: 400 },
  thick: { label: "Thick", family: "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif", weight: 600 },
  sans: { label: "Sans", family: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif", weight: 400 },
  serif: { label: "Serif", family: "Georgia, 'Times New Roman', serif", weight: 400 },
} as const;
export type ChatFont = keyof typeof CHAT_FONTS;
export const NOTE_PALETTES: Record<ChatFont, readonly string[]> = {
  round: ["#facc15","#38bdf8","#f472b6","#a3e635","#c084fc","#fb923c","#2dd4bf","#f87171","#818cf8","#fde047"],
  clear: ["#67e8f9","#fda4af","#bef264","#c4b5fd","#fcd34d","#60a5fa","#f0abfc","#5eead4","#fdba74","#86efac"],
  mono: ["#4ade80","#22d3ee","#ff99dd","#fbbf24","#a5b4fc","#34d399","#fca5a5","#93c5fd","#d9f99d","#e879f9"],
  thick: ["#fb923c","#2dd4bf","#e879f9","#facc15","#60a5fa","#fb7185","#a3e635","#a78bfa","#67e8f9","#fda4af"],
  sans: ["#7dd3fc","#fde047","#d8b4fe","#6ee7b7","#fdba74","#a5b4fc","#f9a8d4","#bef264","#5eead4","#fca5a5"],
  serif: ["#fecaca","#a7f3d0","#fde68a","#93c5fd","#f5d0fe","#86efac","#fed7aa","#c4b5fd","#a5f3fc","#f9a8d4"],
};
export const FONT_ORDER = Object.keys(CHAT_FONTS) as ChatFont[];

/**
 * How J's lines and the chat's are told apart:
 * - `icons`: a small person icon on his lines, a chat icon on the chat's, and his lines in his own tint.
 * - `tint`: no icons; his lines in his own warm tint, the chat's in white.
 * - `sides`: his lines on the right in a soft bubble, the chat's on the left (as a phone's messages).
 */
export const TELL_APART = ["icons", "tint", "sides"] as const;
/** 🖥 CPANEL6b (J, 7 Dec: remove "Sides"): the ways he can pick; a kept "sides" reads as Colour. */
export const TELL_PICKS = ["icons", "tint"] as const;
export type TellApart = (typeof TELL_APART)[number];
export const TELL_WORDS: Record<TellApart, string> = { icons: "Icons", tint: "Colour", sides: "Sides" };

/** J's own tint: warm gold, far from every coordinator and state colour's blue, green and purple. */
export const YOU_TINT = "#ffd98a";

export const SIZE_MIN = 10, SIZE_MAX = 20, SIZE_STEP = 1, SIZE_DEFAULT = 13;

/** 🌈 NOTELINES (J, 7 Dec: "with the option of maybe making it ABC in the settings"): how notes are labelled. */
export const NOTE_LABELS = ["123", "abc"] as const;
export type NoteLabels = (typeof NOTE_LABELS)[number];
export interface ChatTextPrefs { size: number; font: ChatFont; tell: TellApart; labels?: NoteLabels }
export const DEFAULT_PREFS: ChatTextPrefs = { size: SIZE_DEFAULT, font: "round", tell: "tint", labels: "123" }; // J picked Sides, 29 Nov; Round is the 6 Dec default (CPANEL6)

/** A kept value read back safely: anything odd falls back to the default, a size is held in range. */
export function cleanPrefs(raw: unknown): ChatTextPrefs {
  const v = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof ChatTextPrefs, unknown>>;
  const size = typeof v.size === "number" && Number.isFinite(v.size) ? clampSize(v.size) : SIZE_DEFAULT;
  const font = typeof v.font === "string" && v.font in CHAT_FONTS ? (v.font as ChatFont) : DEFAULT_PREFS.font;
  const tell = typeof v.tell === "string" && (TELL_APART as readonly string[]).includes(v.tell) ? (v.tell === "sides" ? "tint" : (v.tell as TellApart)) : DEFAULT_PREFS.tell;
  const labels: NoteLabels = v.labels === "abc" ? "abc" : "123";
  return { size, font, tell, labels };
}
export const clampSize = (n: number) => Math.min(SIZE_MAX, Math.max(SIZE_MIN, Math.round(n * 2) / 2));

export const useChatText = create<ChatTextPrefs>(() => ({ ...DEFAULT_PREFS }));

/**
 * 🖥 CPANEL6b (J, 7 Dec: "i should be able to change the font here ... it universally would be one's setting when i need it individually"):
 * size and font can be set for one chat's pane; a pane with no own setting follows the everywhere one.
 */
export const OWN_KEY = "polio.chatText.own.v1";
export type OwnPrefs = Partial<Pick<ChatTextPrefs, "size" | "font">>;
export const useOwnText = create<Record<string, OwnPrefs>>(() => ({}));
export function loadOwnText() {
  try { const v = JSON.parse(window.localStorage.getItem(OWN_KEY) ?? "null"); if (v && typeof v === "object") useOwnText.setState(v); } catch { /* none */ }
}
export function setOwnText(chatId: string, change: OwnPrefs) {
  const cur = useOwnText.getState()[chatId] ?? {};
  const merged = cleanPrefs({ ...DEFAULT_PREFS, ...cur, ...change });
  const next = { ...useOwnText.getState(), [chatId]: { size: merged.size, font: merged.font } };
  useOwnText.setState(next, true);
  try { window.localStorage.setItem(OWN_KEY, JSON.stringify(next)); } catch { /* shown, not kept */ }
}

let loaded = false;
/** Read the kept setting once, and follow it when another tab changes it. */
export function loadChatText() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const kept = cleanPrefs(JSON.parse(window.localStorage.getItem(CHAT_TEXT_KEY) ?? "null"));
    const now = pickedOnce("chattext-tell") ? { ...kept, tell: PICKED["chattext-tell"] } : kept;
    if (now !== kept) window.localStorage.setItem(CHAT_TEXT_KEY, JSON.stringify(now));
    /* One time: a browser that kept the old Mono default moves to Round; a font J chooses after that stays. */
    if (pickedOnce("chattext-font-cpanel6") && now.font === "mono") { now.font = "round"; window.localStorage.setItem(CHAT_TEXT_KEY, JSON.stringify(now)); }
    useChatText.setState(now);
  } catch { /* the default */ }
  window.addEventListener("storage", (e) => {
    if (e.key !== CHAT_TEXT_KEY) return;
    try { useChatText.setState(cleanPrefs(JSON.parse(e.newValue ?? "null"))); } catch { /* keep */ }
  });
}
export function setChatText(change: Partial<ChatTextPrefs>) {
  const next = cleanPrefs({ ...useChatText.getState(), ...change });
  useChatText.setState(next);
  try { window.localStorage.setItem(CHAT_TEXT_KEY, JSON.stringify(next)); } catch { /* shown, not kept */ }
}

/**
 * J's message as numbered lines, each folded to one line until pressed. A message he wrote as numbered lines keeps its
 * own numbers ("1. …", "2) …"); otherwise every non-empty line is numbered in order. Lines that carry on a numbered
 * line (indented, or not starting with a number) join the line above.
 */
/** `row`: the row of the text the line starts on (✉ MSGBOX: a picture kept for a row shows on its line). */
export interface NoteLine { n: number; text: string; row: number }
const NUMBERED = /^\s*(\d{1,3})[.)]\s+(.*)$/;
/**
 * 🧩 CPANELLEFT (J, 8 Dec: "put the picture inline … the right aligned picture should be there instead of the "picture 1""):
 * a sent line's words cut at each `[picture N]`, so the picture itself is drawn where its name was. `has(N)` says
 * whether picture N came with the message; a name with no picture stays as words.
 */
export type PictureRun = { text: string } | { pic: number };
export function pictureRuns(text: string, has: (n: number) => boolean): PictureRun[] {
  const out: PictureRun[] = [];
  let last = 0;
  for (const m of String(text ?? "").matchAll(/\s?\[picture (\d{1,4})\]\s?/gi)) {
    const n = Number(m[1]);
    if (!has(n)) continue;
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    out.push({ pic: n });
    last = m.index! + m[0].length;
    if (/^\s/.test(m[0]) && /\s$/.test(m[0])) out.push({ text: " " });
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out.filter((r) => !("text" in r) || r.text);
}

export function noteLines(text: string): NoteLine[] {
  const rows = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
  const filled = rows.filter((r) => r.trim());
  if (!filled.length) return [];
  const numbered = filled.filter((r) => NUMBERED.test(r)).length >= Math.min(2, filled.length) && NUMBERED.test(filled[0]!);
  const out: NoteLine[] = [];
  rows.forEach((raw, row) => {
    if (!raw.trim()) return;
    const m = numbered ? NUMBERED.exec(raw) : null;
    if (m) { out.push({ n: Number(m[1]), text: m[2]!.trim(), row }); return; }
    if (numbered && out.length) { out[out.length - 1]!.text += ` ${raw.trim()}`; return; }
    out.push({ n: out.length + 1, text: raw.trim(), row });
  });
  return out;
}

/**
 * 🔤 CHATTEXT Part 2, P2.4 (J, 27 Nov 2026: "change the font color for each line prompt and cycle some good colors"):
 * the colour of each line J writes, in turn, and kept on its note once sent. Bright and far apart on the black
 * terminal; gold first (his own tint), none of them a coordinator's green or a state colour's red.
 */
export const LINE_COLOURS = ["#ffd98a", "#7fe7ff", "#ff9bd2", "#b8f56b", "#c4a8ff", "#ffb37a"] as const;
export const lineColour = (i: number) => LINE_COLOURS[((i % LINE_COLOURS.length) + LINE_COLOURS.length) % LINE_COLOURS.length]!;
/** The box's lines as typed, each with its colour: the k-th line with words gets colour k (blank lines none), as its note will. */
export function lineColours(text: string): { text: string; colour: string; n: number }[] {
  let k = 0;
  return String(text ?? "").split("\n").map((line) => (line.trim() ? { text: line, colour: lineColour(k), n: ++k } : { text: line, colour: "#fff", n: 0 }));
}
