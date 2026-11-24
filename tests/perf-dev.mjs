#!/usr/bin/env node
/**
 * WHAT ONE LANE'S DEV SERVER COSTS (⚡ PERF, 23 Nov 2026).
 *
 *   node tests/perf-dev.mjs <mode> [port=3165]      mode: webpack | turbopack | start
 *
 * Starts the server in this checkout, hidden, labelled in Pleo/agents/running, its output in
 * Pleo/handovers/open/perf/dev-<mode>.log, and reads:
 *   - ready: ms until it answers /api/version;
 *   - first: ms for the first /builder (compiles it), then repeat: the median of three more /builder;
 *   - idle CPU % (one core = 100) over 30 s with nothing asking, and the whole tree's memory (MB) after;
 *   - busy CPU-seconds the five /builder requests cost.
 * Then stops the tree it started (and only it). `turbopack` sets POLIO_TURBO_ROOT (see next.config.ts);
 * `start` needs a production build already in .next.
 */
import { execSync, spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync, appendFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MODE = process.argv[2] ?? "webpack";
const PORT = Number(process.argv[3] ?? 3165);
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PLEO = resolve(REPO, "..");
const OUT = join(PLEO, "handovers", "open", "perf");
mkdirSync(OUT, { recursive: true });
const LOG = join(OUT, `dev-${MODE}.log`);
const URL0 = `http://127.0.0.1:${PORT}`;
const ARGS = { webpack: "dev --webpack", turbopack: "dev --turbopack", start: "start" }[MODE];
if (!ARGS) throw new Error(`mode ${MODE}?`);

const env = { ...process.env, ...(MODE === "turbopack" ? { POLIO_TURBO_ROOT: PLEO } : {}) };
const cmd = spawn("cmd.exe", ["/c", `npx next ${ARGS} -p ${PORT} > "${LOG}" 2>&1`], { cwd: REPO, env, windowsHide: true, stdio: "ignore", windowsVerbatimArguments: true });
const label = join(PLEO, "agents", "running", `${cmd.pid}.json`);
writeFileSync(label, JSON.stringify({ pid: cmd.pid, session: "PERF", purpose: `PERF measuring next ${ARGS}, port ${PORT}`, port: PORT, log: `handovers/open/perf/dev-${MODE}.log`, created: Date.now() }));

/** CPU seconds and working set (MB) of the cmd and everything under it. */
const tree = () => {
  const ps = `$all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId; $ids = @(${cmd.pid}); do { $n = $ids.Count; $ids = @($ids + ($all | Where-Object { $ids -contains $_.ParentProcessId } | ForEach-Object ProcessId)) | Sort-Object -Unique } while ($ids.Count -gt $n); $p = Get-Process -Id $ids -ErrorAction SilentlyContinue; '{0} {1} {2}' -f ($p | Measure-Object CPU -Sum).Sum, (($p | Measure-Object WorkingSet64 -Sum).Sum / 1MB), ($ids -join ',')`;
  const [cpu, mb, ids] = execSync(`powershell -NoProfile -Command "${ps.replace(/"/g, '\\"')}"`, { encoding: "utf8" }).trim().split(" ");
  return { cpu: Number(cpu), mb: Math.round(Number(mb)), ids: ids.split(",").map(Number) };
};
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const get = async (path) => { const t = performance.now(); const r = await fetch(URL0 + path, { cache: "no-store" }); await r.arrayBuffer(); return { ms: Math.round(performance.now() - t), status: r.status }; };

const t0 = performance.now();
let ready = null;
let ended = false; cmd.on("exit", () => { ended = true; });
for (let i = 0; i < 600 && ready == null && !ended; i++) { try { const r = await fetch(`${URL0}/api/version`); if (r.ok) ready = Math.round(performance.now() - t0); else await sleep(500); } catch { await sleep(500); } }
if (ready == null) { rmSync(label, { force: true }); throw new Error(`no server on ${PORT}; see ${LOG}`); }
const result = { mode: MODE, args: `next ${ARGS}`, ready };
try {
  const before = tree();
  const first = await get("/builder");
  const again = [await get("/builder"), await get("/builder"), await get("/builder")].map((x) => x.ms).sort((a, b) => a - b);
  await get("/builder");
  const busy = tree();
  result.first = first.ms; result.status = first.status; result.repeat = again[1];
  result.busyCpuS = +(busy.cpu - before.cpu).toFixed(1);
  result.mbAfterRequests = busy.mb;
  await sleep(5000);
  const a = tree();
  await sleep(30_000);
  const b = tree();
  result.idleCpuPct = Math.round(((b.cpu - a.cpu) / 30) * 100);
  result.idleMB = b.mb;
  result.processes = b.ids.length;
} finally {
  try { execSync(`taskkill /T /F /PID ${cmd.pid}`, { stdio: "ignore" }); } catch {}
  rmSync(label, { force: true });
}
console.log(JSON.stringify(result));
appendFileSync(join(OUT, "dev.jsonl"), JSON.stringify({ ...result, at: new Date().toISOString() }) + "\n");
