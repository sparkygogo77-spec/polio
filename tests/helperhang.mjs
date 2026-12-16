/**
 * 🧊 HELPERHANG (J, 16 Dec 2026): the Helper's log said "Held up: nothing was answered for 94.4 s", then 136.0 s, and
 * every Builder press waited. The cause was GET /projects/models walking J's model folders on the Helper's own thread,
 * re-reading a folder and every card in it once per model (10-13 s a call for Lanterns' 1,839 models, asked again and
 * again). It is now one pass, in the reads thread.
 *
 * This starts a real Helper (helper/server/main.ts) as a trial (POLIO_HELPER_TRIAL=1: no process guard, no Feed push,
 * no owners rebuild) against a copy of this PC's handovers files (lanes.json ~6.4 MB), pairs with it the way the Builder
 * does, then for 3 minutes asks every read the Builder polls, all at once every 3 s, and /health every 250 ms.
 * Red if any answer takes over 1 s (and when the Helper itself logs "Held up").
 *
 *   node tests/helperhang.mjs [--handovers <Pleo/handovers>] [--seconds 180] [--port 3871]
 *
 * Reads the real ~/.claude folders and J's model folders (Documents/LanternLive) as the Helper does; writes only to a
 * temp folder. Covers: helper/server/projects.ts, helper/server/server.ts, helper/server/reads/jobs.ts, helper/server/main.ts
 */
import { spawn } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "..");
const { values } = parseArgs({ options: { handovers: { type: "string" }, seconds: { type: "string", default: "180" }, port: { type: "string", default: "3871" } } });
const realHandovers = resolve(values.handovers ?? join(repo, "..", "handovers"));
const realAgents = join(dirname(realHandovers), "agents");
const SECONDS = Number(values.seconds), PORT = Number(values.port), LIMIT_MS = 1000, FIRST_MS = 10_000;
const DOCK = `http://127.0.0.1:${PORT}`, BUILDER = "https://polio-two.vercel.app";

// The reads the Builder page polls itself (GETs only, its own Origin, no token; none of them changes anything), and the
// PC tab's, which comes through the dock (paired).
const DOCK_PATHS = new Set(["/api/pc/now"]);
const PATHS = [
  "/lanes", "/lanes/chats", "/lanes/kits", "/lanes/live", "/lanes/load", "/lanes/looks", "/lanes/mobs", "/lanes/pc", "/lanes/refs",
  "/lanes/running", "/lanes/scenes", "/lanes/studio", "/lanes/timeline", "/lanes/tokens", "/lanes/tune", "/lanes/usage", "/lanes/watch",
  "/limits", "/live/lag", "/feed/status", "/projects/models", "/guard", "/caps", "/jars", "/jars/log", "/repos", "/api/pc/now", "/bench", "/health",
];

let fails = 0;
const ok = (good, what) => { console.log(`${good ? "  ok  " : " FAIL "} ${what}`); if (!good) fails++; };

if (!existsSync(join(realHandovers, "lanes.json"))) { console.log(`no lanes.json in ${realHandovers}: pass --handovers`); process.exit(1); }

// A copy of the handovers folder's own files (not its sub-folders: 5 GB of pictures) and the agents files the Helper reads.
const tmp = mkdtempSync(join(tmpdir(), "helperhang-"));
const ho = join(tmp, "handovers"), ag = join(tmp, "agents"), state = join(tmp, "state");
mkdirSync(ho); mkdirSync(join(ag, "running"), { recursive: true }); mkdirSync(state);
for (const n of readdirSync(realHandovers)) {
  const f = join(realHandovers, n);
  try { if (statSync(f).isFile() && /\.(json|md)$/i.test(n)) copyFileSync(f, join(ho, n)); } catch { /* being written: skip */ }
}
for (const n of ["limits.json", "model-folders.json", "model-shelf.json"]) if (existsSync(join(realAgents, n))) copyFileSync(join(realAgents, n), join(ag, n));
if (existsSync(join(realAgents, "lanes"))) cpSync(join(realAgents, "lanes"), join(ag, "lanes"), { recursive: true });
console.log(`copy of ${realHandovers} in ${tmp} (lanes.json ${(statSync(join(ho, "lanes.json")).size / 1e6).toFixed(1)} MB)`);

const child = spawn(process.execPath, [join(repo, "helper/server/main.ts"), "--repo", repo, "--handovers", ho, "--agents", ag, "--state", state, "--port", String(PORT)],
  { env: { ...process.env, POLIO_HELPER_TRIAL: "1" }, stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
let out = "";
const heldUp = [];
const onLine = (d) => { out += d; for (const l of String(d).split(/\r?\n/)) if (/Held up/.test(l)) heldUp.push(l.trim()); };
child.stdout.on("data", onLine); child.stderr.on("data", onLine);
const quit = () => { try { child.stdin.end("quit\n"); } catch { /* gone */ } setTimeout(() => { try { child.kill(); } catch { /* gone */ } }, 3000).unref(); };
process.on("exit", () => { try { child.kill(); } catch { /* gone */ } try { rmSync(tmp, { recursive: true, force: true }); } catch { /* left in temp */ } });

const waitFor = async (re, ms) => { const until = Date.now() + ms; while (Date.now() < until) { const m = re.exec(out); if (m) return m; await new Promise((r) => setTimeout(r, 100)); } return null; };

/** One request, timed from send to the last byte. */
function ask(path, { method = "GET", body = null, token = null, origin = DOCK } = {}) {
  return new Promise((done) => {
    const t0 = performance.now();
    const req = request({ host: "127.0.0.1", port: PORT, path, method, headers: { origin, ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { "content-type": "application/json" } : {}) } }, (res) => {
      const parts = [];
      res.on("data", (c) => parts.push(c));
      res.on("end", () => done({ status: res.statusCode, ms: performance.now() - t0, text: Buffer.concat(parts).toString("utf8") }));
    });
    req.setTimeout(300_000, () => req.destroy(new Error("no answer in 5 minutes")));
    req.on("error", (e) => done({ status: 0, ms: performance.now() - t0, text: e.message }));
    req.end(body ? JSON.stringify(body) : undefined);
  });
}

const t0 = Date.now();
const ready = await waitFor(/@ready (\d+)/, 120_000);
ok(!!ready, `the Helper started (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
if (!ready) { console.log(out.slice(-2000)); quit(); process.exit(1); }

// Pair the way the dock does: start, read the code it shows, send it back.
const started = await ask("/pair/start", { method: "POST" });
if (started.status !== 200) console.log(`pair/start: ${started.status} ${started.text.slice(0, 200)}`);
const code = (await waitFor(/@pair (\d+)/, 10_000))?.[1];
const paired = code ? JSON.parse((await ask("/pair", { method: "POST", body: { code } })).text) : null;
const token = paired?.token ?? null;
ok(!!token, `paired with the trial Helper${token ? "" : ` (code ${code ?? "never shown"}: ${JSON.stringify(paired)})`}`);
if (!token) { quit(); process.exit(1); }

// 3 minutes of the Builder's polling: every read at once every 3 s, and /health every 250 ms.
const worst = new Map(), counts = new Map(), slow = [];
// A read's first answer has nothing kept to give yet (a cold read of the disk or PowerShell): up to FIRST_MS. Every later one: LIMIT_MS.
const note = (path, r) => {
  const first = !counts.has(path);
  if (!first && r.ms > (worst.get(path)?.ms ?? -1)) worst.set(path, { ...worst.get(path), ms: r.ms, status: r.status });
  if (first) worst.set(path, { ms: 0, status: r.status, first: r.ms });
  else worst.get(path).status = worst.get(path).status || r.status;
  counts.set(path, (counts.get(path) ?? 0) + 1);
  if (r.ms > (first ? FIRST_MS : LIMIT_MS) || r.status === 0) slow.push(`${((Date.now() - t0) / 1000).toFixed(0)} s  ${path}  ${(r.ms / 1000).toFixed(1)} s (${r.status || r.text.slice(0, 80)})`);
};
const end = Date.now() + SECONDS * 1000;
// The dock's own /health every 250 ms: the first thing to go slow when the Helper's thread is held.
const health = (async () => { while (Date.now() < end) { note("/health (dock)", await ask("/health", { token })); await new Promise((r) => setTimeout(r, 250)); } })();
const rounds = (async () => {
  const inFlight = new Set();
  while (Date.now() < end) {
    for (const p of PATHS) {
      if (inFlight.has(p)) continue; // like the Builder: one ask per read at a time
      inFlight.add(p);
      void ask(p, DOCK_PATHS.has(p) ? { token } : { origin: BUILDER }).then((r) => { note(p, r); inFlight.delete(p); });
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  while (inFlight.size) await new Promise((r) => setTimeout(r, 200));
})();
await Promise.all([health, rounds]);

console.log("\nslowest answer per read after its first (and the first):");
for (const [p, w] of [...worst.entries()].sort((a, b) => b[1].ms - a[1].ms)) console.log(`  ${String(Math.round(w.ms)).padStart(6)} ms  ${String(w.status).padEnd(3)}  ${p}  (${counts.get(p)} asks; first ${Math.round(w.first ?? 0)} ms)`);
if (slow.length) console.log(`\nover ${LIMIT_MS} ms:\n  ${slow.slice(0, 40).join("\n  ")}`);
ok(slow.length === 0, `no answer took over ${LIMIT_MS / 1000} s in ${SECONDS} s, a read's first over ${FIRST_MS / 1000} s (${slow.length} did)`);
ok(heldUp.length === 0, `the Helper never logged "Held up"${heldUp.length ? `: ${heldUp.join(" | ")}` : ""}`);
const models = worst.get("/projects/models");
ok(!!models && models.status === 200, "the model folders were listed");
const missing = [...worst.entries()].filter(([, w]) => w.status === 0 || w.status >= 500).map(([p, w]) => `${p} ${w.status}`);
ok(missing.length === 0, `every read was answered (${missing.join(", ") || "none failed"})`);

quit();
console.log(fails ? `\n${fails} failed` : "\nall ok");
process.exit(fails ? 1 : 0);
