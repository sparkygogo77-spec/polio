/**
 * 🔨 JARNOW: the Helper's "fresh mod jar on one press" door, against a throwaway Pleo folder. No game, no Gradle.
 *   node tests/jarnow-door.mjs
 * A real Helper on a spare port, a real git origin and mod checkout in a temp folder, and stand-ins for
 * agents/heavy-lock.mjs (records take / release) and agents/jar/swap.mjs (each run does what mode.txt says):
 *  - /health lists jars/now; another origin is refused; GET says idle and starts nothing;
 *  - a press takes the build lock, merges origin/main's new commit into the mod folder, keeps a copy of the live jar,
 *    installs the new one, says Done in plain words, gives the lock back; a second press while running is refused;
 *  - a flaky test: one more build (with --no-merge), then done;
 *  - a failing build: failed, the old jar untouched, the lock given back;
 *  - a clash with main: stops before building, merge aborted, the old jar untouched;
 *  - game open: "waits" with the restart offer; the restart press runs swap with --no-build --relaunch and no lock;
 *  - a Helper that restarts mid-run says the run was cut off.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const B = "https://polio-two.vercel.app";
let fails = 0, n = 0;
const ok = (c, what) => { n++; if (c) console.log(`  ok   ${what}`); else { fails++; console.log(`  FAIL ${what}`); } };
const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

const T = mkdtempSync(join(tmpdir(), "jarnow-"));
const pleo = join(T, "pleo"), jarDir = join(pleo, "agents", "jar"), mods = join(T, "mods"), live = join(mods, "lantern-ring-all.jar");
mkdirSync(jarDir, { recursive: true }); mkdirSync(mods);
// the mod's origin (main) and the all-in folder cloned from it
const origin = join(T, "origin.git"), mod = join(T, "mod"), side = join(T, "side");
git(T, "init", "-q", "--bare", "-b", "main", origin);
git(T, "clone", "-q", origin, side);
for (const d of [side]) { git(d, "config", "user.email", "t@t"); git(d, "config", "user.name", "t"); }
writeFileSync(join(side, "A.java"), "one\n"); git(side, "add", "."); git(side, "commit", "-q", "-m", "one"); git(side, "push", "-q", "origin", "HEAD:main");
git(T, "clone", "-q", "-b", "main", origin, mod); git(mod, "config", "user.email", "t@t"); git(mod, "config", "user.name", "t");
git(mod, "checkout", "-q", "-b", "claude/allin-local");
writeFileSync(join(jarDir, "heads.json"), JSON.stringify({ repo: mod, remote: "origin", modsDir: mods, liveJar: "lantern-ring-all.jar", trashDir: join(T, "LanternLive", "_to_delete"), heads: [] }));
writeFileSync(live, "OLD JAR");
writeFileSync(join(pleo, "agents", "heavy-lock.mjs"), `import fs from "node:fs"; fs.appendFileSync(${JSON.stringify(join(T, "lock.log"))}, process.argv.slice(2).join(" ") + "\\n");\n`);
writeFileSync(join(jarDir, "swap.mjs"), `import fs from "node:fs";
const dir = ${JSON.stringify(jarDir)}, live = ${JSON.stringify(live)}, a = process.argv.slice(2);
fs.appendFileSync(dir + "/swap-calls.log", a.join(" ") + "\\n");
const mode = fs.readFileSync(dir + "/mode.txt", "utf8").trim(), runs = fs.readFileSync(dir + "/swap-calls.log", "utf8").split("\\n").length - 1;
if (mode === "fail" || (mode === "flaky" && runs % 2 === 1)) { console.error("swap failed: gradlew build failed; see agents/jar/last-build.log"); process.exit(2); }
fs.writeFileSync(dir + "/last-build.log", "BUILD SUCCESSFUL\\nAll 135 required tests passed\\n");
console.log("12:00:00 ladder: step c (3 class/loader file(s) changed (e.g. a.class)); 3 changed, 0 removed");
if (mode === "waits" && !a.includes("--relaunch")) { fs.writeFileSync(live + ".new", "NEW JAR"); console.log("12:00:01 jar waits at " + live + ".new (game open, classes changed)"); }
else { fs.writeFileSync(live, "NEW JAR " + runs); console.log("12:00:01 jar in place: " + live); }
`);
const mode = (m) => { writeFileSync(join(jarDir, "mode.txt"), m); rmSync(join(jarDir, "swap-calls.log"), { force: true }); rmSync(join(T, "lock.log"), { force: true }); };
const calls = () => (existsSync(join(jarDir, "swap-calls.log")) ? readFileSync(join(jarDir, "swap-calls.log"), "utf8").split("\n").slice(0, -1) : []);
const locks = () => (existsSync(join(T, "lock.log")) ? readFileSync(join(T, "lock.log"), "utf8").trim().split("\n") : []);

const Sv = await import("../helper/server/server.ts");
const Pa = await import("../helper/server/pairing.ts");
const J = await import("../helper/server/jarNow.ts");
const runner = { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) };
const jarNow = new J.JarNow({ pleo, node: process.execPath, pid: 4242 });
const helper = await Sv.startHelperServer({ runner, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B, jarNow });
const P = helper.port;
const call = (method, path, { origin = B, body = {} } = {}) => new Promise((resolve, reject) => {
  const data = method === "POST" ? Buffer.from(JSON.stringify(body)) : null;
  const r = request({ host: "127.0.0.1", port: P, path, method, headers: { host: `127.0.0.1:${P}`, ...(origin ? { origin } : {}), ...(data ? { "content-type": "application/json", "content-length": data.length } : {}) } }, (res) => {
    const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { let j = null; try { j = JSON.parse(Buffer.concat(parts).toString("utf8")); } catch {} resolve({ status: res.statusCode, headers: res.headers, body: j }); });
  });
  r.on("error", reject); if (data) r.write(data); r.end();
});
const ended = async () => { for (let i = 0; i < 300; i++) { const r = await call("GET", "/jars/now"); if (r.body.state !== "running") return r.body; await new Promise((z) => setTimeout(z, 100)); } return { state: "timeout" }; };

try {
  const h = await call("GET", "/health");
  ok(h.body.doors.includes("jars/now"), "/health lists the jars/now door");
  ok((await call("POST", "/jars/now", { origin: "https://evil.example" })).status === 403, "another origin is refused");
  const idle = await call("GET", "/jars/now");
  ok(idle.status === 200 && idle.body.state === "idle" && calls().length === 0, "GET says idle and starts nothing");

  // 1. the whole thing, with a new commit on main
  mode("ok");
  writeFileSync(join(side, "B.java"), "two\n"); git(side, "add", "."); git(side, "commit", "-q", "-m", "two"); git(side, "push", "-q", "origin", "HEAD:main");
  const go = await call("POST", "/jars/now");
  ok(go.status === 200 && go.body.started === true && go.body.state === "running" && go.headers["access-control-allow-origin"] === B, "the Builder's press starts a run");
  const twice = await call("POST", "/jars/now");
  ok(twice.status === 409, "a second press while it runs is refused");
  let s = await ended();
  ok(s.state === "done" && s.result === "installed" && /new jar is in your game/.test(s.says), `done, in plain words (${s.says})`);
  ok(readFileSync(live, "utf8").startsWith("NEW JAR"), "the new jar is in the mods folder");
  ok(s.backup && readFileSync(s.backup, "utf8") === "OLD JAR" && s.backup.includes(join("LanternLive", "jars", "backups")), "the old jar is kept in LanternLive\\jars\\backups");
  ok(existsSync(join(mod, "B.java")), "main's new commit was merged into the mod folder first");
  ok(s.tests === "all 135 passed", "the test count comes from the build log");
  const L = locks();
  ok(L.length === 2 && /^take JARNOW .*--pid 4242 --kind gradle$/.test(L[0]) && /^release JARNOW --pid 4242$/.test(L[1]), "the build lock is taken first and given back");
  ok(s.steps.length >= 4 && s.steps.some((x) => /newest code/.test(x.words)), "the steps are listed");
  ok(JSON.parse(readFileSync(join(jarDir, "now.json"), "utf8")).state === "done", "now.json says how it ended");

  // 2. a flaky test: one more build
  mode("flaky");
  await call("POST", "/jars/now"); s = await ended();
  ok(s.state === "done" && calls().length === 2 && calls()[1].includes("--no-merge"), "a tripped test builds once more, without merging again");

  // 3. a failing build
  mode("fail"); writeFileSync(live, "OLD JAR 2");
  await call("POST", "/jars/now"); s = await ended();
  ok(s.state === "failed" && /failed twice/.test(s.says) && /old jar is still in place/.test(s.says), `a failed build says so (${s.says})`);
  ok(readFileSync(live, "utf8") === "OLD JAR 2", "a failed build leaves the old jar where it is");
  ok(locks().some((l) => l.startsWith("release")), "the lock is given back after a failure");
  ok(Array.isArray(s.tail) && s.tail.some((l) => /swap failed/.test(l)), "the end of the output comes with it");

  // 4. a clash with main
  mode("ok");
  writeFileSync(join(side, "A.java"), "main side\n"); git(side, "commit", "-q", "-am", "main"); git(side, "push", "-q", "origin", "HEAD:main");
  writeFileSync(join(mod, "A.java"), "local side\n"); git(mod, "commit", "-q", "-am", "local");
  await call("POST", "/jars/now"); s = await ended();
  ok(s.state === "failed" && /clashed/.test(s.says) && calls().length === 0, "a clash with main stops before building");
  ok(git(mod, "status", "--porcelain").trim() === "" && readFileSync(join(mod, "A.java"), "utf8").trim() === "local side", "the clash was undone (merge aborted)");
  ok(readFileSync(live, "utf8") === "OLD JAR 2", "and the old jar is untouched");
  git(mod, "reset", "-q", "--hard", "HEAD~1"); git(mod, "merge", "-q", "--no-edit", "origin/main");

  // 5. game open: waits; then the restart press
  mode("waits");
  await call("POST", "/jars/now"); s = await ended();
  ok(s.state === "done" && s.result === "waiting" && /Restart the game with it/.test(s.says), "game open: the jar waits beside, with the restart offer");
  mode("waits");
  await call("POST", "/jars/now", { body: { noBuild: true, relaunch: true } }); s = await ended();
  ok(s.state === "done" && s.result === "installed" && calls()[0] === "--no-build --relaunch" && locks().length === 0, "the restart press puts it in with no build and no lock");

  // 6. a Helper restarted mid-run
  const f = join(jarDir, "now.json");
  writeFileSync(f, JSON.stringify({ state: "running", steps: [{ at: 1, words: "Building" }], startedAt: 1 }));
  const again = new J.JarNow({ pleo, node: process.execPath });
  ok(again.status().state === "failed" && /cut off/.test(again.status().says), "a run cut off by a restart says so");
  ok(J.inGameWords("a", "2 asset(s) and 1 data file(s) only: F3+T and /reload") === "In game: press F3+T, then type /reload.", "resource-only changes say F3+T and /reload");
} finally {
  await helper.close();
  try { rmSync(T, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* Windows still holds a file: the temp folder goes later */ }
}
console.log(`${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
