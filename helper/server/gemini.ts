/**
 * 🔌 GEMINIDOOR (J, 9 Dec: "i got google ai studio and access to neon can i use code to import it give me an apparatus
 * within the builder to import my agents or the helper"): the door that plugs J's Google AI Studio models into Polio.
 *
 *   The key: J types it once in the Builder's door; the Helper keeps it in Windows Credential Manager (a generic
 *   credential `PolioHelper:gemini`) and in its own memory, and uses it at once (no restart). Never in the browser, a
 *   file, a log, git or an answer: the Builder only ever learns "key set / not set" and where it came from.
 *   The models: read from Google's model list with that key, so whatever the key can use shows (Neon, Hydrogen, …),
 *   with the limits the API gives (input and output tokens; Google's list carries no prices).
 *   Agents: a model J turns on becomes an outside model like Ergo and Gemini: agents/ext/<agent>/status.json, log.jsonl,
 *   inbox.jsonl, so 🛰 EXTPANEL's chip and panel show it. Its line in the panel is a chat with it (the Helper answers,
 *   no runner needed). A chat hands it a job as a file: agents/ext/<agent>/jobs/<id>.json {prompt, from?}; the Helper
 *   writes <id>.answer.json {ok, text, …} beside it within a few seconds.
 *   Compare: one prompt to two to four models at once, the answers side by side (AI Studio's Playground, in the Builder).
 *
 * Files: agents/ext/door.json {on: [{agent, model, name, colour, inputTokenLimit, outputTokenLimit}]}, plus the agents'
 * own files above, all under the Pleo folder (dirname of handovers/).
 */
import { execFile } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const KEY_TARGET = "PolioHelper:gemini";
export const API_BASE = "https://generativelanguage.googleapis.com";
/** Names the door never gives an agent: the runner's own and the route's. */
const TAKEN = new Set(["ergo", "gemini", "claude", "mock", "door", "bench", "pic", "nano"]);
const DOOR_COLOURS = ["#22d3ee", "#a78bfa", "#f472b6", "#34d399", "#fbbf24", "#60a5fa"];
export const PROMPT_MAX = 30_000;
const ANSWER_MAX = 60_000;
const HISTORY = 12;

/* ---------- the key ---------- */
export type KeyStore = { read: () => Promise<string | null>; write: (key: string) => Promise<boolean>; clear: () => Promise<boolean> };

const CRED_SIG = `
$sig = @'
[DllImport("advapi32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
public static extern bool CredRead(string target, int type, int flags, out IntPtr cred);
[DllImport("advapi32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
public static extern bool CredWrite(ref CREDENTIAL cred, int flags);
[DllImport("advapi32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
public static extern bool CredDelete(string target, int type, int flags);
[DllImport("advapi32.dll")] public static extern void CredFree(IntPtr cred);
[StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
public struct CREDENTIAL { public int Flags; public int Type; public string TargetName; public string Comment;
  public long LastWritten; public int CredentialBlobSize; public IntPtr CredentialBlob; public int Persist;
  public int AttributeCount; public IntPtr Attributes; public string TargetAlias; public string UserName; }
'@
Add-Type -MemberDefinition $sig -Name GCred -Namespace PolioHelper | Out-Null
$t = [PolioHelper.GCred]
$target = $env:POLIO_CRED_TARGET
`;
/** The secret comes in on stdin, never on the command line or in the environment. */
const CRED_WRITE = `${CRED_SIG}
$s = [Console]::In.ReadToEnd().Trim()
$bytes = [Text.Encoding]::Unicode.GetBytes($s)
$c = New-Object 'PolioHelper.GCred+CREDENTIAL'
$c.Type = 1; $c.TargetName = $target; $c.Persist = 2; $c.UserName = 'Polio Helper'
$c.CredentialBlobSize = $bytes.Length
$c.CredentialBlob = [Runtime.InteropServices.Marshal]::AllocHGlobal($bytes.Length)
[Runtime.InteropServices.Marshal]::Copy($bytes, 0, $c.CredentialBlob, $bytes.Length)
$ok = $t::CredWrite([ref]$c, 0)
[Runtime.InteropServices.Marshal]::FreeHGlobal($c.CredentialBlob)
if ($ok) { [Console]::Out.Write('ok') }`;
const CRED_READ = `${CRED_SIG}
$p = [IntPtr]::Zero
if ($t::CredRead($target, 1, 0, [ref]$p)) {
  $c = [Runtime.InteropServices.Marshal]::PtrToStructure($p, [type]'PolioHelper.GCred+CREDENTIAL')
  [Console]::Out.Write([Runtime.InteropServices.Marshal]::PtrToStringUni($c.CredentialBlob, $c.CredentialBlobSize / 2))
  $t::CredFree($p)
}`;
const CRED_DELETE = `${CRED_SIG}
if ($t::CredDelete($target, 1, 0)) { [Console]::Out.Write('ok') }`;

const ps = (script: string, target: string, stdin = ""): Promise<string | null> => new Promise((done) => {
  const p = execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script],
    { env: { ...process.env, POLIO_CRED_TARGET: target }, windowsHide: true, timeout: 20000 },
    (err, out) => done(err ? null : String(out)));
  p.stdin?.end(stdin);
});
/** Windows Credential Manager; off Windows nothing is kept (the env key still works). */
export const windowsKeyStore = (target = KEY_TARGET): KeyStore => ({
  read: async () => (process.platform !== "win32" ? null : ((await ps(CRED_READ, target))?.trim() || null)),
  write: async (key) => (process.platform !== "win32" ? false : (await ps(CRED_WRITE, target, key)) === "ok"),
  clear: async () => (process.platform !== "win32" ? false : (await ps(CRED_DELETE, target)) === "ok"),
});

/** The key in the Helper's memory: from the store (J's door) or the Helper's environment. */
let held: { key: string; from: "store" | "env" } | null = null;
let loaded = false;
export const envKey = (env: NodeJS.ProcessEnv = process.env) => env.GEMINI_API_KEY || env.GOOGLE_API_KEY || null;
/** Read the store once (at the Helper's start, or the door's first visit). */
export async function loadKey(store: KeyStore, env: NodeJS.ProcessEnv = process.env): Promise<void> {
  if (loaded) return;
  loaded = true;
  const k = await store.read().catch(() => null);
  if (k) held = { key: k, from: "store" };
  else if (envKey(env)) held = { key: envKey(env)!, from: "env" };
}
export const keyNow = (env: NodeJS.ProcessEnv = process.env): string | null => held?.key ?? envKey(env);
export const keyFrom = (env: NodeJS.ProcessEnv = process.env): "store" | "env" | null => (held ? held.from : envKey(env) ? "env" : null);
/** Tests: forget what the Helper held. */
export const resetDoor = () => { held = null; loaded = false; };
/** A key's shape: letters, digits, - and _, 20 to 200 long (AI Studio's start AIza). */
export const keyShaped = (k: unknown): k is string => typeof k === "string" && /^[A-Za-z0-9_-]{20,200}$/.test(k.trim());

/* ---------- Google's API ---------- */
export type Fetch = typeof fetch;
export type DoorDeps = { store: KeyStore; fetch?: Fetch; apiBase?: string; env?: NodeJS.ProcessEnv };
export type DoorModel = { model: string; name: string; description: string; inputTokenLimit: number | null; outputTokenLimit: number | null; methods: string[]; version: string };

const words = (status: number, body: string) =>
  /API_KEY_INVALID|API key not valid/i.test(body) ? "Google says this key is not valid"
    : status === 403 ? "Google refused this key for that (permission)"
      : status === 429 ? "out of quota for now (Google's rate or spend limit)"
        : status === 404 ? "Google has no such model for this key"
          : `Google answered ${status}`;
const lim = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown, max = 400) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").slice(0, max) : "");

/** Every model the key can use (paged), or what went wrong in plain words. */
export async function listModels(key: string, deps: Pick<DoorDeps, "fetch" | "apiBase"> = {}): Promise<{ ok: true; models: DoorModel[] } | { ok: false; error: string }> {
  const f = deps.fetch ?? fetch, base = deps.apiBase ?? API_BASE;
  const out: DoorModel[] = [];
  let page = "";
  try {
    for (let i = 0; i < 6; i++) {
      const r = await f(`${base}/v1beta/models?pageSize=1000${page ? `&pageToken=${encodeURIComponent(page)}` : ""}`, { headers: { "x-goog-api-key": key } });
      const text = await r.text();
      if (!r.ok) return { ok: false, error: words(r.status, text) };
      const j = JSON.parse(text) as { models?: Record<string, unknown>[]; nextPageToken?: string };
      for (const m of j.models ?? []) {
        const id = str(m.name, 120).replace(/^models\//, "");
        if (!id) continue;
        out.push({ model: id, name: str(m.displayName, 120) || id, description: str(m.description, 400), inputTokenLimit: lim(m.inputTokenLimit), outputTokenLimit: lim(m.outputTokenLimit),
          methods: Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods.filter((x): x is string => typeof x === "string").slice(0, 12) : [], version: str(m.version, 40) });
      }
      if (!j.nextPageToken) break;
      page = j.nextPageToken;
    }
  } catch (e) { return { ok: false, error: `could not reach Google (${str((e as Error).message, 120)})` }; }
  return { ok: true, models: out };
}

export type Answer = { ok: true; model: string; text: string; images: { mime: string; data: string }[]; tokensIn: number; tokensOut: number; ms: number } | { ok: false; model: string; error: string; ms: number };
export type Turn = { role: "user" | "model"; text: string };

/** One prompt (with the turns before it) to one model. */
export async function ask(key: string, model: string, prompt: string, deps: Pick<DoorDeps, "fetch" | "apiBase"> = {}, history: Turn[] = [], opts: { image?: boolean } = {}): Promise<Answer> {
  const f = deps.fetch ?? fetch, base = deps.apiBase ?? API_BASE, t0 = Date.now();
  if (!/^[\w.:@-]{1,120}$/.test(model)) return { ok: false, model, error: "a model id is letters, digits and . : - _", ms: 0 };
  const contents = [...history.slice(-HISTORY).map((t) => ({ role: t.role, parts: [{ text: t.text }] })), { role: "user", parts: [{ text: prompt }] }];
  try {
    const r = await f(`${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ contents, ...(opts.image ? { generationConfig: { responseModalities: ["TEXT", "IMAGE"] } } : {}) }) });
    const text = await r.text();
    if (!r.ok) return { ok: false, model, error: words(r.status, text), ms: Date.now() - t0 };
    const j = JSON.parse(text) as { candidates?: { content?: { parts?: Record<string, unknown>[] }; finishReason?: string }[]; usageMetadata?: Record<string, unknown>; promptFeedback?: { blockReason?: string } };
    const parts = j.candidates?.[0]?.content?.parts ?? [];
    const said = parts.filter((p) => typeof p.text === "string" && !p.thought).map((p) => p.text as string).join("").slice(0, ANSWER_MAX);
    const images = parts.map((p) => p.inlineData as { mimeType?: unknown; data?: unknown } | undefined)
      .filter((d): d is { mimeType: string; data: string } => !!d && typeof d.mimeType === "string" && /^image\//.test(d.mimeType) && typeof d.data === "string")
      .map((d) => ({ mime: d.mimeType, data: d.data })).slice(0, 4);
    if (!said && !images.length) return { ok: false, model, error: j.promptFeedback?.blockReason ? `Google blocked the prompt (${str(j.promptFeedback.blockReason, 40)})` : `no answer (${str(j.candidates?.[0]?.finishReason, 40) || "empty"})`, ms: Date.now() - t0 };
    const u = j.usageMetadata ?? {};
    return { ok: true, model, text: said, images, tokensIn: lim(u.promptTokenCount) ?? 0, tokensOut: (lim(u.candidatesTokenCount) ?? 0) + (lim(u.thoughtsTokenCount) ?? 0), ms: Date.now() - t0 };
  } catch (e) { return { ok: false, model, error: `could not reach Google (${str((e as Error).message, 120)})`, ms: Date.now() - t0 }; }
}

/* ---------- the agents J turned on ---------- */
export type DoorAgent = { agent: string; model: string; name: string; colour: string; inputTokenLimit: number | null; outputTokenLimit: number | null };
const readJson = (file: string): unknown => { try { return JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, "")); } catch { return null; } };
const writeAtomic = (file: string, body: string) => { mkdirSync(dirname(file), { recursive: true }); const tmp = `${file}.${process.pid}.tmp`; writeFileSync(tmp, body); renameSync(tmp, file); };
const doorFile = (pleo: string) => join(pleo, "agents", "ext", "door.json");
export function doorAgents(pleo: string): DoorAgent[] {
  const j = readJson(doorFile(pleo)) as { on?: unknown } | null;
  return Array.isArray(j?.on) ? (j!.on as DoorAgent[]).filter((a) => a && typeof a.agent === "string" && typeof a.model === "string" && /^[a-z][a-z0-9_-]{0,23}$/.test(a.agent)) : [];
}
export const doorAgent = (pleo: string, agent: string) => doorAgents(pleo).find((a) => a.agent === agent) ?? null;
/** gemini-4-neon → its agent name: lower case, 24 at most, never one the runner or the routes use. */
export function agentFor(model: string): string {
  let s = model.toLowerCase().replace(/^models\//, "").replace(/[^a-z0-9_-]+/g, "-").replace(/^[^a-z]+/, "").slice(0, 24).replace(/-+$/, "");
  if (!s || TAKEN.has(s)) s = `g-${s || "model"}`.slice(0, 24);
  return s;
}
const isoNow = () => new Date().toISOString();
type Status = Record<string, unknown>;
const statusOf = (pleo: string, agent: string) => (readJson(join(pleo, "agents", "ext", agent, "status.json")) ?? {}) as Status;
const writeStatus = (pleo: string, agent: string, s: Status) => writeAtomic(join(pleo, "agents", "ext", agent, "status.json"), JSON.stringify({ ...s, updatedAt: isoNow() }) + "\n");
const logLine = (pleo: string, agent: string, kind: "think" | "tool" | "msg" | "frame", text: string, step: number | null = null) => {
  const dir = join(pleo, "agents", "ext", agent); mkdirSync(dir, { recursive: true });
  appendFileSync(join(dir, "log.jsonl"), JSON.stringify({ at: isoNow(), kind, text, step }) + "\n");
};

/** Turn a model on (an agent with a chip and a panel) or off (its files stay; it just leaves the list). */
export function setOn(pleo: string, body: unknown): { ok: true; agent: string; on: boolean; agents: DoorAgent[] } | { ok: false; status: number; error: string } {
  const b = (body ?? {}) as { model?: unknown; on?: unknown; name?: unknown; inputTokenLimit?: unknown; outputTokenLimit?: unknown };
  if (typeof b.model !== "string" || !/^[\w.:@-]{1,120}$/.test(b.model.replace(/^models\//, ""))) return { ok: false, status: 400, error: "it is {model, on}" };
  const model = b.model.replace(/^models\//, "");
  const list = doorAgents(pleo);
  const had = list.find((a) => a.model === model);
  const agent = had?.agent ?? (() => { let n = agentFor(model), i = 2; while (list.some((a) => a.agent === n)) n = `${agentFor(model).slice(0, 21)}-${i++}`; return n; })();
  const on = b.on !== false;
  let next = list.filter((a) => a.model !== model);
  if (on) {
    const name = typeof b.name === "string" && b.name.trim() ? str(b.name.trim(), 40) : model;
    next = [...next, { agent, model, name, colour: had?.colour ?? DOOR_COLOURS[list.length % DOOR_COLOURS.length]!, inputTokenLimit: lim(b.inputTokenLimit), outputTokenLimit: lim(b.outputTokenLimit) }];
    const s = statusOf(pleo, agent);
    if (!s.state) {
      writeStatus(pleo, agent, { agent, model, state: "idle", task: null, step: 0, steps: 0, tokensIn: 0, tokensOut: 0, costUSD: 0, capUSD: null, startedAt: isoNow(), lastFrame: null, lastMessage: "Ready: say something, or a chat hands it a job.", blockedReason: null });
      logLine(pleo, agent, "msg", `start ${name} (${model}) from the Builder's model door`);
    }
  }
  writeAtomic(doorFile(pleo), JSON.stringify({ on: next }, null, 2) + "\n");
  return { ok: true, agent, on, agents: next };
}

/** The talk so far with an agent, for the next prompt's context. */
const chatFile = (pleo: string, agent: string) => join(pleo, "agents", "ext", agent, "chat.jsonl");
function history(pleo: string, agent: string): Turn[] {
  try {
    return readFileSync(chatFile(pleo, agent), "utf8").split(/\r?\n/).filter(Boolean).slice(-HISTORY * 2)
      .map((l) => { try { return JSON.parse(l) as Turn; } catch { return null; } }).filter((t): t is Turn => !!t && (t.role === "user" || t.role === "model") && typeof t.text === "string");
  } catch { return []; }
}

const busy = new Set<string>();
/** One job for one door agent: its status shows it working, the answer lands in its log (and pictures as its frame). */
export async function runJob(pleo: string, agent: string, prompt: string, from: string, deps: DoorDeps, opts: { keepChat?: boolean } = {}): Promise<Answer & { saved?: string[] }> {
  const a = doorAgent(pleo, agent);
  if (!a) return { ok: false, model: "", error: "that model is not turned on", ms: 0 };
  const key = keyNow(deps.env);
  const s = statusOf(pleo, agent);
  const step = (typeof s.step === "number" ? s.step : 0) + 1;
  if (!key) {
    writeStatus(pleo, agent, { ...s, agent, model: a.model, state: "blocked", blockedReason: "no Google AI Studio key yet: open ＋ Models and paste it" });
    return { ok: false, model: a.model, error: "no key yet", ms: 0 };
  }
  busy.add(agent);
  writeStatus(pleo, agent, { ...s, agent, model: a.model, state: "working", step, steps: 0, task: `job from ${from}`, lastMessage: prompt.slice(0, 120), blockedReason: null });
  if (from !== "J") logLine(pleo, agent, "msg", `${from}: ${prompt.slice(0, 1200)}`, step);
  const r = await ask(key, a.model, prompt, deps, opts.keepChat === false ? [] : history(pleo, agent));
  busy.delete(agent);
  const after = statusOf(pleo, agent);
  if (r.ok) {
    if (opts.keepChat !== false) {
      appendFileSync(chatFile(pleo, agent), JSON.stringify({ role: "user", text: prompt }) + "\n" + JSON.stringify({ role: "model", text: r.text.slice(0, 8000) }) + "\n");
    }
    if (r.text) logLine(pleo, agent, "msg", r.text.slice(0, 1200), step);
    const saved: string[] = [];
    r.images.forEach((im, i) => {
      const dir = join(pleo, "agents", "running", "render", agent); mkdirSync(dir, { recursive: true });
      const name = `step-${String(step).padStart(3, "0")}${i ? `-${i + 1}` : ""}.${/jpe?g/.test(im.mime) ? "jpg" : /webp/.test(im.mime) ? "webp" : "png"}`;
      const buf = Buffer.from(im.data, "base64");
      writeFileSync(join(dir, name), buf); writeFileSync(join(dir, "latest.png"), buf);
      logLine(pleo, agent, "frame", name, step);
      saved.push(`agents/running/render/${agent}/${name}`);
    });
    writeStatus(pleo, agent, { ...after, state: "idle", tokensIn: (Number(after.tokensIn) || 0) + r.tokensIn, tokensOut: (Number(after.tokensOut) || 0) + r.tokensOut, lastMessage: (r.text || "(a picture)").slice(0, 300), blockedReason: null });
    return { ...r, saved };
  } else {
    logLine(pleo, agent, "tool", `not answered: ${r.error}`, step);
    writeStatus(pleo, agent, { ...after, state: /key|quota/i.test(r.error) ? "blocked" : "idle", blockedReason: /key|quota/i.test(r.error) ? r.error : null, lastMessage: `not answered: ${r.error}` });
  }
  return r;
}

/** Chats' jobs: agents/ext/<agent>/jobs/<id>.json → <id>.answer.json. One at a time per agent; returns how many ran. */
export async function runJobFiles(pleo: string, deps: DoorDeps): Promise<number> {
  let n = 0;
  await loadKey(deps.store, deps.env);
  for (const a of doorAgents(pleo)) {
    if (busy.has(a.agent)) continue;
    const dir = join(pleo, "agents", "ext", a.agent, "jobs");
    let names: string[] = [];
    try { names = readdirSync(dir).filter((f) => /^[\w.-]{1,80}\.json$/.test(f) && !f.endsWith(".answer.json")).sort(); } catch { continue; }
    for (const f of names) {
      const id = f.replace(/\.json$/, ""), out = join(dir, `${id}.answer.json`);
      if (existsSync(out)) continue;
      const job = readJson(join(dir, f)) as { prompt?: unknown; from?: unknown; fresh?: unknown } | null;
      try { if (!job && Date.now() - statSync(join(dir, f)).mtimeMs < 5000) continue; } catch { continue; } // still being written
      const prompt = typeof job?.prompt === "string" ? job.prompt.slice(0, PROMPT_MAX) : "";
      const from = typeof job?.from === "string" && /^[\w -]{1,40}$/.test(job.from) ? job.from : "a chat";
      const r = prompt.trim() ? await runJob(pleo, a.agent, prompt, from, deps, { keepChat: job?.fresh !== true ? true : false }) : { ok: false as const, model: a.model, error: "a job is {prompt}", ms: 0 };
      const images = r.ok ? ((r as { saved?: string[] }).saved ?? []) : [];
      writeAtomic(out, JSON.stringify(r.ok ? { ok: true, at: isoNow(), agent: a.agent, model: r.model, text: r.text, pictures: images, tokensIn: r.tokensIn, tokensOut: r.tokensOut, ms: r.ms } : { ok: false, at: isoNow(), agent: a.agent, model: r.model, error: r.error }, null, 2) + "\n");
      n++;
    }
  }
  return n;
}

/** The Helper's watch for chats' job files: every few seconds while it runs. */
export function watchJobs(pleo: string, deps: DoorDeps, everyMs = 3000): () => void {
  let going = false;
  const t = setInterval(() => { if (going) return; going = true; void runJobFiles(pleo, deps).catch(() => 0).finally(() => { going = false; }); }, everyMs);
  t.unref();
  return () => clearInterval(t);
}

/* ---------- the doors (/ext/door/…, the Builder only; ext.ts sends them here) ---------- */
export type DoorDone = { status: number; body: Record<string, unknown> };
const fail = (status: number, error: string): DoorDone => ({ status, body: { ok: false, error } });

export async function handleDoor(pleo: string, method: string, parts: string[], b: unknown, deps: DoorDeps): Promise<DoorDone> {
  await loadKey(deps.store, deps.env);
  const door = parts.slice(2).join("/");
  const env = deps.env;
  const state = () => ({ keySet: !!keyNow(env), keyFrom: keyFrom(env), agents: doorAgents(pleo) });
  if (method === "GET" && door === "") return { status: 200, body: { ok: true, ...state() } };
  if (method === "GET" && door === "models") {
    const key = keyNow(env);
    if (!key) return { status: 200, body: { ok: false, error: "no key yet", ...state() } };
    const r = await listModels(key, deps);
    return { status: 200, body: { ...r, ...state() } };
  }
  if (method !== "POST") return fail(404, "no such door");
  const body = (b ?? {}) as Record<string, unknown>;
  if (door === "key") {
    const k = typeof body.key === "string" ? body.key.trim() : "";
    if (!keyShaped(k)) return fail(400, "that doesn't look like an AI Studio key (letters, digits, - and _)");
    const test = await listModels(k, deps);
    if (!test.ok) return { status: 200, body: { ok: true, saved: false, works: false, says: `Not saved: ${test.error}.`, ...state() } };
    const kept = await deps.store.write(k).catch(() => false);
    held = { key: k, from: "store" };
    return { status: 200, body: { ok: true, saved: kept, works: true, says: kept ? `Works: ${test.models.length} models. Kept in Windows Credential Manager.` : `Works: ${test.models.length} models. Held until the Helper restarts (Credential Manager refused it).`, count: test.models.length, ...state() } };
  }
  if (door === "test") {
    const key = keyNow(env);
    if (!key) return { status: 200, body: { ok: true, works: false, says: "No key yet: paste it above.", ...state() } };
    const r = await listModels(key, deps);
    return { status: 200, body: { ok: true, works: r.ok, says: r.ok ? `Works: ${r.models.length} models.` : `Doesn't work: ${r.error}.`, ...state() } };
  }
  if (door === "forget") {
    await deps.store.clear().catch(() => false);
    held = envKey(env) ? { key: envKey(env)!, from: "env" } : null;
    return { status: 200, body: { ok: true, says: held ? "Forgot the saved key; the Helper's environment still has one." : "Forgot the key.", ...state() } };
  }
  if (door === "on") { const r = setOn(pleo, body); return r.ok ? { status: 200, body: { ...r, ...state() } } : fail(r.status, r.error); }
  if (door === "compare" || door === "ask") {
    const key = keyNow(env);
    if (!key) return fail(400, "no key yet: paste it above");
    const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, PROMPT_MAX) : "";
    if (!prompt) return fail(400, "type a prompt");
    const models = (door === "ask" ? [body.model] : Array.isArray(body.models) ? body.models : []).filter((m): m is string => typeof m === "string").map((m) => m.replace(/^models\//, "")).slice(0, 4);
    if (!models.length || (door === "compare" && models.length < 2)) return fail(400, door === "ask" ? "pick a model" : "pick two models");
    const answers = await Promise.all(models.map((m) => ask(key, m, prompt, deps)));
    return { status: 200, body: { ok: true, prompt, answers } };
  }
  return fail(404, "no such door");
}
