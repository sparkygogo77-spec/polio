/**
 * 🫀 HELPERSTEADY (J, 11 Dec 2026: "helper turning on n off is annoying"). Measured on his PC: 34 of 40 checks took the Helper longer
 * than the Builder waited, while it was running; and an update kept it away about 4 minutes.
 *  1. the Builder's rule: a late answer is never "off", a short refusal (an update) neither; a Helper that is gone is;
 *  2. a real Helper server over a big lanes.json: /health answers while the chats are being read; a change is read at once;
 *  3. the reading thread: gives the last read when a new one is slow, starts again when it dies;
 *  4. the Mark up pictures: a new picture shows, the order stays;
 *  5. Windows: a real update into a temp folder, with a stand-in tray that writes when it starts and stops: it runs through the
 *     download and the packages, and is away for seconds. The same package list installs nothing.
 *
 * Runs alone: part 5 is a real update with npm (about 2.5 minutes on J's PC alone) and times how long the Helper is away.
 *
 *   node tests/helpersteady.mjs          (no browser; part 5 starts and stops only its own stand-in)
 * Covers: helper/server/reads/, helper/server/server.ts, helper/server/inbox.ts, helper/install/install.ps1, src/features/agents/lanes.ts
 */
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const { steadyState, OFF_AFTER_MS, BUSY_OFF_MS } = await import("../src/features/agents/lanes.ts");
const T = 1e12, st = (o) => steadyState({ read: "off", slow: false, was: "paired", since: T, heard: T, now: T, ...o });
check("busy: no answer in time keeps it on", st({ slow: true, now: T + 60_000 }) === "paired" && st({ slow: true, was: "checking" }) === "answering" && st({ slow: true, was: "off" }) === "answering");
check("an update: refused for 20 s keeps it on", st({ now: T + 20_000 }) === "paired");
check("gone: refused past 40 s is off, and silent past 3 min too", st({ now: T + OFF_AFTER_MS }) === "off" && st({ slow: true, now: T + BUSY_OFF_MS }) === "off");
check("a page that opens with no Helper says off at once; heard 5 s ago, it waits", st({ was: "checking", heard: T - 3600_000 }) === "off" && st({ was: "checking", heard: null }) === "off" && st({ was: "checking", heard: T - 5000 }) === "checking");
check("it comes back by itself at the first answer", st({ read: "paired", was: "off" }) === "paired");

const tmp = mkdtempSync(join(tmpdir(), "steady-")), ho = join(tmp, "Pleo", "handovers");
for (const d of [join(ho, "open", "markup", "2026-12-11"), join(tmp, "Pleo", "agents", "lanes")]) mkdirSync(d, { recursive: true });
const lanesFile = join(ho, "lanes.json"), B = "https://polio-two.vercel.app";
/* Heard from just now: the Helper leaves out a coordinator that has been silent for a day. */
const HEARD = new Date().toISOString();
const big = (name) => JSON.stringify({ updated: "x", decisions: 0, coordinators: [{ id: "c", name, chats: Array.from({ length: 9000 }, (_, i) => ({ id: `local_${i}`, name: `chat ${i}`, state: "done", sentAt: "2026-12-11T09:00:00Z", lastSeen: HEARD, log: Array.from({ length: 30 }, (_, k) => ({ at: "2026-12-11T10:00:00Z", text: `step ${k} of it, some words to read`, kind: "step" })) })) }] });
writeFileSync(lanesFile, big("first"));
const { startHelperServer } = await import("../helper/server/server.ts");
const { Pairing } = await import("../helper/server/pairing.ts");
const { Reader } = await import("../helper/server/reads/reader.ts");
const { readMarkupPictures } = await import("../helper/server/inbox.ts");
const helper = await startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pairing({ show: () => {} }), port: 0, builderOrigin: B, lanes: { file: lanesFile, beats: join(tmp, "Pleo", "agents", "lanes") } });
const get = (path, method = "GET", data = null) => new Promise((done, fail) => {
  const t = performance.now(), r = request({ host: "127.0.0.1", port: helper.port, path, method, agent: false, headers: { origin: B, host: `127.0.0.1:${helper.port}`, ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => { const p = []; res.on("data", (c) => p.push(c)); res.on("end", () => done({ status: res.statusCode, ms: performance.now() - t, text: Buffer.concat(p).toString("utf8") })); });
  r.on("error", fail); if (data) r.write(data); r.end();
});
try {
  await get("/health");
  const chats = get("/lanes"); let over = false; void chats.then(() => { over = true; });
  const asked = []; while (!over) { asked.push((await get("/health")).ms); await wait(15); }
  const c = await chats, during = asked.slice(0, -2);
  check("while a long read runs, /health is answered many times", c.status === 200 && JSON.parse(c.text).feed?.coordinators?.[0]?.name === "first" && during.length >= 5 && during.filter((m) => m < 500).length >= during.length * 0.8, `chats ${Math.round(c.ms)} ms; /health ${during.length} times, middle ${Math.round([...during].sort((a, b) => a - b)[during.length >> 1] ?? 0)} ms`);
  writeFileSync(lanesFile, big("second"));
  await get("/limits", "POST", JSON.stringify({ chatSlots: 3 }));
  check("after a press, the next read is a new one, however long it takes", JSON.parse((await get("/lanes")).text).feed.coordinators[0].name === "second");
  check("no usage on this PC is still a 404 in plain words", (await get("/lanes/usage")).status === 404);

  const r = new Reader({ waitMs: 0 });
  const first = await r.read("lanes", { file: lanesFile, beats: "x" }); writeFileSync(lanesFile, big("third"));
  const t0 = performance.now(), stale = await r.read("lanes", { file: lanesFile, beats: "x" }), took = performance.now() - t0;
  check("a slow new read: the last one is given meanwhile", first.text.includes('"second"') && stale.text.includes('"second"') && took < 300, `${Math.round(took)} ms`);
  let third = ""; for (let i = 0; i < 100 && !third.includes('"third"'); i++) { await wait(100); third = (await r.read("lanes", { file: lanesFile, beats: "x" })).text; }
  check("and the new one is there for a later ask", third.includes('"third"'));
  await r.w.terminate(); await wait(50);
  check("the thread died: the next read starts another", (await r.read("kits", lanesFile)).text.length > 1);
  r.close();

  const pic = (n) => writeFileSync(join(ho, "open", "markup", "2026-12-11", n), "x");
  pic("a.webp"); await wait(60); pic("b.webp");
  const one = readMarkupPictures(ho).map((p) => p.path.split("/").pop()).join();
  await wait(2300); readMarkupPictures(ho); await wait(60); pic("c.webp");
  check("pictures: newest first, a new one shows though the folder was kept", one === "b.webp,a.webp" && readMarkupPictures(ho).map((p) => p.path.split("/").pop()).join() === "c.webp,b.webp,a.webp");
} finally { await helper.close(); }

if (process.platform === "win32") {
  const PS = "powershell.exe", run = (file, args) => spawnSync(PS, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", file, ...args], { encoding: "utf8", windowsHide: true, timeout: 400_000 });
  const git = spawnSync("where.exe", ["git"], { encoding: "utf8" }).stdout.split(/\r?\n/)[0].trim(), key = `HKCU:\\Software\\PolioHelperSteadyTest-${process.pid}`, name = `Polio Helper (steady ${process.pid})`;
  const root = join(tmp, "Programs", "Steady"), origin = join(tmp, "origin"), life = join(root, "data", "life.log");
  mkdirSync(join(origin, "helper", "install"), { recursive: true });
  for (const f of ["uninstall.ps1", "update.ps1"]) copyFileSync(join(ROOT, "helper", "install", f), join(origin, "helper", "install", f));
  // a tray that only keeps the real one's lock and quit signal, and writes when it came and went
  const tray = (n) => writeFileSync(join(origin, "helper", "install", "tray.ps1"), `param([string]$Root, [switch]$Open)
$c = Get-Content -Raw (Join-Path $Root 'helper.json') | ConvertFrom-Json; $made = $false
$m = New-Object System.Threading.Mutex($true, "Local\\PolioHelperTray$($c.instance)", [ref]$made); if (-not $made) { return }
$q = New-Object System.Threading.EventWaitHandle($false, [System.Threading.EventResetMode]::ManualReset, "Local\\PolioHelperQuit$($c.instance)"); [void]$q.Reset()
function Note([string]$w) { Add-Content -Path '${life}' -Value "$w ${n} $([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())" }
Note 'start'; [void]$q.WaitOne(300000); Note 'stop'; $m.ReleaseMutex()
`);
  const lock = (v) => { for (const f of ["package.json", "package-lock.json"]) writeFileSync(join(origin, f), JSON.stringify({ name: "t", version: v, ...(f.includes("lock") ? { lockfileVersion: 3, requires: true, packages: { "": { name: "t", version: v } } } : {}) })); };
  const g = (...a) => execFileSync(git, ["-C", origin, "-c", "user.name=t", "-c", "user.email=t@t", ...a], { stdio: "pipe", windowsHide: true }).toString().trim();
  const commit = (n) => { g("add", "."); g("commit", "-q", "-m", `v${n}`); return g("rev-parse", "HEAD"); };
  tray(1); lock("1.0.0"); g("init", "-q", "-b", "claude/template-ui-website-builder-11bfgl"); const v1 = commit(1);
  const common = ["-Name", name, "-Root", root, "-Pleo", join(tmp, "Pleo"), "-ClassesKey", `${key}\\Classes`, "-AppsKey", `${key}\\Apps`, "-TaskName", `PolioHelperSteady-${process.pid}`, "-StartupDir", join(tmp, "Startup"), "-StartMenuDir", join(tmp, "Menu"), "-DesktopDir", join(tmp, "Desktop"),
    "-OldRoot", join(tmp, "none"), "-OldState", join(tmp, "none"), "-Node", process.execPath, "-Git", git, "-UserHome", tmp, "-Claude", join(tmp, "claude.exe"), "-From", origin, "-NoTask"];
  const setup = join(ROOT, "helper", "install", "install.ps1");
  /* The tray writes this file as we read it: while Windows says it is busy, try again (2 s at most). */
  const readLife = () => { for (let i = 0; ; i++) { try { return readFileSync(life, "utf8"); } catch (e) { if (e.code !== "EBUSY" || i >= 100) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); } } };
  const lines = () => (existsSync(life) ? readLife().trim().split(/\r?\n/).map((l) => l.replace(/^﻿/, "").split(" ")) : []);
  const has = async (w, n) => { for (let i = 0; i < 240; i++) { const l = lines().find((x) => x[0] === w && x[1] === String(n)); if (l) return Number(l[2]); await wait(250); } return 0; };
  try {
    const a = run(setup, [...common, "-Commit", v1]);
    check("a first install starts it", a.status === 0 && (await has("start", 1)) > 0, (a.stdout + a.stderr).trim().split(/\r?\n/).slice(-2).join(" | "));
    mkdirSync(join(root, "polio", "node_modules"), { recursive: true }); writeFileSync(join(root, "polio", "node_modules", ".package-lock.json"), "{}"); writeFileSync(join(root, "polio", "node_modules", "mine.txt"), "1");
    tray(2); const v2 = commit(2);
    const b = run(setup, [...common, "-Commit", v2]), up2 = await has("start", 2), down1 = await has("stop", 1);
    const order = b.stdout.split(/\r?\n/).filter((l) => l.startsWith("STEP ")).map((l) => l.split(" ")[1]);
    check("an update with the same packages installs nothing and swaps the code", b.status === 0 && /the same packages as now/.test(b.stdout) && existsSync(join(root, "polio", "node_modules", "mine.txt")) && JSON.parse(readFileSync(join(root, "version.json"), "utf8").replace(/^﻿/, "")).commit === v2, (b.stdout + b.stderr).trim().split(/\r?\n/).slice(-2).join(" | "));
    check("the download comes before the stop, the start before the rest", order.indexOf("deps") < order.indexOf("stop") && order.indexOf("stop") < order.indexOf("start") && order.indexOf("start") < order.indexOf("apps"), order.join(" "));
    check("it was away for seconds", up2 > down1 && up2 - down1 < 25_000, `${((up2 - down1) / 1000).toFixed(1)} s on this PC now`);
    tray(3); lock("3.0.0"); const v3 = commit(3), t = Date.now();
    const d = run(setup, [...common, "-Commit", v3]), up3 = await has("start", 3), down2 = await has("stop", 2);
    check("new packages are installed beside, then swapped in; still seconds", d.status === 0 && !existsSync(join(root, "polio", "node_modules", "mine.txt")) && !existsSync(join(root, "next")) && !existsSync(join(root, "old-modules")) && up3 - down2 < 25_000, `${((down2 - t) / 1000).toFixed(1)} s of getting ready, away ${((up3 - down2) / 1000).toFixed(1)} s; ${(d.stderr || "").trim().split(/\r?\n/)[0]}`);
    const e = run(setup, [...common, "-Commit", "deadbeefdeadbeef"]);
    check("an update that cannot be had never stops it", e.status !== 0 && !lines().some((l) => l[0] === "stop" && l[1] === "3"), (e.stderr || "").split(/\r?\n/)[0]);
  } finally {
    if (existsSync(join(root, "uninstall.ps1"))) run(join(root, "uninstall.ps1"), ["-Root", root, "-Quiet", "-RemoveSettings"]);
    spawnSync(PS, ["-NoProfile", "-NonInteractive", "-Command", `Remove-Item -Recurse -Force '${key}' -ErrorAction SilentlyContinue`], { windowsHide: true });
  }
}
try { rmSync(tmp, { recursive: true, force: true }); } catch { /* Windows still holds a file; it is in the temp folder */ }
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
