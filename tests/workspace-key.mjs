/*
 * Ctrl+M opens the workspace (helper/install/tray.ps1), and the local Builder's keep-awake (scripts/local-builder.mjs,
 * src/app/document.tsx). A dry test: every Windows key/window call is replaced by a fake before the tray's code is
 * compiled, and the launcher runs on a fake clock with fake processes. No key is registered, no key is pressed,
 * nothing is started, stopped or opened, and the only files written are in a temp folder.
 *
 *   node tests/workspace-key.mjs
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "workspace-key-"));
let fails = 0;
const ok = (good, what, got = "") => { if (!good) fails++; console.log(`${good ? "PASS" : "FAIL"}  ${what}${good || got === "" ? "" : `  got ${got}`}`); };

try {
  // ---- 1. the tray's key and its menu ticks ----------------------------------------------------------------
  const tray = read("helper/install/tray.ps1");
  const title = read("src/app/workspace/layout.tsx").match(/title: "([^"]+)"/)[1];
  ok(tray.includes(`title == "${title}"`), "the tray looks for the title the workspace page really has", title);

  const cs = [...tray.matchAll(/-TypeDefinition @'\r?\n([\s\S]*?)\r?\n'@/g)].map((m) => m[1]).find((c) => c.includes("class PolioClipKey"));
  const fakes = {
    RegisterHotKey: "{ if (Fake.Taken || Fake.Keys.ContainsValue(vk + \":\" + mods)) return false; Fake.Keys[id] = vk + \":\" + mods; return true; }",
    UnregisterHotKey: "{ return Fake.Keys.Remove(id); }",
    SetForegroundWindow: "{ Fake.Front = hWnd.ToInt32(); return true; }",
    GetForegroundWindow: "{ return new IntPtr(Fake.Front); }",
    IsIconic: "{ return Fake.Minimised; }",
    ShowWindow: "{ Fake.Minimised = false; return true; }",
    EnumWindows: "{ foreach (int w in Fake.Windows.Keys) if (!each(new IntPtr(w), l)) return false; return true; }",
    IsWindowVisible: "{ return true; }",
    GetWindowText: "{ s.Append(Fake.Windows[hWnd.ToInt32()][1]); return s.Length; }",
    GetClassName: "{ s.Append(Fake.Windows[hWnd.ToInt32()][0]); return s.Length; }",
  };
  const safe = cs.replace(/\[System\.Runtime\.InteropServices\.DllImport\("user32\.dll"[^\]]*\)\] static extern ([^;]+);/g, (_, sig) => {
    const body = fakes[sig.match(/(\w+)\(/)[1]];
    assert.ok(body, `no fake for ${sig}`);
    return `static ${sig} ${body}`;
  }).replaceAll("System.Windows.Forms.SendKeys.SendWait", "Fake.Send");
  // The guard for this whole test: nothing real may be left to call.
  assert.doesNotMatch(safe, /DllImport|extern|SendKeys/);
  const fake = `
public static class Fake {
  public static System.Collections.Generic.Dictionary<int, string> Keys = new System.Collections.Generic.Dictionary<int, string>();
  public static System.Collections.Generic.SortedDictionary<int, string[]> Windows = new System.Collections.Generic.SortedDictionary<int, string[]>();
  public static int Front; public static bool Minimised, Taken;
  public static void Send(string k) { throw new System.Exception("a key was pressed"); }
  public static void Press(PolioClipKey k, int id) {
    if (!Keys.ContainsKey(id)) return;
    var m = System.Windows.Forms.Message.Create(k.Handle, 0x0312, new System.IntPtr(id), System.IntPtr.Zero);
    typeof(PolioClipKey).GetMethod("WndProc", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic).Invoke(k, new object[] { m });
  }
}`;
  const from = tray.indexOf("$stateDir = if ("), to = tray.indexOf("function Stop-All");
  assert.ok(from > 0 && to > from);
  fs.writeFileSync(path.join(tmp, "key.cs"), safe + fake);
  fs.writeFileSync(path.join(tmp, "ticks.ps1"), tray.slice(from, to));
  fs.mkdirSync(path.join(tmp, "repo/scripts"), { recursive: true });
  fs.writeFileSync(path.join(tmp, "repo/scripts/local-builder.mjs"), "");
  fs.writeFileSync(path.join(tmp, "run.ps1"), String.raw`param($Dir, $Tray)
$ErrorActionPreference = 'Stop'
$errs = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($Tray, [ref]$null, [ref]$errs)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition (Get-Content -Raw (Join-Path $Dir 'key.cs'))
$script:started = @(); $script:notes = @()
function Start-Process { param($FilePath, $WorkingDirectory, $ArgumentList, $WindowStyle) $script:started += "$ArgumentList" }
$config = [pscustomobject]@{ state = (Join-Path $Dir 'state'); repo = (Join-Path $Dir 'repo'); node = 'node' }
$icon = New-Object psobject
$icon | Add-Member ScriptMethod ShowBalloonTip { param($ms, $t, $x, $k) $script:notes += "$t" }
$menu = New-Object System.Windows.Forms.ContextMenuStrip
$workItem = $menu.Items.Add('w'); $micItem = $menu.Items.Add('m')
$clipKey = New-Object PolioClipKey
. (Join-Path $Dir 'ticks.ps1')
$out = [ordered]@{ parse = $errs.Count }
function Now { "work=$($workItem.Checked)/$($clipKey.WorkspaceOn)/$(Test-Path $workFlag) mic=$($micItem.Checked)/$($clipKey.MicOn)/$(Test-Path $micFlag) held=$([Fake]::Keys.ContainsValue('77:16386'))" }
$W = 0x5753
$out.fresh = Now
$workItem.PerformClick(); $out.on = Now
[Fake]::Windows[5] = @('CabinetWClass', 'Polio Workspace'); [Fake]::Windows[6] = @('Chrome_WidgetWin_1', 'Polio Workspace notes - Edge')
[Fake]::Front = 1; [Fake]::Press($clipKey, $W)
$out.noWindow = "front=$([Fake]::Front) ask=$($clipKey.TakeWorkspace()) again=$($clipKey.TakeWorkspace())"
Open-Workspace; Open-Workspace; $out.start = $script:started -join ','
[Fake]::Windows[7] = @('Chrome_WidgetWin_1', 'Polio Workspace'); [Fake]::Minimised = $true
[Fake]::Press($clipKey, $W); $out.window = "front=$([Fake]::Front) min=$([Fake]::Minimised) ask=$($clipKey.TakeWorkspace())"
$micItem.PerformClick(); $out.toMic = Now
$workItem.PerformClick(); $out.toWork = Now
$workItem.PerformClick(); $out.off = Now
[Fake]::Front = 1; [Fake]::Press($clipKey, $W); $out.offPress = "front=$([Fake]::Front) ask=$($clipKey.TakeWorkspace())"
$script:notes = @(); [Fake]::Taken = $true; $workItem.PerformClick(); $out.taken = "$(Now) notes=$($script:notes.Count)"; [Fake]::Taken = $false
$workItem.PerformClick(); $out.onAgain = Now
$clipKey.Dispose(); $out.quit = "keys=$([Fake]::Keys.Count) flag=$(Test-Path $workFlag)"
$workItem = $menu.Items.Add('w'); $micItem = $menu.Items.Add('m'); $clipKey = New-Object PolioClipKey
. (Join-Path $Dir 'ticks.ps1'); $out.restart = Now
$clipKey.Dispose()
$script:workspaceAt = [DateTime]::MinValue; $config.repo = $Dir; $script:started = @(); $script:notes = @()
Open-Workspace; $out.missing = "started=$($script:started.Count) note=$($script:notes -join ',')"
$out | ConvertTo-Json`);
  const r = JSON.parse(execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", path.join(tmp, "run.ps1"), "-Dir", tmp, "-Tray", path.join(ROOT, "helper/install/tray.ps1")], { encoding: "utf8", windowsHide: true }));
  const OFF = "work=False/False/False mic=False/False/False held=False", ON = "work=True/True/True mic=False/False/False held=True";
  const is = (k, want, what) => ok(r[k] === want, what, JSON.stringify(r[k]));
  is("parse", 0, "tray.ps1 parses in Windows PowerShell");
  is("fresh", OFF, "a new install takes no Ctrl+M from other apps");
  is("on", ON, "ticked: the key is taken and the tick is kept");
  is("noWindow", "front=1 ask=True again=False", "a press with no workspace open asks once to start it; other windows with a like name are left alone");
  is("start", "scripts/local-builder.mjs", "it starts the local Builder, and a quick second press does not start it twice");
  is("window", "front=7 min=False ask=False", "a press with the workspace open brings it to the front, un-minimised, and starts nothing");
  is("toMic", "work=False/False/False mic=True/True/True held=True", "ticking the mic hands the key over");
  is("toWork", ON, "and back");
  is("off", OFF, "unticked: other apps get Ctrl+M back");
  is("offPress", "front=1 ask=False", "a press then does nothing here");
  is("taken", OFF + " notes=1", "another program holds the key: it says so and stays off");
  is("onAgain", ON, "on again works");
  is("quit", "keys=0 flag=True", "quitting gives every key back and keeps the tick");
  is("restart", ON, "the tick is back on after a restart");
  is("missing", "started=0 note=Cannot open the workspace", "a copy without the workspace says so");

  // ---- 2. the keep-awake: on, held, off, on again, on a fake clock --------------------------------------------
  const src = read("scripts/local-builder.mjs");
  const body = src.replace(/^#!.*$/m, "").replace(/^import .*$/gm, "").replace("export function", "function")
    .replaceAll("import.meta.url", "META_URL").replaceAll("import.meta.main", "false") + "\n;globalThis.start = runDaemon;";
  const ping = read("src/app/document.tsx").match(/const LOCAL_PING = `(.*)`;/)[1];
  const lanes = path.join(tmp, "handovers/lanes.json");
  const registry = path.join(tmp, "handovers/sessions/test-servers.json");
  const lock = path.join(tmp, "Programs/Polio Helper/data/local-builder.lock.json");

  let now = 1_000_000;
  const timers = [];
  const setInterval = (fn, ms) => { const t = { fn, ms, at: now + ms }; timers.push(t); return { unref() {} }; };
  const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((d) => setImmediate(d)); };
  const pass = async (ms) => {
    for (const end = now + ms; now < end;) {
      now = Math.max(now, Math.min(end, ...timers.map((t) => t.at))); // never back: after a sleep every timer is overdue
      for (const t of [...timers]) if (t.at <= now) { t.at = now + t.ms; t.fn(); }
    }
    await settle();
  };
  class FakeDate extends Date { static now() { return now; } }

  async function cycle(name) {
    timers.length = 0;
    const did = { opened: 0, next: 0, killed: [], exit: null };
    let answer;
    const call = (origin) => { let code; answer({ url: "/ping", headers: { origin } }, { writeHead: (c) => { code = c; }, end() {} }); return code; };
    const server = { once() {}, listen: (_p, _h, cb) => cb(), close: (cb) => cb() };
    const child = { pid: 4242, once() {}, unref() {} };
    const context = vm.createContext({
      console, URL, AbortController, clearTimeout, Date: FakeDate, setInterval,
      setTimeout: (fn, ms) => (ms === 500 ? setImmediate(fn) : 0),
      META_URL: "file:///C:/fake/scripts/local-builder.mjs", fileURLToPath: () => path.join(tmp, "scripts/local-builder.mjs"),
      fs: { ...fs, existsSync: (p) => (/\.exe$/.test(p) ? /msedge/.test(p) : !/New folder/.test(p) && fs.existsSync(p)) },
      path, os, net: { createServer: () => server }, http: { createServer: (fn) => { answer = fn; return server; } },
      spawn: (cmd, args) => { if (/msedge/.test(cmd)) did.opened++; else if (args.includes("dev")) did.next++; else throw new Error(`unexpected start: ${cmd}`); return child; },
      execFileSync: (cmd, args) => did.killed.push(`${cmd} ${args[1]}`),
      fetch: async () => ({ ok: true, json: async () => ({ version: "1", environment: "dev", builtAt: null }) }),
      process: { env: { LOCALAPPDATA: tmp, LANES_FILE: lanes, ProgramFiles: "C:\\PF" }, argv: [], pid: process.pid, execPath: "node", on() {}, exit: (c) => { did.exit = c; timers.length = 0; } },
    });
    vm.runInContext(body, context);
    void context.start();
    await settle();
    ok(did.next === 1 && did.opened === 1 && fs.existsSync(lock) && did.exit === null, `${name}: on: started once, one window, its lock written`, JSON.stringify(did));

    // The page's own script, as every local page runs it.
    const page = (hostname) => vm.runInNewContext(ping, { location: { hostname }, setInterval, fetch: (u) => { assert.equal(u, "http://127.0.0.1:47830/ping"); page.sent++; call(`http://${hostname}:3000`); return Promise.resolve(); } });
    page.sent = 0;
    page("polio-two.vercel.app");
    ok(page.sent === 0 && timers.length === 1, `${name}: the live site's pages never ping`);
    page("127.0.0.1");
    await pass(20 * 60_000);
    ok(did.exit === null && page.sent > 50, `${name}: held: one open page keeps it on for 20 minutes`, `${page.sent} pings, exit ${did.exit}`);

    // The page closes. Somebody else's pings do not count, and time asleep does not either.
    timers.splice(timers.findIndex((t) => t.ms === 20_000), 1);
    now += 8 * 3_600_000;
    await pass(150_000);
    ok(did.exit === null, `${name}: the PC slept 8 hours: not shut off the moment it wakes`);
    for (let i = 0; i < 5; i++) { call("https://elsewhere.example"); await pass(10_000); }
    ok(did.exit === 0 && did.killed.join() === "taskkill 4242", `${name}: off: 3 minutes after the last page it stops itself, and only its own server`, JSON.stringify(did));
    ok(!fs.existsSync(lock) && JSON.parse(fs.readFileSync(registry, "utf8")).items.length === 0, `${name}: off: its lock and its listing are gone`);
  }
  await cycle("first cycle");
  await cycle("second cycle");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(fails ? `\n${fails} failed` : "\nall passed");
process.exitCode = fails ? 1 : 0;
