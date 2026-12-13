// 🪞 MIRROR: J's tray program read into a map, shown and remapped, and written back working.
// No server. Red on base (src/features/mirror is new). Run: node tests/mirror-tray.mjs
//   1. the map covers every item on J's tray (the lines J's screen shows, in order, by section);
//   2. an unedited export is the same file byte for byte, and runs to the same menu and the same clicks;
//   3. an edited export (one item moved, one renamed, one recoloured, one rebound, the left click rebound, the
//      tooltip reworded) parses, runs on this PC and does exactly those things and nothing else.
//   4. the saved program map (programs/polio-tray.map.json) is what the parser reads from the code today.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MOD = path.join(ROOT, "src/features/mirror/ps1Map.ts");
const SRC = path.join(ROOT, "src/features/mirror/programs/polio-tray.ps1");
const HARNESS = path.join(ROOT, "tests/mirror-harness.ps1");
let fails = 0;
const ok = (cond, what) => { console.log(`${cond ? "PASS" : "FAIL"}  ${what}`); if (!cond) fails++; };

if (!fs.existsSync(MOD)) { console.log("FAIL  src/features/mirror/ps1Map.ts is missing (base)"); process.exit(1); }
const { parseTray, exportPs1 } = await import(pathToFileURL(MOD).href);
const source = fs.readFileSync(SRC, "utf8");
const map = parseTray(source, "agents/tray/polio-tray.ps1", "Polio tray");

// 1. every item on J's tray, in his order
const want = [
  ["POLIO", ["POLIO  ·  $n running"]],
  ["JOBS", ["JOBS  (click one for its log", "●  $(Badge $s $j.session)", "●  $(Badge $s $j.session)", "          last line:", null, "▲  NO LABEL", null, "○  $($u.kind)", null, "Nothing running from Claude's chats."]],
  ["CHATS", ["CHATS", "$mark  "]],
  ["Waiting on you", ["Waiting on you:", "Heavy job lock:"]],
  ["HELPER", ["HELPER  (runs chats", "●  Polio Helper · running · paired", "      Open its dock", "●  Polio Helper · running (to pair", "      Open its dock", "○  Polio Helper · installed · not running", "      Start the Helper", "○  Polio Helper · not installed", "Claude app itself:"]],
  ["Open the running labels folder", ["Open the running labels folder", "Quit the tray"]],
];
ok(map.sections.length === want.length, `six sections (got ${map.sections.map((s) => s.name).join(" | ")})`);
want.forEach(([name, labels], i) => {
  const s = map.sections[i];
  ok(s && s.name === name, `section ${i + 1} is ${name}`);
  const got = (s ? s.blocks : []).flatMap((b) => map.blocks.find((x) => x.id === b).items).map((id) => map.items.find((x) => x.id === id));
  ok(got.length === labels.length && labels.every((l, k) => (l === null ? got[k].kind === "tree" : (got[k].label?.value || "").startsWith(l))), `section ${name}: ${labels.length} items in order`);
});
const byLabel = (start) => map.items.find((i) => i.label && i.label.value.startsWith(start));
ok(byLabel("POLIO").reads.includes("cpu") && map.sources.find((s) => s.key === "cpu").code.includes("Get-Counter"), "the header's CPU reads $out.cpu, filled by Get-Counter");
ok(byLabel("Open the running labels folder").action.raw.includes("explorer.exe"), "Open the running labels folder runs explorer.exe");
ok(map.inputs.some((i) => i.event === "Left click") && map.inputs.some((i) => i.event === "Right click") && map.inputs.some((i) => i.event === "Hover"), "inputs: left click, right click, hover");
ok(map.outputs.some((o) => o.id === "out:tooltip") && map.outputs.filter((o) => o.id.startsWith("out:balloon")).length === 2, "outputs: tooltip and two balloons");

// 2 and 3: run the programs (hidden) through the harness
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mirror-"));
const now = Date.now();
const state = {
  run: { at: now, jobs: [{ alive: true, file: "1.json", session: "MIRROR", purpose: "Builder copy, port 3360", port: 3360, created: now - 600000, pid: 101, log: "agents/running/3360.log", tail: ["ready"] }, { alive: true, file: "2.json", session: "SHELF", purpose: "a watcher", created: now - 60000, pid: 102 }], unlabelled: [{ kind: "server", pid: 103, cmd: "next dev -p 3999", created: now - 120000, owner: "SHELF" }, { kind: "test", pid: 104, cmd: "node tests/x.mjs", created: now - 5000 }] },
  trees: { 101: [{ pid: 101, name: "cmd.exe", mb: 4, what: "console host" }, { pid: 105, name: "node.exe", mb: 300, what: "next dev" }], 103: [{ pid: 103, name: "node.exe", mb: 200, what: "Next server" }] },
  chats: [{ id: "a", name: "Mirror lane", code: "MIRROR", emoji: "🪞", state: "work", turns: 1, last: "reading the tray" }, { id: "b", name: "Shelf lane", code: "SHELF", emoji: "📚", state: "need", turns: 2, last: "asks J" }],
  merges: ["Shelf lane"], questions: 2, cpu: 37, gpu: 12, memUsed: 20.1, memTotal: 31.1, helper: "paired", helperHome: "C:\\Users\\J\\PolioHelper", lock: "", appCount: 20, appMb: 4700,
};
fs.writeFileSync(path.join(tmp, "state.json"), JSON.stringify(state));
const run = (file, left = false) => JSON.parse(execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", HARNESS, "-Script", file, "-State", path.join(tmp, "state.json"), ...(left ? ["-LeftClick"] : [])], { encoding: "utf8", windowsHide: true, timeout: 120000 }).trim().split(/\r?\n/).pop());

const a = run(SRC);
ok(!a.parseErrors && a.items.length > 20, `the real tray runs in the harness (${a.items.length} lines)`);
ok(a.items[0].text.startsWith("POLIO  ·  4 running  ·  CPU 37%") && a.items.some((i) => i.text === "Quit the tray" && i.clicks.includes("exit")), "its menu reads like J's (header, Quit the tray quits)");

const same = exportPs1(source, map, {});
ok(same === source, "unedited export: the same file byte for byte");
const f1 = path.join(tmp, "same.ps1"); fs.writeFileSync(f1, same);
ok(JSON.stringify(run(f1)) === JSON.stringify(a), "unedited export: the same menu, colours and clicks");

const heavy = map.blocks.find((b) => b.label.startsWith("Heavy job lock"));
const order = map.blocks.map((b) => b.id).filter((id) => id !== heavy.id);
order.splice(1, 0, heavy.id);
const quit = byLabel("Quit the tray"), labels = byLabel("Open the running labels folder"), chats = map.items.find((i) => i.label?.value === "CHATS");
const dock = map.actions.find((x) => x.words.includes("opens its dock"));
const tip = map.outputs.find((o) => o.id === "out:tooltip").literals[0];
const tipLit = map.literals.find((l) => l.id === tip);
const edits = {
  order,
  items: { [quit.id]: { label: "Close the tray" }, [labels.id]: { action: dock.id }, [chats.id]: { color: "#ff0000" } },
  inputs: { "in:mouseclick": map.actions.find((x) => x.raw.includes("explorer.exe")).id },
  literals: { [tip]: tipLit.value.replace("Polio:", "Jobs:") },
};
const edited = exportPs1(source, map, edits);
const f2 = path.join(tmp, "edited.ps1"); fs.writeFileSync(f2, edited);
const b = run(f2, true);
ok(!b.parseErrors, `edited export parses${b.parseErrors ? ": " + b.parseErrors.join("; ") : ""}`);
ok(b.items[1].text.startsWith("Heavy job lock: free"), "moved: Heavy job lock is now under the header");
ok(b.items.some((i) => i.text === "Close the tray" && i.clicks.includes("exit")) && !b.items.some((i) => i.text === "Quit the tray"), "renamed: Close the tray, and it still quits");
const dockClicks = a.items.find((i) => (i.text || "").trim() === "Open its dock").clicks;
ok(JSON.stringify(b.items.find((i) => i.text === "Open the running labels folder").clicks) === JSON.stringify(dockClicks) && dockClicks.length === 1, `rebound: Open the running labels folder now runs ${dockClicks[0]}`);
ok(b.items.find((i) => i.text === "CHATS").color === "ffff0000", "recoloured: CHATS is red");
ok(b.left.length === 1 && b.left[0].includes("explorer.exe"), "left click rebound: opens the labels folder");
ok(b.tip.startsWith("Jobs: 4 running"), "tooltip reworded and still filled");
// nothing else changed
const strip = (r) => r.items.filter((i) => !i.sep && !/^(Heavy job lock|Close the tray|Quit the tray|Open the running labels folder|CHATS)/.test(i.text));
ok(JSON.stringify(strip(a)) === JSON.stringify(strip(b)), "every other line, colour and click is as before");

// 4. the saved map is current
const saved = path.join(ROOT, "src/features/mirror/programs/polio-tray.map.json");
ok(fs.existsSync(saved) && fs.readFileSync(saved, "utf8") === JSON.stringify(map, null, 1) + "\n", "programs/polio-tray.map.json is the parser's map of the code (node scripts/mirror.mjs map)");

// the Helper's own tray (helper/install/tray.ps1) reads too: Open, Pause all, Record a clip (CLIPCAP, 11 Dec), Quit, unedited round trip identical
const hsrc = fs.readFileSync(path.join(ROOT, "helper/install/tray.ps1"), "utf8");
const hm = parseTray(hsrc, "helper/install/tray.ps1", "Helper tray");
ok(hm.items.map((i) => i.label.value).join() === "Open,Pause all,Record a clip (Ctrl+Alt+C),Quit" && exportPs1(hsrc, hm, {}) === hsrc, "the Helper's own tray: Open, Pause all, Record a clip, Quit; unedited export identical");
const hq = hm.items.find((i) => i.label.value === "Quit");
const hx = exportPs1(hsrc, hm, { items: { [hq.id]: { label: "Stop", action: hm.actions.find((x) => x.raw.includes("$config.dock")).id } } });
ok(hx.includes("$quitItem = $menu.Items.Add('Stop')") && hx.includes("$quitItem.add_Click({ Start-Process $config.dock })"), "the Helper's tray: Quit renamed Stop and rebound to open the dock");

fs.rmSync(tmp, { recursive: true, force: true });
console.log(fails ? `\n${fails} failed` : "\nall passed");
process.exit(fails ? 1 : 0);
