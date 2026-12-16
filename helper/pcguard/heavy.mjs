#!/usr/bin/env node
// 🛡 PCGUARD: run one heavy job when the Helper's heavy-job line says it is your turn.
//   node helper/pcguard/heavy.mjs <server|build|gradle|browser> "<what>" -- <command and its words>
// Asks the Polio Helper (POST /guard/heavy) every 3 s until go, prints its place while it waits, runs the command,
// and gives the turn back when it ends (or on Ctrl+C). No Helper answering: the job runs at once, and says so.
// HELPER_URL overrides http://127.0.0.1:47821 (tests).
import { spawn } from "node:child_process";

const HELPER = process.env.HELPER_URL || "http://127.0.0.1:47821";
const a = process.argv.slice(2);
const cut = a.indexOf("--");
const [kind, what] = cut >= 0 ? a.slice(0, cut) : a;
const cmd = cut >= 0 ? a.slice(cut + 1) : [];
if (!kind || !cmd.length) { console.error('usage: node helper/pcguard/heavy.mjs <server|build|gradle|browser> "<what>" -- <command...>'); process.exit(2); }
const say = (s) => console.log(`${new Date().toTimeString().slice(0, 8)} ${s}`);
const post = async (p, b) => {
  const r = await fetch(HELPER + p, { method: "POST", headers: { "content-type": "application/json", origin: "https://polio-two.vercel.app" }, body: JSON.stringify(b), signal: AbortSignal.timeout(5000) });
  return r.json();
};

let id = null, last = "";
for (;;) {
  let r;
  try { r = await post("/guard/heavy", id ? { id } : { kind, what: what || kind, pid: process.pid }); }
  catch { say("the Polio Helper did not answer: running now without a turn"); break; }
  if (!r?.ok) { say(`the Helper refused (${r?.error ?? "no answer"}): running now without a turn`); break; }
  id = r.id;
  if (r.go) { say(`your turn (${r.running} of ${r.slots} heavy jobs running)`); break; }
  const line = `waiting: place ${r.place}, ${r.why === "memory" ? "memory is low" : `${r.running} of ${r.slots} heavy jobs running`}`;
  if (line !== last) { say(line); last = line; }
  await new Promise((ok) => setTimeout(ok, 3000));
}
const done = async () => { if (id) { try { await post("/guard/heavy/done", { id }); } catch { /* the Helper lets it go with this pid */ } } };
const child = spawn(cmd[0], cmd.slice(1), { stdio: "inherit", shell: process.platform === "win32", windowsHide: true });
// 🚦 HOLDFIX: the turn follows the job's own process, so it ends the moment the job does
if (id && child.pid) post("/guard/heavy", { id, child: child.pid }).catch(() => { /* the turn still ends with this pid */ });
const bye = () => { child.kill(); };
process.on("SIGINT", bye); process.on("SIGTERM", bye);
child.on("exit", async (code) => { await done(); process.exit(code ?? 1); });
