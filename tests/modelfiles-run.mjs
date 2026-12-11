/**
 * 🗂 MODELFILES helper: this checkout's dev server, hidden and labelled, started only once the test holds its turn in
 * the PC's browser queue (a server started before the wait was stopped while the test waited), warmed, asked every
 * minute while in use (the idle watcher stops a quiet one), stopped at the end.
 *
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/modelfiles.mjs dev:3314
 *
 * A test given `dev:<port>` as its Builder URL calls `startDev(port)` after `chromium.launch()`.
 */
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export async function startDev(port) {
  const dir = process.cwd();
  const root = path.resolve(dir, "..");
  const log = path.join(root, "agents", "running", `${port}.log`);
  const stopPort = () => { try { execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(root, "shared", "stop-port.ps1"), "-Port", String(port)], { stdio: "ignore", windowsHide: true }); } catch { /* none */ } };
  stopPort();
  const out = fs.createWriteStream(log);
  const child = spawn("cmd.exe", ["/d", "/c", "npx", "next", "dev", "--webpack", "-p", String(port)], { cwd: dir, windowsHide: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, NODE_OPTIONS: "--max-old-space-size=8192" } });
  child.stdout.pipe(out); child.stderr.pipe(out);
  child.on("exit", (c) => out.write(`\n[runner] dev server exited ${c} at ${new Date().toISOString()}\n`));
  const label = path.join(root, "agents", "running", `${child.pid}.json`);
  fs.writeFileSync(label, JSON.stringify({ pid: child.pid, session: "MODELFILES", purpose: `Builder copy for lane MODELFILES, port ${port}`, port, log: `agents/running/${port}.log`, created: Date.now() }));
  const base = `http://localhost:${port}`;
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    try { const r = await fetch(`${base}/home`); ok = r.ok; } catch { /* not yet */ }
  }
  const ping = setInterval(() => { fetch(`${base}/api/version`).catch(() => {}); }, 60_000);
  const stop = () => { clearInterval(ping); stopPort(); try { fs.unlinkSync(label); } catch { /* gone */ } out.end(); };
  if (!ok) { stop(); throw new Error(`dev server on ${port} did not answer`); }
  return { base, stop };
}
