#!/usr/bin/env node
/**
 * 🦴 RIGBENCH on the screen: Rig mode in the model viewer, on a real rigged model from J's Helper.
 *
 * J (3 Dec 2026): "create rigging software … the model viewer sandbox we have now should be our rigging workspace,
 * make it full fledged but as comprehensive and intuitive as any beginner would want it to be".
 *
 * Covers: src/features/rig/RigBench.tsx, src/features/rig/rigView.ts, src/features/models/ViewBar.tsx
 *
 *   1. the bottom row has a Rig key; pressing it shows the skeleton's panel, a hint and step 1 of the guide;
 *   2. a press on a bone's dot picks it (its plain name shows) and the guide moves on;
 *   3. turning the bone moves the mesh that follows it; the guide moves on;
 *   4. a reach target moves the limb (the handle bone arrives, or gets much nearer);
 *   5. undo restores the pose;
 *   6. two keys make a clip; Save take writes a NEW file beside the model with one more clip, the model untouched;
 *   7. leaving Rig mode takes the panel away and the model plays again.
 *
 * The model comes from the Helper on this PC (47821); the take is written into a temp folder, never J's.
 *
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/rigbench-view.mjs [http://localhost:3382] [shots dir]
 */
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { saveTake } from "../helper/server/takes.ts";
import { readGlb } from "../src/features/rig/glbTake.ts";

const BASE = (process.argv[2] ?? "http://localhost:3382").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const MODEL = "creatures/spidercrab/spidercrab_clips.glb";
const { check, done } = checker();
const dir = mkdtempSync(join(tmpdir(), "rigbench-view-"));
const copy = join(dir, "spidercrab_clips.glb");
let original = null;

const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 600 s"); void browser.close(); process.exit(1); }, 600_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const req = route.request(), url = new URL(req.url());
  try {
    /* The save goes to a copy of the model in a temp folder (the Helper's own writer, takes.ts). */
    if (url.pathname === "/projects/take") {
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type" } });
      const s = saveTake(copy, req.postDataBuffer() ?? Buffer.alloc(0));
      return route.fulfill({ status: s.ok ? 200 : s.status, headers: { "content-type": "application/json", "access-control-allow-origin": "*" }, body: JSON.stringify(s.ok ? { ok: true, name: s.name, path: s.name } : s) });
    }
    const r = await fetch(req.url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    const body = Buffer.from(await r.arrayBuffer());
    if (url.pathname === "/projects/model" && r.status === 200 && !original) { original = body; writeFileSync(copy, body); }
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.waitForFunction(() => !!window.__home || !!window.__floatModels, null, { timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(2000);
await page.evaluate((src) => window.__floatModels.view(src), { name: "spidercrab_clips", url: H + encodeURIComponent(MODEL), ext: "glb" });
const R = (fn, ...a) => page.evaluate(([f, a]) => window.__rig[f](...a), [fn, a]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const shot = async (name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, name) }); } };

/* 1 */
const rigKey = page.locator("[data-model-rig]:visible").first();
await rigKey.waitFor({ timeout: 300_000 });
await page.waitForTimeout(1500);
await rigKey.click();
const up = await page.waitForFunction(() => window.__rig?.state?.().bones > 0, null, { timeout: 120_000 }).then(() => true).catch(() => false);
const st0 = up ? await R("state") : null;
check("1. Rig opens the skeleton's panel", up && st0.bones > 3, st0 ? `${st0.kind}, ${st0.bones} bones, ${st0.handles.length} reach handles` : await page.locator("[data-rig]").first().innerText().catch(() => "no panel"));
if (!up) { console.log(errors.join("\n")); clearTimeout(watchdog); await browser.close(); done(); process.exit(1); }
check("1. every tool has a one-line hint; the guide starts at step 1", (await page.locator("[data-rig-hint]:visible").innerText()).length > 20 && (await page.locator("[data-rig-guide]:visible").getAttribute("data-rig-guide")) === "1"
  && (await page.locator("[data-rig-tool-key]:visible").evaluateAll((els) => els.every((e) => (e.getAttribute("title") ?? "").length > 20))));

/* 2: a real press on a dot. A bone whose dot no other bone sits on. */
const bones = await R("bones");
let pickName = null;
for (const b of bones) {
  const at = await R("screen", b.name);
  if (!at || at[0] < 300 || at[0] > 1000 || at[1] < 120 || at[1] > 600) continue;
  await page.mouse.click(at[0], at[1]);
  await page.waitForTimeout(150);
  const s = (await R("state")).selected;
  if (s) { pickName = s; break; }
}
check("2. a press on a dot picks a bone, shown by its plain name", !!pickName && (await page.locator("[data-rig-bone-name]:visible").innerText()).length > 0, `${pickName}`);
await page.waitForFunction(() => document.querySelector("[data-rig-guide]")?.getAttribute("data-rig-guide") === "2", null, { timeout: 5000 }).catch(() => {});
check("2. the guide moves on to turning", (await page.locator("[data-rig-guide]:visible").getAttribute("data-rig-guide")) === "2");
await shot("1-picked.png");

/* 3: a bone the mesh follows; turn it. */
await R("mirror", false);
let bone = null, tip = null;
for (const h of [...st0.handles, ...bones.map((b) => b.name)]) { const p = bones.find((b) => b.name === h)?.parent; const up1 = p >= 0 ? bones[p].name : null; if (!up1) continue; if (await R("follow", h)) { bone = up1; tip = h; break; } }
const before = await R("follow", tip);
await R("select", bone);
await R("turn", bone, 0, 0, 40);
const after = await R("follow", tip);
check("3. turning a bone moves the mesh that follows it", !!bone && dist(before, after) > 1e-3, `${bone}: its point moved ${dist(before, after).toFixed(3)}`);
check("3. the guide moves on to keys", await page.waitForFunction(() => document.querySelector("[data-rig-guide]")?.getAttribute("data-rig-guide") === "3", null, { timeout: 5000 }).then(() => true).catch(() => false));
await shot("2-turned.png");

/* 5 (before the reach, on the turn): undo restores. */
check("5. undo restores the pose", (await R("undo"))?.startsWith("Turn") && dist(await R("follow", tip), before) < 1e-3 && (await R("redo")) !== null && dist(await R("follow", tip), after) < 1e-3);
await R("undo");

/* 4: reach. */
const handle = st0.handles[0];
await R("tool", "reach");
await R("select", handle);
const from = await R("where", handle);
const size = dist(await R("where", bones[bones.find((b) => b.name === handle).parent].name), from);
const target = [from[0] + size * 0.4, from[1] + size * 0.5, from[2] + size * 0.3];
const left = await R("reach", handle, target);
const now = await R("where", handle);
check("4. a reach target moves the limb", dist(now, from) > size * 0.2 && dist(now, target) < dist(from, target) * 0.5, `${handle}: was ${dist(from, target).toFixed(3)} away, now ${dist(now, target).toFixed(3)} (left ${left.toFixed(3)})`);
check("4. the Reach tool shows its own hint", /green square/.test(await page.locator("[data-rig-hint]:visible").innerText()));
await shot("3-reach.png");

/* 6: two keys, then Save take. */
await R("tool", "pose");
await page.locator("[data-rig-key]:visible").click();
await R("turn", bone, 0, 0, 30);
await R("key", 1);
const keys = (await R("state")).keys;
await page.waitForFunction(() => document.querySelectorAll("[data-rig-key-at]").length === 2, null, { timeout: 5000 }).catch(() => {});
check("6. two keys sit on the timeline", keys.length === 2 && (await page.locator("[data-rig-key-at]:visible").count()) === 2, JSON.stringify(keys));
await page.locator("[data-rig-save]:visible").click();
const savedAs = await page.waitForFunction(() => document.querySelector("[data-rig-saved]")?.textContent, null, { timeout: 60_000 }).then((h) => h.jsonValue()).catch(() => null);
const files = readdirSync(dir).sort();
const takeFile = files.find((f) => /\.rig-01\.glb$/.test(f));
let more = false, same = false;
if (takeFile && original) {
  const a = readGlb(new Uint8Array(original).buffer).json, b = readGlb(new Uint8Array(readFileSync(join(dir, takeFile))).buffer).json;
  more = (b.animations?.length ?? 0) === (a.animations?.length ?? 0) + 1 && b.nodes.length === a.nodes.length && b.meshes.length === a.meshes.length;
  same = readFileSync(copy).equals(original);
}
check("6. Save take writes a new file beside the model", files.length === 2 && !!takeFile && /Saved as spidercrab_clips\.rig-01\.glb/.test(savedAs ?? ""), `${savedAs} · ${files.join(", ")}`);
check("6. the take is the model with one more clip; the model's own file is unchanged", more && same);
await shot("4-saved.png");

/* 8: J, 3 Dec: "atleast let me see in the workspace the live rigging" · "I should be able to resize any part … ITS HITBOX SHOULD MATCH". */
await page.locator("[data-rig-live]:visible").click();
const liveA = await R("where", tip);
const moved = await page.waitForFunction(([n, a]) => { const s = window.__rig.state(); const w = window.__rig.where(n); return s.live && Math.hypot(w[0] - a[0], w[1] - a[1], w[2] - a[2]) > 1e-3; }, [tip, liveA], { timeout: 60_000, polling: 200 }).then(() => true).catch(() => false);
check("8. Live: the model plays and its skeleton moves with it", moved);
await R("live", false);
await page.locator("[data-rig-hitbox]:visible").click();
const h0 = (await R("hitboxes")).find((h) => h.name === bone);
await R("mirror", false);
await R("select", bone);
await R("size", bone, 2);
const h1 = (await R("hitboxes")).find((h) => h.name === bone);
const st8 = await R("state");
check("8. a part resizes and its hitbox matches", st8.hitbox && st8.resized === 1 && Math.abs(h1.radius / h0.radius - 2) < 0.05 && /2\.00/.test(await page.locator("[data-rig-bone]:visible").innerText()), `${bone}: hitbox radius ${h0.radius.toFixed(3)} to ${h1.radius.toFixed(3)}`);
const tune = await page.evaluate(() => { const t = window.__tune; if (!t) return null; const before = t.list("rig.").map((s) => s.key); t.set("rig.hitbox", false, "🦴 RIGBENCH test"); return { keys: before, off: window.__rig.state().hitbox === false }; });
check("8. the rig's settings are in the live-tune list, and a chat can set one", !!tune && tune.keys.includes("rig.live") && tune.keys.includes("rig.hitbox") && tune.keys.includes("rig.mirror") && tune.off, JSON.stringify(tune));
await shot("5-resized.png");

/* 7 */
await page.locator("[data-rig-close]:visible").click();
await page.waitForTimeout(400);
check("7. leaving Rig mode takes the panel away", (await page.locator("[data-rig]").count()) === 0 && (await page.evaluate(() => !window.__rig)) && (await rigKey.getAttribute("data-model-rig")) === "off");
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));

clearTimeout(watchdog);
await browser.close();
done();
