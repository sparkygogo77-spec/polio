#!/usr/bin/env node
/**
 * 🏮 MODELBOARD 2 (J, 28 Nov 2026: "remove the grid lines and keep only the red and green axis lines faintly give me
 * the option in the top right of the workspace to change the nebula background … put the mark up buttons, 236 model
 * cycler in the bottom in a slim format with the play button being much smaller … a record button to record my actions
 * … the edits made to go into the terminal of the coordinator … give it the cube"; Mark up 03:09: "sort by type of
 * action animation, file size, length, or complexity"; brief Pleo/handovers/open/modelboard2-brief.md).
 *
 * Red on the base, green with this lane:
 *   1. the Helper reads a .glb's frames, vertices and faces; names sort into actions; a list sorts by length;
 *   2. a model in view stands on the faint red and green axes, no grid lines;
 *   3. a background picker top right: black and the rest, remembered after a reload;
 *   4. one slim bar at the bottom: Mark up, Record, the folder cycler, a small Play and the scrubber; no help line;
 *   5. Record: a turn, a still, Stop: one line in the coordinator's terminal with a cube, the compact JSON (camera
 *      keys, speed, the still) and a picture;
 *   6. Files sorts by length and filters by action; every tile says its size, frames and faces; no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/modelboard2.mjs http://localhost:3133 [shots-dir]
 *
 * Covers: src/features/models/float/record.ts, src/features/models/float/FloatModels.tsx, src/features/models/float/store.ts, src/features/models/viewer.ts, src/features/models/PlayBar.tsx, src/features/markup/Chip.tsx, src/features/agents/coordpanel/files/FilesPanel.tsx, src/features/agents/coordpanel/files/folders.ts, helper/server/projects.ts
 */
import { copyFileSync, mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checker, open } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3133").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();

const MOVING = new URL("../public/models/dark_lantern_g3.glb", import.meta.url);
const STILL = new URL("../public/models/dark_lantern.glb", import.meta.url);

/* 1 */
{
  const P = await import("../helper/server/projects.ts");
  const s = P.glbStats(fileURLToPath(MOVING));
  check("1. the Helper reads a .glb's frames, vertices and faces from its header", !!s && s.frames === 680 && s.verts > 1000 && s.faces > 1000, JSON.stringify(s));
  const F = await import("../src/features/agents/coordpanel/files/folders.ts");
  check("…names sort into actions", F.actionOf({ name: "super_jump_r2", path: "movement/super_jump/super_jump_r2.blend" }) === "jump" && F.actionOf({ name: "eye_beam_chain", path: "combat/eye_beam_chain.blend" }) === "beam" && F.actionOf({ name: "wall", path: "constructs/wall.glb" }) === "other");
  const it = (name, frames, size) => ({ name, path: `a/${name}.glb`, ext: "glb", size, at: 1, blendPath: "", both: false, ...(frames != null ? { stats: { frames, verts: 9, faces: 3, clips: 1 } } : {}) });
  const by = F.sortModels([it("a", 10, 5), it("b", null, 9), it("c", 300, 1)], "length").map((m) => m.name).join(",");
  check("…a list sorts by length, longest first, unknown last", by === "c,a,b", by);
}

const home = mkdtempSync(join(tmpdir(), "modelboard2-"));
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
const ready = async () => {
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(1200);
  if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
  await page.waitForSelector("[data-head-files]", { timeout: 60_000 }).catch(() => {});
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 30_000 }).catch(() => {});
};
const openModel = async () => {
  await page.locator("[data-head-files]").click();
  await page.locator('[data-cpanel-files-folder="models:lanterns"]').click({ timeout: 15_000 });
  await page.waitForSelector("[data-cpanel-files-model]", { timeout: 10_000 }).catch(() => {});
  await page.locator('[data-cpanel-files-model="movement/super_jump/super_jump_r2.glb"]').click();
  await page.waitForSelector("[data-model-focus-stage] [data-float-model][data-float-ready]", { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(800);
};
await page.evaluate(() => { localStorage.setItem("polio.agents.leftWidth.fit", "560"); localStorage.removeItem("polio.float-models.v1"); localStorage.removeItem("polio.model-bg.v1"); });
await page.reload();
await ready();
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${n}.png`) }).catch(() => {}); };

try {
  await openModel();
  const id = await page.evaluate(() => window.__floatModels.focused());

  /* 2 */
  const floor = await page.evaluate((i) => window.__floatModels.floor(i), id);
  check("2. the model in view stands on the faint red and green axes, no grid lines", !!floor && floor.on && !floor.gridLines && floor.axes === 2, JSON.stringify(floor));

  /* 4 */
  const bar = await page.evaluate(() => {
    const b = document.querySelector("[data-model-bar]");
    const r = b?.getBoundingClientRect();
    const play = b?.querySelector("[data-model-play-toggle]")?.getBoundingClientRect();
    return r && { h: Math.round(r.height), markup: !!b.querySelector("[data-model-board-markup-open]"), rec: !!b.querySelector("[data-model-record]"), cycle: b.querySelector("[data-model-cycle-name]")?.textContent, count: b.querySelector("[data-model-cycle]")?.getAttribute("data-count"), play: play && Math.round(play.width), scrub: !!b.querySelector("[data-model-play-scrub]"), hint: !!document.querySelector("[data-float-pan-hint]") };
  });
  check("4. one slim bar: Mark up, Record, the cycler, a small Play and the scrubber; no help line", !!bar && bar.h <= 40 && bar.markup && bar.rec && bar.cycle === "super_jump_r2" && bar.count === "3" && bar.play <= 24 && bar.scrub && !bar.hint, JSON.stringify(bar));

  /* 3 */
  await page.locator('[data-model-bg="black"]').click();
  await page.waitForTimeout(200);
  const black = await page.evaluate(() => ({ bg: window.__floatModels.bg(), fill: getComputedStyle(document.querySelector("[data-model-focus-stage] [data-float-model]")).backgroundColor, picker: !!document.querySelector("[data-model-bg-picker]") }));
  check("3. a background picker top right: black puts black behind the model", black.picker && black.bg === "black" && black.fill === "rgb(0, 0, 0)", JSON.stringify(black));
  const pick = await page.evaluate(() => { const p = document.querySelector("[data-model-bg-picker]").getBoundingClientRect(), s = document.querySelector("[data-model-focus-stage]").getBoundingClientRect(); return { right: Math.round(s.right - p.right), top: Math.round(p.top - s.top), n: document.querySelectorAll("[data-model-bg]").length }; });
  check("…at the top right, with nebula, black, grey and more", pick.right < 30 && pick.top < 50 && pick.n >= 4, JSON.stringify(pick));
  await shot("1-black");
  await page.locator('[data-model-bg="nebula"]').click();

  /* 5 */
  await page.locator("[data-model-record]").click();
  check("5. Record starts", (await page.locator('[data-model-record="on"]').count()) === 1);
  for (let i = 0; i < 6; i++) { await page.evaluate((i) => window.__floatModels.spin(i, 15), id); await page.waitForTimeout(90); }
  await page.locator("[data-model-record-still]").click();
  await page.waitForTimeout(300);
  for (let i = 0; i < 3; i++) { await page.evaluate((i) => window.__floatModels.spin(i, 20), id); await page.waitForTimeout(90); }
  await page.locator("[data-model-record]").click();
  await page.waitForFunction(() => !!window.__modelRecordLast, null, { timeout: 10_000 }).catch(() => {});
  const recd = await page.evaluate(() => window.__modelRecordLast ?? null);
  const d = recd?.data;
  check("…Stop: compact JSON with camera keys, the pace, the still and the file", !!d && d.cam.length >= 3 && d.speed.turnedDeg >= 100 && d.speed.degPerSec > 0 && d.stills?.length === 1 && d.file === ".blend" && d.project === "Lanterns", JSON.stringify(d ?? null).slice(0, 300));
  check("…it is small (under 4 kB)", !!recd && recd.said.length < 4000, String(recd?.said.length));
  await page.waitForTimeout(600);
  const key = await page.evaluate(() => document.querySelector("[data-line-edits] [data-line-edits-cube]")?.getAttribute("data-line-edits-cube") ?? null);
  check("…the terminal's edits key shows the Blender cube", key === "blend", String(key));
  await page.locator("[data-line-edits]").first().click().catch(() => {});
  await page.waitForTimeout(300);
  const line = await page.evaluate(() => ({ cube: document.querySelectorAll('[data-chip-mark="model"][data-ext="blend"]').length, line: document.querySelector("[data-note-cube]")?.closest("[data-note-line]")?.textContent?.slice(0, 80) ?? null }));
  check("…and it is a line in the coordinator's terminal with a Blender cube", line.cube >= 1, JSON.stringify(line));
  await shot("2-recorded");

  /* 3 (remembered) + 7: a reload brings back the model in view, its frame, pause and camera */
  await page.locator('[data-model-bg="grey"]').click();
  if ((await page.locator('[data-model-play="playing"]').count())) await page.locator("[data-model-play-toggle]").click();
  await page.locator("[data-model-play-scrub]").fill("100");
  await page.evaluate((i) => window.__floatModels.spin(i, 40), id);
  await page.waitForTimeout(900);
  const camBefore = await page.evaluate((i) => window.__floatModels.camera(i), id);
  await page.reload();
  await ready();
  await page.waitForSelector("[data-model-focus-stage] [data-float-model][data-float-ready]", { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const back = await page.evaluate(() => { const f = window.__floatModels.focused(); return { name: window.__floatModels.list().find((m) => m.id === f)?.name ?? null, frame: Number(document.querySelector("[data-model-play]")?.getAttribute("data-frame") ?? -1), state: document.querySelector("[data-model-play]")?.getAttribute("data-model-play"), cam: f ? window.__floatModels.camera(f) : null }; });
  check("7. a reload brings back the model in view, on its frame, paused", back.name === "super_jump_r2" && back.frame === 100 && back.state === "paused", JSON.stringify({ name: back.name, frame: back.frame, state: back.state }));
  check("…with the camera where it was", !!back.cam && !!camBefore && Math.abs(back.cam.azimuth - camBefore.azimuth) < 1.5 && Math.abs(back.cam.distance - camBefore.distance) < 0.05, JSON.stringify({ before: camBefore?.azimuth, after: back.cam?.azimuth }));
  check("3. the background is remembered after a reload", (await page.evaluate(() => window.__floatModels.bg())) === "grey");
  await openModel();

  /* 6 */
  await page.locator('[data-cpanel-files-sort="length"]').click();
  const byLen = await page.evaluate(() => ({ head: document.querySelector("[data-cpanel-files-sorted]")?.getAttribute("data-cpanel-files-sorted"), first: document.querySelector("[data-cpanel-files-model]")?.getAttribute("data-cpanel-files-model"), stats: document.querySelector("[data-cpanel-files-model] [data-cpanel-files-stats]")?.textContent }));
  check("6. Files sorts by length: the 680-frame lantern first, with its size, frames and faces", byLen.head === "length" && byLen.first === "movement/super_jump/super_jump_r2.glb" && /MB · 680 f · \d+k faces/.test(byLen.stats ?? ""), JSON.stringify(byLen));
  await page.locator('[data-cpanel-files-action="jump"]').click();
  const jumps = await page.evaluate(() => [...document.querySelectorAll("[data-cpanel-files-model]")].map((t) => t.getAttribute("data-cpanel-files-model")));
  check("…and filters by action (Jumps: the two super jumps)", jumps.length === 2 && jumps.every((p) => p.includes("super_jump")), JSON.stringify(jumps));
  await shot("3-sorted");

  await page.waitForLoadState("networkidle").catch(() => {});
  await page.evaluate(() => localStorage.setItem("polio.model-view.v1", JSON.stringify({ id: "fm-gone", name: "old_model" })));
  await page.reload();
  const lost = await page.waitForSelector("[data-model-view-lost]", { timeout: 30_000, state: "attached" }).then((e) => e.textContent(), () => null);
  check("7. a model whose file is gone says so in one line", /^old_model could not come back/.test(lost ?? ""), String(lost));

  check("6. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await close();
  helper.close?.();
}
done();
