#!/usr/bin/env node
/**
 * 🪟 SANDFACE2 job 9: runs one test and, every 3 s, writes the PC's free memory and the memory of every headless
 * browser process (chrome-headless-shell / chrome), so a "Target crashed" can be laid next to what the PC had left.
 *   node tests/sandface2-mem.mjs <log.jsonl> -- node --import ../shared/pw-args.mjs tests/zombies-sandbox.mjs <url>
 * Prints the test's own output, then: lowest free memory, highest browser memory, and whether the test said "crashed".
 */
import { spawn, execFileSync } from "node:child_process";
import os from "node:os";
import fs from "node:fs";
const [log, dash, cmd, ...args] = process.argv.slice(2);
if (dash !== "--" || !cmd) { console.error("usage: sandface2-mem.mjs <log> -- <command> [args]"); process.exit(2); }
const browsers = () => {
  try {
    const out = execFileSync("powershell", ["-NoProfile", "-Command", "(Get-Process chrome-headless-shell,chrome -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum"], { encoding: "utf8", timeout: 8000 });
    return Math.round(Number(out.trim() || 0) / 1048576);
  } catch { return -1; }
};
const rows = [];
const sample = () => { const r = { t: Date.now(), freeMB: Math.round(os.freemem() / 1048576), browsersMB: browsers() }; rows.push(r); fs.appendFileSync(log, JSON.stringify(r) + "\n"); };
sample();
const timer = setInterval(sample, 3000);
let said = "";
const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], shell: false });
for (const s of [child.stdout, child.stderr]) s.on("data", (d) => { const t = String(d); said += t; process.stdout.write(t); });
child.on("exit", (code) => {
  clearInterval(timer); sample();
  const low = Math.min(...rows.map((r) => r.freeMB)), high = Math.max(...rows.map((r) => r.browsersMB));
  console.log(`\nmemory: lowest free ${low} MB of ${Math.round(os.totalmem() / 1048576)} MB; headless browsers at most ${high} MB; ${/Target crashed|crashed/i.test(said) ? "CRASHED" : "no crash"}; exit ${code}`);
  process.exit(code ?? 1);
});
