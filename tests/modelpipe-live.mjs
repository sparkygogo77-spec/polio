import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3420").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 1800 s"); void browser.close(); process.exit(1); }, 1_800_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    if (route.request().url().includes(".glb")) return await route.fulfill({ status: 200, headers: { "content-type": "model/gltf-binary", "access-control-allow-origin": "*" }, body: readFileSync(new URL("../public/models/dark_lantern.glb", import.meta.url)) });
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.sizes.v1"); localStorage.removeItem("polio.sandbox.v1"); localStorage.removeItem("polio.research.float"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

/* Presses are caught here: a test never writes J's real press file. */
const presses = [];
await page.route("http://127.0.0.1:47821/lanes/press", async (route) => {
  if (route.request().method() === "POST") presses.push(route.request().postDataJSON());
  await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" }, body: "{}" });
});
/* A stand-in report for the new model: closed, with its queue and extras. */
await page.route("**/api/research/model-*", async (route) => {
  const id = route.request().url().split("/").pop().split("?")[0];
  const sec = (sid, ...c) => ({ id: sid, heading: sid, body: "", status: "done", claims: c.map((text) => ({ text, sources: [] })) });
  await route.fulfill({ contentType: "application/json", body: JSON.stringify({ doc: { version: 1, kind: "report", id, title: "Stand-in", status: "done", sections: [sec("queue", "idle", "walk"), sec("extras", "web shot")], sources: [], thinking: [] } }) });
});
const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const ORB = take("spiderlegs_orb_weaver", "creatures/spider/legs/spiderlegs_orb_weaver.glb");
const id = await page.evaluate((m) => window.__floatModels.sandbox([m]), ORB);
await page.waitForFunction((i) => !!window.__floatModels.sandboxState(i)?.mainAt, id, { timeout: 300_000, polling: 1000 });
const link = page.locator('[data-research-link="spider-gait"]:visible').first();
await link.waitFor({ timeout: 60_000 }).catch(() => {});
check("1. the spider's sandbox has a Research link", (await link.count()) === 1);
await link.click().catch(() => {});
const paper = page.locator('[data-modelpipe-paper] [data-paper][data-report="spider-gait"]').first();
const t0 = Date.now(); await paper.waitFor({ timeout: 300_000 }).catch(() => {}); console.log("paper after", (Date.now() - t0) / 1000, "s");
check("2. pressing it floats spider-gait", (await paper.count()) === 1);
const onTop = await paper.evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + Math.min(r.height / 2, 200))); }).catch(() => false);
check("3. the paper is on top of the sandbox", onTop);
if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS, timeout: 90_000 }).catch(() => {});
await page.locator("[data-modelpipe-paper] [data-float-close]").click().catch(() => {});
await page.locator("[data-new-model-start]:visible").first().click();
const pad = page.locator("[data-modelpipe-draw] canvas");
await pad.waitFor({ timeout: 120_000 });
const b = await pad.boundingBox();
const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
await page.mouse.move(cx - 80, cy - 40);
await page.mouse.down();
for (const [dx, dy] of [[80, -40], [80, 40], [-80, 40], [-80, -40]]) await page.mouse.move(cx + dx, cy + dy, { steps: 4 });
await page.mouse.up();
await page.locator("[data-modelpipe-words]").fill("cave crab");
await page.locator("[data-modelpipe-realism]").check();
if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS.replace(".png", "-draw.png"), timeout: 90_000 }).catch(() => {});
await page.locator("[data-modelpipe-send]").click();
await page.locator("[data-modelpipe-draw]").waitFor({ state: "detached", timeout: 90_000 }).catch(() => {});
const [mark, round] = presses;
const c = mark?.corrections?.[0];
check("4. the send carries the picture, camera pose and strokes in blocks", mark?.kind === "markup-model" && mark.picture?.data.length > 1000 && c?.camera?.location?.length === 3 && c.strokes[0].anchors.length > 4 && c.strokes[0].shape === "loop", JSON.stringify({ kinds: presses.map((p) => p.kind), cam: c?.camera, n: c?.strokes?.[0]?.anchors?.length, said: await page.locator("[data-modelpipe-said]").textContent({ timeout: 100 }).catch(() => "") }));
check("5. then a model-round note with words, size, realism and a new id", round?.kind === "note" && round.target === "model-round" && /NEW MODEL new-cave-crab-\d+[^]*cave crab[^]*Realism: yes[^]*[\d.]+ blocks wide/.test(round.text), round?.text);
/* the press body also passes the Helper's own check */
const { markupModelRow } = await import("../helper/server/markup-model.ts");
const { mkdtempSync } = await import("node:fs");
const { tmpdir } = await import("node:os");
const row = mark ? markupModelRow(mkdtempSync(tmpdir() + "/mp-"), mark, new Date()) : null;
check("6. the Helper as it is takes that send", row?.ok === true, row?.error);
await page.locator("[data-new-models]:visible").first().click();
const card = page.locator("[data-new-model]").first();
await card.locator('[data-round="1"][data-state="done"]').waitFor({ timeout: 90_000 }).catch(() => {});
check("7. its card shows round 1 done and the queue as a checklist", (await card.locator('[data-round="1"][data-state="done"]').count()) === 1 && (await card.locator("[data-queue] li").count()) === 2);
await card.locator("[data-round2]").click().catch(() => {});
await card.locator('[data-round="2"][data-state="waiting"]').waitFor({ timeout: 30_000 }).catch(() => {});
check("8. In-depth round sends round 2 and shows it waiting", presses.length === 3 && /Round: 2/.test(presses[2]?.text ?? "") && (await card.locator('[data-round="2"][data-state="waiting"]').count()) === 1);
if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS.replace(".png", "-card.png"), timeout: 90_000 }).catch(() => {});
check("9. no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
clearTimeout(watchdog);
process.exit(done());
