/**
 * 🛰 EXTPANEL (J, 1 Dec: "I want them to have their own coordinator panels you can interact with … watch them work in
 * real time or even create benchmark for them and of course customize it in the Builder"): the outside models (Ergo,
 * Gemini, more later) that 🔌 EXTRUN's runner drives, served to the Builder's C-Panel.
 *
 * Files (contract: handovers/open/extrun-contract.md, plus the panel's three in handovers/open/extpanel.md):
 *   agents/ext/<agent>/status.json   state, task, step n of N, tokens, cost (the runner rewrites it every step)
 *   agents/ext/<agent>/log.jsonl     one line per event {at, kind think|tool|msg|frame, text, step}
 *   agents/ext/<agent>/inbox.jsonl   J's lines to it {at, from, text}: this route only ever appends a whole line
 *   agents/ext/<agent>/settings.json model id, region, cap, steps, system prompt (never a key)
 *   agents/ext/<agent>/stop.json     J's Stop; the runner reads it between steps and ends
 *   agents/ext/<agent>/tasks/*.md    a task J started: `capUSD: n`, `steps: n`, a blank line, the brief
 *   agents/running/render/<agent>/latest.png   the newest frame
 *   handovers/open/extbench/results.json       the benchmark (Claude, Ergo, Gemini side by side)
 *
 * Doors (the Builder only, like every /lanes door; pictures for an <img>, which sends no Origin):
 *   GET  /ext                     every agent: status, the log since its last start, settings, key set or not, briefs
 *   GET  /ext/<agent>/frame.png   its newest frame
 *   GET  /ext/bench               the benchmark rows
 *   GET  /ext/pic?p=<rel>         a benchmark picture (only under the render folders or handovers/open/extbench)
 *   POST /ext/<agent>/say         {text, pictures?}: one line onto its inbox
 *   POST /ext/<agent>/start       {brief | briefName, capUSD, steps, pictures?}: a task file, and the runner started hidden
 *   (🖼 PROMPTPICS3: pictures [{mime, data base64}] J pasted are saved to agents/ext/<agent>/pics/ and named by path:
 *    the inbox line's `pictures`, the task file's `pictures:` line; the runner shows them to the model.)
 *   POST /ext/<agent>/stop        {}: stop.json
 *   POST /ext/<agent>/settings    {model, region, capUSD, steps, systemPrompt}
 *
 * Never sent or stored: a key. "Key set / not set" is all the Builder learns, from the Helper's own environment.
 */
import { spawn } from "node:child_process";
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, statSync, writeFileSync, createReadStream } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { homedir } from "node:os";
import { basename, dirname, join, normalize, sep } from "node:path";
import { doorAgent, handleDoor, keyNow, loadKey, runJob, windowsKeyStore, type DoorDeps } from "./gemini.ts";
import { benchState, PRICE, runBench, type StartRunner } from "./geminiBench.ts";
import { dropHeld, fixesToClaude, heldCount, heldFile, queueFixes, readFixes, refreshHeld, reviewBranch, sendAllHeld, sendHeld, tickFix, toClaude } from "./geminiGate.ts";
import { antigravityInbox, neonLog, neonSettings, neonView, rate, runRound, saveNeonSettings, submitAntigravityReply } from "../coordinator/neon.ts";
import { chatLink, GEMINI_URL, LEADS, leadFromEnv, nanoLead, setNanoLead, type Lead, nanoCodeAllowed, nanoOpen, nanoWindow, nanoPicAllowed, nanoState, NANO_PROMPT_MAX, queueNano, savePasted, type NanoDeps } from "./nanolink.ts";

export const AGENT_RE = /^[a-z][a-z0-9_-]{0,23}$/;
/** The log lines sent per agent (from its last start). */
export const LOG_MAX = 160;
/** How much of the log's tail is read. */
const LOG_TAIL = 256 << 10;
export const SAY_MAX = 2000;
export const BRIEF_MAX = 20_000;
const PICTURE_MAX = 8 << 20;

/** Known outside models: name and colour the panel starts from (J can change the colour in the panel). */
export const KNOWN: Record<string, { name: string; colour: string; key: string }> = {
  ergo: { name: "Ergo", colour: "#ff9900", key: "aws" },
  gemini: { name: "Gemini", colour: "#4f8bff", key: "gemini" },
};

export const pleoFor = (lanesFile: string) => dirname(dirname(lanesFile));
export const extDirFor = (lanesFile: string) => join(pleoFor(lanesFile), "agents", "ext");

const KEY_SHAPED = /\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|vc[pk]_[A-Za-z0-9]{20,}|Bearer\s+\S{10,})/g;
export const hasKey = (s: string) => { KEY_SHAPED.lastIndex = 0; const hit = KEY_SHAPED.test(s); KEY_SHAPED.lastIndex = 0; return hit; };
/** Keys blanked, absolute paths cut to their file name, control characters gone. */
export const clean = (v: unknown, max = 600): string => {
  if (typeof v !== "string") return "";
  return v.replace(KEY_SHAPED, "•••")
    .replace(/[A-Za-z]:[\\/][^\s"'<>|]*/g, (p) => basename(p.replace(/\\/g, "/")))
    .replace(/[\u0000-\u0008\u000b-\u001f]/g, " ")
    .slice(0, max);
};
const json = (file: string): unknown => { try { return JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, "")); } catch { return null; } };
const num = (v: unknown, lo = 0, hi = 1e9) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);
const mtime = (f: string) => { try { return Math.round(statSync(f).mtimeMs); } catch { return null; } };
const writeAtomic = (file: string, body: string) => { mkdirSync(dirname(file), { recursive: true }); const tmp = `${file}.${process.pid}.tmp`; writeFileSync(tmp, body); renameSync(tmp, file); };

export type ExtState = "idle" | "working" | "blocked" | "done";
export type ExtLogLine = { at: string; kind: "think" | "tool" | "msg" | "frame"; text: string; step: number | null };
export type ExtSettings = { model: string; region: string; capUSD: number | null; steps: number | null; systemPrompt: string };
export type ExtAgent = {
  agent: string; name: string; colour: string; model: string; state: ExtState; task: string; step: number; steps: number;
  tokensIn: number; tokensOut: number; costUSD: number; capUSD: number | null; startedAt: string | null; updatedAt: number | null;
  lastMessage: string; blockedReason: string;
  /** When the newest frame changed (ms), or null: the Builder refetches the picture when it moves. */
  frameV: number | null;
  log: ExtLogLine[]; inbox: { at: string; from: string; text: string }[];
  settings: ExtSettings; keySet: boolean; runner: boolean;
};

/** Whether the key this model needs is in the Helper's environment (never the key itself). */
export function keySetFor(agent: string, env: NodeJS.ProcessEnv = process.env, home = homedir()): boolean {
  const k = KNOWN[agent]?.key;
  if (k === "gemini") return !!keyNow(env); // 🔌 GEMINIDOOR: the key J typed in the door counts too
  if (k === "aws") {
    if (env.AWS_ACCESS_KEY_ID || env.AWS_PROFILE || env.AWS_BEARER_TOKEN_BEDROCK) return true;
    const cfg = join(home, ".aws");
    return existsSync(join(cfg, "credentials")) || /\[(profile |default|sso-session)/.test((() => { try { return readFileSync(join(cfg, "config"), "utf8"); } catch { return ""; } })());
  }
  return !!env[`${agent.toUpperCase()}_API_KEY`];
}

/** The last lines of a .jsonl file, parsed; a broken line is skipped. */
function tailJsonl(file: string, maxBytes = LOG_TAIL): unknown[] {
  let fd: number | null = null;
  try {
    const size = statSync(file).size;
    const from = Math.max(0, size - maxBytes), len = size - from;
    const buf = Buffer.alloc(len);
    fd = openSync(file, "r"); readSync(fd, buf, 0, len, from);
    let text = buf.toString("utf8");
    if (from > 0) text = text.slice(text.indexOf("\n") + 1);
    const out: unknown[] = [];
    for (const l of text.split(/\r?\n/)) { if (!l.trim()) continue; try { out.push(JSON.parse(l)); } catch { /* half a line */ } }
    return out;
  } catch { return []; } finally { if (fd !== null) closeSync(fd); }
}

export function readSettings(dir: string): ExtSettings {
  const s = (json(join(dir, "settings.json")) ?? {}) as Record<string, unknown>;
  return { model: clean(s.model, 80), region: clean(s.region, 30), capUSD: num(s.capUSD, 0, 50), steps: num(s.steps, 1, 500), systemPrompt: clean(s.systemPrompt, 4000) };
}

/** The agents: every folder under agents/ext with a status.json, the known ones even before, never the bench-only Claude. */
export function listAgents(extDir: string): string[] {
  const out = new Set<string>(Object.keys(KNOWN));
  try { for (const n of readdirSync(extDir)) if (AGENT_RE.test(n) && n !== "claude" && n !== "door" && existsSync(join(extDir, n, "status.json"))) out.add(n); } catch { /* no folder yet */ }
  const list = json(join(extDir, "agents.json"));
  if (Array.isArray(list)) for (const n of list) if (typeof n === "string" && AGENT_RE.test(n) && n !== "claude") out.add(n);
  return [...out];
}

export function readAgent(pleo: string, agent: string, env: NodeJS.ProcessEnv = process.env, home?: string): ExtAgent {
  const dir = join(pleo, "agents", "ext", agent);
  const s = (json(join(dir, "status.json")) ?? {}) as Record<string, unknown>;
  const known = KNOWN[agent];
  const door = doorAgent(pleo, agent); // 🔌 GEMINIDOOR: a model J turned on in the door; the Helper answers for it
  const settings = readSettings(dir);
  const states: ExtState[] = ["idle", "working", "blocked", "done"];
  const all = tailJsonl(join(dir, "log.jsonl")) as Record<string, unknown>[];
  // from the newest `start` line on, so a new task begins a clean stream
  let from = 0;
  for (let i = all.length - 1; i >= 0; i--) if (all[i]?.kind === "msg" && typeof all[i]?.text === "string" && /^start\b/i.test(all[i]!.text as string)) { from = i; break; }
  const kinds = new Set(["think", "tool", "msg", "frame"]);
  const log = all.slice(from).slice(-LOG_MAX).filter((l) => l && kinds.has(l.kind as string)).map((l) => ({
    at: typeof l.at === "string" ? l.at : "", kind: l.kind as ExtLogLine["kind"],
    text: l.kind === "frame" ? clean(basename(String(l.text ?? "").replace(/\\/g, "/")), 120) : clean(l.text, 1200), step: num(l.step, 0, 1e6),
  }));
  const inbox = (tailJsonl(join(dir, "inbox.jsonl"), 32 << 10) as Record<string, unknown>[]).slice(-30)
    .map((l) => ({ at: typeof l?.at === "string" ? l.at : "", from: clean(l?.from, 30), text: clean(l?.text, SAY_MAX) }));
  const updated = typeof s.updatedAt === "string" ? Date.parse(s.updatedAt) : mtime(join(dir, "status.json"));
  return {
    agent, name: known?.name ?? door?.name ?? agent[0]!.toUpperCase() + agent.slice(1), colour: known?.colour ?? door?.colour ?? "#22d3ee",
    model: clean(s.model, 80) || settings.model, state: states.includes(s.state as ExtState) ? (s.state as ExtState) : "idle",
    task: typeof s.task === "string" ? clean(basename(s.task.replace(/\\/g, "/")), 120) : "",
    step: num(s.step) ?? 0, steps: num(s.steps) ?? 0, tokensIn: num(s.tokensIn) ?? 0, tokensOut: num(s.tokensOut) ?? 0,
    costUSD: num(s.costUSD) ?? 0, capUSD: num(s.capUSD) ?? settings.capUSD, startedAt: typeof s.startedAt === "string" ? s.startedAt : null,
    updatedAt: Number.isFinite(updated) ? updated : null, lastMessage: clean(s.lastMessage, 300), blockedReason: clean(s.blockedReason, 200),
    frameV: mtime(join(pleo, "agents", "running", "render", agent, "latest.png")),
    log, inbox, settings, keySet: door ? !!keyNow(env) : keySetFor(agent, env, home), runner: !!door || existsSync(join(pleo, "agents", "ext-agent.mjs")),
  };
}

/** Briefs J can pick: the benchmark's tasks and any saved under agents/ext/briefs. Names only. */
export function listBriefs(pleo: string): string[] {
  const out: string[] = [];
  for (const d of [join(pleo, "handovers", "open", "extbench"), join(pleo, "agents", "ext", "briefs")]) {
    try { for (const n of readdirSync(d)) if (/^[\w .-]{1,80}\.md$/.test(n) && !out.includes(n)) out.push(n); } catch { /* none */ }
  }
  return out.sort();
}
const briefFile = (pleo: string, name: string) => {
  if (!/^[\w .-]{1,80}\.md$/.test(name)) return null;
  for (const d of [join(pleo, "handovers", "open", "extbench"), join(pleo, "agents", "ext", "briefs")]) if (existsSync(join(d, name))) return join(d, name);
  return null;
};

export function readExt(pleo: string, env: NodeJS.ProcessEnv = process.env, home?: string) {
  const ext = join(pleo, "agents", "ext");
  return { ok: true as const, now: Date.now(), agents: listAgents(ext).map((a) => readAgent(pleo, a, env, home)), briefs: listBriefs(pleo), geminiWaits: heldCount(pleo) };
}

/* ---------- the benchmark ---------- */
export type BenchRow = { agent: string; name: string; model: string; seconds: number | null; costUSD: number | null; steps: number | null; faces: number | null; errors: number | null; error: string; pictures: string[] };
const relPic = (pleo: string, p: unknown): string | null => {
  if (typeof p !== "string" || !p) return null;
  const abs = /^[A-Za-z]:[\\/]|^\//.test(p) ? normalize(p) : normalize(join(pleo, p));
  return picAllowed(pleo, abs) ? abs.slice(pleo.length + 1).split(sep).join("/") : null;
};
/** Only pictures in the render folders or the benchmark's own folder are ever served. */
export function picAllowed(pleo: string, abs: string): boolean {
  const n = normalize(abs), roots = [join(pleo, "agents", "running", "render"), join(pleo, "handovers", "open", "extbench"), join(pleo, "agents", "ext", "door-bench")].map((r) => normalize(r) + sep);
  return roots.some((r) => n.toLowerCase().startsWith(r.toLowerCase())) && /\.(png|jpe?g|webp)$/i.test(n) && !n.includes("..");
}
export function readBench(pleo: string) {
  const file = join(pleo, "handovers", "open", "extbench", "results.json");
  const raw = json(file) as Record<string, unknown> | unknown[] | null;
  if (!raw) return { ok: true as const, rows: [] as BenchRow[], task: "", round: "extbench-1", at: null as number | null };
  const r = (Array.isArray(raw) ? { runs: raw } : raw) as Record<string, unknown>;
  const list: Record<string, unknown>[] = Array.isArray(r.runs) ? (r.runs as Record<string, unknown>[]) : Array.isArray(r.results) ? (r.results as Record<string, unknown>[])
    : r.agents && typeof r.agents === "object" ? Object.entries(r.agents as Record<string, Record<string, unknown>>).map(([agent, v]) => ({ agent, ...v })) : [];
  const rows = list.filter((x) => x && typeof x === "object").map((x) => {
    const agent = String(x.agent ?? x.name ?? "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24) || "?";
    const secs = num(x.seconds) ?? num(x.timeS) ?? (num(x.ms) !== null ? num(x.ms)! / 1000 : null) ?? (num(x.timeMs) !== null ? num(x.timeMs)! / 1000 : null);
    const pics = [x.frames, x.pictures, x.takes].flatMap((v) => (Array.isArray(v) ? v : [])).concat([x.lastFrame, x.picture, x.frame]).map((p) => relPic(pleo, typeof p === "object" && p ? (p as { path?: unknown }).path : p)).filter((p): p is string => !!p);
    return {
      agent, name: KNOWN[agent]?.name ?? (agent === "claude" ? "Claude" : agent), model: clean(x.model, 80),
      seconds: secs, costUSD: num(x.costUSD) ?? num(x.cost), steps: num(x.steps), faces: num(x.faces),
      errors: num(x.errors) ?? (Array.isArray(x.errors) ? x.errors.length : null), error: clean(typeof x.error === "string" ? x.error : "", 200),
      pictures: [...new Set(pics)].slice(-6),
    };
  });
  return { ok: true as const, rows, task: clean(typeof r.task === "string" ? basename(r.task.replace(/\\/g, "/")) : "", 120), round: typeof r.round === "string" && /^[\w-]{1,40}$/.test(r.round) ? r.round : "extbench-1", at: mtime(file) };
}

/* ---------- J's writes ---------- */
type Done = { ok: true; [k: string]: unknown } | { ok: false; status: number; error: string };
const isoNow = (now: Date) => now.toISOString();

/** 🖼 PROMPTPICS3: the most pictures one line or task carries, and each one's size (base64 characters). */
export const PICS_MAX = 8;
export const PIC_DATA_MAX = 2_000_000;
/** Ext's own body cap: eight pictures and the words. */
export const EXT_MAX_BODY = 18 << 20;
const PIC_EXT: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };
/** J's pasted pictures, checked: the list (empty with none), or what is wrong. */
export function picturesOf(v: unknown): { ext: string; data: Buffer }[] | string {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) return "pictures is a list";
  if (v.length > PICS_MAX) return `at most ${PICS_MAX} pictures`;
  const out: { ext: string; data: Buffer }[] = [];
  for (const p of v as { mime?: unknown; data?: unknown }[]) {
    const ext = p && typeof p.mime === "string" ? PIC_EXT[p.mime] : undefined;
    if (!ext || typeof p.data !== "string" || p.data.length > PIC_DATA_MAX || !/^[A-Za-z0-9+/]+=*$/.test(p.data)) return "a picture is {mime: png, jpeg or webp, data: base64}, up to 1.5 MB";
    out.push({ ext, data: Buffer.from(p.data, "base64") });
  }
  return out;
}
/** Saved under agents/ext/<agent>/pics/; their paths from the Pleo folder, with forward slashes. */
function savePictures(pleo: string, agent: string, pics: { ext: string; data: Buffer }[], now: Date, kind: string): string[] {
  if (!pics.length) return [];
  const dir = join(pleo, "agents", "ext", agent, "pics");
  mkdirSync(dir, { recursive: true });
  const stamp = isoNow(now).replace(/[:.]/g, "-");
  return pics.map((p, i) => { const name = `${stamp}-${kind}-${i + 1}.${p.ext}`; writeFileSync(join(dir, name), p.data); return `agents/ext/${agent}/pics/${name}`; });
}
/** The Builder's `[pic N]` marks read as `[picture n]`, numbered in order, as the terminal line's press does. */
export function namePics(text: string): string {
  const seen = new Map<string, number>();
  return text.replace(/\[pic (\d+)\]/g, (_m, n: string) => { if (!seen.has(n)) seen.set(n, seen.size + 1); return `[picture ${seen.get(n)}]`; });
}

export function sayTo(pleo: string, agent: string, body: unknown, now = new Date()): Done {
  const t = (body as { text?: unknown })?.text;
  const pics = picturesOf((body as { pictures?: unknown })?.pictures);
  if (typeof pics === "string") return { ok: false, status: 400, error: pics };
  if (typeof t !== "string" || (!t.trim() && !pics.length)) return { ok: false, status: 400, error: "it is {text}" };
  const text = namePics(t.replace(/[\r\n]+/g, " ").trim()).slice(0, SAY_MAX) || "(a picture)";
  if (hasKey(text)) return { ok: false, status: 400, error: "that looks like a key: keys stay in your environment, never in a chat line" };
  const from = (body as { from?: unknown }).from === "coordinator" ? "coordinator" : "J";
  const pictures = savePictures(pleo, agent, pics, now, "say");
  const line = { at: isoNow(now), from, text, ...(pictures.length ? { pictures } : {}) };
  const dir = join(pleo, "agents", "ext", agent);
  mkdirSync(dir, { recursive: true });
  appendFileSync(join(dir, "inbox.jsonl"), JSON.stringify(line) + "\n");
  return { ok: true, line };
}

export type Spawner = (script: string, args: string[], cwd: string, env?: NodeJS.ProcessEnv) => number | null;
const realSpawn: Spawner = (script, args, cwd, env) => {
  const p = spawn(process.execPath, [script, ...args], { cwd, detached: true, stdio: "ignore", windowsHide: true, env: env ?? process.env });
  p.unref();
  return p.pid ?? null;
};

export function startTask(pleo: string, agent: string, body: unknown, now = new Date(), run: Spawner = realSpawn, env?: NodeJS.ProcessEnv): Done {
  const b = (body ?? {}) as { brief?: unknown; briefName?: unknown; capUSD?: unknown; steps?: unknown; pictures?: unknown };
  const pics = picturesOf(b.pictures);
  if (typeof pics === "string") return { ok: false, status: 400, error: pics };
  const dir = join(pleo, "agents", "ext", agent);
  const st = (json(join(dir, "status.json")) ?? {}) as { state?: unknown };
  if (st.state === "working") return { ok: false, status: 409, error: "it is working on a task: Stop it first" };
  let brief = typeof b.brief === "string" ? b.brief.trim() : "";
  if (!brief && typeof b.briefName === "string") { const f = briefFile(pleo, b.briefName); if (!f) return { ok: false, status: 404, error: "no such brief" }; brief = readFileSync(f, "utf8"); }
  if (!brief) return { ok: false, status: 400, error: "pick a brief or type one" };
  if (brief.length > BRIEF_MAX) return { ok: false, status: 400, error: "that brief is too long" };
  if (hasKey(brief)) return { ok: false, status: 400, error: "that looks like a key: keys stay in your environment" };
  const set = readSettings(dir);
  const cap = num(b.capUSD, 0.01, 50) ?? set.capUSD ?? 2, steps = Math.round(num(b.steps, 1, 500) ?? set.steps ?? 40);
  const stamp = isoNow(now).replace(/[:.]/g, "-");
  const name = typeof b.briefName === "string" ? b.briefName.replace(/\.md$/, "").replace(/[^\w-]/g, "-").slice(0, 40) : "typed";
  const file = join(dir, "tasks", `${stamp}-${name}.md`);
  const pictures = savePictures(pleo, agent, pics, now, "task");
  writeAtomic(file, `capUSD: ${cap}\nsteps: ${steps}\n${pictures.length ? `pictures: ${pictures.join(", ")}\n` : ""}\n${namePics(brief.replace(/\r\n/g, "\n"))}\n`);
  try { const stop = join(dir, "stop.json"); if (existsSync(stop)) renameSync(stop, `${stop}.old`); } catch { /* the runner clears it too */ }
  const script = join(pleo, "agents", "ext-agent.mjs");
  if (!existsSync(script)) return { ok: true, task: basename(file), started: false, says: "Saved the task. The runner is not on this PC yet, so it waits." };
  const pid = run(script, [agent, file], pleo, env);
  return { ok: true, task: basename(file), started: pid !== null, pid };
}

export function stopTask(pleo: string, agent: string, now = new Date()): Done {
  writeAtomic(join(pleo, "agents", "ext", agent, "stop.json"), JSON.stringify({ at: isoNow(now), from: "J" }) + "\n");
  return { ok: true, stopping: true };
}

export function saveSettings(pleo: string, agent: string, body: unknown): Done {
  const b = (body ?? {}) as Record<string, unknown>;
  const words = Object.values(b).filter((v) => typeof v === "string").join(" ");
  if (hasKey(words)) return { ok: false, status: 400, error: "that looks like a key: keys stay in your environment, only \"key set / not set\" shows here" };
  if (b.model !== undefined && (typeof b.model !== "string" || !/^[\w.:/@-]{0,80}$/.test(b.model))) return { ok: false, status: 400, error: "a model id is letters, digits and . : / - _" };
  if (b.region !== undefined && (typeof b.region !== "string" || !/^([a-z]{2}(-[a-z]+)+-\d|)$/.test(b.region))) return { ok: false, status: 400, error: "a region looks like us-east-2" };
  if (b.systemPrompt !== undefined && (typeof b.systemPrompt !== "string" || b.systemPrompt.length > 4000)) return { ok: false, status: 400, error: "the system prompt is words, up to 4000" };
  const dir = join(pleo, "agents", "ext", agent);
  const was = (json(join(dir, "settings.json")) ?? {}) as Record<string, unknown>;
  const next = { ...was,
    ...(b.model !== undefined ? { model: b.model } : {}), ...(b.region !== undefined ? { region: b.region } : {}),
    ...(b.capUSD !== undefined ? { capUSD: num(b.capUSD, 0.01, 50) } : {}), ...(b.steps !== undefined ? { steps: num(b.steps, 1, 500) } : {}),
    ...(b.systemPrompt !== undefined ? { systemPrompt: b.systemPrompt } : {}), savedAt: new Date().toISOString() };
  writeAtomic(join(dir, "settings.json"), JSON.stringify(next, null, 2) + "\n");
  return { ok: true, settings: readSettings(dir) };
}

/* ---------- the doors ---------- */
export type ExtCtx = {
  who: string; builder: string; method: string; path: string; url: URL; lanesFile: string | null;
  send: (res: ServerResponse, status: number, body: unknown, extra?: Record<string, string>) => void;
  body: (req: IncomingMessage, max?: number) => Promise<unknown>;
  spawn?: Spawner; env?: NodeJS.ProcessEnv; home?: string;
  /** 🔌 GEMINIDOOR: a test's key store and Google stand-in. */
  door?: Partial<DoorDeps>;
  /** 🍌 NANOLINK: a test's stand-in for Gemini's page. */
  nano?: NanoDeps;
};
/** The door's key store and Google, real unless a test hands its own. */
export const doorDeps = (c: Pick<ExtCtx, "door" | "env">): DoorDeps => ({ store: c.door?.store ?? (c.env ? NO_STORE : windowsKeyStore()), fetch: c.door?.fetch, apiBase: c.door?.apiBase, env: c.env ?? c.door?.env });
/** A test that hands its own environment never reads J's real Credential Manager. */
const NO_STORE: DoorDeps["store"] = { read: async () => null, write: async () => false, clear: async () => false };

export async function handleExt(req: IncomingMessage, res: ServerResponse, c: ExtCtx): Promise<void> {
  const cors: Record<string, string> = c.who === "builder" ? { "access-control-allow-origin": c.builder, vary: "Origin" } : {};
  if (!c.lanesFile) return c.send(res, 404, { ok: false, error: "this helper has no Pleo folder" }, cors);
  const pleo = pleoFor(c.lanesFile);
  const parts = c.path.split("/").filter(Boolean); // ["ext", agent?, door?]
  const agent = parts[1] && AGENT_RE.test(parts[1]) ? parts[1] : null;
  const picture = (file: string | null) => {
    try {
      if (!file || !existsSync(file)) return c.send(res, 404, { ok: false, error: "no picture yet" }, cors);
      const s = statSync(file);
      if (!s.isFile() || s.size > PICTURE_MAX) return c.send(res, 404, { ok: false, error: "no picture" }, cors);
      const type = /\.jpe?g$/i.test(file) ? "image/jpeg" : /\.webp$/i.test(file) ? "image/webp" : "image/png";
      res.writeHead(200, { "content-type": type, "content-length": String(s.size), "cache-control": "no-store", "x-content-type-options": "nosniff", "cross-origin-resource-policy": "cross-origin", ...cors });
      return void createReadStream(file).on("error", () => res.destroy()).pipe(res);
    } catch { return c.send(res, 404, { ok: false, error: "no picture" }, cors); }
  };
  // pictures: an <img> sends no Origin
  if (c.method === "GET" && agent && parts[2] === "frame.png" && parts.length === 3) return picture(join(pleo, "agents", "running", "render", agent, "latest.png"));
  if (c.method === "GET" && c.path === "/ext/pic") {
    const p = c.url.searchParams.get("p") ?? "";
    const abs = normalize(join(pleo, p));
    return picture(p && !p.includes("..") && picAllowed(pleo, abs) ? abs : null);
  }
  if (c.method === "GET" && c.path === "/ext/nano/pic") { // 🍌 NANOLINK: a picture Gemini made, or one J sent it
    const p = c.url.searchParams.get("p") ?? "";
    const abs = normalize(join(pleo, p));
    return picture(p && !p.includes("..") && nanoPicAllowed(pleo, abs) ? abs : null);
  }
  const heldAt = (): ReturnType<typeof heldFile> => heldFile(pleo, c.url.searchParams.get("id") ?? "", Number(c.url.searchParams.get("n") ?? -1));
  if (c.method === "GET" && c.path === "/ext/nano/held/pic") { const f = heldAt(); return picture(f?.kind === "picture" ? f.abs : null); } // 🧳 GEMPACK: a picture a waiting prompt would send
  if (c.who !== "builder") return c.send(res, 403, { ok: false, error: "the Builder only" });
  if (c.method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600" }); return void res.end(); }
  const deps = doorDeps(c);
  await loadKey(deps.store, deps.env);
  if (parts[1] === "door" && parts[2] === "bench" && parts.length === 3) { // 🔌 GEMINIDOOR bench: our jobs rerun through Gemini (geminiBench.ts)
    if (c.method === "GET") return c.send(res, 200, { ok: true, ...benchState(pleo) }, cors);
    if (c.method !== "POST") return c.send(res, 404, { ok: false, error: "no such door" }, cors);
    let b: unknown = {};
    try { b = await c.body(req, 1 << 20); } catch (e) { return c.send(res, 400, { ok: false, error: String((e as Error).message) }, cors); }
    const start: StartRunner = (agent, brief, model) => {
      if (model) { const dir = join(pleo, "agents", "ext", agent); const was = (json(join(dir, "settings.json")) ?? {}) as Record<string, unknown>; writeAtomic(join(dir, "settings.json"), JSON.stringify({ ...was, model, savedAt: new Date().toISOString() }, null, 2) + "\n"); }
      const key = agent === "gemini" ? keyNow(deps.env) : null;
      const r = startTask(pleo, agent, { brief, capUSD: PRICE.modellingCap, steps: 30 }, new Date(), c.spawn, key ? { ...process.env, GEMINI_API_KEY: key } : undefined);
      return r.ok ? { ok: true, task: String(r.task) } : { ok: false, error: r.error };
    };
    const r = await runBench(pleo, b, deps, start);
    return c.send(res, r.status, r.body, cors);
  }
  if (parts[1] === "nano") { // 🍌 NANOLINK: Nano Banana on J's own Gemini plan, through his Brave (nanolink.ts)
    const nd = c.nano ?? {};
    try {
      if (c.method === "GET" && parts.length === 2) return c.send(res, 200, await nanoState(pleo, nd, c.url.searchParams.has("check")), cors);
      /* ♊ GEMREVIEW2: the coordinator's Lead switch (Claude / Gemini), J's press in the Builder's settings. */
      if (parts[2] === "lead" && parts.length === 3) {
        const env = nd.env ?? process.env;
        if (c.method === "POST") {
          const b = ((await c.body(req)) ?? {}) as { lead?: unknown };
          if (!LEADS.includes(b.lead as Lead)) return c.send(res, 400, { ok: false, error: "lead is claude, gemini or auto" }, cors);
          setNanoLead(pleo, b.lead as Lead);
        } else if (c.method !== "GET") return c.send(res, 404, { ok: false, error: "no such door" }, cors);
        return c.send(res, 200, { ok: true, lead: nanoLead(pleo, env), fromEnv: leadFromEnv(env) !== null }, cors);
      }
      /* 🧳 GEMPACK: what chats prepared. J reads it, then Send or Not now. */
      if (c.method === "GET" && c.path === "/ext/nano/held/text") { const f = heldAt(); return f?.kind === "text" ? c.send(res, 200, { ok: true, text: readFileSync(f.abs, "utf8") }, cors) : c.send(res, 404, { ok: false, error: "no such file in a waiting prompt" }, cors); }
      if (c.method === "POST" && (parts[2] === "send" || parts[2] === "no") && parts.length === 3) {
        const b = ((await c.body(req)) ?? {}) as Record<string, unknown>;
        const r = parts[2] === "send" ? sendHeld(pleo, b, nd, deps) : dropHeld(pleo, b);
        return c.send(res, r.ok ? 200 : r.status, r, cors);
      }
      /* ♊ GEMREVIEW: a drawing's code as text (the Builder cleans and draws it, never runs it); J's presses on an answer. */
      if (c.method === "GET" && c.path === "/ext/nano/code") {
        const p = c.url.searchParams.get("p") ?? "", abs = normalize(join(pleo, p));
        if (!p || p.includes("..") || !nanoCodeAllowed(pleo, abs) || !existsSync(abs)) return c.send(res, 404, { ok: false, error: "no such drawing" }, cors);
        return c.send(res, 200, { ok: true, lang: /\.svg$/i.test(abs) ? "svg" : "html", code: readFileSync(abs, "utf8") }, cors);
      }
      if (c.method === "GET" && c.path === "/ext/nano/fixes") return c.send(res, 200, { ok: true, fixes: readFixes(pleo) }, cors);
      if (c.method === "POST" && ["to-claude", "fixes", "tick", "refresh", "fixes-to-claude", "review"].includes(parts[2] ?? "") && parts.length === 3) {
        const b = ((await c.body(req)) ?? {}) as Record<string, unknown>;
        const r = parts[2] === "to-claude" ? toClaude(pleo, b) : parts[2] === "fixes" ? queueFixes(pleo, b) : parts[2] === "tick" ? tickFix(pleo, b) : parts[2] === "fixes-to-claude" ? fixesToClaude(pleo) : parts[2] === "review" ? await reviewBranch(pleo, b) : await refreshHeld(pleo, b);
        return c.send(res, r.ok ? 200 : r.status, r, cors);
      }
      /* ♊ NEONLEAD: Neon, J's Gemini coordinator: its row (on/off, last round, what went to which chat, Stop), Run now, Send all, his scores. */
      if (parts[2] === "neon") {
        if (c.method === "GET" && parts.length === 3) return c.send(res, 200, neonView(pleo), cors);
        if (c.method === "GET" && parts[3] === "inbox" && parts.length === 4) return c.send(res, 200, antigravityInbox(pleo), cors);
        if (c.method === "GET" && parts[3] === "log" && parts.length === 4) {
          const what = c.url.searchParams.get("what") === "answer" ? "answer" : "prompt", text = neonLog(pleo, c.url.searchParams.get("id") ?? "", what);
          return text === null ? c.send(res, 404, { ok: false, error: "no such round" }, cors) : c.send(res, 200, { ok: true, text }, cors);
        }
        if (c.method !== "POST") return c.send(res, 404, { ok: false, error: "no such door" }, cors);
        const b = ((await c.body(req)) ?? {}) as Record<string, unknown>;
        if (parts.length === 3) { // settings: on, dailyCap, a new chat
          const ch: Parameters<typeof saveNeonSettings>[1] = {};
          if (typeof b.on === "boolean") { ch.on = b.on; if (b.on) ch.stopped = false; }
          if (b.dailyCap !== undefined) ch.dailyCap = Number(b.dailyCap);
          if (b.newChat === true) { ch.chatUrl = ""; ch.roundsInChat = 0; }
          if (typeof b.chatUrl === "string") { const u = chatLink(b.chatUrl, nd.url ?? GEMINI_URL); if (!u) return c.send(res, 400, { ok: false, error: "that is not one of Gemini's chat links" }, cors); ch.chatUrl = u; ch.roundsInChat = 0; }
          if (b.bridge === "antigravity" || b.bridge === "browser") ch.bridge = b.bridge;
          saveNeonSettings(pleo, ch);
          return c.send(res, 200, neonView(pleo), cors);
        }
        if (parts[3] === "stop" && parts.length === 4) { saveNeonSettings(pleo, { on: false, stopped: true }); return c.send(res, 200, { ...neonView(pleo), says: "Neon is stopped: no round starts until you turn it on. A round already in Gemini finishes, but nothing new goes." }, cors); }
        if (parts[3] === "round" && parts.length === 4) {
          if (neonSettings(pleo).stopped) saveNeonSettings(pleo, { stopped: false });
          void runRound(pleo, { nano: nd, why: "J" }).catch(() => undefined);
          return c.send(res, 200, { ...neonView(pleo), says: "Neon is reading your new notes: its round shows here when it answers." }, cors);
        }
        if (parts[3] === "send-all" && parts.length === 4) {
          const r = sendAllHeld(pleo, nd, neonSettings(pleo).chatUrl || undefined);
          return c.send(res, r.ok ? 200 : r.status, r, cors);
        }
        if (parts[3] === "rate" && parts.length === 4) { const r = rate(pleo, b); return c.send(res, r.ok ? 200 : 400, r, cors); }
        if (parts[3] === "reply" && parts.length === 4) {
          const r = submitAntigravityReply(pleo, String(b.id ?? ""), String(b.text ?? ""));
          return c.send(res, r.ok ? 200 : 400, r, cors);
        }
        if (parts[3] === "wake" && parts.length === 4) {
          const now = new Date().toISOString();
          const id = `wake-${now.replace(/[-:T]/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 6)}`;
          const inboxPath = join(pleo, "agents", "neon", "inbox.json");
          let box: { updated?: string; items?: Record<string, unknown>[] } = { items: [] };
          try { box = JSON.parse(readFileSync(inboxPath, "utf8").replace(/^\uFEFF/, "")) as typeof box; } catch {}
          const msg = {
            id,
            at: now,
            from: typeof b.by === "string" && b.by.trim() ? b.by.trim().slice(0, 80) : "J (Builder wake)",
            text: typeof b.note === "string" && b.note.trim() ? b.note.trim().slice(0, 4000) : "Wake up: pick up new Builder notes and prompt Claude chats",
            state: "waiting",
            wake: true,
          };
          mkdirSync(join(pleo, "agents", "neon"), { recursive: true });
          const next = { updated: now, items: [...(Array.isArray(box.items) ? box.items : []).slice(-100), msg] };
          const tmp = `${inboxPath}.${process.pid}.tmp`;
          writeFileSync(tmp, JSON.stringify(next, null, 2) + "\n");
          renameSync(tmp, inboxPath);
          return c.send(res, 200, { ok: true, id, says: "Wake queued for Antigravity Neon." }, cors);
        }
        return c.send(res, 404, { ok: false, error: "no such door" }, cors);
      }
      if (c.method === "POST" && parts[2] === "open" && parts.length === 3) { const b = ((await c.body(req)) ?? {}) as { show?: unknown }; return c.send(res, 200, await nanoOpen(pleo, nd, b.show !== false), cors); }
      if (c.method === "POST" && parts[2] === "window" && parts.length === 3) { const r = await nanoWindow(pleo, ((await c.body(req)) ?? {}) as Record<string, unknown>); return c.send(res, r.ok ? 200 : 400, r, cors); }
      if (c.method === "POST" && parts[2] === "make" && parts.length === 3) {
        const b = ((await c.body(req, 80 << 20)) ?? {}) as { prompt?: unknown; pictures?: unknown; fresh?: unknown; chatUrl?: unknown };
        const prompt = typeof b.prompt === "string" ? b.prompt.trim().slice(0, NANO_PROMPT_MAX) : "";
        if (!prompt) return c.send(res, 400, { ok: false, error: "type what to make" }, cors);
        if (hasKey(prompt)) return c.send(res, 400, { ok: false, error: "that looks like a key: keys never go to Gemini" }, cors);
        /* 🤖 GEMINIMAKE: a chat J picked, by its Gemini link. */
        const into = b.chatUrl === undefined || b.chatUrl === null || b.chatUrl === "" ? undefined : chatLink(b.chatUrl, nd.url ?? GEMINI_URL);
        if (into === null) return c.send(res, 400, { ok: false, error: "that chat link is not one of Gemini's chats" }, cors);
        const id = `${new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 6)}`;
        const pics = savePasted(pleo, id, b.pictures);
        const { run } = queueNano(pleo, { id, prompt, pictures: pics, fresh: b.fresh !== false, from: "J", chatUrl: into }, nd);
        return c.send(res, 200, { ok: true, id: run.id, says: "Sent to Gemini." }, cors);
      }
    } catch (e) { return c.send(res, 200, { ok: false, error: String((e as Error).message ?? e).split("\n")[0] }, cors); }
    return c.send(res, 404, { ok: false, error: "no such door" }, cors);
  }
  if (parts[1] === "door") { // 🔌 GEMINIDOOR: the key, the model list, turning models on, compare (gemini.ts)
    let b: unknown = {};
    if (c.method === "POST") { try { b = await c.body(req, 1 << 20); } catch (e) { return c.send(res, 400, { ok: false, error: String((e as Error).message) }, cors); } }
    const r = await handleDoor(pleo, c.method, parts, b, deps);
    return c.send(res, r.status, r.body, cors);
  }
  if (c.method === "GET" && c.path === "/ext") return c.send(res, 200, readExt(pleo, c.env, c.home), cors);
  if (c.method === "GET" && c.path === "/ext/bench") return c.send(res, 200, readBench(pleo), cors);
  if (c.method === "POST" && agent && parts.length === 3) {
    let b: unknown = {};
    try { b = await c.body(req, EXT_MAX_BODY); } catch (e) { return c.send(res, 400, { ok: false, error: String((e as Error).message) }, cors); }
    const door = parts[2];
    const own = doorAgent(pleo, agent);
    if (own && (door === "say" || door === "start")) { // 🔌 GEMINIDOOR: the Helper answers a door model itself, no runner
      const said = door === "say" ? sayTo(pleo, agent, b) : null;
      if (said && !said.ok) return c.send(res, said.status, said, cors);
      const bb = (b ?? {}) as { text?: unknown; brief?: unknown; briefName?: unknown };
      const prompt = door === "say" ? String((said as unknown as { line: { text: string } }).line.text) : typeof bb.brief === "string" ? bb.brief.trim() : (() => { const f = typeof bb.briefName === "string" ? briefFile(pleo, bb.briefName) : null; return f ? readFileSync(f, "utf8") : ""; })();
      if (!prompt) return c.send(res, 400, { ok: false, error: "pick a brief or type one" }, cors);
      if (hasKey(prompt)) return c.send(res, 400, { ok: false, error: "that looks like a key: keys stay in the door" }, cors);
      void runJob(pleo, agent, prompt.slice(0, 30_000), "J", deps).catch(() => null);
      return c.send(res, 200, { ok: true, answering: true, says: `${own.name} is answering.` }, cors);
    }
    const key = agent === "gemini" ? keyNow(deps.env) : null; // the Blender runner gets the door's key without a restart
    const r: Done = door === "say" ? sayTo(pleo, agent, b) : door === "start" ? startTask(pleo, agent, b, new Date(), c.spawn, key ? { ...process.env, GEMINI_API_KEY: key } : undefined) : door === "stop" ? stopTask(pleo, agent) : door === "settings" ? saveSettings(pleo, agent, b) : { ok: false, status: 404, error: "no such door" };
    return c.send(res, r.ok ? 200 : r.status, r, cors);
  }
  return c.send(res, 404, { ok: false, error: "no such door" }, cors);
}
