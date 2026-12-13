/**
 * 📦 SETUP: Polio Helper installs like a normal Windows program
 * (handovers/open/setup-audit.md).
 *
 * A throwaway install into a temp folder, with its own name
 * ("Polio Helper (test <pid>)"), its own link key, Start menu, Startup and
 * desktop folders, never started, then checked and uninstalled:
 *  1. one program folder holds the code, settings (data\), logs, launcher,
 *     update, uninstall, version.json and installed.json;
 *  2. a real Installed apps entry (HKCU Uninstall) with name, version,
 *     publisher, location and an uninstall command that names the folder;
 *  3. the Start menu has Polio Helper, Update and Uninstall;
 *  4. settings move over from an old-style install, and its desktop
 *     shortcuts point at the new one;
 *  5. a test folder gets its own lock and quit signal, so it can never stop
 *     the real Helper;
 *  6. running setup again updates in place (new commit, same folder, pairing kept);
 *  7. the Helper reports its version and commit on GET /health;
 *  8. the Installed apps uninstall command removes everything but settings;
 *     with -RemoveSettings nothing is left.
 *
 * Red on base: install.ps1 has no -Name, writes no Installed apps entry and
 * no version.json, and /health has no version.
 *
 * Runs alone: it installs, updates and removes a whole Helper (1.7 minutes on J's PC, close to a batch's time limit).
 *
 *   node tests/helper-install-setup.mjs
 */
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok === true);
  console.log(`${ok === true ? "PASS" : "FAIL"}  ${name}${ok === true || !detail ? "" : `\n      ${detail}`}`);
};
const done = () => {
  const passed = results.filter(Boolean).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
};

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");

// ---- what any platform can check ----------------------------------------------
const V = await import("../helper/install/version.ts").catch(() => null);
check("helper/install/version.ts says which Helper this is", typeof V?.readInstalled === "function");
const Sv = await import("../helper/server/server.ts");
const Pa = await import("../helper/server/pairing.ts");
check("Polio Helper Setup.cmd is next to install.ps1 and runs it at the live commit",
  existsSync(join(ROOT, "helper/install/Polio Helper Setup.cmd")) && /api\/version/.test(read("helper/install/Polio Helper Setup.cmd")) && /-Commit \$v\.commit/.test(read("helper/install/Polio Helper Setup.cmd")));
check("the tray gives the helper its data folder and port from helper.json", /'--state'/.test(read("helper/install/tray.ps1")) && /'--port'/.test(read("helper/install/tray.ps1")) && /PolioHelperTray\$instance/.test(read("helper/install/tray.ps1")));
check("the lane guard knows the new folder name", /Polio \?Helper/.test(read("helper/agents/guard.ts")));
if (process.platform !== "win32") { console.log("(the install itself is Windows only)"); done(); }

const tmp = mkdtempSync(join(tmpdir(), "polio-setup-"));
const PS = "powershell.exe";
const ps = (script, args, file = join(ROOT, "helper", "install", script)) => spawnSync(PS, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", file, ...args],
  { encoding: "utf8", windowsHide: true, timeout: 180000 });
const said = (r) => `${r.stdout}\n${r.stderr}`;
const psJson = (cmd) => { const r = spawnSync(PS, ["-NoProfile", "-NonInteractive", "-Command", cmd], { encoding: "utf8", windowsHide: true }); try { return JSON.parse(r.stdout || "null"); } catch { return null; } };
const regHas = (key) => psJson(`if (Test-Path '${key}') { 'true' } else { 'false' }`) === true;
const gitExe = (spawnSync("where.exe", ["git"], { encoding: "utf8" }).stdout.split(/\r?\n/)[0] ?? "").trim();
const testKey = `HKCU:\\Software\\PolioHelperSetupTest-${process.pid}`;
const APPS = "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall";
const NAME = `Polio Helper (test ${process.pid})`;
const root = join(tmp, "Programs", "Polio Helper test");
const startMenu = join(tmp, "StartMenu", NAME);
const desktop = join(tmp, "Desktop");
const oldRoot = join(tmp, "home", "PolioHelper");
const oldState = join(tmp, "local", "PolioHelper");
const common = ["-Name", NAME, "-Root", root, "-Pleo", join(tmp, "Pleo"), "-ClassesKey", `${testKey}\\Classes`, "-AppsKey", APPS,
  "-TaskName", `PolioHelperSetupTest-${process.pid}`, "-StartupDir", join(tmp, "Startup"), "-StartMenuDir", startMenu, "-DesktopDir", desktop,
  "-OldRoot", oldRoot, "-OldState", oldState, "-Node", process.execPath, "-Git", gitExe, "-UserHome", join(tmp, "home"), "-Claude", join(tmp, "claude.exe"),
  "-NoDeps", "-NoStart", "-NoTask"];
let appKey = null;
const made = [];

try {
  // a tiny origin repo: the real uninstall.ps1, a stand-in tray, two commits
  const origin = join(tmp, "origin");
  mkdirSync(join(origin, "helper", "install"), { recursive: true });
  for (const f of ["uninstall.ps1", "update.ps1"]) copyFileSync(join(ROOT, "helper", "install", f), join(origin, "helper", "install", f));
  writeFileSync(join(origin, "helper", "install", "tray.ps1"), "# first\n");
  const git = (...a) => execFileSync(gitExe, ["-C", origin, "-c", "user.name=t", "-c", "user.email=t@t", ...a], { stdio: "pipe", windowsHide: true }).toString().trim();
  git("init", "-q", "-b", "claude/template-ui-website-builder-11bfgl");
  git("add", "."); git("commit", "-q", "-m", "first");
  const first = git("rev-parse", "HEAD");
  writeFileSync(join(origin, "helper", "install", "tray.ps1"), "# second\n");
  git("commit", "-q", "-am", "second");
  const second = git("rev-parse", "HEAD");

  // an old-style install (%USERPROFILE%\PolioHelper) with its desktop shortcuts
  mkdirSync(oldRoot, { recursive: true }); mkdirSync(oldState, { recursive: true }); mkdirSync(desktop, { recursive: true });
  writeFileSync(join(oldRoot, "helper.json"), JSON.stringify({ tokensPerDay: 3000000 }));
  writeFileSync(join(oldState, "pairing.json"), JSON.stringify({ hash: "kept" }));
  writeFileSync(join(desktop, "Update Polio Helper.cmd"), `@echo off\r\npowershell.exe -File "${join(oldRoot, "update-helper.ps1")}"\r\n`);
  spawnSync(PS, ["-NoProfile", "-NonInteractive", "-Command", `$l = (New-Object -ComObject WScript.Shell).CreateShortcut('${join(desktop, "Polio Helper.lnk")}'); $l.TargetPath = "$env:SystemRoot\\System32\\wscript.exe"; $l.Arguments = '"${join(oldRoot, "launch.vbs")}" start'; $l.Save()`], { windowsHide: true });

  // ---- install ---------------------------------------------------------------
  console.log("install into a temp folder");
  const inst = ps("install.ps1", [...common, "-From", origin, "-Commit", first]);
  check("install succeeds", inst.status === 0, said(inst).trim().split(/\r?\n/).slice(-3).join(" | "));
  const added = said(inst).split(/\r?\n/).filter((l) => l.startsWith("ADD ")).map((l) => l.slice(4));
  made.push(...added);
  const listing = existsSync(root) ? readdirSync(root).sort() : [];
  const expect = ["data", "helper.json", "installed.json", "launch.vbs", "polio", "polio-helper.ico", "uninstall.ps1", "update.ps1", "version.json"];
  check("one folder: code, data, launcher, update, uninstall, version and the record, nothing else", JSON.stringify(listing) === JSON.stringify(expect), listing.join(", "));
  const config = existsSync(join(root, "helper.json")) ? JSON.parse(readFileSync(join(root, "helper.json"), "utf8")) : {};
  check("settings and logs live inside it (data, data\\logs)", config.state === join(root, "data") && config.logs === join(root, "data", "logs") && existsSync(join(root, "data", "logs")), `${config.state} ${config.logs}`);
  check("everything outside the folder is a registry entry, the Start menu or a desktop shortcut it can name",
    added.every((a) => a.startsWith(`folder ${root}`) || a.startsWith(`state ${root}`) || /^(registry|apps) HKCU:/.test(a) || a === `startmenu ${startMenu}` || a.startsWith(`desktop ${desktop}`)), added.join(" | "));
  check("a test folder gets its own lock and quit signal (never the real Helper's)", /^[0-9a-f]{8}$/.test(config.instance ?? ""), String(config.instance));
  check("helper.json names its port", config.port === 47821 && config.dock === "http://127.0.0.1:47821/dock/");

  const ver = existsSync(join(root, "version.json")) ? JSON.parse(readFileSync(join(root, "version.json"), "utf8")) : {};
  check("version.json: the version and the commit installed", ver.commit === first && /^1\.\d{4}\.\d{2}\.\d{2}$/.test(ver.version ?? ""), JSON.stringify(ver));

  appKey = added.find((a) => a.startsWith("apps "))?.slice(5) ?? null;
  const entry = appKey ? psJson(`Get-ItemProperty -Path '${appKey}' | Select-Object DisplayName,DisplayVersion,Publisher,InstallLocation,UninstallString,QuietUninstallString,DisplayIcon,NoModify,EstimatedSize | ConvertTo-Json`) : null;
  check("Installed apps: an entry with its name, version and publisher", entry?.DisplayName === NAME && entry?.DisplayVersion === ver.version && entry?.Publisher === "Polio", JSON.stringify(entry));
  check("…in your user's registry, under a test key name of its own", (appKey ?? "").startsWith(`${APPS}\\PolioHelper-`) && appKey !== `${APPS}\\PolioHelper`, String(appKey));
  check("…with the folder and an uninstall command that runs its uninstall.ps1", entry?.InstallLocation === root && (entry?.UninstallString ?? "").includes(`-File "${join(root, "uninstall.ps1")}" -Root "${root}"`) && /-Quiet$/.test(entry?.QuietUninstallString ?? ""), entry?.UninstallString);
  const lnks = existsSync(startMenu) ? readdirSync(startMenu).sort() : [];
  check("Start menu: the Helper, Update and Uninstall", JSON.stringify(lnks) === JSON.stringify([`${NAME}.lnk`, `Uninstall ${NAME}.lnk`, `Update ${NAME}.lnk`]), lnks.join(", "));
  const linkCmd = psJson(`(Get-ItemProperty -Path '${testKey}\\Classes\\polio-helper\\shell\\open\\command').'(default)' | ConvertTo-Json`);
  check("the polio-helper:// link runs this install's launcher", typeof linkCmd === "string" && linkCmd.includes(join(root, "launch.vbs")), String(linkCmd));

  check("the old install's pairing moved over (still paired)", existsSync(join(root, "data", "pairing.json")) && readFileSync(join(root, "data", "pairing.json"), "utf8").includes("kept"));
  check("…and its daily cap", config.tokensPerDay === 3000000, String(config.tokensPerDay));
  const deskArgs = psJson(`(New-Object -ComObject WScript.Shell).CreateShortcut('${join(desktop, "Polio Helper.lnk")}').Arguments | ConvertTo-Json`);
  check("the old desktop shortcut now starts this install", typeof deskArgs === "string" && deskArgs.includes(join(root, "launch.vbs")), String(deskArgs));
  check("the old Update Polio Helper on the desktop now runs this install's update", readFileSync(join(desktop, "Update Polio Helper.cmd"), "utf8").includes(join(root, "update.ps1")));
  check("the old install is left as it was", existsSync(join(oldRoot, "helper.json")) && existsSync(join(oldState, "pairing.json")));

  // ---- the Helper says which it is -------------------------------------------------
  const installed = V.readInstalled(root, join(root, "polio"));
  check("readInstalled reads version.json", installed.commit === first && installed.version === ver.version, JSON.stringify(installed));
  check("without setup it still knows the commit from the clone", V.readInstalled(join(tmp, "none"), join(root, "polio")).commit === first);
  const pairing = new Pa.Pairing({ show: () => {}, file: join(tmp, "pair", "pairing.json") });
  const server = await Sv.startHelperServer({ runner: { subscribe: () => () => {}, lanes: () => [] }, pairing, port: 0, installed });
  try {
    const health = await new Promise((resolve) => {
      const req = httpRequest({ host: "127.0.0.1", port: server.port, path: "/health", headers: { origin: "https://polio-two.vercel.app" } }, (res) => {
        let b = ""; res.on("data", (c) => (b += c)); res.on("end", () => { try { resolve(JSON.parse(b)); } catch { resolve(null); } });
      });
      req.on("error", () => resolve(null)); req.end();
    });
    check("GET /health says the version and commit", health?.version === ver.version && health?.commit === first, JSON.stringify(health));
  } finally { await server.close(); }
  check("main.ts reads it and passes it on", /readInstalled\(values\.install, repo\)/.test(read("helper/server/main.ts")) && /'--install'/.test(read("helper/install/tray.ps1")));

  // ---- again: update in place ----------------------------------------------------
  console.log("run setup again: update in place");
  const again = ps("install.ps1", [...common, "-From", origin, "-Commit", second]);
  check("the second run succeeds", again.status === 0, said(again).trim().split(/\r?\n/).slice(-3).join(" | "));
  const ver2 = JSON.parse(readFileSync(join(root, "version.json"), "utf8"));
  check("…and holds the new commit in the same folder", ver2.commit === second && readFileSync(join(root, "polio", "helper", "install", "tray.ps1"), "utf8").includes("second"));
  check("…keeping the pairing and the cap", existsSync(join(root, "data", "pairing.json")) && JSON.parse(readFileSync(join(root, "helper.json"), "utf8")).tokensPerDay === 3000000);
  check("…with still one Installed apps entry", psJson(`@(Get-ChildItem '${APPS}' | Where-Object { $_.PSChildName -like 'PolioHelper-*' } | Where-Object { (Get-ItemProperty $_.PSPath).DisplayName -eq '${NAME}' }).Count`) === 1);
  check("…which says it updated", /is updated to/.test(said(again)));

  // ---- uninstall, the way Installed apps does it (quiet: settings kept) ---------------
  console.log("uninstall from Installed apps");
  const quiet = appKey ? psJson(`(Get-ItemProperty -Path '${appKey}').QuietUninstallString | ConvertTo-Json`) : "";
  const un = spawnSync("cmd.exe", ["/d", "/s", "/c", `"${quiet}"`], { encoding: "utf8", windowsHide: true, windowsVerbatimArguments: true, timeout: 120000 });
  check("the Installed apps uninstall command succeeds", un.status === 0, said(un).trim().split(/\r?\n/).slice(-3).join(" | "));
  check("…the entry, the Start menu, the link and the desktop shortcuts are gone",
    !regHas(appKey) && !existsSync(startMenu) && !regHas(`${testKey}\\Classes\\polio-helper`) && !existsSync(join(desktop, "Polio Helper.lnk")) && !existsSync(join(desktop, "Update Polio Helper.cmd")));
  const left = existsSync(root) ? readdirSync(root) : [];
  check("…and only the settings are left, as asked", JSON.stringify(left) === '["data"]' && existsSync(join(root, "data", "pairing.json")), left.join(", "));
  check("…Pleo (your work) is untouched", existsSync(join(tmp, "Pleo", "handovers")) && existsSync(join(tmp, "Pleo", "agents")));

  // ---- install again, uninstall removing settings: nothing left --------------------------
  const third = ps("install.ps1", [...common, "-From", origin, "-Commit", second]);
  made.push(...said(third).split(/\r?\n/).filter((l) => l.startsWith("ADD ")).map((l) => l.slice(4)));
  check("installing after that picks the kept settings up", third.status === 0 && readFileSync(join(root, "data", "pairing.json"), "utf8").includes("kept"));
  const gone = ps("uninstall.ps1", ["-Root", root, "-RemoveSettings"], join(root, "uninstall.ps1"));
  check("uninstall with remove settings succeeds (run from the copy inside the folder)", gone.status === 0, said(gone).trim().split(/\r?\n/).slice(-3).join(" | "));
  const stillApps = psJson(`@(Get-ChildItem '${APPS}' | Where-Object { (Get-ItemProperty $_.PSPath).DisplayName -eq '${NAME}' }).Count`);
  check("nothing is left: no folder, no entry, no Start menu, no link, no task, no Startup shortcut",
    !existsSync(root) && stillApps === 0 && !existsSync(startMenu) && !regHas(`${testKey}\\Classes\\polio-helper`) && !existsSync(join(tmp, "Startup", `${NAME}.lnk`))
    && psJson(`if (Get-ScheduledTask -TaskName 'PolioHelperSetupTest-${process.pid}' -ErrorAction SilentlyContinue) { 'true' } else { 'false' }`) === false,
    `folder ${existsSync(root)} apps ${stillApps} start ${existsSync(startMenu)}`);
} finally {
  // every trace, whatever happened above
  spawnSync(PS, ["-NoProfile", "-NonInteractive", "-Command",
    `Remove-Item -Path '${testKey}' -Recurse -Force -ErrorAction SilentlyContinue; Get-ChildItem '${APPS}' | Where-Object { (Get-ItemProperty $_.PSPath).DisplayName -eq '${NAME}' } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue`], { windowsHide: true });
  rmSync(tmp, { recursive: true, force: true });
}
check("the test's registry keys and folders are gone", !regHas(testKey) && psJson(`@(Get-ChildItem '${APPS}' | Where-Object { (Get-ItemProperty $_.PSPath).DisplayName -eq '${NAME}' }).Count`) === 0 && !existsSync(tmp));
console.log(`made and removed: ${[...new Set(made)].join(" | ")}`);
done();
