#!/usr/bin/env node
/**
 * 📡 FEEDIN: the Feed inside the hub, on the PC and the laptop.
 *
 *   1. pure (feedData.ts): open rounds and questions first, each in its project; a question a round answers sits in the
 *      round; Save answer on a round sends a choose press per pick, the note, and the answer on the questions it
 *      closes; on a question, one answer; the status line names where the feed came from and when.
 *   2. the Helper's snapshot (feedSnapshot.ts) against a stand-in GitHub: a temp lanes.json with a round and its
 *      picture becomes feed.json plus the picture on `feed-snapshot`; a pick file left on `feed-picks` becomes
 *      `choose` presses in console-presses.json and an answer in lanes.json, and the file is deleted.
 *   3. (with a Builder address) the Feed opens on Home → Lanterns → Feed, with its status line and project chips.
 *
 *   node tests/feed.mjs [http://localhost:3290]
 *
 * Covers: src/features/feed/*, helper/server/feedSnapshot.ts, src/features/hub/ModPage.tsx (Feed entry)
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const F = await import("../src/features/feed/feedData.ts");
const S = await import("../helper/server/feedSnapshot.ts");
const L = await import("../src/features/agents/lanes.ts");

const RAW = {
  coordinators: [],
  decisions: [
    { id: "r-spider-legs", iteration: "r-spider-legs", question: "Which legs for the spider?", options: [{ key: "a" }, { key: "b" }] },
    { id: "q-sound", question: "Which sound studio layout?", about: "Sound studio", options: [{ key: "x", label: "Two rows" }, { key: "y", label: "One strip" }] },
    { id: "q-old", question: "Home page colour?", answer: "blue", answeredAt: "2026-11-30T10:00:00Z" },
  ],
  iterations: [{ id: "r-spider-legs", title: "Spider legs, round 2", at: "2026-12-01T09:00:00Z", options: [{ key: "a", label: "Thin", picture: "handovers/open/feedtest/a.png" }, { key: "b", label: "Thick", picture: "handovers/open/feedtest/b.png" }] }],
};

/* ---- 1. pure ---- */
const items = F.feedItems(L.readFeed(RAW));
assert.deepEqual(items.map((x) => [x.kind, x.id, x.open]), [["round", "r-spider-legs", true], ["question", "q-sound", true], ["question", "q-old", false]], "open first, the round's own question inside the round");
assert.equal(items[0].project, "spider");
assert.equal(items[1].project, "sound");
assert.equal(items[2].project, "hub");
assert.equal(F.projectOf("spider crab grab"), "crab", "spider crab is not the spider");
assert.deepEqual(items[0].closes, ["r-spider-legs"]);
const w = F.writesFor(items[0], ["a", "b"], "both, thinner tips");
assert.deepEqual(w.map((x) => [x.path, x.body.kind ?? "", x.body.option ?? x.body.id ?? ""]), [["/lanes/press", "choose", "a"], ["/lanes/press", "choose", "b"], ["/lanes/press", "note", ""], ["/lanes/answer", "", "r-spider-legs"]]);
assert.deepEqual(F.writesFor(items[1], ["y"], ""), [{ path: "/lanes/answer", body: { id: "q-sound", answer: "y (One strip)" } }]);
assert.deepEqual(F.writesFor(items[1], [], "  "), [], "nothing picked, nothing said: nothing sent");
const now = Date.parse("2026-12-01T12:00:00Z");
assert.match(F.statusLine({ from: "snapshot", at: now - 45 * 60_000 }, now).text, /45 min ago/);
assert.equal(F.statusLine({ from: "snapshot", at: now - 45 * 60_000 }, now).warn, true, "an old snapshot warns");
assert.match(F.statusLine({ from: "none", why: "no-helper-no-key" }, now).text, /GitHub key in Keys/);
/* 📡 FEEDIN 2: "spider_crab" and "spidercrab" folders are one creature tile. */
const H = await import("../src/features/hub/hubData.ts");
const f = (path) => ({ name: path.split("/").pop(), path, ext: "glb", at: 1 });
const crabs = H.modLibrary([{ name: "creatures", models: [f("creatures/spider_crab/grab/a.glb"), f("creatures/spidercrab/b.glb")] }]).models.filter((m) => /crab/i.test(m.id));
assert.equal(crabs.length, 1, "one crab tile");
assert.equal(crabs[0].count, 2);
/* 📡 FEEDIN 3: inspiration pictures land on the creature they are about. */
assert.equal(F.refCreature("crab2", ["open/crab2/refs/japanese-spider-crab-1.webp"]), "crab");
assert.equal(F.creatureWord("creature:spidercrab"), "crab");
assert.equal(F.creatureWord("creature:spider"), "spider");
assert.equal(F.refCreature("notes", ["open/notes/refs/sky.png"]), null);
/* The coordinator column carries the strip of its chats' lanes, above its foot (source check: the board is not opened here). */
const AM = readFileSync(new URL("../src/features/agents/AgentsManager.tsx", import.meta.url), "utf8");
assert.match(AM, /<ColumnInspiration codes=\{\[\.\.\.col\.panes, \.\.\.col\.foot\][^]{0,80}?\/>\}\s*\r?\n\s*\{\/\* The foot:/);
/* 📡 FEEDIN 5: the Simulator's Behaviour pane carries the same one line under its model picker (source check: the Simulator is not opened here). */
const BP = readFileSync(new URL("../src/features/hub/BehaviourPane.tsx", import.meta.url), "utf8");
assert.match(BP, /<PickButton [^]{0,300}?<SourceLine name=\{name\}/);
console.log("1. pure: ok");

/* ---- 2. the snapshot and the picks, against a stand-in GitHub ---- */
const dir = mkdtempSync(join(tmpdir(), "feedin-"));
try {
  const handovers = join(dir, "handovers");
  mkdirSync(join(handovers, "open", "feedtest"), { recursive: true });
  writeFileSync(join(handovers, "open", "feedtest", "a.png"), Buffer.from("png-a"));
  writeFileSync(join(handovers, "lanes.json"), JSON.stringify(RAW));
  mkdirSync(join(handovers, "open", "crab9", "refs"), { recursive: true });
  writeFileSync(join(handovers, "open", "crab9", "refs", "spider-crab.webp"), Buffer.from("ref"));
  writeFileSync(join(handovers, "open", "crab9", "refs", "notes.txt"), "not a picture");
  const R = await import("../helper/server/refs.ts");
  assert.deepEqual(R.readRefs(handovers).map((r) => [r.lane, r.files]), [["crab9", ["open/crab9/refs/spider-crab.webp"]]], "only pictures, as picture-door paths");
  const lanesFile = join(handovers, "lanes.json");

  const refs = new Map(), blobs = new Map(), trees = new Map(), commits = new Map(), pickFiles = new Map();
  let n = 0;
  const id = () => `${(++n).toString(16).padStart(40, "0")}`;
  const reply = (status, data) => ({ ok: status < 300, status, json: async () => data });
  const gh = async (url, init = {}) => {
    const path = url.replace("https://gh.test/repos/o/r", "");
    const body = init.body ? JSON.parse(init.body) : null;
    const m = init.method ?? "GET";
    assert.match(init.headers.authorization, /^Bearer t0ken$/);
    if (path === "/git/blobs" && m === "POST") { const b = Buffer.from(body.content, "base64"), sha = S.blobSha(b); blobs.set(sha, b); return reply(201, { sha }); }
    if (path === "/git/trees" && m === "POST") { const sha = id(); trees.set(sha, body.tree); return reply(201, { sha }); }
    if (path === "/git/commits" && m === "POST") { const sha = id(); commits.set(sha, body); return reply(201, { sha }); }
    if (path.startsWith("/git/refs/heads/") && m === "PATCH") { const b = path.slice(16); if (!refs.has(b)) return reply(422, {}); refs.set(b, body.sha); return reply(200, {}); }
    if (path === "/git/refs" && m === "POST") { refs.set(body.ref.replace("refs/heads/", ""), body.sha); return reply(201, {}); }
    if (path.startsWith("/git/ref/heads/")) return refs.has(path.slice(15)) ? reply(200, {}) : reply(404, {});
    if (path === `/contents/picks?ref=${F.PICKS_BRANCH}`) return reply(200, [...pickFiles.keys()].map((p) => ({ name: p.slice(6), path: p, sha: "s" })));
    if (path.startsWith("/contents/picks/") && m === "GET") { const p = decodeURIComponent(path.slice(10).split("?")[0]); return reply(200, { content: Buffer.from(pickFiles.get(p)).toString("base64") }); }
    if (path.startsWith("/contents/picks/") && m === "DELETE") { pickFiles.delete(decodeURIComponent(path.slice(10))); return reply(200, {}); }
    if (path === `/contents/vercel.json?ref=${F.PICKS_BRANCH}`) return quiet ? reply(200, {}) : reply(404, {});
    if (path === "/contents/vercel.json" && m === "PUT") { assert.equal(body.branch, F.PICKS_BRANCH); quiet = Buffer.from(body.content, "base64").toString(); return reply(201, {}); }
    return reply(404, { message: `stand-in has no ${m} ${path}` });
  };
  let quiet = null;
  const sync = new S.FeedSync({ lanesFile, modelHome: join(dir, "nohome"), token: async () => "t0ken", fetch: gh, api: "https://gh.test", repo: "o/r" });

  const st = await sync.tick(now);
  assert.equal(st.error, null, st.error ?? "");
  assert.ok(refs.has(F.SNAPSHOT_BRANCH) && refs.has(F.PICKS_BRANCH), "both branches made");
  const tree = trees.get(commits.get(refs.get(F.SNAPSHOT_BRANCH)).tree);
  const index = JSON.parse(blobs.get(tree.find((e) => e.path === "feed.json").sha).toString());
  assert.equal(index.at, now);
  /* 🧰 HELPERHOME: no copy of the Feed may cost a Vercel deploy (they used up the day's, 11 Dec). */
  const noDeploy = (b) => assert.equal(JSON.parse(b).git.deploymentEnabled, false);
  noDeploy(blobs.get(tree.find((e) => e.path === "vercel.json").sha).toString());
  assert.equal(index.items[0].id, "r-spider-legs");
  const pic = index.items[0].options[0].picture;
  assert.match(pic, /^pictures\//, "the picture travels with the snapshot");
  assert.equal(blobs.get(tree.find((e) => e.path === pic).sha).toString(), "png-a");
  assert.equal(index.items[0].options[1].picture, undefined, "a missing picture is left out, not a broken path");
  assert.equal(index.refs?.[0]?.lane, "crab9", "the laptop gets the inspiration pictures too");
  assert.equal(blobs.get(tree.find((e) => e.path === index.refs[0].files[0]).sha).toString(), "ref");
  assert.equal(index.skipped, 0, "only files over the caps count as left out");
  const sent = blobs.size;
  await sync.tick(now + 60_000);
  assert.equal(blobs.size, sent, "nothing changed: nothing sent again");

  /* A pick from the laptop. */
  pickFiles.set(F.pickFileName("r-spider-legs", now), JSON.stringify({ item: index.items[0], picks: ["b"], note: "thick but shorter", at: new Date(now).toISOString() }));
  await sync.tick(now + 120_000);
  assert.equal(pickFiles.size, 0, "the pick file is taken");
  const presses = JSON.parse(readFileSync(join(handovers, "console-presses.json"), "utf8"));
  const rows = Array.isArray(presses) ? presses : presses.presses;
  assert.ok(rows.some((r) => r.kind === "choose" && r.target === "r-spider-legs" && r.option === "b"), "a choose press for B");
  assert.ok(rows.some((r) => r.kind === "note" && /shorter/.test(r.text)), "the note too");
  const lanes = JSON.parse(readFileSync(lanesFile, "utf8"));
  assert.match(lanes.decisions.find((d) => d.id === "r-spider-legs").answer, /Answered in the Feed: b \(Thick\)/, "the round's question reads answered everywhere");
  assert.equal(sync.status.applied, 1);
  noDeploy(quiet ?? "{}");
  console.log("2. snapshot and picks: ok");
} finally { rmSync(dir, { recursive: true, force: true }); }

/* ---- 3. in the Builder ---- */
const url = process.argv[2];
if (url) {
  const { chromium } = await import("playwright-core").catch(() => import("playwright"));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    /* The Helper answers only the live site's origin: relay its reads as that origin (kit: real reads). */
    await page.route(/127\.0\.0\.1:47821/, async (r) => {
      if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST" } });
      if (r.request().method() !== "GET") return r.abort();
      /* The Helper J runs may be older than this branch: answer /lanes/refs with this branch's reader over the real folder. */
      if (new URL(r.request().url()).pathname === "/lanes/refs") {
        const R = await import("../helper/server/refs.ts");
        return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true, refs: R.readRefs(fileURLToPath(new URL("../../handovers", import.meta.url))) }) });
      }
      const res = await r.fetch({ headers: { ...r.request().headers(), origin: "https://polio-two.vercel.app" } }).catch(() => null);
      if (!res) return r.abort();
      return r.fulfill({ response: res, headers: { ...res.headers(), "access-control-allow-origin": "*" } });
    });
    await page.goto(`${url}/home`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 });
    await page.click("[data-hub-project='mod:lanterns']");
    await page.click("[data-hub-section='feed']", { timeout: 20_000 });
    await page.waitForSelector("[data-feed-status]", { timeout: 60_000 });
    await page.waitForFunction(() => !/Reading the feed/.test(document.querySelector("[data-feed-status]")?.textContent ?? ""), null, { timeout: 30_000 });
    const got = await page.evaluate(() => ({ from: document.querySelector("[data-feed]")?.getAttribute("data-from"), status: document.querySelector("[data-feed-status]")?.textContent, chips: [...document.querySelectorAll("[data-feed-chip]")].map((c) => c.getAttribute("data-feed-chip")), tab: !!document.querySelector('[data-hub-section="feed"]') }));
    assert.ok(got.tab, "Feed is one of the mod page's sections");
    assert.deepEqual(got.chips, ["all", "spider", "shark", "mammoth", "crab", "hub", "sound", "other"]);
    assert.ok(got.status && got.status.length > 10, "the status line always says where the feed came from");
    /* 📡 FEEDIN 2 (J: "images arent working in the first row"): no creature picture is a broken image. */
    await page.waitForTimeout(4000);
    const tiles = await page.evaluate(() => [...document.querySelectorAll("[data-feed-creature]")].map((t) => { const i = t.querySelector("img"); return { id: t.getAttribute("data-feed-creature"), broken: !!i && i.complete && i.naturalWidth === 0 }; }));
    assert.equal(tiles.filter((t) => /crab/.test(t.id)).length, 1, "one crab tile in the Feed");
    assert.deepEqual(tiles.filter((t) => t.broken), [], "no broken creature picture");
    /* 📡 FEEDIN 3: the crab tile carries the crab lane's reference pictures, drawn. */
    await page.locator("[data-inspiration]").first().scrollIntoViewIfNeeded({ timeout: 15_000 }).catch(() => {});
    await page.waitForFunction(() => { const a = [...document.querySelectorAll("[data-inspiration-pic]")]; return a.length && a.every((i) => i.complete); }, null, { timeout: 30_000 }).catch(() => {});
    const insp = await page.evaluate(() => [...document.querySelectorAll("[data-inspiration-pic]")].map((i) => ({ tile: i.closest("[data-feed-creatures] > div")?.querySelector("[data-feed-creature]")?.getAttribute("data-feed-creature"), ok: i.complete && i.naturalWidth > 0 })));
    console.log(`   inspiration pictures: ${insp.length} (${insp.filter((x) => x.ok).length} drawn) on ${[...new Set(insp.map((x) => x.tile))].join(", ")}`);
    assert.ok(insp.length >= 1 && insp.every((x) => x.ok), "the reference pictures draw");
    assert.ok(insp.filter((x) => /crab/.test(x.tile ?? "")).length >= 3, "the crab lane's pictures are on the crab (other lanes' land on their own creature)");
    if (process.argv[3]) await page.screenshot({ path: process.argv[3] });
    console.log(`3. Builder: ok (${got.from}: ${got.status})`);

    /* ---- 4. 📡 FEEDIN 4: the Source card. A stand-in round (added to the dev server's own lanes read) whose take A
       recreates SPIDERLEGS's real giant huntsman reference and take B is a free variation, each with a real model. ---- */
    const LL = "C:/Users/Josh/Documents/LanternLive/creatures/mammoth";
    const SRC = { id: "feedin-src", title: "Source card check", at: new Date().toISOString(), options: [
      { key: "a", label: "Giant huntsman legs", picture: "handovers/open/spiderlegs/round-1/giant_huntsman-ref.png", glb: `${LL}/mammoth_r3_t5.glb`, ref: "handovers/open/spiderlegs/round-1/giant_huntsman-ref.png", why: "recreates giant huntsman: long flat sweep" },
      { key: "b", label: "Own idea", picture: "handovers/open/spiderlegs/round-1/orb_weaver-ref.png", glb: `${LL}/mammoth_r3_t6.glb`, why: "no reference, a shorter crouch" },
    ] };
    const p2 = await browser.newPage({ viewport: { width: 1500, height: 950 } });
    await p2.route(/127\.0\.0\.1:47821/, async (r) => {
      if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST" } });
      if (r.request().method() !== "GET") return r.abort();
      const res = await r.fetch({ headers: { ...r.request().headers(), origin: "https://polio-two.vercel.app" } }).catch(() => null);
      if (!res) return r.abort();
      /* The Builder may read the Helper's /lanes instead of the dev server's: the stand-in round rides on both. */
      if (new URL(r.request().url()).pathname === "/lanes") {
        const j = await res.json().catch(() => null);
        if (j?.feed) j.feed.iterations = [SRC, ...(j.feed.iterations ?? [])];
        return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(j) });
      }
      return r.fulfill({ response: res, headers: { ...res.headers(), "access-control-allow-origin": "*" } });
    });
    await p2.route(/\/api\/lanes$/, async (r) => {
      const res = await r.fetch(); const j = await res.json();
      if (j.feed) { j.feed.iterations = [SRC, ...(j.feed.iterations ?? [])]; }
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
    });
    await p2.goto(`${url}/home`, { waitUntil: "domcontentloaded" });
    await p2.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 });
    await p2.click("[data-hub-project='mod:lanterns']");
    await p2.click("[data-hub-section='feed']", { timeout: 20_000 });
    const card = p2.locator("[data-feed-item='feedin-src']");
    await card.waitFor({ timeout: 30_000 });
    await p2.waitForFunction(() => { const i = document.querySelector("[data-feed-item='feedin-src'] [data-feed-recreates] img"); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 20_000 }).catch(async (e) => { console.log("DEBUG", (await card.locator("[data-feed-option='a']").innerHTML()).slice(0, 900)); throw e; });
    assert.match(await card.locator("[data-feed-option='a']").innerText(), /Recreates[\s\S]*giant huntsman/);
    assert.match(await card.locator("[data-feed-option='b'] [data-feed-free]").innerText(), /^own idea: no reference, a shorter crouch$/i);
    await card.locator("[data-feed-3d='a']").click();
    /* 📡 FEEDIN 5 (J: no floating pane, one line in the centre console above the controls). */
    const line = p2.locator("[data-model-bar] [data-source-line='feedin-src']").first();
    await line.waitFor({ timeout: 60_000 }).catch(async (e) => { console.log("DEBUG", JSON.stringify(await p2.evaluate(() => ({ bar: document.querySelectorAll("[data-model-bar]").length, lines: [...document.querySelectorAll("[data-source-line]")].map((x) => x.getAttribute("data-source-line") + " vis=" + (x.getBoundingClientRect().height > 0)), takeLines: document.querySelectorAll("[data-model-take-line]").length, models: (window.__floatModels?.list?.() ?? []).map((m) => m.name) })))); throw e; });
    assert.equal(await p2.locator("[data-source-card]").count(), 0, "no floating pane");
    assert.equal(await line.getAttribute("data-take"), "a");
    await p2.waitForFunction(() => { const i = document.querySelector("[data-source-line] [data-source-pic]"); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 20_000 });
    assert.equal(await line.locator("[data-source-words]").innerText(), "recreates giant huntsman: long flat sweep from giant_huntsman-ref.png");
    const geo = await p2.evaluate(() => { const l = document.querySelector("[data-source-line]").getBoundingClientRect(), b = document.querySelector("[data-model-bar]").getBoundingClientRect(), c = document.querySelector("[data-model-round-desk-open]").getBoundingClientRect(); return { oneLine: l.height <= 26, above: l.bottom <= c.top + 1, inBar: l.top >= b.top && l.bottom <= b.bottom }; });
    assert.deepEqual(geo, { oneLine: true, above: true, inBar: true }, "one line, in the bar, above the controls");
    if (process.argv[3]) await p2.locator("[data-model-bar]").screenshot({ path: process.argv[3].replace(/(\.\w+)$/, "-source$1") });
    await line.locator("[data-source-step='1']").click();
    await p2.waitForFunction(() => document.querySelector("[data-source-line]")?.getAttribute("data-take") === "b", null, { timeout: 60_000 });
    const free = p2.locator("[data-source-line]").first();
    assert.equal(await free.locator("[data-source-words]").innerText(), "own idea: no reference, a shorter crouch");
    assert.equal(await free.locator("[data-source-pic]").count(), 0, "a free take has no picture box");
    console.log("4. Source line: ok (Feed recreates / own idea; one console line above the controls, ‹ › steps the round)");
  } finally { await browser.close(); }
}
console.log("feed: all ok");
