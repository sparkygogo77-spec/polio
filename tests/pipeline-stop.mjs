#!/usr/bin/env node
/**
 * 🛠 PIPELINE (J, 12 Dec 2026: "theyre all mentioning a long wait"): stopping a program always ends. No browser, no server.
 *   1. taskkill that never answers: the program is ended directly within the limit, and the answer says it is gone;
 *   2. taskkill that fails: the same, at once; a program that will not go is answered "no";
 *   3. taskkill that works: nothing else is tried;
 *   4. on this PC, a real program with a child is stopped, both of them.
 *   node tests/pipeline-stop.mjs
 *
 * Covers: helper/pcguard/stopTree.ts
 */
import { spawn } from "node:child_process";
import { stopTree } from "../helper/pcguard/stopTree.ts";

let failed = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "  ok  " : " FAIL "} ${name}${ok || !extra ? "" : `  (${extra})`}`); if (!ok) failed++; };
const fake = (run) => { const killed = []; return { killed, deps: { run, kill: (p) => killed.push(p), alive: (p) => !killed.includes(p), platform: "win32", limitMs: 200 } }; };

{ const f = fake(() => {}); const t = Date.now(); const gone = await stopTree(77, f.deps); check("a taskkill that hangs does not hang the stop", gone && Date.now() - t < 3000 && f.killed[0] === 77, `${gone} after ${Date.now() - t} ms`); }
{ const f = fake((_f, _a, _o, done) => done(new Error("no"))); check("a taskkill that fails: ended directly", (await stopTree(78, f.deps)) && f.killed.length === 1); }
{ const f = fake((_f, _a, _o, done) => done(new Error("no"))); check("a program that will not go: the answer is no", (await stopTree(79, { ...f.deps, kill: () => { throw new Error("denied"); }, alive: () => true })) === false); }
{ const f = fake((_f, a, o, done) => { f.args = a; f.limit = o.timeout; done(null); }); const ok = await stopTree(80, f.deps); check("a taskkill that works: nothing else is tried, and it had a limit", ok && f.killed.length === 0 && f.limit === 200 && f.args.join(" ") === "/PID 80 /T /F"); }
if (process.platform === "win32") {
  const p = spawn(process.execPath, ["-e", "const c=require('child_process').spawn(process.execPath,['-e','setInterval(()=>{},1e3)'],{windowsHide:true});console.log(c.pid);setInterval(()=>{},1e3)"], { windowsHide: true });
  const kid = Number(await new Promise((r) => p.stdout.once("data", (d) => r(String(d).trim()))));
  const gone = await stopTree(p.pid);
  await new Promise((r) => setTimeout(r, 500));
  const alive = (x) => { try { process.kill(x, 0); return true; } catch { return false; } };
  check("a real program and its child are both stopped", gone && !alive(p.pid) && !alive(kid), `${gone} ${alive(p.pid)} ${alive(kid)}`);
  if (alive(kid)) process.kill(kid);
}
console.log(failed ? `${failed} FAILED` : "all ok");
process.exit(failed ? 1 : 0);
