/**
 * 🌉 HELPER2: the Helper's one update for today's chats, no browser, no Builder server.
 *   node tests/helper2.mjs
 * A trimmed real lanes.json (`tests/helper2-sample.json`: three chats, a prepared one, two questions, a round) goes
 * through `forBuilder` and a real Helper on a spare port, in a throwaway Pleo folder:
 *  - new feed fields pass (statusAt, title, after; a log line's id / cause / file / tool / helper / changed and the
 *    "thought" kind; a question's chatId; a round's groups) and badly shaped ones are dropped;
 *  - both directions: the Builder's own reader takes the new feed and the old one (no new fields) alike;
 *  - the new doors: /lanes/file/sessions/<id>.json, /jars, /jars/<name>, /jars/log, /lanes/start, /lanes/stop,
 *    /lanes/running, /testview/runs[/<id>[/frame/<n>]], and the iterate / session-start presses, each behind the
 *    same Host and Origin rules as the old doors.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const B = "https://polio-two.vercel.app";
let fails = 0, n = 0;
const ok = (c, what) => { n++; if (c) console.log(`  ok   ${what}`); else { fails++; console.log(`  FAIL ${what}`); } };

const sample = JSON.parse(readFileSync(new URL("./helper2-sample.json", import.meta.url), "utf8"));
const L = await import("../helper/server/lanes.ts");

console.log("1 · the feed, old shape (the real sample as it is)");
{
  const f = L.forBuilder(sample);
  const chats = f.coordinators[0].chats;
  const line = chats.find((x) => Array.isArray(x.log) && x.log.length).log[0];
  ok(JSON.stringify(Object.keys(line).sort()) === JSON.stringify(["at", "kind", "text"]), "an old log line keeps exactly at, text, kind (nothing invented)");
  const withLog = chats.find((x) => Array.isArray(x.log) && x.log.length);
  const newest = Math.max(...[withLog.lastSeen, ...withLog.log.map((l) => l.at)].map((v) => new Date(v).getTime()).filter(Number.isFinite));
  ok(withLog.statusAt === new Date(newest).toISOString(), "statusAt, when not written, is the newest of lastSeen and the log");
  const pending = chats.find((x) => x.id.startsWith("pending:"));
  ok(pending && ("title" in sample.coordinators[0].chats.find((x) => x.id === pending.id) ? pending.title !== undefined : true), "a prepared row keeps its title");
  ok(JSON.stringify(f.decisions) === JSON.stringify(sample.decisions), "questions go through whole");
}

console.log("2 · the feed, new fields");
const fresh = structuredClone(sample);
{
  const c = fresh.coordinators[0].chats;
  c[0].statusAt = "2026-12-07T10:00:00.000Z";
  c[0].after = "SOUNDMAP"; c[0].title = "the kraken's states"; c[0].toMerge = false;
  c[0].log = [
    { at: "2026-12-07T10:00:00Z", text: "read lanes.ts", kind: "read", id: "s1", cause: null, file: "helper/server/lanes.ts", tool: "read" },
    { at: "2026-12-07T10:00:05Z", text: "the whitelist needs statusAt", kind: "thought", id: "s2", cause: "s1" },
    { at: "2026-12-07T10:00:09Z", text: "edit lanes.ts", kind: "edit", id: "s3", cause: "s2", file: "helper/server/lanes.ts", tool: "edit", changed: "document", helper: "h-7", pid: 4242 },
    { at: "2026-12-07T10:00:10Z", text: "bad", kind: "edit", id: "x".repeat(200), file: "C:\\Users\\Josh\\secret.txt", tool: "rm -rf", changed: "everything" },
    { at: "2026-12-07T10:00:11Z", text: "climb", kind: "edit", file: "../agents/limits.json" },
  ];
  fresh.decisions[0].chatId = c[0].id;
  fresh.iterations[0].groups = [{ id: "g1", label: "group one", options: [] }];
  const f = L.forBuilder(fresh);
  const x = f.coordinators[0].chats[0];
  ok(x.statusAt === "2026-12-07T10:00:00.000Z" && x.after === "SOUNDMAP" && x.title === "the kraken's states" && x.toMerge === false, "statusAt, after, title, toMerge pass");
  ok(x.log[0].cause === null && x.log[0].file === "helper/server/lanes.ts" && x.log[0].tool === "read" && x.log[0].id === "s1", "a step's id, cause (null starts a chain), file and tool pass");
  ok(x.log[1].kind === "thought" && x.log[1].cause === "s1" && !("file" in x.log[1]), "a thought line passes, text only");
  ok(x.log[2].helper === "h-7" && x.log[2].changed === "document" && !("pid" in x.log[2]), "helper and changed pass; anything else on a line (a pid) does not");
  ok(!("id" in x.log[3]) && !("file" in x.log[3]) && !("tool" in x.log[3]) && !("changed" in x.log[3]), "a too-long id, a PC path, an unknown tool or change are dropped");
  ok(!("file" in x.log[4]), "a path that climbs out is dropped");
  ok(f.decisions[0].chatId === c[0].id, "a question's chatId passes");
  ok(Array.isArray(f.iterations[0].groups) && f.iterations[0].groups[0].id === "g1", "a round's groups pass");
}

console.log("3 · both directions: the Builder's reader takes the new feed and the old one");
try {
  const R = await import("../src/features/agents/lanes.ts");
  const a = R.readFeed(L.forBuilder(sample)), b = R.readFeed(L.forBuilder(fresh));
  const count = (feed) => feed?.coordinators.reduce((s, c) => s + c.chats.length, 0) ?? -1;
  ok(a && b && count(a) === count(b) && count(a) === sample.coordinators[0].chats.length, `old and new feed read alike (${count(a)} and ${count(b)} chats)`);
  ok(R.readFeed({ ...L.forBuilder(sample), surprise: { anything: [1, 2] } }) !== null, "a field the Builder has never heard of is ignored");
} catch (e) { ok(false, `the Builder's reader could not be loaded here: ${e.message}`); }

console.log("4 · the doors, on a real Helper");
const root = mkdtempSync(join(tmpdir(), "helper2-"));
const ho = join(root, "handovers"), jars = join(root, "LanternLive", "jars"), tv = join(root, "agents", "testview", "run-001");
for (const d of [join(ho, "sessions"), join(ho, "open"), jars, tv, join(root, "agents", "lanes")]) mkdirSync(d, { recursive: true });
/* Heard from just now: the Helper leaves out a coordinator that has been silent for a day, and the sample is from 7 Dec. */
for (const x of fresh.coordinators[0].chats) x.lastSeen = new Date().toISOString();
writeFileSync(join(ho, "lanes.json"), JSON.stringify(fresh, null, 1));
writeFileSync(join(ho, "sessions", "2026-12-06-1524.json"), JSON.stringify({ id: "2026-12-06-1524", minutes: 80 }));
writeFileSync(join(ho, "sessions", "notes.txt"), "not served");
writeFileSync(join(ho, "open", "jarswap-log.md"), "# log\n- 2026-12-06 19:08 local · heads: a · jar 27.3 MiB · tests: green · ladder: c · installed\n");
writeFileSync(join(jars, "index.json"), JSON.stringify({ dir: jars, installed: "yes", installedPath: "x", jars: [{ name: "lantern-ring-all.jar", bytes: 4, builtAt: "2026-12-06T19:08:00Z", newest: true, heads: ["a"], tests: "green" }] }));
writeFileSync(join(jars, "lantern-ring-all.jar"), "JAR!");
writeFileSync(join(jars, "other.jar"), "no");
writeFileSync(join(tv, "meta.json"), JSON.stringify({ test: "kraken-bite" }));
writeFileSync(join(tv, "result.json"), JSON.stringify({ passed: true }));
writeFileSync(join(tv, "f001.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0xd9]));

const opened = [];
const Sv = await import("../helper/server/server.ts");
const Pa = await import("../helper/server/pairing.ts");
const Br = await import("../helper/server/bridge.ts");
const helper = await Sv.startHelperServer({
  runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) },
  pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B,
  lanes: { file: join(ho, "lanes.json"), beats: join(root, "agents", "lanes") }, jarsDir: jars,
  opener: async (link) => { opened.push(link); },
  agentsLister: async () => [{ pid: 1, cwd: "C:\\x", sessionId: "s", name: "🐙 MOBSTATES2", status: "busy" }, { pid: 2, name: "🎮 GAMEANIMMAP", status: "idle" }],
});
const port = helper.port;
const call = (method, path, { origin = B, body, host = `127.0.0.1:${port}` } = {}) => new Promise((resolve, reject) => {
  const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
  const r = request({ host: "127.0.0.1", port, path, method, headers: { host, ...(origin ? { origin } : {}), ...(data ? { "content-type": "application/json", "content-length": data.length } : {}) } }, (res) => {
    const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const t = Buffer.concat(parts); let j = null; try { j = JSON.parse(t.toString("utf8")); } catch {} resolve({ status: res.statusCode, headers: res.headers, body: j, raw: t }); });
  });
  r.on("error", reject); if (data) r.write(data); r.end();
});
const presses = () => { try { return JSON.parse(readFileSync(join(ho, "console-presses.json"), "utf8")); } catch { return []; } };

try {
  const h = await call("GET", "/health");
  ok(h.status === 200 && Array.isArray(h.body.doors) && ["lanes/start", "jars", "testview/runs", "sessions"].every((d) => h.body.doors.includes(d)) && h.body.presses.includes("iterate"), "/health lists the doors and the new presses");
  const lanes = await call("GET", "/lanes");
  ok(lanes.body.feed.coordinators[0].chats[0].log[1].kind === "thought", "GET /lanes carries the new fields");

  const s = await call("GET", "/lanes/file/sessions/2026-12-06-1524.json");
  ok(s.status === 200 && s.body?.minutes === 80 && /json/.test(s.headers["content-type"]), "a session's record is served");
  ok((await call("GET", "/lanes/file/sessions/notes.txt")).status === 404, "another file in sessions/ is not");
  ok((await call("GET", "/lanes/file/sessions/..%2Flanes.json")).status === 404, "lanes.json is never served through sessions/");

  const j = await call("GET", "/jars");
  ok(j.status === 200 && j.body.jars[0].name === "lantern-ring-all.jar" && j.headers["access-control-allow-origin"] === B, "/jars gives the index to the Builder");
  ok((await call("GET", "/jars", { origin: "https://evil.example" })).status === 403, "/jars refuses another site");
  ok((await call("GET", "/jars", { host: "evil.example" })).status === 421, "/jars refuses another Host");
  const jar = await call("GET", "/jars/lantern-ring-all.jar", { origin: null });
  ok(jar.status === 200 && jar.raw.toString() === "JAR!" && /attachment/.test(jar.headers["content-disposition"]), "a jar downloads as an attachment");
  ok((await call("GET", "/jars/other.jar", { origin: null })).status === 404 && (await call("GET", "/jars/..%2F..%2Fhandovers%2Flanes.json", { origin: null })).status === 404, "only lantern-ring-all jars, nothing climbs out");
  const log = await call("GET", "/jars/log");
  ok(log.status === 200 && log.body.lines.some((l) => l.includes("27.3 MiB")), "/jars/log gives jarswap-log.md's lines");

  const it = await call("POST", "/lanes/press", { body: { kind: "iterate", target: "round-7", option: "B", round: "round-7", new: 3, polishOriginal: true } });
  const last = presses().at(-1);
  ok(it.status === 200 && last.kind === "iterate" && last.option === "B" && last.new === 3 && last.polishOriginal === true, "an iterate press is saved");
  ok((await call("POST", "/lanes/press", { body: { kind: "iterate", target: "round-7", option: "B", new: 50 } })).status === 400, "an iterate press asking for 50 new is refused");
  const ss = await call("POST", "/lanes/press", { body: { kind: "session-start", target: "session:2026-12-07", text: "evening build" } });
  ok(ss.status === 200 && presses().at(-1).text === "evening build", "a session-start press is saved with its words");
  ok((await call("POST", "/lanes/press", { body: { kind: "session-start", target: "session:x", text: "w".repeat(121) } })).status === 400, "a session-start press over 120 characters is refused");

  const code = fresh.coordinators[0].chats.find((x) => x.id.startsWith("pending:")).id.slice("pending:".length);
  const st = await call("POST", "/lanes/start", { body: { code } });
  ok(st.status === 200 && opened.length === 1 && Br.SAFE_LINK.test(opened[0]) && opened[0].includes(code), `Start opens the prepared chat's own link (${code})`);
  ok((await call("POST", "/lanes/start", { body: { code: "NOSUCH" } })).status === 404 && (await call("POST", "/lanes/start", { body: { code: "A&calc" } })).status === 400 && opened.length === 1, "an unknown or odd code opens nothing");
  ok((await call("POST", "/lanes/start", { body: { code }, origin: "https://evil.example" })).status === 403 && opened.length === 1, "another site cannot start a chat");
  ok((await call("POST", "/lanes/start", { body: { link: "calc.exe" } })).status === 400 && opened.length === 1, "a link from the page is never opened");

  const real = fresh.coordinators[0].chats[0].id;
  const sp = await call("POST", "/lanes/stop", { body: { id: real } });
  ok(sp.status === 200 && presses().at(-1).kind === "say" && presses().at(-1).target === real && presses().at(-1).text.startsWith("⏹ Stop"), "Stop writes the Stop words for the coordinator");
  ok((await call("POST", "/lanes/stop", { body: { id: `pending:${code}` } })).status === 400 && (await call("POST", "/lanes/stop", { body: { id: "local_nope" } })).status === 404, "Stop on a prepared row or an unknown id is refused");

  Br.forgetRunning();
  const run = await call("GET", "/lanes/running");
  ok(run.status === 200 && run.body.total === 2 && run.body.busy === 1 && run.body.idle === 1 && !JSON.stringify(run.body).includes("pid") && !JSON.stringify(run.body).includes("sessionId"), "/lanes/running counts busy and idle, names only");

  const runs = await call("GET", "/testview/runs");
  ok(runs.status === 200 && runs.body.runs[0].id === "run-001" && runs.body.runs[0].frames === 1, "/testview/runs lists a recorded run");
  const one = await call("GET", "/testview/runs/run-001");
  ok(one.status === 200 && one.body.result.passed === true && one.body.meta.test === "kraken-bite", "a run's meta and result");
  const fr = await call("GET", "/testview/runs/run-001/frame/1", { origin: null });
  ok(fr.status === 200 && fr.headers["content-type"] === "image/jpeg" && fr.raw.length === 4, "a run's frame is served as a picture");
  ok((await call("GET", "/testview/runs/..%2F..%2Fhandovers/frame/1", { origin: null })).status === 404 && (await call("GET", "/testview/runs/nope")).status === 404, "no climbing, no made-up run");
  ok((await call("POST", "/testview/runs")).status === 405, "nothing starts a recorder");
} finally {
  await helper.close?.();
  rmSync(root, { recursive: true, force: true });
}

console.log(`\n${n - fails}/${n} ${fails ? "FAILED" : "green"}`);
process.exit(fails ? 1 : 0);
