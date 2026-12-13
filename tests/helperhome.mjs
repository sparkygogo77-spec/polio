/**
 * 🧰 HELPERHOME: Update Polio Helper really runs, says how it went, and the Feed's copies cost no Vercel deploy.
 *   node tests/helperhome.mjs       (no server, no browser; Windows for parts 1 and 2)
 *  1. the real spawner, from a program that ends at once (as the Helper does): the script runs, in a folder with spaces
 *     (spawned `detached`, as before, PowerShell ended without running a line);
 *  2. the real update.ps1 against a stand-in Builder: updated, failed with its reason, already live, never back to an older one;
 *  3. GET /helper/update's words from update.ps1's file, and a run Windows never started;
 *  4. liveLag: late only after LATE_MS, counts merges on base, Vercel's words; a failed look is never "late";
 *  5. every Feed copy carries a vercel.json that turns deploys off.
 * Covers: helper/server/selfUpdate.ts, helper/server/liveLag.ts, helper/install/update.ps1, helper/server/feedSnapshot.ts
 */
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const U = await import("../helper/server/selfUpdate.ts");
const L = await import("../helper/server/liveLag.ts");
const S = await import("../helper/server/feedSnapshot.ts");
const dir = mkdtempSync(join(tmpdir(), "helper home "));
const wait = async (f, ms = 30_000) => { for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 200))) if (f()) return true; return false; };
const run = (file, args) => new Promise((done) => { const c = spawn(file, args, { stdio: "ignore", windowsHide: true }); c.on("exit", done); });
try {
  if (process.platform === "win32") {
    const inst = join(dir, "Polio Helper"); mkdirSync(inst);
    const mark = join(inst, "ran.txt");
    writeFileSync(join(inst, "update.ps1"), "param([switch]$NoWait)\nSet-Content (Join-Path $PSScriptRoot 'begun.txt') 1\nStart-Sleep 2\nSet-Content (Join-Path $PSScriptRoot 'ran.txt') \"nowait=$NoWait\"\n");
    const url = new URL("../helper/server/selfUpdate.ts", import.meta.url).href;
    const parent = join(dir, "parent.mjs");
    /* The stand-in Helper leaves as the real one does: once update.ps1 has begun (that is what tells it to quit), not after a fixed time. */
    writeFileSync(parent, `import { existsSync } from "node:fs";\nconst U = await import(${JSON.stringify(url)});\nconst r = new U.SelfUpdate({ installDir: ${JSON.stringify(inst)} }).start();\nif (!r.started) process.exit(3);\nconst end = Date.now() + 90000;\nsetInterval(() => { if (existsSync(${JSON.stringify(join(inst, "begun.txt"))})) process.exit(0); if (Date.now() > end) process.exit(4); }, 50);\n`);
    assert.equal(await run(process.execPath, ["--experimental-strip-types", parent]), 0);
    assert.ok(await wait(() => existsSync(mark)), "the press really runs update.ps1, and it outlives the Helper");
    assert.match(readFileSync(mark, "utf8"), /nowait=True/);
    console.log("1. a press runs the updater: ok");

    /* 2. the real update.ps1 */
    const repo = join(inst, "polio"); mkdirSync(repo);
    const git = (...a) => execFileSync("git", ["-C", repo, "-c", "user.name=t", "-c", "user.email=t@t.test", ...a], { encoding: "utf8" }).trim();
    git("init", "-q"); git("commit", "-q", "--allow-empty", "-m", "one"); const one = git("rev-parse", "HEAD");
    git("commit", "-q", "--allow-empty", "-m", "two"); const two = git("rev-parse", "HEAD");
    const web = { commit: "c".repeat(40), script: "# Polio Helper\nparam($Commit,$Name,$Root,$Pleo,$Port)\nSet-Content (Join-Path $Root 'installed.txt') $Commit\n" };
    const srv = createServer((q, r) => {
      if (q.url === "/api/version") { r.setHeader("content-type", "application/json"); return r.end(JSON.stringify({ commit: web.commit, short: web.commit.slice(0, 7) })); }
      r.setHeader("content-type", "text/plain"); r.end(web.script);
    });
    await new Promise((r) => srv.listen(0, "127.0.0.1", r));
    const at = `http://127.0.0.1:${srv.address().port}`, data = join(inst, "data"); mkdirSync(join(data, "logs"), { recursive: true });
    writeFileSync(join(inst, "helper.json"), JSON.stringify({ repo, pleo: dir, port: 1, state: data, logs: join(data, "logs") }));
    writeFileSync(join(inst, "installed.json"), JSON.stringify({ name: "T", versionUrl: `${at}/api/version`, scriptUrl: `${at}/install.ps1` }));
    writeFileSync(join(inst, "update.ps1"), readFileSync(fileURLToPath(new URL("../helper/install/update.ps1", import.meta.url))));
    const go = async () => { await run(U.powershellPath(), ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(inst, "update.ps1"), "-NoWait"]); return new U.SelfUpdate({ installDir: inst, stateDir: data }).status(); };
    let st = await go();
    assert.equal(st.state, "done", st.says); assert.match(st.says, /updated to ccccccc/);
    assert.equal(readFileSync(join(inst, "installed.txt"), "utf8").trim(), web.commit);
    web.script = "# Polio Helper\nthrow 'npm ci failed (exit 1).'"; st = await go();
    assert.equal(st.state, "failed"); assert.match(st.says, /npm ci failed/);
    web.script = "<html>"; st = await go();
    assert.equal(st.state, "failed"); assert.match(st.says, /did not hand out the installer/);
    web.commit = two; st = await go(); assert.equal(st.state, "done"); assert.match(st.says, /already on/);
    web.commit = one; st = await go(); assert.equal(st.state, "done"); assert.match(st.says, /already newer/);
    srv.close();
    console.log("2. update.ps1 says how it went: ok");
  }

  const d3 = join(dir, "three"); mkdirSync(d3); writeFileSync(join(d3, "update.ps1"), "");
  let now = 1_000_000; const sent = [];
  const up = new U.SelfUpdate({ installDir: d3, stateDir: d3, powershell: "ps", now: () => now, spawn: (f, a) => sent.push(a) });
  assert.equal(up.status().state, "idle");
  up.start(); assert.equal(up.status().state, "running");
  assert.equal(up.start().started, false, "one at a time");
  now += U.UPDATE_SILENT_MS + 1;
  assert.match(up.status().says, /did not run the updater/);
  assert.equal(up.start().started, true, "a press that never ran can be pressed again at once");
  assert.equal(sent.length, 2);
  console.log("3. the Helper's answer: ok");

  const t0 = Date.parse("2026-12-11T18:18:00Z"), c = (sha, p, date) => ({ sha, parents: p.map((x) => ({ sha: x })), commit: { committer: { date } } });
  let down = false;
  const f = async (url) => {
    if (down) return { ok: false, status: 503, json: async () => ({}) };
    const body = url.endsWith("/api/version") ? { commit: "live" }
      : url.includes("/compare/live...") ? { commits: [c("lane", ["live"], "2026-12-11T17:00:00Z"), c("m1", ["live", "lane"], "2026-12-11T18:18:00Z"), c("m2", ["m1", "x"], "2026-12-11T18:38:00Z")] }
      : { statuses: [{ context: "Vercel", description: "Deployment rate limited" }] };
    return { ok: true, status: 200, json: async () => body };
  };
  const lag = new L.LiveLag({ branch: "base", token: async () => "t", fetch: f, repo: "o/r" });
  assert.equal((await lag.tick(t0 + 5 * 60_000)).late, false, "a merge of 5 minutes ago is not late");
  const late = await lag.tick(t0 + 40 * 60_000);
  assert.deepEqual([late.late, late.merges, late.since, late.vercel], [true, 2, t0, "Deployment rate limited"]);
  down = true; const bad = await lag.tick(t0 + 50 * 60_000);
  assert.equal(bad.late, false); assert.ok(bad.error);
  console.log("4. merged but not live: ok");

  const trees = [], blobs = new Map(); let n = 0, put = null;
  const gh = async (url, i = {}) => {
    const b = i.body ? JSON.parse(i.body) : null, m = i.method ?? "GET", say = (status, data = {}) => ({ ok: status < 300, status, json: async () => data });
    if (url.endsWith("/git/blobs")) { const sha = `b${++n}`; blobs.set(sha, Buffer.from(b.content, "base64").toString()); return say(201, { sha }); }
    if (url.endsWith("/git/trees")) { trees.push(b.tree); return say(201, { sha: "t" }); }
    if (url.includes("/contents/vercel.json") && m === "PUT") { put = b; return say(201); }
    if (url.includes("/contents/")) return say(404);
    return say(200, { sha: "x" });
  };
  const h = join(dir, "handovers"); mkdirSync(h); writeFileSync(join(h, "lanes.json"), JSON.stringify({ lanes: [], decisions: [] }));
  const fs = await new S.FeedSync({ lanesFile: join(h, "lanes.json"), modelHome: dir, token: async () => "t", fetch: gh, api: "https://gh.test", repo: "o/r" }).tick();
  assert.equal(fs.error, null);
  const off = (s) => assert.equal(JSON.parse(s).git.deploymentEnabled, false);
  off(blobs.get(trees[0].find((e) => e.path === "vercel.json").sha));
  off(Buffer.from(put.content, "base64").toString());
  console.log("5. the Feed's copies cost no deploy: ok\n\nall passed");
} finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
