/**
 * 🧨 REMOVE: Polio Helper takes itself off the PC, asked from the dock
 * (helper/remove/self-remove.ts, the /remove routes in helper/server/server.ts,
 * the sweep and the check in helper/install/uninstall.ps1).
 *
 *  1. Only a folder whose own installed.json names it is an install.
 *  2. The confirm code is good once, in time, for the plan it came with.
 *  3. Who may ask: the paired dock as J, with the code and the word REMOVE.
 *     The Builder page, another site, no Origin, no token, no code, a wrong
 *     code, a wrong word and a code used before are refused, and nothing is
 *     removed by any of them.
 *  4. The list names every thing, the ones an old install record leaves out
 *     too (desktop shortcuts, Start menu, Startup, Installed apps), and
 *     nothing that points anywhere else.
 *  5. The removal: every listed thing is gone, what still ran out of the
 *     folder is ended, the copy that did it deleted itself, and the
 *     neighbours (another program's shortcut, key and process, the Pleo
 *     folder) are exactly as they were.
 *  6. J's real install, desktop and Start menu are never touched: read before
 *     and after, and the same.
 *
 * Everything this test installs is its own: a temp folder with its own
 * program folder, desktop, Start menu, Startup folder, Pleo and home, and its
 * own registry key under HKCU:\Software\PolioHelperRemoveTest-<pid>. The
 * install has its own instance name, so the real tray's quit signal is not
 * the one it sets. Windows only (the rest is skipped elsewhere).
 *
 * Red on base: there is no helper/remove/self-remove.ts and no /remove route.
 *
 * Runs alone: it installs and removes a whole Helper and reads every running program (about a minute).
 *
 *   node tests/helper-remove.mjs
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { connect } from "node:net";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok === true);
  console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`);
};
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const WIN = process.platform === "win32";
const PS = WIN ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe") : "";
const tmp = mkdtempSync(join(tmpdir(), "helper-remove-"));
const touch = (p, text = "x") => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); };
const testKey = `HKCU:\\Software\\PolioHelperRemoveTest-${process.pid}`;
const started = [];
let server = null;

const finish = async () => {
  for (const c of started) { try { c.kill(); } catch { /* gone already */ } }
  if (server) await server.close().catch(() => {});
  if (WIN) spawnSync(PS, ["-NoProfile", "-NonInteractive", "-Command", `Remove-Item -Path '${testKey}' -Recurse -Force -ErrorAction SilentlyContinue`], { windowsHide: true });
  for (let i = 0; i < 5; i++) { try { rmSync(tmp, { recursive: true, force: true }); break; } catch { await new Promise((r) => setTimeout(r, 500)); } }
  const passed = results.filter(Boolean).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
};

const load = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0]); return null; } };
const SR = await load("../helper/remove/self-remove.ts");
const Sv = await load("../helper/server/server.ts");
const Pa = await load("../helper/server/pairing.ts");
if (!(SR && Sv && Pa)) await finish();

// ---- J's real things: read now, read again at the end --------------------------------
/** Names, sizes and times under a folder, a few levels down; "absent" when it isn't there. namesOnly: names alone. */
const picture = (dir, depth = 2, namesOnly = false) => {
  if (!existsSync(dir)) return "absent";
  const out = [];
  const walk = (d, left) => {
    let names = [];
    try { names = readdirSync(d).sort(); } catch { return; }
    for (const n of names) {
      const p = join(d, n);
      let s; try { s = statSync(p); } catch { continue; }
      // A log or a lock grows while the real helper runs; that is not this test's doing.
      out.push(s.isDirectory() ? `${p}\\` : namesOnly || /\.(log|lock)$/i.test(n) ? p : `${p} ${s.size} ${s.mtimeMs}`);
      if (s.isDirectory() && left > 0 && n !== "node_modules" && n !== ".git" && n !== "logs") walk(p, left - 1);
    }
  };
  walk(dir, depth);
  return createHash("sha256").update(out.join("\n")).digest("hex") + ` (${out.length})`;
};
const listening = (port) => new Promise((ok) => { const s = connect(port, "127.0.0.1"); s.once("connect", () => { s.destroy(); ok(true); }); s.once("error", () => ok(false)); });
// J's real PC is pictured by names only: a removal deletes, it never edits, and the real Helper rewrites its own
// files (helper.json, version.json, data\site-mcp.json, polio\) whenever it updates or restarts, which can turn this
// red when an update lands mid-run (base health, 8 Dec).
const REAL = {
  "the old install folder": [join(homedir(), "PolioHelper"), 1],
  "the install folder": [join(process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"), "Programs", "Polio Helper"), 1],
  "the desktop": [join(homedir(), "Desktop"), 0],
  "the Start menu": [join(process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"), "Microsoft", "Windows", "Start Menu", "Programs"), 2],
};
const realBefore = Object.fromEntries(Object.entries(REAL).map(([k, [dir, depth]]) => [k, picture(dir, depth, true)]));
const realHelperBefore = await listening(47821);
const realKeys = () => spawnSync(PS, ["-NoProfile", "-NonInteractive", "-Command",
  "(Test-Path 'HKCU:\\Software\\Classes\\polio-helper'); @(Get-ChildItem 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall' -ErrorAction SilentlyContinue | Where-Object { $_.PSChildName -like 'PolioHelper*' } | ForEach-Object { $_.PSChildName }) -join ','"], { encoding: "utf8", windowsHide: true }).stdout.trim();
const realKeysBefore = WIN ? realKeys() : "";

// ---- 1. what counts as an install ---------------------------------------------------
console.log("1. which folder is an install");
{
  const a = join(tmp, "one", "Program");
  touch(join(a, "installed.json"), JSON.stringify({ name: "Some Program", root: a, added: [{ kind: "folder", target: a }] }));
  const found = SR.findInstall([undefined, join(tmp, "one", "nothing-here"), a]);
  check("a folder whose installed.json names it is found, with its name", found?.root === a && found.name === "Some Program", JSON.stringify(found));
  const b = join(tmp, "one", "Copy");
  touch(join(b, "installed.json"), JSON.stringify({ name: "Some Program", root: a, added: [{ kind: "folder", target: a }] }));
  check("a copy of that record in another folder is not an install", SR.findInstall([b]) === null);
  const c = join(tmp, "one", "Work");
  touch(join(c, "package.json"), "{}");
  check("a work folder with no record is not an install", SR.findInstall([c, dirname(c)]) === null);
  touch(join(tmp, "one", "Bom", "installed.json"), "\uFEFF" + JSON.stringify({ added: [{ kind: "folder", target: join(tmp, "one", "Bom") }] }));
  check("a record PowerShell wrote with a byte-order mark still reads", SR.findInstall([join(tmp, "one", "Bom")])?.root === join(tmp, "one", "Bom"));
}

// ---- 2. the one-time code --------------------------------------------------------------
console.log("2. the confirm code");
{
  let now = 1_000_000;
  const g = new SR.RemoveGate(() => now);
  check("no code waiting: refused", g.take("anything").ok === false);
  const c1 = g.issue(false);
  check("the code is long and random", typeof c1 === "string" && c1.length >= 24 && c1 !== g.issue(false));
  const c2 = g.issue(true);
  check("an earlier list's code is dead once a new list is made", g.take(c1).ok === false);
  check("…and that wrong try ended the new one too", g.take(c2).ok === false);
  const c3 = g.issue(true);
  const t3 = g.take(c3);
  check("the right code is taken, and carries what its list said (everything)", t3.ok === true && t3.everything === true);
  check("a code is good once", g.take(c3).ok === false);
  const c4 = g.issue();
  now += SR.REMOVE_CODE_MS + 1;
  check("a code older than two minutes is refused", g.take(c4).ok === false);
  check("a code that isn't a string is refused", (g.issue(), g.take({ length: 32 }).ok === false));
}

if (!WIN) { console.log("  (the routes and the removal itself run on Windows only)"); await finish(); }

// ---- the test's own install -------------------------------------------------------------
const instance = `rt${process.pid}`;
const root = join(tmp, "pc", "Programs", "Polio Helper Test");
const state = join(tmp, "pc", "LocalState", "PolioHelperTest");
const desktop = join(tmp, "pc", "Desktop");
const programs = join(tmp, "pc", "StartMenu", "Programs");
const startup = join(programs, "Startup");
const pleo = join(tmp, "pc", "Downloads", "Pleo");
const home = join(tmp, "pc", "home");
const local = join(tmp, "pc", "LocalAppData");
const tempDir = join(tmp, "pc", "Temp");
const classes = `${testKey}\\Classes`;
const apps = `${testKey}\\Uninstall`;
for (const d of [desktop, startup, home, local, tempDir, join(programs, "Polio Helper Test"), join(programs, "Other App")]) mkdirSync(d, { recursive: true });
touch(join(root, "polio", "helper", "server", "main.ts"), "// the program");
touch(join(root, "polio", "runner.mjs"), "setInterval(() => {}, 1000);\n");
touch(join(root, "launch.vbs"), "' launcher");
touch(join(root, "logs", "helper.log"), "a log");
touch(join(root, "cache", "shots", "a.png"), "a picture");
touch(join(root, "helper.json"), JSON.stringify({ pleo }));
touch(join(state, "pairing.json"), "{}");
touch(join(state, "logs", "old.log"), "an old log");
// An old install's record: the folder, the link and the settings. No shortcuts, no Start menu, no Installed apps.
touch(join(root, "installed.json"), JSON.stringify({ name: "Polio Helper Test", instance, root, state, added: [
  { kind: "folder", target: root }, { kind: "registry", target: `${classes}\\polio-helper` }, { kind: "state", target: state },
] }));
touch(join(pleo, "agents", "lane-a", "work.txt"), "J's work");
touch(join(pleo, "handovers", "note.md"), "a note");
touch(join(pleo, "work-thing", "src", "page.tsx"), "code");
touch(join(desktop, "keep.txt"), "J's file");
touch(join(desktop, "Update Polio Helper.cmd"), `@echo off\r\n"powershell.exe" -File "${join(root, "update.ps1")}"\r\n`);
touch(join(desktop, "Other Tool.cmd"), `@echo off\r\n"${join(tmp, "pc", "Programs", "Other App", "run.exe")}"\r\n`);
touch(join(tmp, "pc", "Programs", "Other App", "other.mjs"), "setInterval(() => {}, 1000);\n");

const sq = (s) => `'${s.replace(/'/g, "''")}'`;
const setup = `
$ErrorActionPreference = 'Stop'
$ws = New-Object -ComObject WScript.Shell
function Lnk($file, $target, $arguments, $dir) { $l = $ws.CreateShortcut($file); $l.TargetPath = $target; $l.Arguments = $arguments; if ($dir) { $l.WorkingDirectory = $dir }; $l.Save() }
$wscript = Join-Path $env:SystemRoot 'System32\\wscript.exe'
$launch = ${sq(join(root, "launch.vbs"))}
Lnk ${sq(join(desktop, "Polio Helper.lnk"))} $wscript ('"' + $launch + '" start') ${sq(root)}
Lnk ${sq(join(desktop, "Notepad.lnk"))} (Join-Path $env:SystemRoot 'System32\\notepad.exe') '' ''
Lnk ${sq(join(programs, "Polio Helper Test", "Polio Helper Test.lnk"))} $wscript ('"' + $launch + '" start') ${sq(root)}
Lnk ${sq(join(programs, "Polio Helper Test", "Update Polio Helper Test.lnk"))} 'powershell.exe' ('-File "' + ${sq(join(root, "update.ps1"))} + '"') ''
Lnk ${sq(join(programs, "Polio Helper Test", "Uninstall Polio Helper Test.lnk"))} 'powershell.exe' ('-File "' + ${sq(join(root, "uninstall.ps1"))} + '" -Root "' + ${sq(root)} + '"') ''
Lnk ${sq(join(programs, "Other App", "Other App.lnk"))} (Join-Path $env:SystemRoot 'System32\\notepad.exe') '' ''
Lnk ${sq(join(startup, "Polio Helper Test.lnk"))} $wscript ('"' + $launch + '" start') ''
Lnk ${sq(join(startup, "Other at log on.lnk"))} (Join-Path $env:SystemRoot 'System32\\notepad.exe') '' ''
New-Item -Path ${sq(`${classes}\\polio-helper\\shell\\open\\command`)} -Force | Out-Null
Set-ItemProperty -Path ${sq(`${classes}\\polio-helper\\shell\\open\\command`)} -Name '(default)' -Value ('"' + $wscript + '" "' + $launch + '" "%1"')
New-Item -Path ${sq(`${classes}\\other-link\\shell\\open\\command`)} -Force | Out-Null
Set-ItemProperty -Path ${sq(`${classes}\\other-link\\shell\\open\\command`)} -Name '(default)' -Value 'notepad.exe "%1"'
New-Item -Path ${sq(`${apps}\\PolioHelper-${instance}`)} -Force | Out-Null
Set-ItemProperty -Path ${sq(`${apps}\\PolioHelper-${instance}`)} -Name 'InstallLocation' -Value ${sq(root)}
New-Item -Path ${sq(`${apps}\\OtherApp`)} -Force | Out-Null
Set-ItemProperty -Path ${sq(`${apps}\\OtherApp`)} -Name 'InstallLocation' -Value ${sq(join(tmp, "pc", "Programs", "Other App"))}
`;
touch(join(tmp, "setup.ps1"), setup);
const made = spawnSync(PS, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", join(tmp, "setup.ps1")], { encoding: "utf8", windowsHide: true, timeout: 60000 });
if (made.status !== 0) { check("the test's own install is made", false, (made.stderr || made.stdout).trim().split("\n").slice(-2).join(" ")); await finish(); }
const regHas = (key) => spawnSync(PS, ["-NoProfile", "-NonInteractive", "-Command", `if (Test-Path ${sq(key)}) { exit 0 } else { exit 1 }`], { windowsHide: true }).status === 0;
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

// Something of the program still running out of its folder, and a neighbour that isn't.
const ours = spawn(process.execPath, [join(root, "polio", "runner.mjs")], { stdio: "ignore", windowsHide: true, cwd: tmp });
const neighbour = spawn(process.execPath, [join(tmp, "pc", "Programs", "Other App", "other.mjs")], { stdio: "ignore", windowsHide: true, cwd: tmp });
started.push(ours, neighbour);

const theirs = [
  join(desktop, "keep.txt"), join(desktop, "Other Tool.cmd"), join(desktop, "Notepad.lnk"), join(programs, "Other App", "Other App.lnk"), join(startup, "Other at log on.lnk"),
  join(pleo, "agents", "lane-a", "work.txt"), join(pleo, "handovers", "note.md"), join(pleo, "work-thing", "src", "page.tsx"), join(tmp, "pc", "Programs", "Other App", "other.mjs"),
];
const oursOnDisk = [
  root, state, join(desktop, "Polio Helper.lnk"), join(desktop, "Update Polio Helper.cmd"), join(programs, "Polio Helper Test"), join(startup, "Polio Helper Test.lnk"),
];
const allThere = () => oursOnDisk.every((p) => existsSync(p)) && regHas(`${classes}\\polio-helper`) && regHas(`${apps}\\PolioHelper-${instance}`) && alive(ours.pid);
const pleoBefore = picture(pleo, 6);

// ---- the helper's server, with this install behind it -------------------------------------
const shown = [];
const pairing = new Pa.Pairing({ show: (c) => shown.push(c), file: join(tmp, "serverstate", "pairing.json") });
const fakeRunner = { subscribe: () => () => {}, snapshot: () => [], submit: () => { throw new Error("not in this test"); }, control: async () => ({ ok: false, error: "not in this test" }) };
const remover = SR.selfRemover({
  root, program: "Polio Helper Test", script: join(ROOT, "helper", "install", "uninstall.ps1"), tempDir,
  args: ["-DesktopDir", desktop, "-ProgramsDir", programs, "-StartupDir", startup, "-ClassesKey", classes, "-AppsKey", apps, "-Pleo", pleo, "-UserHome", home, "-LocalAppData", local],
});
server = await Sv.startHelperServer({ runner: fakeRunner, pairing, port: 0, remove: remover });
const port = server.port;
const DOCK = `http://127.0.0.1:${port}`;
const call = (path, { origin, token, body = {}, method = "POST" } = {}) => new Promise((ok, bad) => {
  const text = JSON.stringify(body);
  const req = httpRequest({ host: "127.0.0.1", port, path, method, headers: {
    host: `127.0.0.1:${port}`, "content-type": "application/json", "content-length": Buffer.byteLength(text),
    ...(origin ? { origin } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}),
  } }, (res) => {
    let out = "";
    res.on("data", (c) => { out += c; });
    res.on("end", () => { let json = {}; try { json = JSON.parse(out); } catch { /* not JSON */ } ok({ status: res.statusCode, ...json }); });
  });
  req.on("error", bad);
  req.end(text);
});
pairing.start();
const paired = pairing.finish(shown.at(-1));
const token = paired.ok ? paired.token : "";

// ---- 3. who may ask -----------------------------------------------------------------------
console.log("3. who may remove the helper");
{
  const J = { by: "j" };
  const r1 = await call("/remove/plan", { origin: Sv.BUILDER_ORIGIN, body: J });
  check("the Builder page itself can't ask for the list", r1.status === 403 && !r1.code, `${r1.status} ${r1.error}`);
  const r2 = await call("/remove", { origin: Sv.BUILDER_ORIGIN, body: { ...J, code: "x", typed: "REMOVE" } });
  check("…or for the removal", r2.status === 403, `${r2.status} ${r2.error}`);
  const r3 = await call("/remove/plan", { origin: "https://evil.example", token, body: J });
  check("another site is refused, token or not", r3.status === 403 && !r3.code, `${r3.status}`);
  const r4 = await call("/remove/plan", { token, body: J });
  check("a request with no Origin (a script on the PC) is refused, token or not", r4.status === 403 && !r4.code, `${r4.status}`);
  const r5 = await call("/remove/plan", { origin: DOCK, body: J });
  check("the dock without the pairing token is refused", r5.status === 401 && !r5.code, `${r5.status}`);
  const r6 = await call("/remove/plan", { origin: DOCK, token: "not-the-token", body: J });
  check("…and with a wrong token", r6.status === 401 && !r6.code, `${r6.status}`);
  const r7 = await call("/remove/plan", { origin: DOCK, token, body: { by: "runner" } });
  check("the paired dock, but not as J: refused", r7.status === 403 && !r7.code, `${r7.status} ${r7.error}`);
  const r8 = await call("/remove/plan", { origin: DOCK, token, method: "GET" });
  check("a GET is refused", r8.status === 405, `${r8.status}`);
  const r9 = await call("/remove", { origin: DOCK, token, body: { ...J, typed: "REMOVE" } });
  check("the removal with no code is refused", r9.status === 403, `${r9.status} ${r9.error}`);
  const p1 = await call("/remove/plan", { origin: DOCK, token, body: J });
  check("the paired dock as J gets the list and a code", p1.status === 200 && p1.ok === true && typeof p1.code === "string" && p1.word === "REMOVE", `${p1.status} ${p1.error ?? ""}`);
  const r10 = await call("/remove", { origin: DOCK, token, body: { ...J, code: `${p1.code}x`, typed: "REMOVE" } });
  check("a wrong code is refused", r10.status === 403, `${r10.status} ${r10.error}`);
  const r11 = await call("/remove", { origin: DOCK, token, body: { ...J, code: p1.code, typed: "REMOVE" } });
  check("…and that try ended the real code", r11.status === 403, `${r11.status} ${r11.error}`);
  const p2 = await call("/remove/plan", { origin: DOCK, token, body: J });
  const r12 = await call("/remove", { origin: DOCK, token, body: { ...J, code: p2.code, typed: "remove" } });
  check("the right code without the word REMOVE is refused", r12.status === 400, `${r12.status} ${r12.error}`);
  const r13 = await call("/remove", { origin: DOCK, token, body: { ...J, code: p2.code, typed: "REMOVE" } });
  check("…and the code can't be used again with the word", r13.status === 403, `${r13.status} ${r13.error}`);
  const p3 = await call("/remove/plan", { origin: DOCK, token, body: J });
  const r14 = await call("/remove", { origin: Sv.BUILDER_ORIGIN, body: { ...J, code: p3.code, typed: "REMOVE" } });
  check("a real code sent from the Builder page is refused", r14.status === 403, `${r14.status}`);
  const r15 = await call("/remove", { origin: DOCK, token, body: { by: "runner", code: p3.code, typed: "REMOVE" } });
  check("a real code, but not as J: refused", r15.status === 403, `${r15.status} ${r15.error}`);
  await new Promise((r) => setTimeout(r, 1500));
  check("after every refusal, the whole install is still there and still running", allThere());
  check("…and nothing was copied out to run", readdirSync(tempDir).length === 0, readdirSync(tempDir).join(" "));

  const bare = await Sv.startHelperServer({ runner: fakeRunner, pairing, port: 0 });
  const nb = await new Promise((ok) => {
    const text = JSON.stringify(J);
    const req = httpRequest({ host: "127.0.0.1", port: bare.port, path: "/remove/plan", method: "POST", headers: { host: `127.0.0.1:${bare.port}`, origin: `http://127.0.0.1:${bare.port}`, authorization: `Bearer ${token}`, "content-type": "application/json", "content-length": Buffer.byteLength(text) } },
      (res) => { let out = ""; res.on("data", (c) => { out += c; }); res.on("end", () => ok({ status: res.statusCode, ...JSON.parse(out || "{}") })); });
    req.end(text);
  });
  await bare.close();
  check("a helper run from a work folder (no install) says there is nothing to remove", nb.status === 404 && /setup/.test(nb.error ?? ""), `${nb.status} ${nb.error}`);
}

// ---- 4. the list ----------------------------------------------------------------------------
console.log("4. what the list names");
const plan = await call("/remove/plan", { origin: DOCK, token, body: { by: "j" } });
{
  const has = (kind, target) => (plan.removes ?? []).some((r) => r.kind === kind && r.target.toLowerCase() === target.toLowerCase());
  const all = (plan.removes ?? []).map((r) => `${r.kind} ${r.target}`);
  check("the program folder, its settings and its link (the record's own lines)", has("folder", root) && has("state", state) && has("registry", `${classes}\\polio-helper`), all.join(" | "));
  check("the desktop shortcut and the desktop Update file, which the record leaves out", has("desktop", join(desktop, "Polio Helper.lnk")) && has("desktop", join(desktop, "Update Polio Helper.cmd")), all.join(" | "));
  check("the three Start menu shortcuts", ["Polio Helper Test", "Update Polio Helper Test", "Uninstall Polio Helper Test"].every((n) => has("shortcut", join(programs, "Polio Helper Test", `${n}.lnk`))), all.join(" | "));
  check("the start-with-Windows shortcut", has("shortcut", join(startup, "Polio Helper Test.lnk")));
  check("the Installed apps entry", has("apps", `${apps}\\PolioHelper-${instance}`));
  check("what is still running out of the folder is named as ended", (plan.ends ?? []).some((e) => e.endsWith(` ${ours.pid}`)) && !(plan.ends ?? []).some((e) => e.endsWith(` ${neighbour.pid}`) || e.endsWith(` ${process.pid}`)), (plan.ends ?? []).join(" | "));
  const stray = all.filter((l) => /Other|Notepad|keep\.txt|other-link|OtherApp|Pleo/i.test(l) && !l.toLowerCase().includes(root.toLowerCase()));
  check("nothing of another program, and nothing in Pleo", stray.length === 0, stray.join(" | "));
  const inTest = all.every((l) => l.toLowerCase().includes(tmp.toLowerCase()) || l.includes(testKey));
  check("every line is inside this test's own folder or key", inTest, all.filter((l) => !(l.toLowerCase().includes(tmp.toLowerCase()) || l.includes(testKey))).join(" | "));
  check("it says what it leaves (the lanes' folders in Pleo)", (plan.left ?? []).some((l) => /Pleo/.test(l.what)), (plan.left ?? []).map((l) => l.what).join(" | "));
  check("making the list removed nothing", allThere());
}

// ---- 5. the removal ---------------------------------------------------------------------------
console.log("5. the removal");
{
  const go = await call("/remove", { origin: DOCK, token, body: { by: "j", code: plan.code, typed: "REMOVE" } });
  check("the paired dock as J, with the code and the word: it starts", go.status === 200 && go.removing === true && typeof go.receipt === "string", `${go.status} ${go.error ?? ""}`);
  const again = await call("/remove/plan", { origin: DOCK, token, body: { by: "j" } });
  check("while it runs, a second removal can't be started", again.status === 409, `${again.status}`);
  const receipt = go.receipt ?? "";
  check("it runs from a copy outside the folder it deletes", receipt.toLowerCase().startsWith(tempDir.toLowerCase()) && !receipt.toLowerCase().startsWith(root.toLowerCase()), receipt);
  let text = "";
  const until = Date.now() + 120_000;
  while (Date.now() < until) {
    try { text = readFileSync(receipt, "utf8"); } catch { text = ""; }
    if (/is removed/.test(text) && !existsSync(join(dirname(receipt), "remove.ps1"))) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  const tail = text.trim().split(/\r?\n/).slice(-3).join(" / ");
  check("it finishes and says so", /Polio Helper Test is removed\.\s*$/.test(text.trim()), tail);
  check("the program folder is gone, logs and cache with it", !existsSync(root));
  check("its settings are gone", !existsSync(state));
  check("the desktop shortcut and the Update file are gone", !existsSync(join(desktop, "Polio Helper.lnk")) && !existsSync(join(desktop, "Update Polio Helper.cmd")));
  check("its Start menu folder is gone", !existsSync(join(programs, "Polio Helper Test")));
  check("its start-with-Windows shortcut is gone", !existsSync(join(startup, "Polio Helper Test.lnk")));
  check("the polio-helper:// link is gone", !regHas(`${classes}\\polio-helper`));
  check("the Installed apps entry is gone", !regHas(`${apps}\\PolioHelper-${instance}`));
  check("what was running out of the folder is ended", !alive(ours.pid), `node ${ours.pid}: ${text.split(/\r?\n/).filter((l) => /^(END process|  Windows gave only part)/.test(l)).join(" / ")}`);
  check("it checked each thing itself: GONE for all, STILL for none", /^GONE folder /m.test(text) && /^GONE desktop /m.test(text) && /^GONE apps /m.test(text) && !/^STILL /m.test(text), text.split(/\r?\n/).filter((l) => /^STILL /.test(l)).join(" | "));
  check("the copy that did it deleted itself", !existsSync(join(dirname(receipt), "remove.ps1")), readdirSync(dirname(receipt)).join(" "));

  check("the neighbours' files are all still there", theirs.every((p) => existsSync(p)), theirs.filter((p) => !existsSync(p)).join(" | "));
  check("the Startup folder and the Start menu itself are still there", existsSync(startup) && existsSync(programs) && existsSync(desktop));
  check("another program's link and Installed apps entry are still there", regHas(`${classes}\\other-link`) && regHas(`${apps}\\OtherApp`));
  check("another program's process is still running, and so is this test", alive(neighbour.pid) && alive(process.pid));
  check("the Pleo folder is exactly as it was", picture(pleo, 6) === pleoBefore);
}

// ---- 6. J's real install -----------------------------------------------------------------------
console.log("6. the real install on this PC");
for (const [k, [dir, depth]] of Object.entries(REAL)) check(`${k} is as it was (${dir})`, picture(dir, depth, true) === realBefore[k], `${realBefore[k]} -> ${picture(dir, depth, true)}`);
check("the real polio-helper:// link and Installed apps entries are as they were", realKeys() === realKeysBefore, `${realKeysBefore} -> ${realKeys()}`);
check(`the real helper is ${realHelperBefore ? "still running" : "still not running"} (port 47821)`, (await listening(47821)) === realHelperBefore);

await finish();
