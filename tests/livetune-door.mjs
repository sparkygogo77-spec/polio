// 🎛 LIVETUNE: the chats' door through the Helper (no server). node tests/livetune-door.mjs
// Covers: helper/server/tune.ts helper/server/server.ts scripts/tune.mjs src/features/tune/remote.ts
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addTuneAsk, readTuneAsks, tuneAsksAfter, tuneReply } from "../helper/server/tune.ts";

let fails = 0;
const ok = (c, m, more = "") => { console.log(`${c ? "ok  " : "FAIL"} ${m}${c || !more ? "" : ` — ${more}`}`); if (!c) fails++; };
const handovers = mkdtempSync(join(tmpdir(), "livetune-door-"));
const dir = join(handovers, "tune");
const ME = "🎛 LIVETUNE";

const a1 = addTuneAsk(dir, { who: ME, op: "set", key: "camera.fov", value: 55 });
const a2 = addTuneAsk(dir, { who: ME, op: "undo" });
ok(a1.id === 1 && a2.id === 2 && readTuneAsks(dir).length === 2, "1 asks are numbered in order and kept");
const after = tuneAsksAfter(dir, 1);
ok(after.last === 2 && after.asks.length === 1 && after.asks[0].op === "undo", "2 the Builder gets only the asks it has not done");
writeFileSync(join(dir, "asks.json"), "{ not json");
ok(tuneAsksAfter(dir, 0).asks.length === 0, "3 a broken file reads as no asks, never a crash");
ok(tuneReply(dir, "nope").ok === false && tuneReply(dir, { results: {} }).ok === false, "4 a reply that is not the Builder's state is refused");

const srv = readFileSync(new URL("../helper/server/server.ts", import.meta.url), "utf8");
ok(/WRITES = \[[^\]]*"\/lanes\/tune"/.test(srv) && /path === "\/lanes\/tune" && method === "GET"/.test(srv) && /tuneReply\(tuneDirFor/.test(srv), "5 the Helper carries GET and POST /lanes/tune");

/* The chat's tool: with no Builder listening it leaves the ask and says so; once the Builder answered, it prints the result. */
const tool = (...a) => spawnSync(process.execPath, [new URL("../scripts/tune.mjs", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1").replaceAll("%20", " "), ...a, "--dir", handovers], { encoding: "utf8" });
const left = tool("set", "camera.fov", "55", "--who", ME, "--wait", "1");
const mine = readTuneAsks(dir).at(-1);
ok(left.status === 2 && /Left for the Builder/.test(left.stdout) && mine?.key === "camera.fov" && mine.value === 55 && mine.who === ME, "6 the tool leaves the ask (a number, with who) and says nobody answered", left.stdout + left.stderr);
tuneReply(dir, { done: mine.id + 1, scope: "fm-1", results: { [mine.id + 1]: { ok: true, key: "camera.fov", value: 60, was: 40 } }, changed: [{ key: "camera.fov", label: "Field of view", value: 60, def: 40 }], settings: [{ key: "camera.fov", label: "Field of view", group: "Camera", value: 60, def: 40, min: 15, max: 100 }] });
const done = tool("set", "camera.fov", "60", "--who", ME, "--wait", "3");
ok(done.status === 0 && /Done on J's Builder: set camera.fov = 60 \(was 40\)/.test(done.stdout), "7 the tool prints what the Builder did", done.stdout + done.stderr);
const list = tool("list", "field");
ok(list.status === 0 && /camera\.fov = 60 \(default 40, 15 to 100\)/.test(list.stdout), "8 list shows a setting's value now, default and range", list.stdout + list.stderr);
const ch = tool("changed");
ok(/camera\.fov = 60 \(default 40\)/.test(ch.stdout), "9 changed shows what is not at its default", ch.stdout);
console.log(fails ? `${fails} failed` : "all green");
process.exit(fails ? 1 : 0);
