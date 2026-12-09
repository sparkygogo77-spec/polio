/**
 * 🧹 SWEEP (J, 25 Nov): every Claude chat program on the PC shows in the Builder, and the Helper keeps the
 * idle-stopper running.
 *
 * Part 1, no browser: a Helper over a Pleo folder in temp whose `agents/running/chats-now.json` holds a busy chat,
 * an idle chat and a test server left behind. GET /lanes/chats gives the three rows (and never a path, a command or a
 * row the watch already stopped); the words say "busy", "idle 4 min", "stops in 6 min", "3 programs · 1.1 GB". POST
 * /lanes/chats/stop stops exactly the pid asked for, only when it is on the list and still a Claude Code program (or
 * a `next` server); a stale file makes the Helper start the watch, once (the start and the stop are stand-ins).
 * Part 2, the Builder (skipped without a URL): the Agents panel's key says 3; a press opens "Running on this PC"
 * with three rows and the right words; a chat the lanes board knows wears its badge; Stop sends the right pid.
 *
 *   node tests/sweep.mjs                                   # part 1 only
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/sweep.mjs http://localhost:3187
 * Covers: helper/server/chatsNow.ts, helper/server/server.ts (/lanes/chats), src/features/agents/running/
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const B = "https://polio-two.vercel.app";
const BUSY = 4101, IDLE = 4102, SERVER = 4103, STOPPED = 4104, MOVED = 4105;

/** `ageMs`: how long ago the watch wrote the file. */
function makePleo(ageMs = 20_000) {
  const dir = mkdtempSync(join(tmpdir(), "pleo-sweep-"));
  mkdirSync(join(dir, "handovers"), { recursive: true });
  mkdirSync(join(dir, "agents", "running"), { recursive: true });
  writeFileSync(join(dir, "agents", "idle-watch.mjs"), "// a stand-in: the test never runs it\n");
  const at = Date.now() - ageMs;
  const now = {
    updated: new Date(at).toISOString(), idleLimitMin: 10, idleWithWorkLimitMin: 60,
    chats: [
      { pid: BUSY, chat: "one", name: "🧪 ONE: a busy lane", status: "busy", idleMin: 0, mb: 339, running: [], startedAt: new Date(at - 3_600_000).toISOString(), stopsAt: null, key: "C:\\Users\\J\\.claude\\sessions\\4101.secret.key" },
      { pid: IDLE, chat: "local_loose", name: "Loose chat", status: "idle", idleMin: 4, mb: 380, running: ["C:\\Program Files\\Git\\bin\\bash.exe", "bash.exe", "node.exe"], startedAt: new Date(at - 7_200_000).toISOString(), stopsAt: new Date(Date.now() + 6 * 60_000 - 5_000).toISOString() },
      { pid: STOPPED, chat: "local_gone", name: "Stopped a moment ago", status: "stopped", idleMin: 11, mb: 300, running: [], startedAt: null, stopsAt: null },
      { pid: MOVED, chat: "local_moved", name: "Its pid moved on", status: "idle", idleMin: 2, mb: 1, running: [], startedAt: null, stopsAt: null },
    ],
    servers: [{ pid: SERVER, port: "3131", ageMin: 12, orphan: true, mb: 410, cmd: "node next dev -p 3131" }],
  };
  /* MOVED is on the list for the stop checks only; the three-row checks leave it out. */
  writeFileSync(join(dir, "agents", "running", "chats-now.json"), JSON.stringify(now, null, 1));
  const chat = (id, state) => ({ id, name: id, code: id.toUpperCase(), emoji: "🧪", state, sentAt: "2026-11-25T09:00:00Z", lastSeen: "2026-11-25T10:00:00Z", note: "" });
  /* The coordinator's own row gives the panel its head, where the key sits. */
  const coord = { ...chat("local_c4", "working"), name: "Coordinator 4", code: "C4", emoji: "🧭", kind: "coordinator" };
  const lanes = { updated: "2026-11-25T10:00:00Z", decisions: 0, coordinators: [{ id: "c4", name: "Coordinator 4", chats: [coord, { ...chat("one", "working"), runBy: "local_c4" }, { ...chat("two", "done"), runBy: "local_c4" }] }] };
  writeFileSync(join(dir, "handovers", "lanes.json"), JSON.stringify(lanes, null, 1));
  return { dir, lanesFile: join(dir, "handovers", "lanes.json"), nowFile: join(dir, "agents", "running", "chats-now.json"), log: join(dir, "agents", "running", "idle-watch.log") };
}
const dropMoved = (nowFile) => { const j = JSON.parse(readFileSync(nowFile, "utf8")); j.chats = j.chats.filter((c) => c.pid !== MOVED); writeFileSync(nowFile, JSON.stringify(j, null, 1)); };

function call(port, method, path, origin, body) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : JSON.stringify(body);
    const r = request({ host: "127.0.0.1", port, path, method, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}), ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const t = Buffer.concat(parts).toString("utf8"); let j = null; try { j = JSON.parse(t); } catch {} resolve({ status: res.statusCode, headers: res.headers, body: j, text: t }); });
    });
    r.on("error", reject); if (data) r.write(data); r.end();
  });
}

/** The stand-ins: `started` and `stopped` are what the Helper asked for; no process is touched. */
function fakes() {
  const started = [], stopped = [], looked = [];
  const procs = {
    [BUSY]: { name: "claude.exe", path: "C:\\Users\\J\\AppData\\Roaming\\Claude\\claude-code\\2.1.0\\claude.exe", cmd: "claude.exe --resume" },
    [IDLE]: { name: "claude.exe", path: "C:\\Users\\J\\AppData\\Roaming\\Claude\\claude-code\\2.1.0\\claude.exe", cmd: "claude.exe" },
    [SERVER]: { name: "node.exe", path: "C:\\Program Files\\nodejs\\node.exe", cmd: "node C:\\x\\node_modules\\next\\dist\\bin\\next dev --webpack -p 3131" },
    [MOVED]: { name: "notepad.exe", path: "C:\\Windows\\notepad.exe", cmd: "notepad.exe" },
  };
  return { started, stopped, looked, start: (script) => { started.push(script); return true; }, stopper: { look: async (pid) => { looked.push(pid); return procs[pid] ?? null; }, stop: async (pid) => { stopped.push(pid); return true; } } };
}

async function startHelper(lanesFile, fake, builderOrigin = B, keep = false) {
  const Sv = await import("../helper/server/server.ts");
  const Pa = await import("../helper/server/pairing.ts");
  return Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin, lanes: { file: lanesFile, beats: join(lanesFile, "..", "beats") }, chats: { keep, start: fake.start, stopper: fake.stopper } });
}

async function partOne() {
  console.log("Part 1: the Helper's /lanes/chats, its Stop, and the watch it keeps running");
  const R = await import("../src/features/agents/running/running.ts");
  const C = await import("../helper/server/chatsNow.ts");

  const { dir, lanesFile, nowFile, log } = makePleo();
  const fake = fakes();
  const helper = await startHelper(lanesFile, fake);
  try {
    /* Stop, while the row whose pid moved on is still on the list. */
    const moved = await call(helper.port, "POST", "/lanes/chats/stop", B, { pid: MOVED });
    check("refused: a pid on the list that is another program now", moved.status === 409 && !fake.stopped.includes(MOVED), `${moved.status} ${moved.body?.error ?? ""}`);
    dropMoved(nowFile);

    const g = await call(helper.port, "GET", "/lanes/chats", B);
    const rows = [...(g.body?.chats ?? []), ...(g.body?.servers ?? [])];
    check("GET /lanes/chats: for the Builder, three rows", g.status === 200 && g.headers["access-control-allow-origin"] === B && rows.length === 3, `${g.status}, ${rows.length} rows`);
    check("the busy chat, the idle chat, the server left behind", g.body?.chats?.[0]?.pid === BUSY && g.body.chats[0].status === "busy" && g.body.chats[1]?.pid === IDLE && g.body.chats[1].idleMin === 4 && g.body?.servers?.[0]?.pid === SERVER && g.body.servers[0].orphan === true && g.body.servers[0].port === 3131, JSON.stringify(g.body?.servers));
    check("a row the watch already stopped is left out", !rows.some((r) => r.pid === STOPPED));
    check("what runs under a chat is a name, never a path", JSON.stringify(g.body?.chats?.[1]?.running) === JSON.stringify(["bash.exe", "bash.exe", "node.exe"]), JSON.stringify(g.body?.chats?.[1]?.running));
    check("no path, command or key leaves the PC", !/secret|\.key|next dev|Program Files|\\\\/.test(g.text), g.text.match(/secret|\.key|next dev|Program Files|\\\\/)?.[0] ?? "");
    check("fresh file: the watch is on and nothing was started", g.body?.watcher === "on" && g.body?.stale === false && fake.started.length === 0, `${g.body?.watcher}`);

    const run = R.readRunning(g.body);
    check("the total: \"3 programs · 1.1 GB\"", R.totalWords(run) === "3 programs · 1.1 GB", R.totalWords(run));
    check("the key: \"3 · 1.1 GB\"", R.keyWords(run) === "3 · 1.1 GB", R.keyWords(run));
    check("the busy chat says \"busy\", with no stop time", R.stateWords(run.chats[0]) === "busy" && R.stopsWords(run.chats[0], Date.now()) === "");
    check("the idle chat says \"idle 4 min\" and \"stops in 6 min\"", R.stateWords(run.chats[1]) === "idle 4 min" && R.stopsWords(run.chats[1], Date.now()) === "stops in 6 min", `${R.stateWords(run.chats[1])} · ${R.stopsWords(run.chats[1], Date.now())}`);
    check("and what still runs under it: \"still running: bash.exe ×2, node.exe\"", R.underWords(run.chats[1].running) === "still running: bash.exe ×2, node.exe", R.underWords(run.chats[1].running));
    check("the server: \"Test server · port 3131\", its chat gone", R.serverName(run.servers[0]) === "Test server · port 3131" && R.serverWords(run.servers[0]) === "its chat is gone · on 12 min · stops within a minute", R.serverWords(run.servers[0]));
    check("an idle chat or a server left behind lights the key", R.worthALook(run) && !R.worthALook({ ...run, chats: [run.chats[0]], servers: [] }));
    check("a chat the board knows wears its badge; another its own name; private, \"a chat\"", R.nameWords(run.chats[0], { emoji: "🧪", code: "ONE", name: "one", colour: "#fff" }, false) === "🧪 ONE" && R.nameWords(run.chats[1], null, false) === "Loose chat" && R.nameWords(run.chats[1], null, true) === "a chat");
    check("one program is \"1 program\"", R.totalWords({ chats: [run.chats[0]], servers: [] }) === "1 program · 339 MB", R.totalWords({ chats: [run.chats[0]], servers: [] }));

    const o = await call(helper.port, "OPTIONS", "/lanes/chats/stop", B);
    check("the Builder may POST a stop (preflight)", o.status === 204 && /POST/.test(o.headers["access-control-allow-methods"] ?? ""), `${o.status}`);
    const s = await call(helper.port, "POST", "/lanes/chats/stop", B, { pid: IDLE });
    check("Stop on the idle chat stops exactly that pid", s.status === 200 && s.body?.stopped === true && s.body?.kind === "chat" && JSON.stringify(fake.stopped) === JSON.stringify([IDLE]), JSON.stringify(fake.stopped));
    check("it was looked at first", fake.looked.includes(IDLE));
    check("and the stop is in the watch's log, as J's press", existsSync(log) && new RegExp(`STOPPED ${IDLE} chat "Loose chat".*J pressed Stop in the Builder`).test(readFileSync(log, "utf8")));
    const sv = await call(helper.port, "POST", "/lanes/chats/stop", B, { pid: SERVER });
    check("Stop on the server stops that pid, as a server", sv.status === 200 && sv.body?.kind === "server" && fake.stopped.at(-1) === SERVER, JSON.stringify(sv.body));
    const off = await call(helper.port, "POST", "/lanes/chats/stop", B, { pid: 999_999 });
    check("refused: a pid that is not on the list", off.status === 404 && !fake.stopped.includes(999_999), `${off.status}`);
    for (const bad of ["4101", 0, 1.5, null]) {
      const r = await call(helper.port, "POST", "/lanes/chats/stop", B, { pid: bad });
      check(`refused: pid ${JSON.stringify(bad)}`, r.status === 400, `${r.status}`);
    }
    const self = await call(helper.port, "POST", "/lanes/chats/stop", B, { pid: process.pid });
    check("refused: the Helper itself", self.status === 409, `${self.status}`);
    const evil = await call(helper.port, "POST", "/lanes/chats/stop", "https://evil.example", { pid: BUSY });
    const evilGet = await call(helper.port, "GET", "/lanes/chats", "https://evil.example");
    check("refused: another site's page, to read or to stop", evil.status === 403 && evilGet.status === 403 && !fake.stopped.includes(BUSY), `${evil.status} ${evilGet.status}`);
    check("the checks: a Claude Code program by its folder, a next server by its command", C.isChatProgram({ name: "claude.exe", path: "C:\\a\\claude-code\\x\\claude.exe", cmd: null }) && !C.isChatProgram({ name: "claude.exe", path: "C:\\Program Files\\Claude\\claude.exe", cmd: null }) && C.isNextServer({ name: "node.exe", path: null, cmd: "node next dev -p 3000" }) && !C.isNextServer({ name: "node.exe", path: null, cmd: "node server.js" }));
  } finally { await helper.close(); rmSync(dir, { recursive: true, force: true }); }

  /* 🪶 HELPERLIGHT (J, 8 Dec: "i dont want it running with the polio helper"): the real Helper (main.ts) no longer keeps
     the watch, so an old file reads "rest" and nothing is started, however often the Builder asks. */
  const mainSrc = readFileSync(new URL("../helper/server/main.ts", import.meta.url), "utf8");
  check("the Helper (main.ts) does not keep the idle watch", /chats: { keep: false }/.test(mainSrc) && !/chats: { keep: true }/.test(mainSrc));
  const rest = makePleo(4 * 60_000), fake3 = fakes();
  const helper3 = await startHelper(rest.lanesFile, fake3);
  try {
    for (let i = 0; i < 3; i++) await call(helper3.port, "GET", "/lanes/chats", B);
    const g = await call(helper3.port, "GET", "/lanes/chats", B);
    check("not kept: an old file reads \"rest\" and nothing is started", g.body?.watcher === "rest" && g.body?.stale === true && fake3.started.length === 0, `${g.body?.watcher} ${fake3.started.length}`);
    const run = R.readRunning(g.body);
    check("the Builder says it quietly and does not light the key for it", run.watcher === "rest" && /no longer runs it/.test(R.watcherWords(run)) && !R.worthALook({ ...run, chats: [], servers: [] }), R.watcherWords(run));
  } finally { await helper3.close(); rmSync(rest.dir, { recursive: true, force: true }); }

  /* A Helper told to keep it (keep: true): the file gone old, it starts the watch, once. */
  const old = makePleo(4 * 60_000), fake2 = fakes();
  const helper2 = await startHelper(old.lanesFile, fake2, B, true);
  try {
    const g = await call(helper2.port, "GET", "/lanes/chats", B);
    check("a file 4 minutes old: the Helper starts the watch", fake2.started.length === 1 && fake2.started[0] === join(old.dir, "agents", "idle-watch.mjs"), JSON.stringify(fake2.started));
    check("and says so: stale, watcher \"started\"", g.body?.stale === true && g.body?.watcher === "started", `${g.body?.stale} ${g.body?.watcher}`);
    check("\"The idle-stopper wasn't running: the Helper has started it\"", R.watcherWords(R.readRunning(g.body)) === "The idle-stopper wasn't running: the Helper has started it");
    await call(helper2.port, "GET", "/lanes/chats", B);
    await call(helper2.port, "GET", "/lanes/chats", B);
    check("it is not started again on the next reads (one copy)", fake2.started.length === 1, `${fake2.started.length}`);
  } finally { await helper2.close(); rmSync(old.dir, { recursive: true, force: true }); }

  /* The keeper on its own clock: again after two minutes if the file is still old; "off" with no script. */
  const k = makePleo(10 * 60_000), started = [];
  try {
    let t = Date.now();
    const keeper = new C.WatcherKeeper(k.lanesFile, (s) => { started.push(s); return true; }, () => t);
    keeper.check(); t += 60_000; keeper.check();
    check("the keeper: one start inside two minutes", started.length === 1, `${started.length}`);
    t += 90_000; keeper.check();
    check("still old after two minutes: started again", started.length === 2, `${started.length}`);
    rmSync(join(k.dir, "agents", "idle-watch.mjs"));
    t += 5 * 60_000;
    check("no watch script in this Pleo folder: \"off\", nothing started", keeper.check() === "off" && started.length === 2);
    rmSync(k.nowFile);
    writeFileSync(join(k.dir, "agents", "idle-watch.mjs"), "//\n");
    check("no file at all counts as old", keeper.check() === "started" && started.length === 3, `${started.length}`);
  } finally { rmSync(k.dir, { recursive: true, force: true }); }
}

async function partTwo(BASE) {
  console.log("Part 2: \"Running on this PC\" in the Agents panel");
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const HELPER = "http://127.0.0.1:47821";
  const origin = new URL(BASE).origin;
  const { dir, lanesFile, nowFile } = makePleo();
  dropMoved(nowFile);
  const fake = fakes();
  const helper = await startHelper(lanesFile, fake, origin);
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    /* The Builder always asks 127.0.0.1:47821: hand each call to the Helper on its own port, as it was sent. */
    await ctx.route(`${HELPER}/**`, async (r) => {
      const u = new URL(r.request().url());
      const to = `http://127.0.0.1:${helper.port}${u.pathname}${u.search}`;
      try { await r.fulfill({ response: await r.fetch({ url: to, headers: { ...r.request().headers(), host: `127.0.0.1:${helper.port}`, origin } }) }); }
      catch { await r.abort("connectionrefused"); }
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
    await ctx.addInitScript(() => {
      const real = navigator.permissions.query.bind(navigator.permissions);
      navigator.permissions.query = (d) => (d?.name === "loopback-network" ? Promise.resolve({ state: "granted", addEventListener() {}, removeEventListener() {} }) : real(d));
    });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
    await page.locator("[data-agents-key]").click();
    const box = page.locator("[data-running-on-pc]").first();
    await box.waitFor({ timeout: 30_000 });
    await page.waitForFunction(() => document.querySelector("[data-running-on-pc]")?.getAttribute("data-running-can") === "yes", null, { timeout: 30_000 }).catch(() => {});
    check("the key counts 3 programs", (await box.getAttribute("data-running-count")) === "3", await box.getAttribute("data-running-count"));
    check("and is lit: an idle chat and a server left behind", (await box.getAttribute("data-running-look")) === "1");
    check("nothing opened on its own", (await page.locator("[data-running-list]").count()) === 0);

    /* Private is whatever this browser last had: the names below are read with it off. */
    const priv = page.locator("[data-manager-private]").first();
    if ((await priv.getAttribute("data-manager-private").catch(() => "off")) === "on") await priv.click();
    await box.locator("[data-running-key]").click();
    const list = page.locator("[data-running-list]");
    await list.waitFor({ timeout: 10_000 });
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
    const rows = list.locator("[data-running-row]");
    check("a press opens the list: three rows", (await rows.count()) === 3, `${await rows.count()}`);
    check("the total at the top: \"3 programs · 1.1 GB\"", (await list.locator("[data-running-total]").textContent()) === "3 programs · 1.1 GB", await list.locator("[data-running-total]").textContent());
    const busy = list.locator(`[data-running-pid="${BUSY}"]`), idle = list.locator(`[data-running-pid="${IDLE}"]`), server = list.locator(`[data-running-pid="${SERVER}"]`);
    check("the busy chat wears its badge from the lanes board, in a colour", (await busy.locator("[data-running-name]").textContent()) === "🧪 ONE" && !!(await busy.locator("[data-running-colour]").getAttribute("data-running-colour")), await busy.locator("[data-running-name]").textContent());
    check("it says \"busy\" and its memory", (await busy.locator("[data-running-state]").textContent()) === "busy" && (await busy.locator("[data-running-mem]").textContent()) === "339 MB");
    check("the idle chat has its own name, \"idle 4 min\", \"stops in 6 min\"", (await idle.locator("[data-running-name]").textContent()) === "Loose chat" && (await idle.locator("[data-running-state]").textContent()) === "idle 4 min" && (await idle.locator("[data-running-stops]").textContent()) === "stops in 6 min", `${await idle.locator("[data-running-state]").textContent()} · ${await idle.locator("[data-running-stops]").textContent().catch(() => "")}`);
    check("and what still runs under it", (await idle.locator("[data-running-under]").textContent()) === "still running: bash.exe ×2, node.exe");
    check("the server row: its port, its chat gone", (await server.locator("[data-running-name]").textContent()) === "Test server · port 3131" && (await server.locator("[data-running-state]").textContent())?.startsWith("its chat is gone"), await server.locator("[data-running-state]").textContent());
    check("the foot says what stops them", (await list.locator("[data-running-watch]").textContent())?.startsWith("An idle program stops after 10 min"));

    /* Stop: the idle chat at once; the busy one asks once more. */
    await idle.locator("[data-running-stop]").click();
    await page.waitForFunction((p) => !!document.querySelector(`[data-running-said="${p}"]`), IDLE, { timeout: 10_000 }).catch(() => {});
    check("Stop on the idle chat sends its pid, and only that", JSON.stringify(fake.stopped) === JSON.stringify([IDLE]), JSON.stringify(fake.stopped));
    check("the row says \"stopped\"", (await idle.locator("[data-running-said]").textContent().catch(() => "")) === "stopped");
    await busy.locator("[data-running-stop]").click();
    check("Stop on a busy chat asks once more first", (await busy.locator("[data-running-stop]").getAttribute("data-armed")) === "1" && !fake.stopped.includes(BUSY));
    await busy.locator("[data-running-stop]").click();
    await page.waitForFunction((p) => !!document.querySelector(`[data-running-said="${p}"]`), BUSY, { timeout: 10_000 }).catch(() => {});
    check("the second press sends the busy chat's pid", fake.stopped.at(-1) === BUSY && fake.stopped.length === 2, JSON.stringify(fake.stopped));
    await box.locator("[data-running-key]").click();
    check("a second press on the key shuts the list", (await page.locator("[data-running-list]").count()) === 0);
    check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally {
    await browser.close();
    await helper.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

await partOne();
const url = process.argv[2];
if (url) await partTwo(url.replace(/\/$/, ""));
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
