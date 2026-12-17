/**
 * ♊ NEONLEAD (J, 16 Dec 2026: "neon … should be fed the notes, receive prompts for itself to complete or tasks and THEN
 * prompt all the claude chats itself however it can"; "MAKE SURE YOU USE ONE CHAT FOR OUR GEMINI NEON COORDINATOR AT A
 * TIME"): Gemini ("Neon", J's signed-in Gemini in his Brave, through nanolink.ts, on his own plan) as the coordinator.
 *
 * One round:
 *   1. What J sent since the last round (handovers/console-presses.json: notes, markups with their pictures, ratings,
 *      say), with his goals (GOALS.md), his philosophies, the working chats (lanes.json rows), the waiting merge requests
 *      and J's own scores of Neon's earlier prompts, fitted under Gemini's limit (fitPrompt) with the pictures attached.
 *   2. Into THE Neon chat (one Gemini chat, reused; a new one only when it is full, carrying a short summary; never while J
 *      is typing in the window). Neon answers in one JSON shape (checked; asked once more if broken).
 *   3. What it said goes out, word for word, through the most automatic road that works on this PC:
 *        · toChats → agents/neon/mail/<chat id>.json: the Pleo hooks put it into that chat at its next step (a running chat
 *          gets it within one tool call: agents/neon/mailbox.mjs, called from agents/hooks/post-tool.mjs);
 *        · and handovers/neon-dispatch.json for the chats that are idle (an outside program cannot wake a Claude desktop chat:
 *          the Claude coordinator delivers these word for word with send_message at its next turn), new chats (their brief is
 *          written to handovers/open/<code>-brief.md; the coordinator starts them) and merges (requests only; never run here);
 *        · answers → handovers/note-answers.json (by "Neon"); forItself → the same Neon chat, one job after another.
 *   Every prompt and answer is kept under agents/neon/log/. Settings: agents/neon/settings.json (on, daily cap, the chat).
 *
 * Safety: nothing that looks like a key leaves (hasKey); an order to merge, push or change permissions is never passed on.
 */
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { basename, join, normalize } from "node:path";
import { hasKey } from "../server/ext.ts";
import { chatLink, checkPicture, GEMINI_URL, NANO_PICS_MAX, NANO_PROMPT_MAX, queueNano, type NanoDeps, type NanoRun } from "../server/nanolink.ts";
import { fitPrompt } from "./askGemini.ts";
import { inspirationFor, inspirations } from "./inspiration.ts";
import { GeminiOutError, clearQueued, isOut, plainTime, readUsage } from "../server/geminiUsage.ts";
import { heldCount, markHeld, sendableHeld, sendAllHeld, setClaudeRoad } from "../server/geminiGate.ts";

/* ---------- files ---------- */
export const neonDir = (pleo: string) => join(pleo, "agents", "neon");
const F = {
  settings: (p: string) => join(neonDir(p), "settings.json"),
  state: (p: string) => join(neonDir(p), "state.json"),
  ratings: (p: string) => join(neonDir(p), "ratings.json"),
  log: (p: string) => join(neonDir(p), "log"),
  mail: (p: string) => join(neonDir(p), "mail"),
  inbox: (p: string) => join(neonDir(p), "inbox"),
  inboxFile: (p: string) => join(neonDir(p), "inbox.json"),
  dispatch: (p: string) => join(p, "handovers", "neon-dispatch.json"),
  presses: (p: string) => join(p, "handovers", "console-presses.json"),
  answers: (p: string) => join(p, "handovers", "note-answers.json"),
  lanes: (p: string) => join(p, "handovers", "lanes.json"),
};
const readJson = <T>(file: string, fallback: T): T => { try { return (JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, "")) as T) ?? fallback; } catch { return fallback; } };
const writeAtomic = (file: string, text: string) => { mkdirSync(join(file, ".."), { recursive: true }); const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2, 6)}.tmp`; writeFileSync(tmp, text); renameSync(tmp, file); };
const writeJson = (file: string, v: unknown) => writeAtomic(file, JSON.stringify(v, null, 2) + "\n");
const readText = (file: string, max: number) => { try { const t = readFileSync(file, "utf8"); return t.length > max ? `${t.slice(0, max)}\n…` : t; } catch { return ""; } };

/* ---------- settings and state ---------- */
export type NeonSettings = {
  /** J's switch: Neon runs rounds by itself (new presses, debounced). Off: only his Send. */
  on: boolean;
  /** At most this many rounds a day (his own and automatic ones together). */
  dailyCap: number;
  /** Quiet time after the newest press before an automatic round. */
  debounceMs: number;
  /** THE Neon chat (a Gemini /app/<id> link); empty: the first round makes one and keeps it. */
  chatUrl: string;
  /** Rounds in that chat; at CHAT_FULL a new chat starts, carrying a summary. */
  roundsInChat: number;
  /** J's Stop: no round starts until he turns it on again. */
  stopped: boolean;
  /** Where Neon rounds go: Brave Gemini web ("browser") or Antigravity Neon ("antigravity"). */
  bridge?: "browser" | "antigravity";
};
export const CHAT_FULL = 30;
export const DEFAULTS: NeonSettings = { on: false, dailyCap: 12, debounceMs: 2 * 60_000, chatUrl: "", roundsInChat: 0, stopped: false, bridge: "browser" };
export const neonSettings = (pleo: string): NeonSettings => {
  const s = { ...DEFAULTS, ...readJson<Partial<NeonSettings>>(F.settings(pleo), {}) };
  s.dailyCap = Math.max(1, Math.min(48, Math.round(Number(s.dailyCap) || DEFAULTS.dailyCap)));
  s.debounceMs = Math.max(10_000, Math.min(30 * 60_000, Number(s.debounceMs) || DEFAULTS.debounceMs));
  s.chatUrl = chatLink(s.chatUrl) ?? (typeof s.chatUrl === "string" && /^http:\/\/127\.0\.0\.1/.test(s.chatUrl) ? s.chatUrl : "");
  s.bridge = s.bridge === "antigravity" ? "antigravity" : "browser";
  return s;
};
export function saveNeonSettings(pleo: string, change: Partial<NeonSettings>): NeonSettings {
  const next = { ...neonSettings(pleo), ...change };
  writeJson(F.settings(pleo), { ...next, savedAt: new Date().toISOString() });
  return neonSettings(pleo);
}

export type Sent = { to: string; code: string; road: "mail" | "dispatch" | "new chat" | "merge" | "itself"; prompt: string };
export type Round = { toJ?: NeonAnswer["toJ"]; id: string; at: string; why: "J" | "auto" | "test"; notes: number; pictures: number; state: "working" | "done" | "failed" | "skipped"; error?: string; sent: Sent[]; answers: number; chatUrl?: string; ms?: number; promptFile?: string; answerFile?: string; retried?: boolean };
export type NeonState = { cursor: string; day: string; roundsToday: number; last: Round | null; rounds: Round[] };
const emptyState = (): NeonState => ({ cursor: "", day: "", roundsToday: 0, last: null, rounds: [] });
export const neonState = (pleo: string): NeonState => ({ ...emptyState(), ...readJson<Partial<NeonState>>(F.state(pleo), {}) });
const saveState = (pleo: string, s: NeonState) => writeJson(F.state(pleo), { ...s, rounds: s.rounds.slice(-30) });

/* ---------- what J sent ---------- */
export type Press = { at: string; kind?: string; target?: string; note?: string; text?: string; option?: string; level?: string; summary?: string; edits?: { n?: number; words?: string; picture?: string }[]; picture?: string };
export function newPresses(pleo: string, cursor: string): Press[] {
  const all = readJson<unknown>(F.presses(pleo), []);
  const list = (Array.isArray(all) ? all : []) as Press[];
  return list.filter((p) => p && typeof p.at === "string" && p.at > cursor && p.kind !== "seen");
}
/** A press's pictures, as files Gemini's upload can take (under handovers/). */
export const picturesOf = (pleo: string, p: Press): string[] =>
  [p.picture, ...(p.edits ?? []).map((e) => e.picture)].filter((x): x is string => typeof x === "string" && !!x)
    .map((x) => checkPicture(pleo, join("handovers", x)) ?? checkPicture(pleo, x)).filter((x): x is string => !!x);

/* ---------- the working chats ---------- */
export type ChatRow = { id: string; code: string; emoji: string; title: string; state: string; files: string; brief: string; last: string; cli?: string };
type RawRow = Record<string, unknown>;
const str = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max) : "");
function filesOfBrief(pleo: string, brief: string): string {
  if (!brief) return "";
  const head = readText(join(pleo, brief), 1500);
  return /Files:\s*([^\n]+)/.exec(head)?.[1]?.split(" · Port")[0]?.trim().slice(0, 300) ?? "";
}
export function workingChats(pleo: string, max = 40): ChatRow[] {
  const j = readJson<{ coordinators?: { chats?: RawRow[] }[] }>(F.lanes(pleo), {});
  const rows = (j.coordinators ?? []).flatMap((c) => c.chats ?? []);
  const live = rows.filter((r) => r.state === "work" || r.state === "need" || r.state === "wait");
  return live.slice(-max).map((r) => {
    const log = Array.isArray(r.log) ? (r.log as RawRow[]) : Array.isArray(r.history) ? (r.history as RawRow[]) : [];
    const brief = str(r.brief, 200);
    return { id: str(r.id, 80), code: str(r.code, 30), emoji: str(r.emoji, 8), title: str(r.title, 160), state: str(r.state, 12), brief, files: str(r.files, 300) || filesOfBrief(pleo, brief), last: str(log[log.length - 1]?.text, 300), ...(r.cli ? { cli: str(r.cli, 80) } : {}) };
  });
}
export function waitingMerges(pleo: string, max = 15): string[] {
  const dir = join(pleo, "handovers", "merge-requests");
  let names: string[] = [];
  try { names = readdirSync(dir).filter((n) => n.endsWith(".json")); } catch { return []; }
  const out: { at: string; line: string }[] = [];
  for (const n of names) {
    const m = readJson<RawRow>(join(dir, n), {});
    if (m.merged || m.sent) continue;
    out.push({ at: str(m.at, 40), line: `${str(m.emoji, 8)} ${str(m.code, 30)} ${str(m.branch, 80)}: ${str(m.youGet, 200)}` });
  }
  return out.sort((a, b) => a.at.localeCompare(b.at)).slice(-max).map((x) => x.line);
}

/* ---------- J's scores of Neon's prompts (item 11) ---------- */
export type Rating = { id: string; at: string; score: number; note: string; prompt: string };
export const readRatings = (pleo: string): Rating[] => readJson<Rating[]>(F.ratings(pleo), []).filter((r) => r && typeof r.score === "number");
export function rate(pleo: string, b: { id?: unknown; score?: unknown; note?: unknown; prompt?: unknown }): { ok: true } | { ok: false; error: string } {
  const score = Math.round(Number(b.score));
  if (typeof b.id !== "string" || !b.id || !(score >= 1 && score <= 10)) return { ok: false, error: "a score is 1 to 10, for one prompt" };
  const list = readRatings(pleo).filter((r) => r.id !== b.id);
  list.push({ id: b.id.slice(0, 120), at: new Date().toISOString(), score, note: str(b.note, 600), prompt: str(b.prompt, 1500) });
  writeJson(F.ratings(pleo), list.slice(-60));
  return { ok: true };
}
/** What his scores say, for the next prompt: the low ones with his notes first (what to stop), then the high ones (what to keep). */
export function ratingLessons(pleo: string, max = 8): string {
  const list = readRatings(pleo).filter((r) => r.note || r.score <= 4 || r.score >= 8);
  if (!list.length) return "";
  const low = list.filter((r) => r.score <= 6).slice(-max), high = list.filter((r) => r.score >= 7).slice(-Math.ceil(max / 2));
  const line = (r: Rating) => `- ${r.score}/10${r.note ? `: "${r.note}"` : ""} (on: ${r.prompt.slice(0, 160).replace(/\s+/g, " ")}…)`;
  return [low.length ? "The user scored these of your prompts low. Do NOT write like this again:\n" + low.map(line).join("\n") : "", high.length ? "The user scored these high. Keep this shape:\n" + high.map(line).join("\n") : ""].filter(Boolean).join("\n");
}

/* ---------- the prompt ---------- */
export const NEON_ROLE = [
  "You are Neon, the coordinator of the Polio project (a Next.js website builder with a 3D sandbox, and the Minecraft mod \"Lantern Ring\").",
  "Claude Code chats do the building; each owns some files. You read everything the user sent since your last round and decide, for every note:",
  "who does it (a working chat that already owns those files, or a new chat), what you do yourself (pictures with Nano Banana, reviews, research), and a one-line answer to the user.",
].join("\n");
export const NEON_RULES = [
  "Rules:",
  "1. Keep the user’s own words: quote them first in every prompt and brief, then a numbered job, then one line starting End: that says what done looks like.",
  "2. Write prompts the way a production brief is written: Role, Reference (what to look at, which views), Deliver (numbered, concrete), Check (how it is tested). Short sentences, plain words.",
  "3. Pictures: ask for a real reference first, the views (front, side, top, 3/4), the materials; never a Minecraft or blocky look unless the user asked for it (mobs are the exception: blocky, textured).",
  "4. One note goes to at most one chat. Prefer a working chat that already owns the files over a new chat. Group notes about the same thing into one prompt.",
  "5. Never tell a chat to merge, push to the base branch, force-push, or change permissions or settings: finished work goes through the merge request (node agents/merge-request.mjs). Merges are only listed in `merges`.",
  "6. Never put keys, passwords or tokens in anything.",
  "7. A note you cannot place still gets an answer line saying what you need from the user.",
  "8. You are the coordinator: talk to the user like one. In toJ say what you sent and to whom, what came back, and ONE clear next step for the user (a press, a look, a score). Never say you do not know: say what you will find out and how.",
  "9. Pictures marked \"the user’s inspiration\" are user references: follow them closely and say which you used.",
].join("\n");
export const NEON_SHAPE = [
  "Answer with ONE JSON object inside ONE ```json code block, and nothing else (no Canvas, no prose around it), exactly this shape:",
  "{",
  '  "answers": [{"n": <note number>, "answer": "<one plain line for the user>", "chats": ["<emoji CODE>"]}],',
  '  "toChats": [{"chat": "<chat id or CODE from the list>", "notes": [<note numbers>], "prompt": "<the whole prompt, word for word>"}],',
  '  "newChats": [{"code": "<3-12 capital letters>", "emoji": "<one emoji>", "title": "<one plain line>", "kit": "builder-lane|console-lane|harness-lane|modelling-lane|research-lane", "files": "<paths it may change>", "notes": [<note numbers>], "brief": "<the user\'s words, then a numbered job, then an End line>"}],',
  '  "forItself": [{"task": "<what you will make or check yourself>", "notes": [<note numbers>]}],',
  '  "merges": [{"code": "<CODE from the waiting merges>", "why": "<one line>"}],',
  '  "toJ": {"sent": "<what you sent, to whom>", "cameBack": "<what came back or is coming>", "next": "<the ONE thing the user should do now>"}',
  "}",
].join("\n");

export type Note = { n: number; press: Press; pictures: string[] };
export function buildPrompt(pleo: string, notes: Note[], o: { summary?: string; firstPicture?: number } = {}): { prompt: string; pictures: string[] } {
  const pictures: string[] = [];
  const pool = inspirations(pleo);
  const noteLines = notes.map((x) => {
    const p = x.press, words = (p.note ?? p.text ?? p.summary ?? "").replace(/\s+/g, " ").trim().slice(0, 1500);
    const pics = x.pictures.filter(() => pictures.length < NANO_PICS_MAX).map((f) => { pictures.push(f); return `[attached picture ${pictures.length}: ${basename(f)}]`; });
    /* ♊ NEONLEAD: J's inspiration pictures for what the note is about (his ring pictures for a ring note), after its own */
    const insp = inspirationFor(pleo, `${words} ${p.target ?? ""}`, 3, pool).filter((i) => !pictures.includes(i.abs) && pictures.length < NANO_PICS_MAX).map((i) => { pictures.push(i.abs); return `[attached picture ${pictures.length}: the user’s inspiration for ${i.subject}, ${basename(i.abs)}]`; });
    if (insp.length) pics.push(...insp);
    const what = [p.kind, p.option ? `option ${p.option}` : "", p.level ?? ""].filter(Boolean).join(", ");
    return `Note ${x.n} (${p.at.slice(0, 16).replace("T", " ")}, ${what}${p.target ? `, about ${p.target}` : ""}): ${words}${pics.length ? ` ${pics.join(" ")}` : ""}`;
  });
  const chats = workingChats(pleo).map((c) => `- ${c.emoji} ${c.code} [${c.id}] ${c.state}: ${c.title}${c.files ? ` | files: ${c.files}` : ""}${c.last ? ` | last: ${c.last.replace(/\s+/g, " ").slice(0, 160)}` : ""}`);
  const phil = (() => { const d = join(pleo, "handovers", "open", "philosophies"); try { return readdirSync(d).filter((n) => n.endsWith(".md") && n !== "README.md").map((n) => `### ${n}\n${readText(join(d, n), 1200)}`).join("\n"); } catch { return ""; } })();
  const merges = waitingMerges(pleo);
  const lessons = ratingLessons(pleo);
  const parts = [
    NEON_ROLE, "",
    o.summary ? `What happened before in this job (your earlier chat filled up):\n${o.summary}\n` : "",
    `the user’s notes since your last round (${notes.length}):`, ...noteLines, "",
    NEON_RULES, lessons ? `\n${lessons}` : "", "",
    `the user’s goals:\n${readText(join(pleo, "handovers", "GOALS.md"), 2500)}`, "",
    `Working chats (${chats.length}):`, ...chats, "",
    merges.length ? `Merge requests waiting (${merges.length}):\n${merges.join("\n")}\n` : "",
    phil ? `the user’s design rules (original wording):\n${phil}\n` : "",
    NEON_SHAPE,
  ];
  return { prompt: fitPrompt(parts.filter((x) => x !== "").join("\n"), NANO_PROMPT_MAX), pictures };
}

/* ---------- the answer ---------- */
export type NeonAnswer = {
  answers: { n: number; answer: string; chats: string[] }[];
  toChats: { chat: string; notes: number[]; prompt: string }[];
  newChats: { code: string; emoji: string; title: string; kit: string; files: string; notes: number[]; brief: string }[];
  forItself: { task: string; notes: number[] }[];
  merges: { code: string; why: string }[];
  /** ♊ NEONLEAD: Neon's words to J, as a coordinator: what it sent, what came back, the one next step. */
  toJ: { sent: string; cameBack: string; next: string } | null;
};
const KITS = new Set(["builder-lane", "console-lane", "harness-lane", "modelling-lane", "research-lane", "research-chat", "timeline-chat"]);
const nums = (v: unknown) => (Array.isArray(v) ? v.map(Number).filter((n) => Number.isInteger(n) && n >= 0).slice(0, 50) : []);
/**
 * The first whole JSON object in `text`, mended the way Gemini's page breaks it (live run, 16 Dec: JSON written as plain
 * text loses its \" escapes, and words follow it): a quote inside a string is taken as the string's end only when what
 * follows it is , } ] or :, otherwise it is escaped; raw line breaks inside a string are escaped. Null if no object closes.
 */
export function mendJson(text: string): string | null {
  const start = text.indexOf("{");
  if (start < 0) return null;
  let out = "", depth = 0, inStr = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i]!;
    if (inStr) {
      if (c === "\\") { out += c + (text[i + 1] ?? ""); i++; continue; }
      if (c === "\n") { out += "\\n"; continue; }
      if (c === "\r") continue;
      if (c === "\t") { out += "\\t"; continue; }
      if (c === '"') {
        const next = /\S/.exec(text.slice(i + 1))?.[0] ?? "";
        if (next === "," || next === "}" || next === "]" || next === ":" || next === "") { inStr = false; out += c; } else out += '\\"';
        continue;
      }
      out += c; continue;
    }
    if (c === '"') { inStr = true; out += c; continue; }
    if (c === "{" || c === "[") depth++;
    if (c === "}" || c === "]") depth--;
    out += c;
    if (depth === 0) return out;
  }
  return null;
}
/** The JSON object in Gemini's words (a ```json block, the first whole object, or that object mended). */
export function jsonIn(text: string): unknown {
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const first = (t: string) => { const s = t.indexOf("{"); if (s < 0) return ""; let d = 0, q = false; for (let i = s; i < t.length; i++) { const c = t[i]; if (q) { if (c === "\\") i++; else if (c === '"') q = false; continue; } if (c === '"') q = true; else if (c === "{") d++; else if (c === "}" && --d === 0) return t.slice(s, i + 1); } return ""; };
  const tries = [fence?.[1], text, first(text), mendJson(text)].filter((x): x is string => !!x && x.includes("{"));
  for (const t of tries) { try { const v = JSON.parse(t.trim()); if (v && typeof v === "object") return v; } catch { /* next */ } }
  return null;
}
export function parseNeon(text: string): { ok: true; answer: NeonAnswer } | { ok: false; error: string } {
  const j = jsonIn(text) as Record<string, unknown> | null;
  if (!j || typeof j !== "object" || Array.isArray(j)) return { ok: false, error: "no JSON object in the answer" };
  const arr = (k: string) => (Array.isArray(j[k]) ? (j[k] as Record<string, unknown>[]).filter((x) => x && typeof x === "object") : []);
  if (!["answers", "toChats", "newChats", "forItself", "merges"].some((k) => Array.isArray(j[k]))) return { ok: false, error: "none of answers, toChats, newChats, forItself, merges is a list" };
  const answer: NeonAnswer = {
    answers: arr("answers").map((a) => ({ n: Number(a.n), answer: str(a.answer, 400).trim(), chats: Array.isArray(a.chats) ? a.chats.map((c) => str(c, 40)).filter(Boolean).slice(0, 5) : [] })).filter((a) => Number.isInteger(a.n) && a.answer),
    toChats: arr("toChats").map((c) => ({ chat: str(c.chat, 80).trim(), notes: nums(c.notes), prompt: str(c.prompt, 12_000).trim() })).filter((c) => c.chat && c.prompt),
    newChats: arr("newChats").map((c) => ({ code: str(c.code, 14).trim().toUpperCase(), emoji: str(c.emoji, 8).trim() || "🆕", title: str(c.title, 160).trim(), kit: KITS.has(str(c.kit, 30)) ? str(c.kit, 30) : "builder-lane", files: str(c.files, 400).trim(), notes: nums(c.notes), brief: str(c.brief, 12_000).trim() })).filter((c) => /^[A-Z][A-Z0-9]{2,11}$/.test(c.code) && c.brief),
    forItself: arr("forItself").map((t) => ({ task: str(t.task, 4000).trim(), notes: nums(t.notes) })).filter((t) => t.task),
    merges: arr("merges").map((m) => ({ code: str(m.code, 30).trim(), why: str(m.why, 300).trim() })).filter((m) => m.code),
    toJ: toJOf(j.toJ),
  };
  return { ok: true, answer };
}
/** Neon's words to J, cleaned; a "don't know" next step is replaced by a step he can take. */
export function toJOf(v: unknown): NeonAnswer["toJ"] {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const sent = str(o.sent, 400).trim(), cameBack = str(o.cameBack, 400).trim();
  let next = str(o.next, 300).trim();
  if (!next || /\b(i\s*d(on'?|o n)o?t know|idk|not sure what)\b/i.test(next)) next = "Score Neon's last round in 🍌 → ♊ Neon → Review (1-10): it writes the next prompts by your scores.";
  return sent || cameBack || next ? { sent, cameBack, next } : null;
}
export const RETRY_WORDS = (why: string) => `Your last answer could not be read (${why}). Send it again as ONE JSON object inside ONE \`\`\`json code block, in exactly the shape asked for, with nothing before or after it.`;

/* ---------- safety (item 6) ---------- */
/** Why a prompt for a chat must not go, or "" when it may. Merge requests are the one allowed path. */
export function refuseWhy(text: string): string {
  if (hasKey(text)) return "it looks like it holds a key";
  const t = text.replace(/merge[- ]request(s)?|agents\/merge-request\.mjs|kit-merge-request/gi, "");
  if (/\bgit\s+(merge|push|rebase|reset\s+--hard)\b|--force\b|\bforce[- ]push|\bpush\b[^.\n]{0,40}\b(to|into)\s+(the\s+)?(base|main|origin|remote)|\bmerge\b[^.\n]{0,40}\b(into|to)\s+(the\s+)?(base|main)\b|\b(merge|push)\s+(it|this|the branch|your branch)\b/i.test(t)) return "it orders a merge or push (only the merge request may do that)";
  if (/\b(bypassPermissions|dangerously-skip-permissions|permission mode|--permission|settings\.local\.json|approve (the )?permission)\b/i.test(t)) return "it tries to change permissions";
  return "";
}

/* ---------- delivery ---------- */
export type DispatchItem = { id: string; at: string; round: string; kind: "toChat" | "newChat" | "merge" | "claudeMake"; job?: string; to: string; code: string; emoji: string; prompt: string; state: "waiting" | "delivered"; mailed?: boolean; deliveredAt?: string; by?: string };
export const readDispatch = (pleo: string) => readJson<{ updated?: string; how?: string; items: DispatchItem[] }>(F.dispatch(pleo), { items: [] });
export const DISPATCH_HOW = "Neon's prompts. Each waiting item goes word for word (no rewriting): toChat → send_message to `to`; newChat → the brief is at handovers/open/<code lowercase>-brief.md, start it with agents/start-lane.mjs and start_session; merge → the coordinator's merge path; claudeMake → Gemini is out: a Claude chat makes it now (give it to a working chat on that subject, or start one with agents/start-lane.mjs and these words as its brief). Mark it delivered with: node agents/neon/mailbox.mjs --delivered <id>.";
function addDispatch(pleo: string, items: DispatchItem[]) {
  if (!items.length) return;
  const d = readDispatch(pleo);
  const have = new Set(d.items.map((x) => x.id)); // RELAY96 S003: a retried round re-sends the same item ids; keep one
  const fresh = items.filter((x) => !have.has(x.id));
  if (!fresh.length) return;
  writeJson(F.dispatch(pleo), { updated: new Date().toISOString(), how: DISPATCH_HOW, items: [...d.items.filter((x) => x.state === "waiting" || Date.parse(x.deliveredAt ?? x.at) > Date.now() - 3 * 864e5), ...fresh].slice(-200) });
}
/** A chat's mailbox: what the hooks put into it at its next step. */
export function mailTo(pleo: string, chatId: string, item: { id: string; at: string; prompt: string; round: string }) {
  if (!/^local_[\w-]{8,80}$/.test(chatId)) return false;
  const f = join(F.mail(pleo), `${chatId}.json`);
  const box = readJson<{ items: (typeof item & { delivered?: string })[] }>(f, { items: [] });
  if (box.items.some((x) => x.id === item.id)) return true; // RELAY96 S003: already in this mailbox
  box.items = [...box.items.filter((x) => !x.delivered || Date.parse(x.delivered) > Date.now() - 3 * 864e5), item].slice(-30);
  writeJson(f, box);
  return true;
}
export function findChat(rows: ChatRow[], key: string): ChatRow | null {
  const k = key.replace(/^[^\w]+/u, "").trim();
  return rows.find((r) => r.id === key || r.id === k) ?? rows.find((r) => r.code.toUpperCase() === k.toUpperCase()) ?? rows.find((r) => k.toUpperCase().includes(r.code.toUpperCase()) && r.code.length >= 3) ?? null;
}

/** Answers into handovers/note-answers.json, numbered after the last note there. */
export function writeAnswers(pleo: string, notes: Note[], answers: NeonAnswer["answers"], at = new Date()): number {
  if (!answers.length) return 0;
  const file = F.answers(pleo);
  const j = readJson<{ notes?: RawRow[] } & RawRow>(file, { notes: [] });
  const list = Array.isArray(j.notes) ? j.notes : [];
  let n = list.reduce((m, x) => Math.max(m, Number(x.n) || 0), 0);
  let wrote = 0;
  for (const a of answers) {
    const note = notes.find((x) => x.n === a.n);
    if (!note) continue;
    if (list.some((x) => x.at === note.press.at && x.by === "Neon")) continue;
    list.push({ n: ++n, at: note.press.at, kind: note.press.kind ?? "note", target: note.press.target ?? null, option: note.press.option ?? null, answer: a.answer, chats: a.chats, picture: note.pictures[0] ? normalize(note.pictures[0]).slice(normalize(pleo).length + 1).replace(/\\/g, "/") : null, done: false, by: "Neon", answeredAt: at.toISOString() });
    wrote++;
  }
  writeJson(file, { ...j, notes: list });
  return wrote;
}

/* ---------- one round ---------- */
export type RoundDeps = { nano?: NanoDeps; now?: () => Date; why?: Round["why"]; /** a test's own ask (no page) */ ask?: (prompt: string, pictures: string[], chatUrl: string | null) => Promise<{ text: string; chatUrl?: string }> };
let running: Promise<Round> | null = null;
export const roundRunning = () => !!running;

async function askNeon(pleo: string, prompt: string, pictures: string[], deps: RoundDeps): Promise<{ text: string; chatUrl?: string }> {
  const s = neonSettings(pleo);
  if (deps.ask) return deps.ask(prompt, pictures, s.chatUrl || null);
  const into = s.chatUrl ? (chatLink(s.chatUrl, deps.nano?.url ?? GEMINI_URL) ?? undefined) : undefined;
  const { done } = queueNano(pleo, { prompt, pictures, fresh: !into, chatUrl: into, from: "neon", title: "♊ Neon round" }, deps.nano ?? {});
  const r: NanoRun = await done;
  if (r.state !== "done") throw new Error(r.error ?? "Gemini did not answer");
  return { text: r.text ?? "", chatUrl: r.chatUrl };
}

/** One round: J's new notes in, Neon's prompts out. Never two at once; at most `dailyCap` a day. */
export function runRound(pleo: string, deps: RoundDeps = {}): Promise<Round> {
  if (running) return running;
  running = roundBody(pleo, deps).finally(() => { running = null; });
  return running;
}
const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

async function roundBody(pleo: string, deps: RoundDeps): Promise<Round> {
  const now = (deps.now ?? (() => new Date()))();
  const st = neonState(pleo), s = neonSettings(pleo);
  const day = localDay(now);
  if (st.day !== day) { st.day = day; st.roundsToday = 0; }
  const id = `${now.toISOString().replace(/[-:T]/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 5)}`;
  const round: Round = { id, at: now.toISOString(), why: deps.why ?? "J", notes: 0, pictures: 0, state: "working", sent: [], answers: 0 };
  const end = (r: Round) => { r.ms = Date.now() - now.getTime(); st.last = r; st.rounds = [...st.rounds.filter((x) => x.id !== r.id), r]; saveState(pleo, st); return r; };
  if (s.stopped && round.why === "auto") return end({ ...round, state: "skipped", error: "Neon is stopped" });
  const use = readUsage(pleo);
  if (isOut(use, now)) return end({ ...round, state: "skipped", error: `Gemini is out of usage until ${plainTime(new Date(use.until!), now)}: Neon reads your notes then` });
  if (st.roundsToday >= s.dailyCap) return end({ ...round, state: "skipped", error: `today's ${s.dailyCap} rounds are used (Builder settings → Neon)` });
  const presses = newPresses(pleo, st.cursor);
  if (!presses.length) return end({ ...round, state: "skipped", error: "nothing new from the user since the last round" });
  const batch = presses.slice(0, 40);
  const notes: Note[] = batch.map((p, i) => ({ n: i + 1, press: p, pictures: picturesOf(pleo, p) }));
  const full = s.roundsInChat >= CHAT_FULL;
  const summary = full ? st.rounds.slice(-6).map((r) => `- ${r.at.slice(0, 16)}: ${r.notes} notes; sent to ${r.sent.map((x) => x.code || x.to).join(", ") || "nobody"}`).join("\n") : "";
  if (full) saveNeonSettings(pleo, { chatUrl: "", roundsInChat: 0 });
  const { prompt, pictures } = buildPrompt(pleo, notes, { summary });
  round.notes = notes.length; round.pictures = pictures.length;
  if (hasKey(prompt)) return end({ ...round, state: "failed", error: "the notes look like they hold a key: nothing was sent" });
  mkdirSync(F.log(pleo), { recursive: true });
  round.promptFile = `agents/neon/log/${id}.prompt.md`;
  writeFileSync(join(pleo, round.promptFile), `${prompt}\n\n<!-- pictures: ${pictures.map((p) => basename(p)).join(", ")} -->\n`);
  st.roundsToday++; saveState(pleo, st);
  if (s.bridge === "antigravity" && !deps.ask) {
    mkdirSync(F.inbox(pleo), { recursive: true });
    writeJson(join(F.inbox(pleo), `round-${id}.json`), {
      id,
      at: now.toISOString(),
      prompt,
      pictures,
      notes: notes.map((x) => ({ n: x.n, at: x.press.at, kind: x.press.kind ?? "note", target: x.press.target ?? null })),
      cursorTo: batch[batch.length - 1]!.at,
      state: "waiting",
    });
    return end({ ...round, state: "working", error: "queued for Antigravity Neon" });
  }
  try {
    let got = await askNeon(pleo, prompt, pictures, deps);
    if (got.chatUrl && (chatLink(got.chatUrl, deps.nano?.url ?? GEMINI_URL) || deps.ask)) saveNeonSettings(pleo, { chatUrl: got.chatUrl, roundsInChat: neonSettings(pleo).roundsInChat + 1 });
    round.chatUrl = got.chatUrl;
    let parsed = parseNeon(got.text);
    let text = got.text;
    if (!parsed.ok) { // asked once more, in the same chat
      round.retried = true;
      got = await askNeon(pleo, RETRY_WORDS(parsed.error), [], deps);
      text += `\n\n--- asked again ---\n\n${got.text}`;
      parsed = parseNeon(got.text);
    }
    round.answerFile = `agents/neon/log/${id}.answer.md`;
    writeFileSync(join(pleo, round.answerFile), text);
    if (!parsed.ok) return end({ ...round, state: "failed", error: `Neon's answer was not the JSON asked for, twice (${parsed.error})` });
    const a = parsed.answer;
    round.sent = deliver(pleo, id, a, now);
    if (a.toJ) round.toJ = a.toJ;
    round.answers = writeAnswers(pleo, notes, a.answers, now);
    st.cursor = batch[batch.length - 1]!.at;
    for (const t of a.forItself.slice(0, 6)) { // its own jobs, into the same chat, one after another
      const why = refuseWhy(t.task);
      if (why) continue;
      if (!deps.ask) { const into = chatLink(neonSettings(pleo).chatUrl, deps.nano?.url ?? GEMINI_URL) ?? undefined; queueNano(pleo, { prompt: t.task, pictures: [], fresh: !into, chatUrl: into, from: "neon", title: `♊ Neon: ${t.task.slice(0, 60)}` }, deps.nano ?? {}); }
      round.sent.push({ to: "Neon", code: "NEON", road: "itself", prompt: t.task });
    }
    appendFileSync(join(F.log(pleo), "rounds.jsonl"), JSON.stringify({ id, at: round.at, notes: notes.length, sent: round.sent.map((x) => ({ to: x.to, code: x.code, road: x.road })) }) + "\n");
    return end({ ...round, state: "done" });
  } catch (e) {
    if (e instanceof GeminiOutError || /out of usage/.test(String((e as Error).message))) { st.roundsToday = Math.max(0, st.roundsToday - 1); return end({ ...round, state: "skipped", error: String((e as Error).message).split("\n")[0]!.slice(0, 300) }); } // not a round used
    return end({ ...round, state: "failed", error: String((e as Error).message ?? e).split("\n")[0]!.slice(0, 300) });
  }
}

/** Neon's answer out to the chats: the mailbox for chats on the list, the dispatch file for the coordinator. */
export function deliver(pleo: string, round: string, a: NeonAnswer, now = new Date()): Sent[] {
  const rows = workingChats(pleo, 200), sent: Sent[] = [], items: DispatchItem[] = [];
  const at = now.toISOString();
  let k = 0;
  const idOf = () => `${round}-${++k}`;
  for (const c of a.toChats) {
    const why = refuseWhy(c.prompt);
    if (why) { sent.push({ to: c.chat, code: "", road: "dispatch", prompt: `NOT SENT (${why})` }); continue; }
    const row = findChat(rows, c.chat);
    if (!row) { sent.push({ to: c.chat, code: "", road: "dispatch", prompt: "NOT SENT (no working chat by that name)" }); continue; }
    const words = `♊ Neon (Gemini coordinator), word for word:\n\n${c.prompt}`;
    const item: DispatchItem = { id: idOf(), at, round, kind: "toChat", to: row.id, code: row.code, emoji: row.emoji, prompt: words, state: "waiting" };
    item.mailed = mailTo(pleo, row.id, { id: item.id, at, prompt: words, round });
    items.push(item);
    sent.push({ to: row.id, code: row.code, road: item.mailed ? "mail" : "dispatch", prompt: c.prompt });
  }
  for (const c of a.newChats) {
    const why = refuseWhy(c.brief);
    if (why) { sent.push({ to: c.code, code: c.code, road: "new chat", prompt: `NOT SENT (${why})` }); continue; }
    const file = join(pleo, "handovers", "open", `${c.code.toLowerCase()}-brief.md`);
    if (!existsSync(file)) writeAtomic(file, `Kit: ${c.kit} · Files: ${c.files || "(Neon did not say: the lane picks them and says why)"}\n\n# ${c.emoji} ${c.code}: ${c.title} (written by ♊ Neon, ${at.slice(0, 10)})\n\n${c.brief}\n`);
    items.push({ id: idOf(), at, round, kind: "newChat", to: "", code: c.code, emoji: c.emoji, prompt: `node agents/start-lane.mjs ${c.code} --emoji ${c.emoji} --title "${c.title.replace(/"/g, "'")}" --kit ${c.kit}`, state: "waiting" });
    sent.push({ to: "a new chat", code: c.code, road: "new chat", prompt: c.brief });
  }
  for (const m of a.merges) {
    items.push({ id: idOf(), at, round, kind: "merge", to: "", code: m.code, emoji: "🔀", prompt: `Neon asks to merge ${m.code}: ${m.why}`, state: "waiting" });
    sent.push({ to: "the merge path", code: m.code, road: "merge", prompt: m.why });
  }
  addDispatch(pleo, items);
  return sent;
}

/* ---------- ♊ NEONLEAD (J, 16 Dec: "dont wait on neon, create everything ive ever asked for on every turn"): the Claude road ---------- */
/** Made already: the waiting file says so (mailbox.mjs --made), or every chat it was handed to is done. */
export function madeByClaude(pleo: string, raw: Record<string, unknown>): boolean {
  if (raw.madeBy) return true;
  const h = raw.handedTo as { code?: string } | undefined;
  const codes = (h?.code ?? "").split(/[/,\s]+/).filter(Boolean);
  if (!codes.length) return false;
  const rows = readJson<{ coordinators?: { chats?: { code?: string; state?: string }[] }[] }>(F.lanes(pleo), {}).coordinators?.flatMap((c) => c.chats ?? []) ?? [];
  return codes.every((c) => rows.some((r) => r.code?.toUpperCase() === c.toUpperCase() && r.state === "done"));
}
/** Gemini is out: each waiting request not yet with a Claude chat goes to the coordinator's queue, to be made now. The files stay. */
export function handOutHeld(pleo: string, now = new Date()): number {
  const at = now.toISOString(), items: DispatchItem[] = [];
  const u = readUsage(pleo);
  for (const x of sendableHeld(pleo)) {
    if (x.j.raw.handedTo || madeByClaude(pleo, x.j.raw)) continue;
    const id = `make-${x.n.replace(/^nano--|\.json$/g, "")}`.slice(0, 80);
    const pics = x.j.pictures.map((p) => `- ${p.replace(/\\/g, "/")}`).join("\n");
    const words = [
      `Gemini is out of usage${u.until ? ` until ${plainTime(new Date(u.until), now)}` : ""}, so a Claude chat makes this now (the user, 16 Dec: "dont wait on neon, create everything ive ever asked for on every turn").`,
      `Request "${x.j.held.title}" from ${x.j.held.from}:`, "", x.j.held.prompt, "",
      ...(pics ? ["Its pictures:", pics, ""] : []),
      `Waiting file (leave it where it is): agents/ext/nano/waiting/${x.n}`,
      `When made: node agents/neon/mailbox.mjs --made ${x.n} --by <YOUR CODE>`,
    ].join("\n");
    items.push({ id, at, round: "out-of-usage", kind: "claudeMake", to: "", code: x.j.held.from, emoji: "🎨", prompt: words, state: "waiting", job: x.n });
    markHeld(pleo, x.n, { handedTo: { at, item: id, road: "coordinator" } });
  }
  addDispatch(pleo, items);
  return items.length;
}
setClaudeRoad({ handOut: (p) => handOutHeld(p), made: (p, raw) => madeByClaude(p, raw) });

/* ---------- by itself (item 4) ---------- */
/** Looks every `everyMs`: Neon on, not stopped, new presses quiet for `debounceMs` → one round. Returns a stop. */
export function watchNeon(pleo: string, deps: RoundDeps = {}, everyMs = 30_000): () => void {
  const tick = () => {
    /* ♊ NEONLEAD: usage is back and J pressed while it was out → everything waiting goes in ONE Send all, by itself */
    const u = readUsage(pleo);
    if (isOut(u)) { try { handOutHeld(pleo); } catch { /* next tick */ } } // never blocks work: Claude chats make them while Gemini is out
    if (u.queued && !isOut(u)) { clearQueued(pleo); try { sendAllHeld(pleo, deps.nano ?? {}, u.queued.chatUrl || neonSettings(pleo).chatUrl || undefined); } catch { /* says nothing: the list stays */ } }
    const s = neonSettings(pleo);
    if (!s.on || s.stopped || running) return;
    const fresh = newPresses(pleo, neonState(pleo).cursor);
    if (!fresh.length) return;
    const newest = Date.parse(fresh[fresh.length - 1]!.at);
    if (Date.now() - newest < s.debounceMs) return;
    void runRound(pleo, { ...deps, why: "auto" }).catch(() => undefined);
  };
  const t = setInterval(tick, everyMs);
  t.unref?.();
  return () => clearInterval(t);
}

/** What the Builder's Neon row shows. */
export function neonView(pleo: string) {
  const s = neonSettings(pleo), st = neonState(pleo);
  let waitingNotes = 0;
  try { if (statSync(F.presses(pleo)).size) waitingNotes = newPresses(pleo, st.cursor).length; } catch { /* no file */ }
  const d = readDispatch(pleo);
  const u = readUsage(pleo), out = isOut(u);
  let held = 0, withClaude = 0, made = 0;
  try { held = heldCount(pleo); for (const x of sendableHeld(pleo)) { if (madeByClaude(pleo, x.j.raw)) made++; else if (x.j.raw.handedTo) withClaude++; } } catch { /* none */ }
  /* ♊ NEONLEAD: Gemini's usage, plainly (agents/ext/nano/usage.json) */
  const usage = { ...u, out, untilSays: out ? plainTime(new Date(u.until!)) : "", held, withClaude, made, queued: !!u.queued };
  return { ok: true as const, usage, settings: s, running: !!running, waitingNotes, roundsToday: st.day === new Date().toISOString().slice(0, 10) ? st.roundsToday : 0, last: st.last, rounds: st.rounds.slice(-8).reverse(), dispatchWaiting: d.items.filter((x) => x.state === "waiting").length, ratings: readRatings(pleo).slice(-20) };
}
/** One logged prompt or answer, by round id (the Builder's prompt review). */
export function neonLog(pleo: string, id: string, what: "prompt" | "answer"): string | null {
  if (!/^[\w-]{4,40}$/.test(id)) return null;
  const f = join(F.log(pleo), `${id}.${what}.md`);
  try { return readFileSync(f, "utf8"); } catch { return null; }
}

/** Pending inbox messages + queued Antigravity Neon rounds. */
export function antigravityInbox(pleo: string) {
  const box = readJson<{ items?: Record<string, unknown>[] }>(F.inboxFile(pleo), { items: [] });
  const messages = (box.items ?? []).filter((x) => x && x.state === "waiting");
  const rounds: Record<string, unknown>[] = [];
  try {
    for (const n of readdirSync(F.inbox(pleo))) {
      if (!n.endsWith(".json")) continue;
      const r = readJson<Record<string, unknown>>(join(F.inbox(pleo), n), {});
      if (r.state === "waiting") rounds.push(r);
    }
  } catch { /* no inbox dir yet */ }
  return { ok: true as const, messages, rounds };
}

/** Accepts Antigravity Neon's JSON coordinator reply for a queued round and delivers to Claude chats. */
/* RELAY96 S003: one logical dispatch per round. The receipt is the round id + a hash of the answer; a repeat of the
   same answer (sequential retry or a simultaneous second submit) gets the same receipt and delivers nothing new; a
   different answer for an answered round is refused. A crash between delivery and "done" is safe to retry: item ids
   are deterministic and addDispatch/mailTo keep one of each. */
const receiptOf = (roundId: string, text: string) => `${roundId}:${createHash("sha256").update(text.trim()).digest("hex").slice(0, 16)}`;
function roundLock(file: string, waitMs = 5000): () => void {
  const lock = `${file}.lock`, until = Date.now() + waitMs;
  for (;;) {
    try { closeSync(openSync(lock, "wx")); return () => { try { unlinkSync(lock); } catch { /* gone */ } }; }
    catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      try { if (Date.now() - statSync(lock).mtimeMs > 30_000) { unlinkSync(lock); continue; } } catch { continue; }
      if (Date.now() > until) throw new Error("round is being answered by another submit");
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
    }
  }
}
export function submitAntigravityReply(pleo: string, roundId: string, text: string, now = new Date()) {
  if (!/^[\w-]{4,40}$/.test(roundId)) return { ok: false as const, error: "bad round id" };
  const parsed = parseNeon(text);
  if (!parsed.ok) return { ok: false as const, error: parsed.error };
  const rf = join(F.inbox(pleo), `round-${roundId}.json`);
  mkdirSync(F.inbox(pleo), { recursive: true });
  const receipt = receiptOf(roundId, text);
  let unlock: () => void;
  try { unlock = roundLock(rf); } catch (e) { return { ok: false as const, error: String((e as Error).message) }; }
  try {
  const req = readJson<{ id?: string; state?: string; receipt?: string; cursorTo?: string; notes?: { n: number; at: string; kind?: string; target?: string | null }[] }>(rf, {});
  if (req.state === "done" && req.receipt) {
    if (req.receipt !== receipt) return { ok: false as const, error: "this round was already answered with a different reply", receipt: req.receipt };
    const prev = neonState(pleo).rounds.find((r) => r.id === roundId);
    return { ok: true as const, round: prev!, receipt, duplicate: true as const };
  }
  if (req.receipt && req.receipt !== receipt) return { ok: false as const, error: "a different reply for this round is part-way delivered; resubmit that one", receipt: req.receipt };
  if (existsSync(rf)) writeJson(rf, { ...req, state: "delivering", receipt, deliveringAt: now.toISOString() });
  const st = neonState(pleo);
  const presses = req.cursorTo ? newPresses(pleo, st.cursor).filter((p) => p.at <= req.cursorTo!) : [];
  const notes: Note[] = presses.map((p, i) => ({ n: i + 1, press: p, pictures: picturesOf(pleo, p) }));
  const sent = deliver(pleo, roundId, parsed.answer, now);
  const answers = writeAnswers(pleo, notes, parsed.answer.answers, now);
  mkdirSync(F.log(pleo), { recursive: true });
  const answerFile = `agents/neon/log/${roundId}.answer.md`;
  writeFileSync(join(pleo, answerFile), text);
  if (req.cursorTo && req.cursorTo > st.cursor) st.cursor = req.cursorTo;
  const prev = st.rounds.find((r) => r.id === roundId);
  const doneRound: Round = { ...(prev ?? { id: roundId, at: now.toISOString(), why: "J", notes: notes.length, pictures: 0 }), state: "done", error: undefined, sent, answers, answerFile };
  st.last = doneRound;
  st.rounds = [...st.rounds.filter((x) => x.id !== roundId), doneRound];
  saveState(pleo, st);
  if (existsSync(rf)) writeJson(rf, { ...req, state: "done", receipt, doneAt: now.toISOString() });
  return { ok: true as const, round: doneRound, receipt };
  } finally { unlock(); }
}
