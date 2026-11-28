#!/usr/bin/env node
/**
 * 🏮 MODELBOARD: J's models play and pause and sit in the workspace beside the coordinator, sorted by project (J, 28 Nov
 * 2026: "I should be able to press play to play the animation sequences and pause … i need it in the workspace beside
 * the coordinator now … the selected file being visible in the coordinator like the interfaces but color coded as a
 * blender file that belongs to a project, we also need better sorting of the animations and file types in lanterns …
 * i also cant close this menu"; brief Pleo/handovers/open/modelboard-brief.md).
 *
 * Red on the base, green with this lane:
 *   1. Lanterns sorts animations first, then models, each area's series together, and filters by file type;
 *   2. a model pressed in the C-Panel's files opens in the workspace (alone over the nebula), not on another page;
 *   3. Play / Pause: playing, the frame moves on; paused, it holds; the scrubber moves it by hand;
 *   4. the model in view is in the C-Panel's list under its project, marked as a Blender file;
 *   5. the arrows step to the folder's next model in place;
 *   6. every panel closes with × and with Escape (mark-up panel, the view, Files);
 *   7. the view fits the model, not the ground plane under it; no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/modelboard.mjs http://localhost:3133 [shots-dir]
 *
 * Covers: src/features/models/PlayBar.tsx, src/features/models/viewer.ts, src/features/models/float/FloatModels.tsx, src/features/models/float/store.ts, src/features/agents/coordpanel/files/FilesPanel.tsx, src/features/agents/coordpanel/files/folders.ts, src/features/agents/coordpanel/cycler/Cycler.tsx
 */
import { copyFileSync, mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checker, open } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3133").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();

/* 1: the sorting, as plain data. */
{
  const F = await import("../src/features/agents/coordpanel/files/folders.ts");
  const m = (path, ext, at) => ({ name: path.split("/").pop().replace(/\.\w+$/, ""), path, ext, size: 1, at });
  const groups = [
    { name: "constructs", models: [m("constructs/wall.blend", "blend", 90)] },
    { name: "movement", models: [m("movement/super_jump/super_jump_r2.blend", "blend", 50), m("movement/super_jump/super_jump.glb", "glb", 40), m("movement/flight/flight_air.blend", "blend", 60)] },
    { name: "lanterns", models: [m("lanterns/dark.glb", "glb", 10)] },
  ];
  const s = F.shelvesOf(groups);
  check("1. Lanterns: animations (movement) before models (lanterns, constructs)", s.map((x) => `${x.kind}:${x.area}`).join(",") === "Animations:movement,Models:lanterns,Models:constructs", JSON.stringify(s.map((x) => `${x.kind}:${x.area}`)));
  check("…an area's series folders keep their takes together, newest series first", s[0].series.map((x) => `${x.name}=${x.models.length}`).join(",") === "flight=1,super_jump=2", JSON.stringify(s[0].series.map((x) => [x.name, x.models.length])));
  const b = F.shelvesOf(groups, "blend");
  check("…the file type filters: .blend only", b.flatMap((x) => x.series.flatMap((y) => y.models)).every((x) => x.ext === "blend") && b.length === 2, JSON.stringify(b.map((x) => x.area)));
}

/* A stand-in Helper over a LanternLive with a moving lantern (the G3 charge) in a series folder. */
const home = mkdtempSync(join(tmpdir(), "modelboard-"));
const MOVING = new URL("../public/models/dark_lantern_g3.glb", import.meta.url);
const STILL = new URL("../public/models/dark_lantern.glb", import.meta.url);
const root = join(home, "Documents", "LanternLive");
const put = (rel, from, daysAgo) => { const f = join(root, rel); mkdirSync(join(f, ".."), { recursive: true }); if (from) copyFileSync(from, f); else writeFileSync(f, "BLENDER"); const t = (Date.now() - daysAgo * 86400_000) / 1000; utimesSync(f, t, t); };
put("movement/super_jump/super_jump_r2.glb", MOVING, 1);
put("movement/super_jump/super_jump_r2.blend", null, 1);
put("movement/super_jump/super_jump.glb", STILL, 2);
put("constructs/wall.glb", STILL, 3);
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

const { page, errors, close } = await open(BASE);
await page.route("http://127.0.0.1:47821/projects/**", async (route) => {
  const r = route.request(), u = new URL(r.url());
  if (u.pathname === "/projects/preview") return route.fulfill({ status: 404, contentType: "application/json", body: '{"ok":false}' });
  const res = await call(u.pathname + u.search, r.headers()["origin"] ?? new URL(BASE).origin);
  const headers = Object.fromEntries(Object.entries(res.headers).filter(([k]) => !["connection", "transfer-encoding", "keep-alive", "date"].includes(k)));
  return route.fulfill({ status: res.status, headers, body: res.buf });
});
await page.evaluate(() => { localStorage.setItem("polio.agents.leftWidth.fit", "560"); localStorage.removeItem("polio.float-models.v1"); });
await page.reload();
await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(1200);
if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
await page.waitForSelector("[data-head-files]", { timeout: 60_000 }).catch(() => {});
await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 30_000 }).catch(() => {});
const shot = async (n, clip) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${n}.png`), ...(clip ? { clip } : {}) }).catch(() => {}); };
const frame = () => page.evaluate(() => Number(document.querySelector("[data-model-play]")?.getAttribute("data-frame") ?? -1));

try {
  await page.locator("[data-head-files]").click();
  await page.locator('[data-cpanel-files-folder="models:lanterns"]').click({ timeout: 15_000 });
  await page.waitForSelector("[data-cpanel-files-model]", { timeout: 10_000 }).catch(() => {});
  const heads = await page.evaluate(() => [...document.querySelectorAll("[data-cpanel-files-kind], [data-cpanel-files-group]")].map((h) => h.getAttribute("data-cpanel-files-kind") ?? h.getAttribute("data-cpanel-files-group")));
  check("1. in the panel: Animations › movement, then Models › constructs", heads.join(",") === "Animations,movement,Models,constructs", JSON.stringify(heads));
  await page.locator('[data-cpanel-files-type="blend"]').click();
  const blendOnly = await page.locator("[data-cpanel-files-model]").count();
  await page.locator('[data-cpanel-files-type="all"]').click();
  check("…the .blend chip shows only models that have a .blend", blendOnly === 1, String(blendOnly));

  /* 2 */
  const before = page.url();
  await page.locator('[data-cpanel-files-model="movement/super_jump/super_jump_r2.glb"]').click();
  await page.waitForSelector("[data-model-focus-stage] [data-float-model][data-float-ready]", { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(800);
  const view = await page.evaluate(() => {
    const st = document.querySelector("[data-model-focus-stage]")?.getBoundingClientRect();
    const cp = document.querySelector("[data-agents-left]")?.getBoundingClientRect();
    return { st: st && { l: st.left, w: st.width, h: st.height }, cp: cp && { r: cp.right }, focused: window.__floatModels.focused(), bg: window.__floatModels.bg() };
  });
  check("2. a press opens the model in the workspace, beside the C-Panel, on the same page", page.url() === before && !!view.focused && !!view.st && view.st.w > 300 && view.cp && view.st.l >= view.cp.r - 2, JSON.stringify(view));
  check("…over the nebula with a faint grid (the pick)", view.bg === "nebula-grid", view.bg);
  await shot("2-in-workspace");

  /* 3 */
  await page.waitForSelector("[data-model-play]", { timeout: 10_000 }).catch(() => {});
  const f0 = await frame(); await page.waitForTimeout(700); const f1 = await frame();
  check("3. Play / Pause shows for a model that moves, playing on its own: the frame moves on", f0 > 0 && f1 !== f0, `${f0} → ${f1}`);
  await page.locator("[data-model-play-toggle]").click();
  await page.waitForTimeout(150);
  const p0 = await frame(); await page.waitForTimeout(700); const p1 = await frame();
  const held = await page.evaluate(() => document.querySelector("[data-model-play]")?.getAttribute("data-model-play"));
  check("…Pause holds the frame", held === "paused" && p0 === p1 && p0 > 0, `${held} ${p0} → ${p1}`);
  await page.locator("[data-model-play-scrub]").fill("5");
  await page.waitForTimeout(200);
  check("…the scrubber moves it by hand while paused", (await frame()) === 5, String(await frame()));
  await page.locator("[data-model-play-toggle]").click();
  await page.waitForTimeout(700);
  check("…Play goes on from there", (await frame()) > 5, String(await frame()));
  await shot("3-playing");

  /* 4 */
  await page.locator("[data-cpanel-cycler-name]").click();
  await page.waitForSelector("[data-cpanel-cycler-list]", { timeout: 5000 }).catch(() => {});
  const row = await page.evaluate(() => {
    const r = document.querySelector("[data-cpanel-cycler-list] [data-cpanel-cycler-model-row]");
    const sec = r?.closest("section");
    return r && { ext: r.getAttribute("data-ext"), project: r.getAttribute("data-project"), head: sec?.querySelector("h4")?.textContent, blend: !!r.querySelector("[data-cpanel-cycler-blend]"), name: r.textContent };
  });
  check("4. the model in view is in the C-Panel's list under Lanterns, marked as a Blender file", !!row && row.head === "Lanterns" && row.project === "models:lanterns" && row.ext === "blend" && row.blend && row.name.includes("super_jump_r2"), JSON.stringify(row));
  const tile = await page.evaluate(() => document.querySelector("[data-cpanel-files-model][data-viewing]")?.getAttribute("data-cpanel-files-model"));
  check("…and its tile in Files is marked as the one in view", tile === "movement/super_jump/super_jump_r2.glb", String(tile));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  /* 5 */
  const name0 = await page.evaluate(() => document.querySelector("[data-model-cycle-name]")?.textContent);
  await page.locator('[data-model-cycle-step="1"]').click();
  await page.waitForFunction((n) => document.querySelector("[data-model-cycle-name]")?.textContent && document.querySelector("[data-model-cycle-name]")?.textContent !== n, name0, { timeout: 15_000 }).catch(() => {});
  const stepped = await page.evaluate(() => ({ name: document.querySelector("[data-model-cycle-name]")?.textContent, models: window.__floatModels.list().length, focused: window.__floatModels.focused() }));
  check("5. the arrow steps to the folder's next model in place (the one before leaves the board)", stepped.name && stepped.name !== name0 && stepped.models === 1 && !!stepped.focused, JSON.stringify({ name0, ...stepped }));
  await page.locator('[data-model-cycle-step="-1"]').click();
  await page.waitForFunction((n) => document.querySelector("[data-model-cycle-name]")?.textContent === n, name0, { timeout: 15_000 }).catch(() => {});
  await page.waitForSelector("[data-model-focus-stage] [data-float-model][data-float-ready]", { timeout: 30_000 }).catch(() => {});

  /* 7: fit to the model, not a ground plane (pure check through the page's three.js) */
  const fit = await page.evaluate(async () => {
    const id = window.__floatModels.focused();
    const c = window.__floatModels.camera(id);
    return c ? c.distance : null;
  });
  check("7. the view is fitted to the model (a lantern of about 2 high sits a few units away)", fit !== null && fit < 20, String(fit));

  /* 6 */
  await page.locator("[data-model-board-markup-open]").click();
  check("6. Mark up opens its panel beside the model in view", await page.locator("[data-model-board-markup]").isVisible());
  await page.locator("[data-model-board-markup-close]").click();
  check("…× closes it", (await page.locator("[data-model-board-markup]").count()) === 0);
  await page.locator("[data-model-board-markup-open]").click();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  const afterEsc = await page.evaluate(() => ({ panel: !!document.querySelector("[data-model-board-markup]"), stage: !!document.querySelector("[data-model-focus-stage]") }));
  check("…Escape closes the panel first, the model stays in view", !afterEsc.panel && afterEsc.stage, JSON.stringify(afterEsc));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  const back = await page.evaluate(() => ({ stage: !!document.querySelector("[data-model-focus-stage]"), files: !!document.querySelector("[data-cpanel-files]") }));
  check("…Escape again puts the board back, Files stays", !back.stage && back.files, JSON.stringify(back));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  check("…and Escape once more closes Files", (await page.locator("[data-cpanel-files]").count()) === 0);

  check("7. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await close();
  helper.close?.();
}
done();
