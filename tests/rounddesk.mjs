#!/usr/bin/env node
/**
 * 🎛 ROUNDDESK (J, 30 Nov 2026, on 🕷 SPIDERLOOK2's nine spiders): rounds in the model view.
 *
 *   0. pure (roundmix.ts): a take finds its round by model name or .glb; the description line; the cycler cut to the
 *      round; part kinds; one of each kind in the mix; the Submit note says the pick, the mix and the colours;
 *   1. a take of a round in view: the cycler steps only through that round's files (3, not the folder's 4);
 *   2. the bottom console shows the take's description line;
 *   3. Round panel: a press on the model picks a part; the colour box recolours it;
 *   4. "Use this … in my mix" puts it in the mix; Submit round sends the round's note with the mix and the colour;
 *   5. no page errors.
 * (Right press picks in the C-Panel: tests/qcards.mjs check 2.)
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/rounddesk.mjs http://localhost:3276
 *
 * Covers: src/features/models/roundmix.ts, src/features/models/deskstore.ts, src/features/models/RoundDesk.tsx, src/features/models/viewer.ts, src/features/models/float/FloatModels.tsx
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { openBoard } from "./lib/board.mjs";
import { rigGlb } from "./viewer-rig.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3276").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const { check, done } = checker();

/* ------------------------------------------------------------ 0. pure */
const R = await import("../src/features/models/roundmix.ts");
const ROUND = { id: "deskround-1", lane: "deskround", n: 1, title: "🕷 Three desk takes. Pick parts, not whole takes.", options: [
  { key: "1", label: "1 · Red", picture: "x.png", model: "desk_a", glb: "C:/x/desk_a.glb", why: "Fangs: Red jaws. Legs: Black spines." },
  { key: "2", label: "2 · Blue", picture: "x.png", glb: "C:/x/desk_b.glb", why: "Fangs: Blue flare." },
  { key: "3", label: "3 · Green", picture: "x.png", model: "desk_c", glb: "C:/x/desk_c.glb" },
] };
{
  const hit = R.roundOfTake([ROUND], "desk_a");
  check("0: a take finds its round by model name, and by its .glb", hit?.option.key === "1" && R.roundOfTake([ROUND], "/x/desk_b.glb")?.option.key === "2" && R.roundOfTake([ROUND], "other") === null);
  check("0: the description line is the label and what it gives", R.takeLine(hit.option) === "1 · Red: Fangs: Red jaws. Legs: Black spines." && R.takeLine(ROUND.options[2]) === "3 · Green");
  const list = ["desk_a", "desk_b", "other_x", "desk_c"].map((n) => ({ name: n, url: `/t/${n}.glb` }));
  check("0: the cycler keeps only the round's files", R.roundCycle(list, ROUND).map((x) => x.name).join() === "desk_a,desk_b,desk_c" && R.roundCycle(list, null).length === 4);
  check("0: part kinds are the same across takes", R.partKind("spider_fang_Red_jaws_R_2") === "spider_fang" && R.partKind("spider_legL1_stone2") === "spider_leg" && R.partKind("spider_leg_Shag_femur_1") === "spider_leg" && R.partOf("spider_fang_Red_jaws_R_2") === "spider_fang_Red_jaws_R");
  let mix = R.addToMix([], "spider_look_3", "spider_fang_Ember_L_1");
  mix = R.addToMix(mix, "spider_look_7", "spider_leg_Shag_femur");
  mix = R.addToMix(mix, "spider_look_2", "spider_fang_Red_flare_R");
  check("0: the mix keeps one of each kind, the newest wins", mix.length === 2 && mix.find((m) => m.kind === "spider_fang")?.take === "spider_look_2");
  const text = R.submitText({ round: "deskround-1", question: "Three desk takes.", pick: "desk_a (option 1)", checked: ["desk_a", "desk_b"], mix, colours: { desk_a: { Body: "#ff0000" } }, marks: { desk_b: 2 }, takes: ["desk_a", "desk_b", "desk_c"] });
  check("0: the Submit note says the pick, what was looked at, the mix, the colours and the marks", /Pick: desk_a \(option 1\)/.test(text) && /Also looked at: desk_b/.test(text) && /- fang: spider_fang_Red_flare_R from spider_look_2/.test(text) && /desk_a: Body → #ff0000/.test(text) && /desk_b \(2\)/.test(text), text);
}

/* ------------------------------------------------------------ the browser */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [], posts = [];
page.on("pageerror", (e) => errors.push(e.message));
const FEED = { decisions: [], merges: [], checks: [], iterations: [ROUND], coordinators: [] };
await page.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": new URL(BASE).origin, vary: "Origin" };
  const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type, x-polio-preview" }, body: "" });
  if (method === "POST") { const b = JSON.parse(r.request().postData() ?? "{}"); posts.push({ path: u.pathname, ...b }); return json({ ok: true, kind: b.kind, target: b.target, at: new Date().toISOString() }); }
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  return r.fulfill({ status: 404, headers: cors, body: "" });
});
await page.route(/\/api\/lanes(\/file)?(\?.*)?$/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
await page.route("**/rounddesk-test/*.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: rigGlb({ fps: 24 }) }));
const list = ["desk_a", "desk_b", "other_x", "desk_c"].map((n) => ({ name: n, url: `/rounddesk-test/${n}.glb` }));

try {
  await page.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 60_000 });
  await page.evaluate((l) => sessionStorage.setItem("models.cycle", JSON.stringify(l)), list);
  const id = await page.evaluate((s) => window.__floatModels.view({ ...s, ext: "glb" }), list[0]);
  await page.waitForFunction((x) => !!document.querySelector(`[data-split-host="${x}"] [data-float-ready]`), id, { timeout: 60_000 }).catch(() => {});
  await page.waitForSelector("[data-model-take-line]", { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(600);

  /* 1 and 2 */
  const cyc = await page.evaluate(() => { const c = document.querySelector("[data-model-board-foot] [data-model-cycle]"); return c ? { at: c.getAttribute("data-model-cycle"), n: c.getAttribute("data-count") } : null; });
  check("1. a round's take steps only through its round (3 files, not the folder's 4)", cyc?.n === "3" && cyc?.at === "0", JSON.stringify(cyc));
  const line = await page.locator("[data-model-take-line]").first().textContent().catch(() => null);
  check("2. the bottom console shows the take's description line", line === "1 · Red: Fangs: Red jaws. Legs: Black spines.", String(line));

  /* 3. Round panel, pick a part, recolour */
  await page.locator("[data-model-round-desk-open]").first().click();
  await page.waitForSelector("[data-model-round-desk]", { timeout: 10_000 });
  const host = await page.locator(`[data-split-host="${id}"] canvas`).first().boundingBox();
  await page.evaluate((x) => window.__floatModels.holdAt(x, 0), id);
  await page.waitForTimeout(300);
  let picked = null;
  const spots = [];
  for (let gy = 1; gy < 8; gy++) for (let gx = 1; gx < 8; gx++) spots.push([gx / 8, gy / 8]);
  spots.sort((p, q) => Math.hypot(p[0] - 0.5, p[1] - 0.5) - Math.hypot(q[0] - 0.5, q[1] - 0.5));
  for (const [fx, fy] of spots) {
    await page.mouse.click(host.x + host.width * fx, host.y + host.height * fy);
    await page.waitForTimeout(120);
    picked = await page.locator("[data-model-round-desk-part]").getAttribute("data-model-round-desk-part").catch(() => null);
    if (picked) break;
  }
  check("3. a press on the model picks a part", !!picked, String(picked));
  await page.locator("[data-model-round-desk-colour]").fill("#ff2200");
  await page.waitForTimeout(300);
  const mats = await page.evaluate((x) => window.__floatModels.materials(x), id);
  check("3. the colour box recolours the picked part", mats.some((m) => m.hex === "#ff2200" && m.was !== "#ff2200"), JSON.stringify(mats));

  /* 4. mix and submit */
  await page.locator("[data-model-round-desk-mix-add]").click();
  const mixRows = await page.locator("[data-model-round-desk-mix]").count();
  await page.locator("[data-model-round-desk-submit]").click();
  await page.waitForTimeout(800);
  const note = posts.find((p) => p.path === "/lanes/press" && p.kind === "note");
  check("4. the part goes in the mix and Submit round sends the round's note with it and the colour", mixRows === 1 && note?.target === "deskround-1" && /Mix and match/.test(note?.text ?? "") && /#ff2200/.test(note?.text ?? ""), JSON.stringify({ mixRows, note }));
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).split("\n").slice(0, 3).join(" "));
}
check("5. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
process.exit(done());
