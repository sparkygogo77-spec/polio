/**
 * 🛞 DRIVE: a chat acts in J's open Builder through the Helper (`node agents/drive.mjs …`), each call one Undo step,
 * only on the board J gave it.
 *
 * Part 1 (no browser): the plan (`drive/model.ts`) turns actions into one apply and refuses another board or a part
 * J didn't give; the Helper (`helper/server/drive.ts`) takes a call only with the drive key and no Origin, hands it to
 * the Builder's held-open ask in the same second, brings the reply back, and Stop refuses every call at once.
 * Part 2 (a dev Builder of this branch): `drive.mjs move` moves a part on the open board, the move is one step on the
 * Undo list named for the chat, its cursor shows on the part, and a part outside the grant is refused untouched.
 *
 *   node tests/drive.mjs                                   # part 1
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/drive.mjs http://127.0.0.1:3131  # parts 1 and 2
 *
 * Red on the base branch: helper/server/drive.ts, src/features/agents/drive/ and agents/drive.mjs do not exist there.
 */
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const HERE = dirname(fileURLToPath(import.meta.url));
/* drive.mjs lives in Pleo/agents (outside the repo); this checkout is Pleo/work-*. */
const DRIVE = process.env.POLIO_DRIVE_MJS ?? resolve(HERE, "..", "..", "agents", "drive.mjs");

function http(port, method, path, { origin, key, body } = {}) {
  return new Promise((done, fail) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const r = request({ host: "127.0.0.1", port, method, path, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}), ...(key ? { "x-polio-drive": key } : {}), ...(data ? { "content-type": "application/json", "content-length": data.length } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { let j = null; try { j = JSON.parse(Buffer.concat(parts).toString("utf8")); } catch {} done({ status: res.statusCode, body: j }); });
    });
    r.on("error", fail); if (data) r.write(data); r.end();
  });
}
const drive = (port, dir, ...args) => new Promise((done) => {
  execFile(process.execPath, [DRIVE, "--port", String(port), "--key", join(dir, "agents", "running", "drive.key"), "--grants", join(dir, "handovers", "drive-grants.json"), ...args], { windowsHide: true, timeout: 30_000 }, (err, stdout) => {
    let j = null; try { j = JSON.parse(stdout); } catch {} done({ code: err ? err.code ?? 1 : 0, body: j });
  });
});

async function helperIn(dir, builderOrigin, hubOpts = {}) {
  const Sv = await import("../helper/server/server.ts");
  const Pa = await import("../helper/server/pairing.ts");
  const D = await import("../helper/server/drive.ts");
  for (const d of [["handovers"], ["agents", "running"]]) mkdirSync(join(dir, ...d), { recursive: true });
  const lanesFile = join(dir, "handovers", "lanes.json");
  writeFileSync(lanesFile, JSON.stringify({ updated: new Date().toISOString(), coordinators: [{ id: "c35", name: "Coordinator 35", chats: [{ code: "TESTER", emoji: "🧪", id: "local_tester-pane" }] }] }));
  let code = "";
  const pairing = new Pa.Pairing({ show: (c) => { code = c; } });
  pairing.start(); pairing.finish(code);
  const hub = new D.DriveHub(hubOpts);
  const h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing, port: 0, builderOrigin, lanes: { file: lanesFile, beats: join(dir, "beats") }, drive: hub });
  return { h, hub, port: h.port, key: readFileSync(join(dir, "agents", "running", "drive.key"), "utf8").trim(), pairing };
}

async function partOne() {
  console.log("Part 1: the plan and the Helper's channel");
  let M;
  try { M = await import("../src/features/agents/drive/model.ts"); await import("../helper/server/drive.ts"); }
  catch (e) { check("the drive plan and the Helper's drive route exist", false, String(e.message).slice(0, 120)); return; }
  check("drive.mjs is there for chats", existsSync(DRIVE), DRIVE);

  const boxes = { a: { x: 10, y: 20, w: 100, h: 50 }, b: { x: 0, y: 0, w: 10, h: 10 } };
  const board = { site: "s1", boxOf: (id) => boxes[id] ?? null, hasPage: (p) => p === "page_home" };
  const p = M.planDrive([{ do: "move", id: "a", dx: 5, dy: -5 }, { do: "read", ids: ["a"] }, { do: "stretch", id: "a", w: 200 }, { do: "text", id: "a", content: "Hi" }], { site: "s1" }, board, "TESTER");
  check("several changes in one call are one apply (one Undo step)", p.ok && p.runs.filter((r) => r.kind === "apply").length === 1 && p.steps.length === 3 && p.steps[0].patch.x === 15 && p.steps[0].patch.y === 15, JSON.stringify(p).slice(0, 200));
  check("no grant: refused", M.planDrive([{ do: "read" }], null, board, "TESTER").ok === false);
  const other = M.planDrive([{ do: "move", id: "a", x: 1, y: 1 }], { site: "s2" }, board, "TESTER");
  check("another board than the one J gave: refused", other.ok === false && /given board/.test(other.says), other.says);
  const outside = M.planDrive([{ do: "move", id: "b", x: 1, y: 1 }, { do: "move", id: "a", x: 1, y: 1 }], { site: "s1", parts: ["a"] }, board, "TESTER");
  check("a part J didn't give: the whole call is refused", outside.ok === false && /not one J gave/.test(outside.says), outside.says);
  check("a read may look at the whole board J gave", M.planDrive([{ do: "read", ids: ["b"] }], { site: "s1", parts: ["a"] }, board).ok === true);
  check("no word for publishing, exporting, deleting or keys", ["publish", "export", "delete", "remove", "keys"].every((d) => M.planDrive([{ do: d }], { site: "s1" }, board).ok === false));
  check("style takes looks only, never keys or the account", M.planDrive([{ do: "style", id: "a", patch: { keys: 1 } }], { site: "s1" }, board).ok === false && M.planDrive([{ do: "style", id: "a", patch: { colour: { bg: "#111" } } }], { site: "s1" }, board).ok === true);
  const added = M.planDrive([{ do: "picture", src: "https://x.test/a.png", x: 5, y: 5, as: "pic" }, { do: "move", id: "pic", x: 9, y: 9 }], { site: "s1", parts: ["a"] }, board);
  check("a picture added in the call can be moved in the same call", added.ok === true && added.steps[0].op === "addNode" && added.steps[0].featureId === "picture", JSON.stringify(added).slice(0, 160));

  const B = "https://polio-two.vercel.app";
  const dir = mkdtempSync(join(tmpdir(), "pleo-drive-"));
  const { h, hub, port, key, pairing } = await helperIn(dir, B, { waitMs: 3000, nextWaitMs: 1500 });
  try {
    check("the Helper writes the drive key into Pleo/agents/running (machine-only)", key.length >= 32);
    check("no key: refused", (await http(port, "POST", "/drive", { body: { chat: "TESTER", actions: [{ do: "read" }] } })).status === 401);
    check("a page can't send drive calls (Origin set)", (await http(port, "POST", "/drive", { origin: "https://evil.example", key, body: { chat: "TESTER", actions: [{ do: "read" }] } })).status === 403);
    check("…not even the Builder's own page", (await http(port, "POST", "/drive", { origin: B, key, body: { chat: "TESTER", actions: [{ do: "read" }] } })).status === 405);
    const none = await drive(port, dir, "--as", "TESTER", "read");
    check("no Builder listening: the chat is told so at once", none.code === 1 && /no Builder/.test(none.body?.says ?? ""), JSON.stringify(none.body));

    /* The Builder, stubbed: ask, take the command, answer it. */
    const seen = [];
    let builderOn = true;
    const builder = (async () => {
      while (builderOn) {
        const r = await http(port, "GET", "/drive/next", { origin: B });
        for (const c of r.body?.commands ?? []) { seen.push(c); await http(port, "POST", "/drive/reply", { origin: B, body: { id: c.id, ok: true, result: { moved: c.actions[0].id } } }); }
        if (r.status !== 200) await new Promise((x) => setTimeout(x, 100));
      }
    })();
    await new Promise((x) => setTimeout(x, 150));
    writeFileSync(join(dir, "handovers", "drive-grants.json"), JSON.stringify({ grants: { TESTER: { site: "s1", parts: ["a"] } } }));
    const t0 = Date.now();
    const moved = await drive(port, dir, "--as", "TESTER", "move", "a", "40", "50");
    const ms = Date.now() - t0;
    check("a chat's call reaches the Builder and its reply comes back", moved.code === 0 && moved.body?.ok === true && moved.body.result?.moved === "a", JSON.stringify(moved.body));
    check("…with the grant from Pleo's file (not from the chat), the chat's emoji and its pane", seen[0]?.grant?.site === "s1" && seen[0]?.grant?.parts?.[0] === "a" && seen[0]?.emoji === "🧪" && seen[0]?.chat === "TESTER" && seen[0]?.pane === "local_tester-pane");
    check("…in about a second (the node start included)", ms < 2500, `${ms} ms`);
    const g = await drive(port, dir, "grant", "OTHER", "--site", "s9", "--parts", "x,y");
    check("the coordinator's grant lands in the grants file", g.code === 0 && JSON.parse(readFileSync(join(dir, "handovers", "drive-grants.json"), "utf8")).grants.OTHER.parts.length === 2);
    const bad = await drive(port, dir, "--as", "TESTER", "batch", JSON.stringify([{ do: "publish" }]));
    check("an action that isn't on the list is refused by the Helper", bad.code === 1 && /isn't something/.test(bad.body?.says ?? ""));

    await http(port, "POST", "/drive/stop", { origin: B, body: { stop: true } });
    const stopped = await drive(port, dir, "--as", "TESTER", "move", "a", "1", "1");
    check("Stop: every call is refused at once", stopped.code === 1 && /Stop/.test(stopped.body?.says ?? ""), JSON.stringify(stopped.body));
    check("…and the state says so", (await http(port, "GET", "/drive/state", { key })).body?.stopped === true);
    await http(port, "POST", "/drive/stop", { origin: B, body: { stop: false } });
    check("pressed again, chats drive again", (await drive(port, dir, "--as", "TESTER", "move", "a", "2", "2")).code === 0);
    pairing.unpair();
    check("an unpaired Helper hands the Builder nothing", (await http(port, "GET", "/drive/next", { origin: B })).status === 403);
    builderOn = false; hub.stop(true); await builder;
  } finally { await h.close(); rmSync(dir, { recursive: true, force: true }); }
}

async function partTwo(url) {
  console.log("Part 2: a chat moves a part on a real Builder");
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const dir = mkdtempSync(join(tmpdir(), "pleo-drive2-"));
  const { h, port } = await helperIn(dir, url.replace(/\/$/, ""));
  const AT = process.env.PLAYWRIGHT_CHROMIUM;
  const browser = await chromium.launch({ args: ["--no-sandbox"], ...(AT ? { executablePath: AT } : {}) });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    await page.route("https://api.github.com/**", (r) => r.abort());
    await openBoard(page, url, "solface");
    /* The drive channel holds one ask open, so the page never goes network-idle: load it once more with the test Helper named. */
    await page.goto(`${url}/builder?drivehelper=${port}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await page.waitForFunction(() => (window.__studioHistory?.doc?.().nodes.length ?? 0) > 10, null, { timeout: 60_000 });
    const st = await page.evaluate(() => { const d = window.__studioHistory.doc(); const on = d.nodes.filter((n) => n.pageId === d.activePageId && n.w > 40 && n.h > 20); return { a: on[3], b: on[4], past: window.__agents?.board?.().past ?? null }; });
    /* A grant for another board is refused, and the refusal names the open one. */
    writeFileSync(join(dir, "handovers", "drive-grants.json"), JSON.stringify({ grants: { TESTER: { site: "not-this-board" } } }));
    await page.waitForTimeout(800);
    const wrong = await drive(port, dir, "--as", "TESTER", "read");
    const siteId = /open board is "([^"]+)"/.exec(wrong.body?.says ?? "")?.[1] ?? null;
    check("a grant for another board is refused, naming the open one", wrong.code === 1 && !!siteId, JSON.stringify(wrong.body).slice(0, 200));
    writeFileSync(join(dir, "handovers", "drive-grants.json"), JSON.stringify({ grants: { TESTER: { site: siteId, parts: [st.a.id] } } }));
    await page.waitForTimeout(500);
    /* The board settles a few pixels after it loads: where the part is just before the chat moves it. */
    await page.waitForTimeout(1500);
    Object.assign(st, await page.evaluate((ids) => { const d = window.__studioHistory.doc(); return { a: d.nodes.find((n) => n.id === ids[0]), b: d.nodes.find((n) => n.id === ids[1]), past: window.__agents?.board?.().past ?? null }; }, [st.a.id, st.b.id]));
    const r = await drive(port, dir, "--as", "TESTER", "--name", "nudge the part", "nudge", st.a.id, "30", "12");
    check("drive.mjs moves the part on the open board", r.code === 0 && r.body?.ok === true, JSON.stringify(r.body).slice(0, 240));
    const after = await page.evaluate((id) => window.__studioHistory.doc().nodes.find((n) => n.id === id), st.a.id);
    check("…by exactly what it asked", after?.x === st.a.x + 30 && after?.y === st.a.y + 12, `${st.a.x},${st.a.y} → ${after?.x},${after?.y}`);
    const undo = await page.evaluate(() => ({ name: window.__studioHistory.undo?.() ?? null, past: window.__agents?.board?.().past ?? null }));
    check("…as one step on J's Undo list", undo.past === (st.past ?? 0) + 1, JSON.stringify(undo));
    const cursor = await page.locator(`[data-drive-cursor="TESTER"]`).getAttribute("data-drive-part", { timeout: 3000 }).catch(() => null);
    check("…and the chat's cursor shows on that part while it drives", cursor === st.a.id, String(cursor));
    const no = await drive(port, dir, "--as", "TESTER", "nudge", st.b.id, "30", "12");
    const bAfter = await page.evaluate((id) => window.__studioHistory.doc().nodes.find((n) => n.id === id), st.b.id);
    check("a part J didn't give is refused, and stays where it was", no.code === 1 && /not one J gave/.test(no.body?.says ?? "") && bAfter?.x === st.b.x, JSON.stringify(no.body).slice(0, 200));
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(300);
    const back = await page.evaluate((id) => window.__studioHistory.doc().nodes.find((n) => n.id === id), st.a.id);
    check("one Ctrl+Z puts it back", back?.x === st.a.x && back?.y === st.a.y, `${back?.x},${back?.y}`);
    /* Watch mode: with its pane open, a call plays one action at a time, each a numbered line, and is still one undo step. */
    const pastW = await page.evaluate(() => window.__agents?.board?.().past ?? 0);
    await page.evaluate(() => { window.__stopWatch = window.__drive.watch("local_tester-pane"); });
    const t0 = Date.now();
    const w = await drive(port, dir, "--as", "TESTER", "--name", "watched", "batch", JSON.stringify([{ do: "move", id: st.a.id, dx: 10, dy: 0 }, { do: "stretch", id: st.a.id, w: st.a.w + 20 }]));
    const took = Date.now() - t0;
    const wl = await page.evaluate(() => window.__drive.lines().TESTER ?? []);
    const pastW2 = await page.evaluate(() => window.__agents?.board?.().past ?? 0);
    check("watched: the call plays as a show and says so", w.code === 0 && w.body?.result?.watched === true && took > 600, `${took} ms ${JSON.stringify(w.body).slice(0, 120)}`);
    check("…each action a numbered terminal line, done", wl.length >= 2 && wl.at(-1).state === "done" && /stretch/.test(wl.at(-1).text) && wl.at(-1).n === wl.at(-2).n + 1, JSON.stringify(wl.slice(-2)));
    check("…and still one undo step", pastW2 === pastW + 1, `${pastW} → ${pastW2}`);
    await page.evaluate(() => window.__stopWatch());
    /* J's switch (LIVEWORK's chat-cursors key): off is remembered across reloads, and no chat cursor of any kind draws. */
    await page.evaluate(() => localStorage.setItem("polio.livework.on", "0"));
    await page.goto(`${url}/builder?drivehelper=${port}&livework=demo-render`, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await page.waitForFunction(() => !!window.__studioHistory, null, { timeout: 60_000 }).catch(() => null);
    await page.waitForTimeout(1500);
    const off = await page.evaluate(() => [...document.querySelectorAll("[data-livework-cursor], [data-drive-cursor], [data-drive]")].length);
    check("cursors off, after a reload: no chat cursor shows", off === 0, String(off));
  } finally { await browser.close(); await h.close(); rmSync(dir, { recursive: true, force: true }); }
}

await partOne();
if (process.argv[2]) await partTwo(process.argv[2]);
const bad = results.filter((x) => !x).length;
console.log(bad ? `\n${bad} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(bad ? 1 : 0);
