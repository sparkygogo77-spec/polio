/**
 * 🔌 GEMINIDOOR bench (J, 9 Dec: "i will want to test it for a bunch of our uses, image gen blender modelling and
 * texturing of everything retried"): rerun our real jobs through one Gemini model, each beside what we used before,
 * with time and cost for both.
 *
 * The jobs, read from what chats already asked (nothing invented when real ones exist):
 *   texture / image   every picture ask in handovers/open/research/genq-*.json (🎨 TEXTUREPASS's fur, hide, ivory…);
 *                     a tileable/texture prompt is a texture job. Before = the model that ask named, at its listed price.
 *                     Gemini = generateContent with pictures on; the picture is saved and shown.
 *   modelling         each handovers/open/extbench/task-*.md. Before = the benchmark's own rows (Claude's kraken: time,
 *                     cost, its last frame). Gemini = 🔌 EXTRUN's runner on that brief with the picked model, Blender
 *                     on this PC under the heavy lock; the row fills in from the runner's status when it finishes.
 * The practice model (no key, no money): pictures are drawn here, modelling runs the runner's `mock` agent, so the
 * whole road is ready before J has a key. A real run estimated over $1 waits for J's yes (a second press).
 *
 * Files: agents/ext/door-bench/results.json {runs: [...]}, pictures in agents/ext/door-bench/<run>/.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { deflateSync } from "node:zlib";
import { ask, keyNow, type DoorDeps } from "./gemini.ts";

export const PRACTICE = "practice";
/** Rough prices, high on purpose until J's bill says otherwise: a Gemini picture, a modelling run's cap, before-models. */
export const PRICE = { geminiPicture: 0.15, modellingCap: 1, before: { "black-forest-labs/flux-2-pro": 0.03, "openai/gpt-image-2.5-flare": 0.053, "openai/gpt-image-2.5-sunburst": 0.053 } as Record<string, number> };
/** J's line: a real run over this waits for his yes. */
export const ASK_OVER_USD = 1;
const PER_M = { in: 5, out: 30 };

export type BenchKind = "image" | "texture" | "modelling";
export type BenchJob = { id: string; kind: BenchKind; title: string; prompt: string; from: string; before: { model: string; seconds: number | null; costUSD: number | null; picture: string | null; note: string } };
export type BenchCell = { state: "done" | "failed" | "running"; seconds: number | null; costUSD: number | null; picture: string | null; text: string; error: string; agent?: string; task?: string; startedAt?: number };
export type BenchRow = { job: BenchJob; now: BenchCell };
export type BenchRun = { id: string; at: string; model: string; practice: boolean; estimateUSD: number; rows: BenchRow[] };

const readJson = (file: string): unknown => { try { return JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, "")); } catch { return null; } };
const writeAtomic = (file: string, body: string) => { mkdirSync(dirname(file), { recursive: true }); const tmp = `${file}.${process.pid}.tmp`; writeFileSync(tmp, body); renameSync(tmp, file); };
const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** The jobs to rerun, from the files our chats left. */
export function benchJobs(pleo: string): BenchJob[] {
  const out: BenchJob[] = [];
  const research = join(pleo, "handovers", "open", "research");
  let files: string[] = [];
  try { files = readdirSync(research).filter((n) => /^genq-[\w-]+\.json$/i.test(n)).sort(); } catch { /* none */ }
  for (const n of files) {
    const j = readJson(join(research, n)) as { lane?: unknown; asks?: unknown } | null;
    for (const a of Array.isArray(j?.asks) ? (j!.asks as Record<string, unknown>[]) : []) {
      if (a?.kind !== "picture" || typeof a.prompt !== "string" || typeof a.id !== "string") continue;
      const model = Array.isArray(a.models) && typeof a.models[0] === "string" ? a.models[0] : "?";
      const kind: BenchKind = /tileable|texture|seamless/i.test(a.prompt) ? "texture" : "image";
      out.push({ id: `pic-${a.id}`.replace(/[^\w-]/g, "-").slice(0, 60), kind, title: short(a.prompt.split(/[:.;]/)[0]!.trim(), 48), prompt: a.prompt.slice(0, 4000), from: String(j?.lane ?? n),
        before: { model, seconds: null, costUSD: PRICE.before[model] ?? null, picture: null, note: "asked through the picture feed (its pictures stay in the Builder)" } });
    }
  }
  if (!out.some((j) => j.kind === "image")) out.push({ id: "pic-genimg25-lantern", kind: "image", title: "Lantern icon (GENIMG25's kind)", from: "GENIMG25",
    prompt: "A glowing lantern on a mossy stone ledge at night, Minecraft-style cuboid blocks, warm orange light, square picture",
    before: { model: "openai/gpt-image-2.5-flare", seconds: null, costUSD: PRICE.before["openai/gpt-image-2.5-flare"] ?? null, picture: null, note: "GENIMG25's model (never run for real)" } });
  const bench = join(pleo, "handovers", "open", "extbench");
  const prev = readJson(join(bench, "results.json")) as { results?: Record<string, unknown>[] } | null;
  let tasks: string[] = [];
  try { tasks = readdirSync(bench).filter((n) => /^task-[\w-]+\.md$/.test(n)).sort(); } catch { /* none */ }
  for (const t of tasks) {
    const text = readFileSync(join(bench, t), "utf8");
    const row = (prev?.results ?? []).find((r) => typeof r.task === "string" && basename(String(r.task).replace(/\\/g, "/")) === t);
    const frames = Array.isArray(row?.frames) ? (row!.frames as unknown[]).filter((x): x is string => typeof x === "string") : [];
    out.push({ id: `model-${t.replace(/\.md$/, "")}`, kind: "modelling", title: short((/^#\s*(.+)$/m.exec(text)?.[1] ?? t).trim(), 48), prompt: text.slice(0, 4000), from: t,
      before: row ? { model: String(row.model ?? row.agent ?? "?"), seconds: num(row.seconds), costUSD: num(row.costUSD), picture: frames.at(-1) ?? null, note: `the benchmark's ${String(row.agent ?? "")} take` } : { model: "–", seconds: null, costUSD: null, picture: null, note: "no earlier take" } });
  }
  return out;
}

export const estimate = (jobs: BenchJob[], practice: boolean) => (practice ? 0 : +jobs.reduce((s, j) => s + (j.kind === "modelling" ? PRICE.modellingCap : PRICE.geminiPicture), 0).toFixed(2));

/* ---------- a practice picture: a small tiled PNG, drawn here ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, "ascii"), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, c]); };
/** 64×64 blocks in colours picked from the prompt's words, so each practice picture differs. */
export function practicePng(seed: string): Buffer {
  let h = 2166136261; for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const base = [(h >>> 16) & 255, (h >>> 8) & 255, h & 255];
  const W = 64, rows: Buffer[] = [];
  for (let y = 0; y < W; y++) {
    const r = Buffer.alloc(1 + W * 3);
    for (let x = 0; x < W; x++) { const v = (((x >> 3) + (y >> 3)) & 1) ? 1 : 0.7; for (let c = 0; c < 3; c++) r[1 + x * 3 + c] = Math.round(base[c]! * v); }
    rows.push(r);
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(W, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
}

/* ---------- the run ---------- */
const resultsFile = (pleo: string) => join(pleo, "agents", "ext", "door-bench", "results.json");
export const readRuns = (pleo: string): BenchRun[] => { const j = readJson(resultsFile(pleo)) as { runs?: unknown } | null; return Array.isArray(j?.runs) ? (j!.runs as BenchRun[]) : []; };
const saveRun = (pleo: string, run: BenchRun) => { const runs = readRuns(pleo).filter((r) => r.id !== run.id); writeAtomic(resultsFile(pleo), JSON.stringify({ runs: [run, ...runs].slice(0, 10) }, null, 2) + "\n"); };

/** Starts 🔌 EXTRUN's runner on a brief (ext.ts hands this in): the task file's name, or what went wrong. */
export type StartRunner = (agent: string, brief: string, model: string | null) => { ok: true; task: string } | { ok: false; error: string };

/** A modelling row, filled from the runner's status once its task is done. */
function settle(pleo: string, row: BenchRow): BenchRow {
  if (row.job.kind !== "modelling" || row.now.state !== "running" || !row.now.agent || !row.now.task) return row;
  const s = (readJson(join(pleo, "agents", "ext", row.now.agent, "status.json")) ?? {}) as Record<string, unknown>;
  const same = typeof s.task === "string" && basename(s.task.replace(/\\/g, "/")) === row.now.task;
  if (!same || (s.state !== "done" && s.state !== "blocked")) return row;
  const frame = typeof s.lastFrame === "string" ? s.lastFrame.replace(/\\/g, "/") : null;
  const rel = frame && /^[A-Za-z]:\//.test(frame) ? (frame.toLowerCase().startsWith(pleo.replace(/\\/g, "/").toLowerCase() + "/") ? frame.slice(pleo.length + 1) : null) : frame;
  return { ...row, now: { ...row.now, state: s.state === "done" ? "done" : "failed", seconds: num(s.seconds) ?? (row.now.startedAt ? Math.round((Date.now() - row.now.startedAt) / 1000) : null), costUSD: num(s.costUSD), picture: rel, text: String(s.lastMessage ?? "").slice(0, 300), error: s.state === "blocked" ? String(s.blockedReason ?? "blocked").slice(0, 200) : "" } };
}
/** The runs, newest first, modelling rows brought up to date. */
export function benchState(pleo: string) {
  const runs = readRuns(pleo).map((r) => ({ ...r, rows: r.rows.map((row) => settle(pleo, row)) }));
  if (runs[0] && JSON.stringify(runs[0]) !== JSON.stringify(readRuns(pleo)[0])) saveRun(pleo, runs[0]);
  return { jobs: benchJobs(pleo), runs: runs.slice(0, 5), askOverUSD: ASK_OVER_USD };
}

export async function runBench(pleo: string, body: unknown, deps: DoorDeps, start: StartRunner): Promise<{ status: number; body: Record<string, unknown> }> {
  const b = (body ?? {}) as { model?: unknown; jobs?: unknown; yes?: unknown };
  const model = typeof b.model === "string" ? b.model.replace(/^models\//, "") : "";
  if (!model || !/^[\w.:@-]{1,120}$/.test(model)) return { status: 400, body: { ok: false, error: "pick a model (or the practice one)" } };
  const practice = model === PRACTICE;
  const key = keyNow(deps.env);
  if (!practice && !key) return { status: 400, body: { ok: false, error: "no key yet: paste it above, or try the practice model" } };
  const all = benchJobs(pleo);
  const want = Array.isArray(b.jobs) ? new Set(b.jobs.filter((x): x is string => typeof x === "string")) : null;
  const jobs = want ? all.filter((j) => want.has(j.id)) : all;
  if (!jobs.length) return { status: 400, body: { ok: false, error: "tick at least one job" } };
  const est = estimate(jobs, practice);
  if (est > ASK_OVER_USD && b.yes !== true) return { status: 200, body: { ok: false, needsYes: true, estimateUSD: est, says: `This run may cost about $${est.toFixed(2)}. Press Run again to say yes.` } };
  const id = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = join(pleo, "agents", "ext", "door-bench", id);
  const run: BenchRun = { id, at: new Date().toISOString(), model, practice, estimateUSD: est, rows: [] };
  for (const job of jobs) {
    const t0 = Date.now();
    if (job.kind === "modelling") {
      const r = start(practice ? "mock" : "gemini", job.prompt, practice ? null : model);
      run.rows.push({ job, now: r.ok ? { state: "running", seconds: null, costUSD: null, picture: null, text: practice ? "the practice runner is modelling it in Blender" : `${model} is modelling it in Blender (Gemini's panel shows it live)`, error: "", agent: practice ? "mock" : "gemini", task: r.task, startedAt: t0 }
        : { state: "failed", seconds: null, costUSD: null, picture: null, text: "", error: r.error } });
      saveRun(pleo, run);
      continue;
    }
    const prompt = job.kind === "texture" ? job.prompt : `${job.prompt}\n\nMake the picture.`;
    let cell: BenchCell;
    if (practice) {
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, `${job.id}.png`), practicePng(job.prompt));
      cell = { state: "done", seconds: +((Date.now() - t0) / 1000).toFixed(2), costUSD: 0, picture: `agents/ext/door-bench/${id}/${job.id}.png`, text: "practice picture (no model called)", error: "" };
    } else {
      const a = await ask(key!, model, prompt, deps, [], { image: true });
      if (a.ok && a.images.length) {
        mkdirSync(dir, { recursive: true });
        const im = a.images[0]!, ext = /jpe?g/.test(im.mime) ? "jpg" : /webp/.test(im.mime) ? "webp" : "png";
        writeFileSync(join(dir, `${job.id}.${ext}`), Buffer.from(im.data, "base64"));
        cell = { state: "done", seconds: +(a.ms / 1000).toFixed(1), costUSD: +(PRICE.geminiPicture + (a.tokensIn * PER_M.in + a.tokensOut * PER_M.out) / 1e6).toFixed(3), picture: `agents/ext/door-bench/${id}/${job.id}.${ext}`, text: a.text.slice(0, 300), error: "" };
      } else cell = { state: "failed", seconds: +(a.ms / 1000).toFixed(1), costUSD: a.ok ? +((a.tokensIn * PER_M.in + a.tokensOut * PER_M.out) / 1e6).toFixed(3) : null, picture: null, text: a.ok ? a.text.slice(0, 300) : "", error: a.ok ? "it answered in words, no picture (pick a model that makes images)" : a.error };
    }
    run.rows.push({ job, now: cell });
    saveRun(pleo, run);
  }
  return { status: 200, body: { ok: true, run } };
}

/** Pictures the bench may show: its own folder (ext.ts's /ext/pic checks this). */
export const benchPicRoot = (pleo: string) => join(pleo, "agents", "ext", "door-bench");
export const isFile = (f: string) => { try { return existsSync(f) && statSync(f).isFile(); } catch { return false; } };
