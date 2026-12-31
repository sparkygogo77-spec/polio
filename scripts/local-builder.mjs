#!/usr/bin/env node
// Single-instance, auto-exit Local Builder Workspace host (127.0.0.1:3000 + watchdog 127.0.0.1:47830)
// - Atomic single-instance lock: binds watchdog port 47830 FIRST (exits cleanly on EADDRINUSE) before spawning Next.js.
// - Never overstays: shuts down Next.js cleanly 3 minutes after the last valid localhost /ping (ignoring sleep jumps).
// - Opens the chromeless /workspace window on the right side of the screen beside C-Panel.
import fs from "node:fs";
import net from "node:net";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(process.env.LOCALAPPDATA || os.tmpdir(), "Programs", "Polio Helper", "data");
const LOCK_FILE = path.join(DATA_DIR, "local-builder.lock.json");
const PORT = 3000;
const WATCH_PORT = 47830;
const WORKSPACE_URL = `http://127.0.0.1:${PORT}/workspace`;
const VERSION_URL = `http://127.0.0.1:${PORT}/api/version`;
const WATCH_URL = `http://127.0.0.1:${WATCH_PORT}/ping`;
const IS_DAEMON = process.argv.includes("--daemon");

function findBrowser() {
  const candidates = [
    path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Microsoft", "Edge", "Application", "msedge.exe"),
    path.join(process.env.ProgramFiles || "C:\\Program Files", "Microsoft", "Edge", "Application", "msedge.exe"),
    path.join(process.env.ProgramFiles || "C:\\Program Files", "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
    path.join(process.env.LOCALAPPDATA || "", "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
    path.join(process.env.ProgramFiles || "C:\\Program Files", "Google", "Chrome", "Application", "chrome.exe"),
  ];
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

async function probe(url, timeoutMs = 900) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctrl.signal, redirect: "error" });
    if (!r.ok) return false;
    const data = await r.json();
    return url === WATCH_URL
      ? data?.app === "polio-local-builder" && data.port === PORT && data.ready !== false
      : typeof data?.version === "string" && typeof data.environment === "string" && "builtAt" in data;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

function openWorkspaceRightSide() {
  const browser = findBrowser();
  if (browser) {
    const child = spawn(
      browser,
      [`--app=${WORKSPACE_URL}`, "--window-position=500,24", "--window-size=1390,990"],
      { detached: true, stdio: "ignore", windowsHide: false },
    );
    child.unref();
  } else {
    spawn("cmd.exe", ["/c", "start", "", WORKSPACE_URL], { detached: true, stdio: "ignore", windowsHide: true }).unref();
  }
}

function killTree(pid) {
  if (!pid) return;
  try {
    execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
  } catch {}
}

// Preserve other preview registrations, including edits made while this window was open.
export function registerPreview(lanes) {
  const file = path.join(path.dirname(lanes), "sessions", "test-servers.json");
  const read = () => {
    if (!fs.existsSync(file)) return { items: [] };
    const data = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
    if (!Array.isArray(data?.items)) throw new Error("Invalid preview registry");
    return data;
  };
  const write = (data) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + "." + process.pid + ".tmp";
    try {
      fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
      fs.renameSync(tmp, file);
    } finally { fs.rmSync(tmp, { force: true }); }
  };
  const data = read();
  const id = "local-builder-workspace";
  const entry = { id, url: WORKSPACE_URL, name: "Local Builder Workspace", at: new Date().toISOString(), ownerPid: process.pid };
  const ours = (item) => item?.id === id && item.url === WORKSPACE_URL;
  data.items = [entry, ...data.items.filter((item) => !ours(item))];
  write(data);
  return () => {
    const latest = read();
    const kept = latest.items.filter((item) => !(ours(item) && item.ownerPid === entry.ownerPid && item.at === entry.at));
    if (kept.length !== latest.items.length) write({ ...latest, items: kept });
  };
}

async function runDaemon() {
  let unregister;
  let ready = false;
  let nextProc = null;
  let nextExited = false;
  let shuttingDown = false;
  let lastPing = Date.now();

  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    try { unregister?.(); } catch (e) { console.error(e); }
    if (nextProc && !nextExited) killTree(nextProc.pid);
    try { fs.unlinkSync(LOCK_FILE); } catch {}
    process.exit(0);
  };

  const watchSrv = http.createServer((req, res) => {
    const origin = String(req.headers.origin || "");
    const allowedOrigin = origin === `http://127.0.0.1:${PORT}` || origin === `http://localhost:${PORT}`;
    const headers = { "Content-Type": "application/json", "Cache-Control": "no-store", Vary: "Origin" };
    if (allowedOrigin) headers["Access-Control-Allow-Origin"] = origin;
    if (req.url === "/ping") {
      // Only refresh idle timer for real local Builder page heartbeats
      if (allowedOrigin) lastPing = Date.now();
      res.writeHead(200, headers);
      return res.end(JSON.stringify({ ok: true, app: "polio-local-builder", ready, pid: nextProc?.pid || 0, port: PORT }));
    }
    res.writeHead(404, headers);
    res.end("{}");
  });

  // Bind watchdog port FIRST as atomic single-instance lock before spawning Next.js
  const bound = await new Promise((resolve) => {
    watchSrv.once("error", () => resolve(false));
    watchSrv.listen(WATCH_PORT, "127.0.0.1", () => resolve(true));
  });
  if (!bound) return; // Another daemon already holds the lock

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  const pleoRoot = fs.existsSync("C:\\Users\\Josh\\Downloads\\New folder\\handovers\\lanes.json")
    ? "C:\\Users\\Josh\\Downloads\\New folder"
    : path.resolve(ROOT, "..");
  const lanes = process.env.LANES_FILE || path.join(pleoRoot, "handovers", "lanes.json");
  // Never grant Helper access to a pre-existing listener on the workspace port.
  const free = await new Promise((resolve) => {
    const check = net.createServer();
    check.once("error", () => resolve(false));
    check.listen(PORT, "127.0.0.1", () => check.close(() => resolve(true)));
  });
  if (!free) return shutdown();
  nextProc = spawn(process.execPath, [nextBin, "dev", "-H", "127.0.0.1", "-p", String(PORT)], {
    cwd: ROOT,
    stdio: "ignore",
    windowsHide: true,
    env: {
      ...process.env,
      POLIO_TURBO_ROOT: ROOT,
      POLIO_LOCAL_BUILDER: "1", // every page pings the watchdog (src/app/document.tsx)
      LANES_FILE: lanes,
      LANES_BEATS: process.env.LANES_BEATS || path.join(pleoRoot, "agents", "lanes"),
    },
  });
  nextProc.once("error", shutdown);
  nextProc.once("exit", () => {
    nextExited = true;
    shutdown();
  });

  try { fs.writeFileSync(LOCK_FILE, JSON.stringify({ watchPid: process.pid, nextPid: nextProc.pid, port: PORT, watchPort: WATCH_PORT, startedAt: Date.now() }, null, 2), "utf8"); } catch { return shutdown(); }

  // Wait up to 35s for Next.js to answer /api/version; only open browser if ready
  for (let i = 0; i < 70 && !nextExited; i++) {
    if (await probe(VERSION_URL)) { ready = true; break; }
    await new Promise((r) => setTimeout(r, 500));
  }
  if (!ready || nextExited) return shutdown();

  try { unregister = registerPreview(lanes); } catch (e) { console.error(e); }
  lastPing = Date.now();
  openWorkspaceRightSide();

  let lastTick = Date.now();
  setInterval(() => {
    const now = Date.now();
    if (now - lastTick > 30000) {
      lastTick = now;
      lastPing = now;
      return;
    }
    lastTick = now;
    if (now - lastPing > 180000) shutdown();
  }, 10000).unref();


}

async function main() {
  if (IS_DAEMON) return runDaemon();
  // Probe watchdog first (<50ms) so relaunches always reuse & open cleanly
  if ((await probe(WATCH_URL)) || (await probe(VERSION_URL, 1500))) {
    console.log("Local Builder already running on 127.0.0.1:3000 — reusing single instance.");
    openWorkspaceRightSide();
    return;
  }
  const d = spawn(process.execPath, [fileURLToPath(import.meta.url), "--daemon"], {
    cwd: ROOT,
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  d.unref();
  console.log(`Launched single-instance Local Builder daemon (PID ${d.pid}) on 127.0.0.1:${PORT}`);
}

if (import.meta.main) main().catch((e) => {
  console.error(e);
  process.exit(1);
});
