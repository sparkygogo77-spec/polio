#!/usr/bin/env node
/**
 * 🪂 SANDGROUND in a real Builder (🧫 SIMTEST bugs 1, 2, 3, 5): J's T-rex, croc and Godzilla, files from
 * Documents/LanternLive/creatures, handed to the page at their Helper addresses (the Helper is only read; writes are answered here).
 *   1. In every place (forest, ocean, desert village, Big cave, deep sea, arena) the T-rex's feet are within half a
 *      block of the ground under them (base: 19.4 up in Big cave, 30.2 in the arena, 4 in the deep sea).
 *   2. Godzilla gets room: the generated world is at least six times his radius across (base: 41 in a 160 world).
 *   3. Nobody leaves the world: after two minutes every creature is still on the drawn land (base: T-rex at 115, edges 80).
 *   4. Godzilla's feet stay on the ground through his acts (tail whip, hurt, revive).
 *
 *   node --import ../shared/pw-args.mjs tests/sandground-live.mjs http://localhost:3731 [--only places|room|edge|acts]
 * SHOTS=<folder> keeps a picture of each place; SHOT_FAIL=<file> one of the page when the sandbox does not open.
 */
import { chromium } from "playwright-core";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, normalize } from "node:path";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3731").replace(/\/$/, "");
const ONLY = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : "";
const want = (k) => !ONLY || ONLY.split(",").includes(k);
const LIB = join(homedir(), "Documents", "LanternLive", "creatures");
/* the sandbox opens a creature in its world from its Helper address (?path=creatures/...): the page asks for that, the file comes from here */
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const FILES = H + "creatures%2F";
const TREX = { name: "trex_r3_t3a_a100", url: FILES + "trex%2Ftrex_r3_t3a_a100.glb", ext: "glb" };
const GZ = { name: "godzilla_d02_t5", url: FILES + "godzilla%2Fgodzilla_d02_t5.glb", ext: "glb" };
const CROC = { name: "croc_r3_t1", url: FILES + "croc%2Fcroc_r3_t1.glb", ext: "glb" };

const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 1500 s"); void browser.close(); process.exit(1); }, 1_500_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const consoleErrs = [];
page.on("console", (m) => { if (m.type() === "error") consoleErrs.push(m.text().slice(0, 300)); });
page.on("pageerror", (e) => { errors.push(e.message); console.log("page error:", (e.stack ?? e.message).slice(0, 600)); });
/* writes to J's Helper are answered here, never sent; reads go on as in any test */
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const u = new URL(route.request().url()), path = u.searchParams.get("path");
  if (u.pathname === "/projects/model" && path?.startsWith("creatures/")) { const p = normalize(join(LIB, path.slice(10))); if (p.startsWith(LIB) && existsSync(p)) return route.fulfill({ status: 200, contentType: "model/gltf-binary", headers: { "access-control-allow-origin": "*" }, body: readFileSync(p) }); }
  if (route.request().method() !== "GET") return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: JSON.stringify({ ok: true }) });
  /* as tests/deepsea2.mjs: the Helper reads with the live Builder's origin (it refuses a local one) */
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1", "polio.sandbox.seed.v1"]) localStorage.removeItem(k); } catch { /* fresh */ } });
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const finish = async () => { clearTimeout(watchdog); await browser.close(); process.exit(done()); };
const open = async (list) => {
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForFunction(() => { if (window.__floatModels?.view) return true; window.__home?.leave?.(); return false; }, null, { timeout: 300_000, polling: 2000 });
  await page.waitForTimeout(1500);
  console.log("opening", list.map((x) => x.name).join(", "));
  const id = await F("sandbox", list);
  const st = await page.waitForFunction(([i, n]) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt && s.guests.length === n ? s : null; }, [id, list.length - 1], { timeout: 400_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
  if (!st) { console.log("not open:", JSON.stringify(await F("sandboxState", id).catch((e) => e.message)), JSON.stringify(consoleErrs.slice(-5))); if (process.env.SHOT_FAIL) await page.screenshot({ path: process.env.SHOT_FAIL }).catch(() => {}); }
  return st ? id : null;
};
/* the lowest foot's height over the ground under it, worst of a few samples a second apart (settled first) */
const feetOver = async (id, n = 4) => {
  let worst = 0; const seen = [];
  for (let i = 0; i < n; i++) { await page.waitForTimeout(1000); const f = await F("feet", id); const v = f?.main ?? null; seen.push(v); if (v === null || Math.abs(v) > Math.abs(worst)) worst = v ?? 99; }
  return { worst, seen };
};

if (want("places")) {
  const id = await open([TREX]);
  check("0. the T-rex's sandbox opens", !!id);
  if (!id) await finish();
  const sel = await page.waitForSelector("[data-place-select]", { timeout: 120_000 }).catch(() => null);
  const opts = sel ? await sel.evaluate((s) => [...s.querySelectorAll("option")].map((o) => o.value)) : [];
  const pick = (re) => opts.find((o) => re.test(o));
  const places = [pick(/forest/), pick(/ocean/), pick(/desert_village/), pick(/big_cave/), pick(/deepsea-a/), pick(/arena-1-a/)].filter(Boolean);
  const out = [];
  for (const o of places) {
    await page.selectOption("[data-place-select]", o);
    await page.waitForFunction(([i, want]) => { const s = window.__floatModels.place(i); return s && (s.id === want || s.id.endsWith(`:${want}`)) ? s : null; }, [id, o], { timeout: 120_000, polling: 300 }).catch(() => null);
    await page.waitForTimeout(2500);
    const f = await feetOver(id);
    console.log(o, JSON.stringify(f));
    if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, `place-${o.replace(/[^a-z0-9_-]/gi, "_")}.png`) }).catch(() => {});
    const life = await F("life", id);
    out.push({ o, ...f, at: life?.at });
  }
  console.log(JSON.stringify(out));
  check("1. in every place the T-rex's feet are within half a block of the ground",
    places.length >= 5 && out.every((r) => Math.abs(r.worst) <= 0.5),
    out.map((r) => `${r.o} ${r.worst}`).join(" · "));
}

if (want("room") || want("edge") || want("acts")) {
  const id = await open([CROC, TREX, GZ]);
  check("0b. the croc's sandbox opens with the T-rex and Godzilla", !!id);
  if (!id) await finish();
  const s0 = await F("sandboxState", id);
  const gz = s0.guests.find((g) => /godzilla/.test(g.name ?? g.id)) ?? s0.guests[1];
  const size = await F("worldSize", id), ext = await F("gen", id);
  const across = (size * 2 + 1) * 32;
  if (want("room")) check("2. Godzilla gets room: the world is at least six of his radii across",
    !!gz && across >= 6 * gz.radius, `world ${across} blocks (radius ${size} chunks) · Godzilla radius ${gz?.radius?.toFixed?.(1)} · ${JSON.stringify(ext)}`);
  if (want("edge")) {
    let worst = 0, log = [];
    for (let t = 0; t < 12; t++) {
      await page.waitForTimeout(10_000);
      const r = await page.evaluate((i) => { const s = window.__floatModels.sandboxState(i); const e = window.__floatModels.edgeState?.(i); return { s, e }; }, id);
      const pts = [["main", r.s.mainAt], ...r.s.guests.map((g) => [g.id, g.at])];
      for (const [who, p] of pts) { const out = r.e ? r.e.out[who] ?? 0 : 0; worst = Math.max(worst, out); }
      log.push(pts.map(([w, p]) => `${w.slice(0, 6)} ${Math.round(p?.[0] ?? p?.x)},${Math.round(p?.[2] ?? p?.z)}`).join(" "));
    }
    const e = await F("edgeState", id).catch(() => null);
    check("3. nobody leaves the world: two minutes on, every creature still on the drawn land", !!e && worst <= 0.01, `${JSON.stringify(e?.box)} · worst past the edge ${worst.toFixed(1)} · last ${log.at(-1)}`);
  }
  if (want("acts") && gz) {
    const res = [];
    for (const [what, act] of [["tail whip", () => F("guestPlay", id, gz.id, "gz_tail_whip")], ["hurt", () => F("hurtMember", id, gz.id)], ["revive", () => F("revive", id, gz.id)]]) {
      await act();
      let worst = 0;
      for (let i = 0; i < 5; i++) { await page.waitForTimeout(700); const f = await F("feet", id); const v = f?.guests?.[gz.id]; if (v !== null && v !== undefined && Math.abs(v) > Math.abs(worst)) worst = v; }
      res.push(`${what} ${worst}`);
      if (Math.abs(worst) > 0.5) res.bad = true;
    }
    check("4. Godzilla's feet stay on the ground through his tail whip, hurt and revive", !res.bad, res.join(" · "));
  }
}

check("5. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
await finish();
