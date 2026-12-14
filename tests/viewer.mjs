#!/usr/bin/env node
/**
 * 🎞 VIEWER: Space pauses, the take's frame rate, camera keys that follow the body, a still with its camera, two takes
 * side by side in step, and a New model form (J, 28 Nov 2026; brief Pleo/handovers/open/viewer-brief.md).
 *
 * Red on the base, green with this lane:
 *   1. Space plays and pauses a .glb take (not while typing in a box);
 *   2. the play bar shows the frame rate read from the file (24 for one take, 30 for another);
 *   3. 1st, 3rd back and 3rd front follow the body as it walks; a file's own 3P-BACK camera is used when it has one;
 *   4. the still key keeps the view with its camera; a press on the still goes back there;
 *   5. right-click a take in Lanterns → Compare with… → a second take: side by side, playing in step, cameras linked;
 *   6. + New model in Lanterns: "not ready yet" without the base file; Send makes one model-new press for the coordinator;
 *   7. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/viewer.mjs http://localhost:3253 [shots-dir]
 *
 * Covers: src/features/models/PlayBar.tsx, src/features/models/ViewBar.tsx, src/features/models/refs.ts, src/features/models/viewer.ts, src/features/models/ModelsPage.tsx, src/features/models/NewModel.tsx, src/features/models/split/compare.ts, src/features/models/split/SplitStage.tsx, src/features/models/float/FloatModels.tsx, src/features/agents/coordpanel/files/FilesPanel.tsx
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checker, open } from "./header-lib.mjs";
import { rigGlb } from "./viewer-rig.mjs";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3253").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const near = (a, b, d = 0.08) => Math.abs(a - b) <= d;

/* A stand-in Helper over a LanternLive with two takes of a walk (24 and 30 frames a second) and no standing base. */
const home = mkdtempSync(join(tmpdir(), "viewer-"));
const root = join(home, "Documents", "LanternLive");
mkdirSync(join(root, "movement", "walk"), { recursive: true });
writeFileSync(join(root, "movement", "walk", "walk_a.glb"), rigGlb({ fps: 24 }));
writeFileSync(join(root, "movement", "walk", "walk_b.glb"), rigGlb({ fps: 30, ownCamera: true }));
const Sv = await import("../helper/server/server.ts");
const { Pairing } = await import("../helper/server/pairing.ts");
const helper = await Sv.startHelperServer({
  runner: { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) }, pairing: new Pairing({ show() {} }), port: 0, builderOrigin: new URL(BASE).origin,
  modelHome: home, blender: "C:/fake/blender.exe", modelCache: join(home, "cache"), blenderRun: async () => ({ code: 1, err: "not here" }),
});
const call = (path, origin) => new Promise((resolve, reject) => {
  const req = request({ host: "127.0.0.1", port: helper.port, path, headers: origin ? { origin } : {} }, (res) => { const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(parts) })); });
  req.on("error", reject); req.end();
});

const { page, errors, close, posts } = await open(BASE);
await page.route("http://127.0.0.1:47821/projects/**", async (route) => {
  const r = route.request(), u = new URL(r.url());
  if (u.pathname === "/projects/preview") return route.fulfill({ status: 404, contentType: "application/json", body: '{"ok":false}' });
  const res = await call(u.pathname + u.search, r.headers()["origin"] ?? new URL(BASE).origin);
  const headers = Object.fromEntries(Object.entries(res.headers).filter(([k]) => !["connection", "transfer-encoding", "keep-alive", "date"].includes(k)));
  return route.fulfill({ status: res.status, headers, body: res.buf });
});
await page.route("**/viewer-test/*.glb", (route) => {
  const own = route.request().url().includes("own");
  return route.fulfill({ status: 200, contentType: "model/gltf-binary", body: rigGlb({ fps: own ? 30 : 24, ownCamera: own }) });
});
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${n}.png`) }).catch(() => {}); };

try {
  /* The Models page, on the 24 fps walk. */
  await page.goto(`${BASE}/models?model=${encodeURIComponent("/viewer-test/walk.glb")}&name=walk`);
  await page.waitForFunction(() => window.__polioModels?.model().meshes > 0, null, { timeout: 60_000 }).catch(() => {});
  await page.waitForSelector("[data-model-play]", { timeout: 15_000 }).catch(() => {});
  const play = () => page.evaluate(() => document.querySelector("[data-model-play]")?.getAttribute("data-model-play"));
  const frame = () => page.evaluate(() => Number(document.querySelector("[data-model-play]")?.getAttribute("data-frame") ?? -1));

  /* 1 */
  await page.locator("[data-model-stage]").click({ position: { x: 20, y: 20 } }).catch(() => {});
  const was = await play();
  await page.keyboard.press("Space");
  await page.waitForTimeout(150);
  const f0 = await frame(); await page.waitForTimeout(500); const f1 = await frame();
  check("1. Space pauses the take: the frame holds", was === "playing" && (await play()) === "paused" && f0 === f1 && f0 > 0, `${was} → ${await play()}, ${f0} → ${f1}`);
  await page.keyboard.press("Space");
  await page.waitForTimeout(400);
  check("…Space again plays it on", (await play()) === "playing" && (await frame()) !== f1, `${await play()} ${await frame()}`);
  await page.locator("[data-model-note]").click();
  await page.keyboard.press("Space");
  await page.waitForTimeout(120);
  const typed = await page.locator("[data-model-note]").inputValue();
  check("…but not while typing in a box (the space goes in the box)", (await play()) === "playing" && typed === " ", `${await play()} "${typed}"`);
  await page.locator("[data-model-note]").fill("");

  /* 1b: the paused frame, for Mark up to save on each mark (takeTime). */
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.keyboard.press("Space");
  await page.waitForTimeout(150);
  const tt = await page.evaluate(() => window.__polioModels.takeTime());
  const shown = await frame();
  check("1. …the viewer gives the paused take's time and frame (takeTime), the same frame the bar shows", !!tt && tt.paused && tt.frame === shown && tt.fps === 24 && tt.frames === 48 && Math.abs(tt.time - (tt.frame - 1) / 24) < 1 / 24, JSON.stringify({ tt, shown }));
  await page.keyboard.press("Space");

  /* 2 */
  const fps24 = await page.evaluate(() => document.querySelector("[data-model-play-fps]")?.getAttribute("data-model-play-fps"));
  check("2. the play bar shows the take's frame rate from the file: 24 fps", fps24 === "24" && (await page.locator("[data-model-play-fps]").innerText()).includes("24 fps"), String(fps24));

  /* 3: the walk moves the body +2 blocks a second along +Z; eyes at 1.62. */
  const pose = () => page.evaluate(() => ({ ...window.__polioModels.pose(), time: window.__polioModels.timeline()?.time ?? 0 }));
  await page.locator('[data-model-follow="1P"]').evaluate((e) => e.click());
  await page.waitForTimeout(150);
  const a = await pose(); await page.waitForTimeout(350); const b = await pose();
  check("3. 1st person: at the eyes (1.62 up), looking forward, following the walk", a.follow === "1P" && near(a.p[1], 1.62) && near(a.p[0], 0) && near(a.p[2], 2 * a.time, 0.15) && a.t[2] > a.p[2] && near(b.p[2], 2 * b.time, 0.15) && Math.abs(b.p[2] - a.p[2]) > 0.2 && near(a.fov, 110, 0.5),
    JSON.stringify({ a, b }));
  await page.locator('[data-model-follow="3P-BACK"]').evaluate((e) => e.click());
  await page.waitForTimeout(150);
  const c = await pose();
  check("…3rd back: 4 blocks behind the eyes, looking at them, following", c.follow === "3P-BACK" && near(c.p[1], 1.62) && near(c.p[2], 2 * c.time - 4, 0.15) && near(c.t[2], 2 * c.time, 0.15), JSON.stringify(c));
  await page.locator('[data-model-follow="3P-FRONT"]').evaluate((e) => e.click());
  await page.waitForTimeout(150);
  const d = await pose();
  check("…3rd front: 4 blocks in front, facing him", d.follow === "3P-FRONT" && near(d.p[2], 2 * d.time + 4, 0.15) && near(d.t[2], 2 * d.time, 0.15), JSON.stringify(d));
  await shot("3-third-front");
  await page.locator('[data-model-follow="free"]').evaluate((e) => e.click());
  await page.waitForTimeout(150);
  const e = await pose();
  check("…Free gives the orbit back, at the viewer's own lens", e.follow === null && near(e.fov, 40, 0.5), JSON.stringify(e));

  /* 4 */
  await page.locator('[data-model-view="right"]').click();
  await page.waitForTimeout(250);
  const kept = await pose();
  await page.locator("[data-model-still]").click();
  await page.waitForSelector("[data-model-stills]", { timeout: 5000 }).catch(() => {});
  const count = await page.evaluate(() => document.querySelector("[data-model-stills]")?.getAttribute("data-model-stills"));
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.model-refs.v1") ?? "{}"));
  const ref = Object.values(saved)[0]?.refs?.[0];
  check("4. the still key keeps the view: a picture and its camera", count === "1" && !!ref && /^data:image\/jpeg/.test(ref.picture) && near(ref.cam.p[0], kept.p[0], 0.01) && ref.frame > 0, JSON.stringify({ count, cam: ref?.cam, frame: ref?.frame, pic: ref?.picture?.length }));
  await page.locator('[data-model-view="front"]').click();
  await page.waitForTimeout(250);
  await page.locator("[data-model-stills]").click();
  await page.locator("[data-model-still-go]").first().click();
  await page.waitForTimeout(300);
  const back = await pose();
  check("…a press on the still goes back to its view and its frame, held", near(back.p[0], kept.p[0], 0.02) && near(back.p[2], kept.p[2], 0.02) && (await play()) === "paused" && (await frame()) === ref?.frame, JSON.stringify({ back: back.p, kept: kept.p, frame: await frame(), want: ref?.frame }));

  /* 2 and 3 on the other take: 30 fps, with its own 3P-BACK camera (4 behind, 2 up). */
  await page.evaluate(() => window.__polioModels.open("/viewer-test/walk-own.glb", "walk own"));
  await page.waitForFunction(() => document.querySelector("[data-model-play-fps]")?.getAttribute("data-model-play-fps") === "30", null, { timeout: 15_000 }).catch(() => {});
  check("2. …and 30 fps for a take recorded at 30", (await page.evaluate(() => document.querySelector("[data-model-play-fps]")?.getAttribute("data-model-play-fps"))) === "30");
  const ownKey = await page.locator('[data-model-follow="3P-BACK"][data-own]').count();
  await page.locator('[data-model-follow="3P-BACK"]').evaluate((e) => e.click());
  await page.waitForTimeout(200);
  const o = await pose();
  check("3. …a file's own 3P-BACK camera is used (marked on the key): 2 up, 4 behind the walking body", ownKey === 1 && near(o.p[1], 2) && near(o.p[2], 2 * o.time - 4, 0.15) && near(o.fov, 0.9 * 180 / Math.PI, 0.5), JSON.stringify({ ownKey, o }));

  /* 5: the board, Lanterns, right-click → Compare with… */
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(1200);
  if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
  await page.waitForSelector("[data-head-files]", { timeout: 60_000 }).catch(() => {});
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 30_000 }).catch(() => {});
  await page.locator("[data-head-files]").click();
  await page.locator('[data-cpanel-files-folder="models:lanterns"]').click({ timeout: 15_000 });
  await page.waitForSelector('[data-cpanel-files-model="movement/walk/walk_a.glb"]', { timeout: 15_000 }).catch(() => {});
  await page.locator('[data-cpanel-files-model="movement/walk/walk_a.glb"]').click({ button: "right" });
  await page.locator("[data-cpanel-files-compare]").click();
  const banner = await page.locator("[data-cpanel-files-comparing]").count();
  await page.locator('[data-cpanel-files-model="movement/walk/walk_b.glb"]').click();
  await page.waitForFunction(() => document.querySelectorAll('[data-split-kind="model"] [data-float-ready]').length === 2, null, { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(600);
  const ids = await page.evaluate(() => [...document.querySelectorAll('[data-split-host]')].map((h) => h.getAttribute("data-split-host")));
  const link = await page.evaluate(() => document.querySelector("[data-split-link]")?.getAttribute("data-split-link"));
  check("5. Compare with… then a second take: both side by side, in step", banner === 1 && ids.length === 2 && link === "on", JSON.stringify({ banner, ids, link }));
  await shot("5-side-by-side");
  if (ids.length === 2) {
    await page.evaluate((id) => window.__floatModels.spin(id, 50), ids[0]);
    await page.waitForTimeout(300);
    const cams = await page.evaluate((x) => x.map((id) => window.__floatModels.camera(id)), ids);
    check("…turning one turns the other the same", near(cams[0].azimuth, cams[1].azimuth, 1) && near(cams[0].polar, cams[1].polar, 1), JSON.stringify(cams));
    await page.locator('[data-split-kind="model"]').nth(1).locator("[data-model-play-toggle]").click();
    await page.waitForTimeout(300);
    const lines = await page.evaluate((x) => x.map((id) => window.__floatModels.timeline(id)), ids);
    check("…pausing one pauses both, on the same moment", lines.every((l) => l?.paused) && near(lines[0].time, lines[1].time, 0.05), JSON.stringify(lines));
    await page.locator("[data-split-link]").click();
    await page.evaluate((id) => window.__floatModels.spin(id, 40), ids[0]);
    await page.waitForTimeout(300);
    const apart = await page.evaluate((x) => x.map((id) => window.__floatModels.camera(id)), ids);
    check("…Apart lets them go their own way", !near(apart[0].azimuth, apart[1].azimuth, 5), JSON.stringify(apart));
  }

  /* 6 */
  await page.locator("[data-cpanel-files-new-model]").click();
  const notReady = await page.locator('[data-new-model-base="not-ready"]').count();
  await page.locator('[data-new-model-add="dragon"]').click();
  await page.locator("[data-new-model-what]").fill("ender dragon");
  await page.locator("[data-new-model-prompt]").fill("me standing, a dragon circling above");
  await page.locator("[data-new-model-send]").click();
  await page.waitForTimeout(800);
  const sent = posts.find((p) => p.body?.kind === "model-new");
  const said = await page.locator("[data-new-model-said]").innerText();
  check("6. + New model: the base says not ready yet, and Send makes one model-new press for the coordinator", notReady === 1 && !!sent && sent.body.target === "coordinator" && sent.body.base.ready === false && sent.body.with[0]?.kind === "dragon" && sent.body.with[0]?.what === "ender dragon" && /dragon/.test(sent.body.prompt) && said.length > 0,
    JSON.stringify({ notReady, sent: sent?.body, said }));
  await shot("6-new-model");

  check("7. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await close();
  helper.close?.();
}
process.exit(done());
