#!/usr/bin/env node
/**
 * 🗂 MODLIB 2: THE LIBRARY'S PICTURES LOAD (J, 28 Nov 2026: "they dont load").
 *
 * The real Helper refuses any request with no Origin header ("a request with no Origin can't use the helper"). A
 * plain <img src> carries none, so every Library picture was a broken image. The stand-in Helper here refuses the
 * same way; the Library must ask through a fetch (usePreview) and so must its downloads.
 *
 *   1. every Library tile in view shows its picture; no picture request reached the Helper without an Origin
 *   2. the picture asked for is the model's own path (the .glb of a pair), as the C-Panel's Files does
 *   3. ⤓ on a tile saves the .blend through a request that carries the Origin
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/modlib2.mjs http://localhost:3137
 *
 * Covers: src/features/modlib/LibraryView.tsx, src/features/agents/coordpanel/files/data.ts
 */
import { checker, open } from "./header-lib.mjs";

const BASE = process.argv[2] ?? "http://localhost:3137";
const { check, done } = checker();
/* A 1×1 PNG. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const now = Date.now();
const m = (path, ext, ago) => ({ name: path.split("/").pop().replace(/\.\w+$/, ""), path, ext, size: 10, at: now - ago * 86_400_000 });
const LIST = { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: 4, groups: [
  { name: "movement", models: [m("movement/super_jump/super_jump_r2.blend", "blend", 1), m("movement/super_jump/super_jump_rise.blend", "blend", 2)] },
  { name: "lanterns", models: [m("lanterns/relic.glb", "glb", 3), m("lanterns/relic.blend", "blend", 3)] },
] }] };

const { page, errors, close } = await open(BASE);
const noOrigin = [], previews = [], blends = [];
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const r = route.request(), u = new URL(r.url()), origin = r.headers()["origin"];
  if (u.pathname.startsWith("/lanes") || u.pathname === "/health") return route.fallback();
  /* The real Helper: no Origin, no answer the page may read. */
  if (!origin) { noOrigin.push(u.pathname); return route.fulfill({ status: 403, contentType: "application/json", body: '{"ok":false,"error":"a request with no Origin can\'t use the helper"}' }); }
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  if (r.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" } });
  if (u.pathname === "/projects/models") return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(LIST) });
  if (u.pathname === "/projects/preview") { previews.push(u.searchParams.get("path")); return route.fulfill({ status: 200, contentType: "image/png", headers: cors, body: PNG }); }
  if (u.pathname === "/projects/blend") { blends.push(u.searchParams.get("path")); return route.fulfill({ status: 200, contentType: "application/x-blender", headers: { ...cors, "content-disposition": 'attachment; filename="relic.blend"' }, body: "BLENDER" }); }
  if (u.pathname === "/repos") return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: '{"ok":true,"links":[],"home":""}' });
  return route.fulfill({ status: 404, headers: cors, body: "{}" });
});
try {
  await page.locator('[data-head-open="library"]').click({ timeout: 30_000 });
  await page.waitForSelector("[data-lib-tile]", { timeout: 30_000 });
  await page.locator('[data-lib-show="all"]').click();
  await page.waitForTimeout(2500);
  const pics = await page.evaluate(() => [...document.querySelectorAll("[data-lib-tile]")].map((t) => ({ name: t.getAttribute("data-lib-tile"), shown: t.querySelector('[data-lib-picture="1"] img')?.getAttribute("src") ?? "" })));
  check("1. every tile shows its picture", pics.length === 3 && pics.every((p) => p.shown.startsWith("blob:")), JSON.stringify(pics));
  check("…no picture was asked for without an Origin", !noOrigin.some((p) => p.startsWith("/projects")), noOrigin.join(","));
  await page.locator('[data-lib-folder="Lanterns"]').click().catch(() => {});
  await page.locator('[data-lib-folder="Models"]').click();
  await page.waitForTimeout(1500);
  check("2. a .glb + .blend pair asks for the .glb's picture (the model's own path)", previews.includes("lanterns/relic.glb") && !previews.includes("lanterns/relic.blend"), previews.join(","));
  const saved = page.waitForEvent("download", { timeout: 10_000 }).catch(() => null);
  await page.locator('[data-lib-tile="relic"] [data-lib-blend], [data-lib-tile="relic"] a[download]').first().click();
  const d = await saved;
  check("3. ⤓ saves the .blend through a request with the Origin", !!d && d.suggestedFilename() === "relic.blend" && blends.includes("lanterns/relic.blend") && !noOrigin.includes("/projects/blend"), `${d?.suggestedFilename()} ${blends} ${noOrigin}`);
  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 300));
} finally { await close(); }
process.exit(done());
