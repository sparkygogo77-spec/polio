#!/usr/bin/env node
/**
 * 🎡 PARTWHEEL live (J, 13 Dec 2026), with the mouse alone on the real Desert Eagle: only the barrel goes shiny, the slide
 * wider, the piece under it shorter, then all of it undone. The wheel never covers what he clicked.
 *   SHOTS=<dir> PW_DEV=3820 node --import ../shared/pw-args.mjs tests/partwheel-live.mjs http://localhost:3820
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
const BASE = (process.argv[2] ?? "http://localhost:3820").replace(/\/$/, ""), SHOTS = process.env.SHOTS ?? "";
const GUN = process.env.GUN ?? "C:/Users/Josh/Documents/LanternLive/creatures/arsenal/rn_deagle_2_C.glb";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1400, height: 860 } }), errors = [];
page.setDefaultTimeout(60_000);
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed: { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [], merges: [], checks: [], iterations: [] } }) }));
await page.route("http://127.0.0.1:47821/**", (r) => (r.request().url().includes("rn_deagle_2_C") ? r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "model/gltf-binary" }, body: fs.readFileSync(GUN) }) : r.abort()));
try {
  await page.goto(`${BASE}/api/version`, { timeout: 300_000 });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^polio\.(sand|anvil|wheel)/.test(k)) localStorage.removeItem(k); localStorage.setItem("polio.anvil.seen.v1", '["rn_deagle_2_c","rn_deagle_2_C"]'); });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 400_000, polling: 1000 });
  const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
  const id = await F("view", { name: "rn_deagle_2_C", ext: "glb", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=creatures/arsenal/rn_deagle_2_C.glb" });
  for (let i = 0; i < 200; i++) { const a = await F("anvil", id); if (a?.state === "up" && !a.forge?.busy) break; await page.evaluate(() => document.querySelector("[data-forge-skip]")?.click()); await page.waitForTimeout(1500); }
  await page.waitForTimeout(4000);
  const M = () => F("anvilMeshes", id), shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 80 }); };
  const was = await M();
  if (process.env.DEBUG) console.log(JSON.stringify(was).slice(0, 500), errors.slice(0, 2));
  /* a spot of this part that is really in view: the wheel says which part it took */
  const open = async (mesh) => {
    const c = await F("anvilPartAt", id, mesh === "root_mesh" ? "barrel_mesh" : mesh);
    for (const [dx, dy] of [...(mesh === "slide_mesh" ? [[-25, -4]] : mesh === "root_mesh" ? [[20, 45], [20, 40], [20, 50], [20, 36]] : []), [30, -4], [0, 0], [10, 0], [-10, 0], [25, -4], [-25, -4], [45, -6], [-45, 4], [70, -8], [-70, 4], [0, -12], [0, 12], [30, 10], [-30, 10], [100, -8], [100, 4], [120, 0]]) {
      await page.mouse.click(c[0] + dx, c[1] + dy, { button: "right" });
      const on = await page.waitForSelector("[data-gun-wheel]", { timeout: 25_000 }).then((e) => e.getAttribute("data-gun-wheel")).catch(() => null);
      if (process.env.DEBUG) console.log(mesh, dx, dy, on);
      if (on?.includes(`:${mesh}`)) return { x: c[0] + dx, y: c[1] + dy };
      if (await page.locator("[data-small-wheel-middle]").count()) { await page.locator("[data-small-wheel-middle]").click(); await page.waitForTimeout(150); }
    }
    throw new Error(`no spot of ${mesh}`);
  };
  const key = (k) => page.locator(`[data-shard="${k}"]`);
  const scroll = async (k, n) => { const b = await key(k).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); for (let i = 0; i < Math.abs(n); i++) { await page.mouse.wheel(0, n > 0 ? -100 : 100); await page.waitForTimeout(60); } };
  const shut = async () => { for (let i = 0; i < 4 && (await page.locator("[data-gun-wheel]").count()); i++) { await page.locator("[data-small-wheel-middle]").click(); await page.waitForTimeout(150); } };
  const p = await open("barrel_mesh");
  const onKey = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("[data-shard]"), [p.x, p.y]);
  check("1. the wheel is off what he clicked, in look E, with no slider box", !onKey && (await page.getAttribute("[data-gun-wheel]", "data-wheel-look")) === "E" && !(await page.locator("[data-forge-menu]").count()));
  await shot("1-wheel");
  await key("gun-look").click(); await scroll("gun-shine", 12); await shot("2-shine"); let m = await M();
  check("2. only the barrel is shinier", m.barrel_mesh.rough[0] < was.barrel_mesh.rough[0] * 0.8 && Object.keys(m).every((k) => k === "barrel_mesh" || JSON.stringify(m[k]) === JSON.stringify(was[k])), JSON.stringify([was.barrel_mesh, m.barrel_mesh]));
  await shut(); await open("slide_mesh"); await key("gun-size").click(); await scroll("gun-wide", 8); m = await M();
  check("3. the slide is wider and no longer", m.slide_mesh.size[2] > was.slide_mesh.size[2] * 1.2 && m.slide_mesh.size[0] === was.slide_mesh.size[0], JSON.stringify([was.slide_mesh.size, m.slide_mesh.size]));
  await shot("3-wider"); await shut();
  await open("root_mesh"); await key("gun-size").click(); const b0 = await F("anvilBlocks", id, "root_mesh"); await scroll("gun-long", -5); m = await M(); const b1 = await F("anvilBlocks", id, "root_mesh");
  const moved = b0.filter((x, i) => x !== b1[i]).length;
  check("4. the piece he clicked is shorter, the rest of the frame as it was", moved > 0 && moved < 12 && m.root_mesh.size[0] < was.root_mesh.size[0] * 0.95 && m.root_mesh.size[1] === was.root_mesh.size[1], `${moved} of ${b0.length} blocks, ${was.root_mesh.size} to ${m.root_mesh.size}`);
  await shot("4-shorter"); await page.locator("[data-small-wheel-middle]").click();
  await key("gun-stretch").click(); await page.waitForSelector("[data-gun-stretch]"); const before = JSON.stringify(await M()), c = await open2();
  async function open2() { const q = await F("anvilPartAt", id, "slide_mesh"); await page.mouse.move(q[0], q[1]); await page.mouse.down(); await page.mouse.move(q[0] + 12, q[1] - 22, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(200); return q; }
  check("5. a drag on the gun itself changes its shape", JSON.stringify(await M()) !== before); await shot("5-stretch");
  await page.mouse.click(c[0], c[1], { button: "right" }); await page.waitForSelector("[data-gun-wheel]");
  let undone = 0; while (undone < 40 && (await key("gun-undo").getAttribute("aria-label")) !== "Undo (0)") { await key("gun-undo").click(); await page.waitForTimeout(80); undone++; }
  check("6. undo takes all of it back", JSON.stringify(await M()) === JSON.stringify(was) && undone > 3, `${undone} presses`); await shot("6-undone");
  for (let i = 0; i < 4 && !(await page.textContent("[data-gun-what]").catch(() => "")).startsWith("one block"); i++) { await key("gun-pick").click(); await page.waitForTimeout(150); }
  check("7. down to one block", (await page.getAttribute("[data-gun-wheel]", "data-gun-wheel")).startsWith("b:"), await page.getAttribute("[data-gun-wheel]", "data-gun-wheel"));
  await key("gun-size").click(); await scroll("gun-round", 4); await shot("7-round"); check("7b. one block rounded", JSON.stringify(await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem("polio.anvil.tune.v1")))[0].steps)).includes('"round"'));
  await page.locator("[data-small-wheel-middle]").click(); await key("gun-rig").click(); const part = (await page.getAttribute("[data-gun-wheel]", "data-gun-wheel")).replace(/^.:|#.*$/g, ""), r0 = JSON.stringify(await F("anvilBlocks", id, part));
  await key("gun-swing").click(); await page.waitForTimeout(1500); const r1 = JSON.stringify(await F("anvilBlocks", id, part)); await shot("8-rig"); await key("gun-swing").click(); await page.waitForTimeout(500);
  check("7c. rigged, it moves, and stops where it was", r0 !== r1 && JSON.stringify(await F("anvilBlocks", id, part)) === r0);
  check("8. no page errors", !errors.length, errors.slice(0, 2).join(" | "));
} catch (e) { check("ran to the end", false, String(e.stack ?? e).slice(0, 500)); if (SHOTS) await page.screenshot({ path: `${SHOTS}/x.jpg`, type: "jpeg" }).catch(() => {}); }
await browser.close();
done();
