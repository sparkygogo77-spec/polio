#!/usr/bin/env node
/**
 * 🐙 KRAKENVIEW part 2: .BLEND SCENES OPEN ON THEIR OWN SHOT, AND ONE ROW PER ANIMATION (J, 1 Dec 2026:
 * "I also can't view .blend scenes"; the clip list "flooded" with rows that "don't do anything").
 *
 * A .blend scene (a cave round a spider, a sheet of 39 warren takes 8000 blocks wide) framed on everything showed a
 * speck; its cameras were dropped by the Helper's export. And that export writes one animation per part (`action|part`).
 *
 *   1. (no server) clipGroups: "Kill bite|leg" rows group to one animation per action, durations and running kept;
 *   2. (Blender, no Helper) the Helper's own .blend → .glb conversion (projects.ts convert) keeps the cameras and names
 *      the active one in the scene's extras: the spider bite file, into a temp cache;
 *   3. /models opens that .glb from the active shot (the view faces as the file camera does), lists its shots, and
 *      one animation group plays every part of it at once;
 *   4. no page errors.
 *
 * Red on base: no clipGroups, no cameras in the conversion, no shots in the view.
 *
 *   npx next dev --webpack -p 3330
 *   node tests/krakenview-scenes.mjs http://localhost:3330
 *
 * Covers: helper/server/projects.ts, src/features/models/viewer.ts, src/features/models/clipGroups.ts, src/features/hub/BehaviourPane.tsx
 */
import { chromium } from "playwright-core";
import { mkdtempSync, readFileSync, existsSync, rmSync, statSync, createReadStream } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "node:http";

const URL_BASE = (process.argv[2] ?? "http://localhost:3330").replace(/\/$/, "");
const SCENE = join(homedir(), "Documents", "LanternLive", "creatures", "spider", "behaviours", "1253_spider_kill_quick_bite.blend");
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok === true);
  console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`);
};
const load = (p) => import(pathToFileURL(join(process.cwd(), ...p.split("/"))).href).catch(() => ({}));

/* 1. Grouping, with no server. */
const { groupClips } = await load("src/features/models/clipGroups.ts");
if (typeof groupClips !== "function") check("clips group by animation", false, "clipGroups missing");
else {
  const g = groupClips([
    { name: "Kill quick bite|spider_legR4_stone0", duration: 6.3, running: true },
    { name: "Kill quick bite|spider_root", duration: 6.0, running: true },
    { name: "Idle|spider_root", duration: 4, running: false },
    { name: "walk", duration: 2, running: false },
  ]);
  check("clips group by animation", g.length === 3 && g[0].key === "Kill quick bite" && g[0].parts.length === 2 && g[0].duration === 6.3, g.map((x) => `${x.key}×${x.parts.length}`).join(", "));
  check("a group runs only when all its parts run", g[0].running === true && g[1].running === false);
}

/* 2. The Helper's conversion, run for real (Blender) into a temp cache. */
const projects = await load("helper/server/projects.ts");
let glb = null;
const dir = mkdtempSync(join(tmpdir(), "krakenview-scenes-"));
if (!existsSync(SCENE)) check("the spider bite scene is on this PC", false, SCENE);
else if (typeof projects.convert !== "function") check("the Helper converts .blend", false, "no convert");
else {
  const blender = projects.findBlender();
  glb = await projects.convert(SCENE, "glb", { blender, dir }).catch((e) => { check("Blender converts the scene", false, e.message); return null; });
  if (glb) {
    const b = readFileSync(glb);
    const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8"));
    const cams = (j.cameras ?? []).length;
    const active = j.scenes?.[0]?.extras?.polio_camera;
    check("the conversion keeps the scene's cameras", cams > 0, `${cams} cameras`);
    check("the conversion names the active camera", typeof active === "string" && j.nodes.some((n) => n.name === active && n.camera != null), String(active));
  }
}

/* 3. The view. */
const AT = process.env.PLAYWRIGHT_CHROMIUM;
const server = createServer((req, res) => {
  if (!glb) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": "model/gltf-binary", "content-length": String(statSync(glb).size), "access-control-allow-origin": "*" });
  createReadStream(glb).pipe(res);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const browser = await chromium.launch({ args: ["--disable-gpu", "--use-angle=swiftshader", "--in-process-gpu"], ...(AT ? { executablePath: AT } : {}) });
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message ?? e)));
if (glb) {
  const url = `http://127.0.0.1:${server.address().port}/scene.glb`;
  await page.goto(`${URL_BASE}/models?model=${encodeURIComponent(url)}&name=spider_bite_scene`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  const opened = await page.waitForFunction(() => (window.__polioModels?.model().meshes ?? 0) > 0, null, { timeout: 240_000 }).then(() => true, () => false);
  check("the scene opens", opened);
  if (opened) {
    await page.waitForTimeout(1000);
    const s = await page.evaluate(() => {
      const m = window.__polioModels;
      const shots = m.shots?.() ?? [];
      return { shots, facing: shots.map((n) => m.facing?.(n) ?? null) };
    });
    const best = Math.max(...s.facing.map((x) => x ?? -1), -1);
    check("the view lists the scene's shots", s.shots.length > 0, s.shots.join(" · "));
    check("it opens looking as the active shot does", best > 0.999, `facing ${best.toFixed(4)}`);
    const g = await page.evaluate(() => {
      const m = window.__polioModels;
      const names = m.clips?.() ?? [];
      const key = (names.find((n) => n.includes("|")) ?? "").split("|")[0];
      return { key, total: names.filter((n) => n.startsWith(key + "|")).length, running: key ? m.group?.(key) ?? 0 : 0 };
    });
    check("one animation plays all its parts together", g.total > 1 && g.running === g.total, `${g.key}: ${g.running} of ${g.total} parts`);
    if (process.env.KRAKENVIEW_SHOTS) await page.screenshot({ path: join(process.env.KRAKENVIEW_SHOTS, "spider_bite_scene.png") });
  }
}
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
server.close();
rmSync(dir, { recursive: true, force: true });
const ok = results.every(Boolean);
console.log(`\n${results.filter(Boolean).length}/${results.length} ${ok ? "green" : "RED"}`);
process.exit(ok ? 0 : 1);
